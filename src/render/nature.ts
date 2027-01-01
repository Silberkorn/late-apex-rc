import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec2 } from '../core/math';
import { toScene } from './ground';
import { photo } from './photos';
import { canvas, colorTexture, leafCluster, needleBranch, random } from './textures';

/** Zeit für alles, was im Wind schwankt; die Bühne zählt sie hoch. */
export const wind = { value: 0 };

const UP = new THREE.Vector3(0, 1, 0);

/** Beidseitige Karten wären von hinten dunkel, weil three.js die Normale dort umdreht. Das machen wir rückgängig. */
const KEEP_NORMALS = '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\nnormal *= faceDirection;\n#endif';

/** Pflanzen: beidseitig gleich hell, und die Spitzen bewegen sich im Wind. `sway` = Ausschlag in m bei Höhe `tall`. */
function plantMaterial(options: THREE.MeshStandardMaterialParameters, sway: number, tall: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.82, envMapIntensity: 0.75, ...options });
  m.onBeforeCompile = (s) => {
    s.uniforms.wind = wind;
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', KEEP_NORMALS);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float wind;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      {
        vec2 place = instanceMatrix[ 3 ].xz;
        float reach = pow( clamp( position.y / ${tall.toFixed(3)}, 0.0, 1.2 ), 2.0 ) * ${sway.toFixed(4)};
        transformed.x += reach * ( sin( wind * 1.7 + place.x * 0.6 + place.y * 0.35 ) + 0.4 * sin( wind * 4.3 + place.x * 3.0 + position.z * 5.0 ) );
        transformed.z += reach * 0.6 * cos( wind * 1.3 + place.y * 0.7 + position.x * 4.0 );
      }`,
    );
  };
  m.customProgramCacheKey = () => `pflanze-${sway}-${tall}`;
  return m;
}

export type TreeKind = 'linden' | 'maple' | 'poplar' | 'fir';

export interface TreeSpot extends Vec2 {
  /** Höhe in m */
  height: number;
  kind?: TreeKind;
  /** Bodenhöhe am Stamm, m */
  base?: number;
}

interface Lobe {
  c: THREE.Vector3;
  r: THREE.Vector3;
}

/** Verteilt Blattkarten in Kugeln. Normalen zeigen nach außen, damit die Krone rund schattiert. */
function foliage(lobes: Lobe[], cards: number, size: [number, number], seed: number, middle: THREE.Vector3): THREE.BufferGeometry {
  const rnd = random(seed);
  const parts: THREE.BufferGeometry[] = [];
  const volume = lobes.map((l) => l.r.x * l.r.y * l.r.z);
  const total = volume.reduce((a, b) => a + b, 0);
  lobes.forEach((lobe, li) => {
    const n = Math.round((cards * volume[li]!) / total);
    for (let i = 0; i < n; i++) {
      const d = new THREE.Vector3(rnd() - 0.5, rnd() - 0.45, rnd() - 0.5).normalize();
      const depth = 0.55 + 0.5 * Math.sqrt(rnd());
      const p = lobe.c.clone().add(d.clone().multiply(lobe.r).multiplyScalar(depth));
      const s = size[0] + rnd() * (size[1] - size[0]);
      const card = new THREE.PlaneGeometry(s, s);
      card.rotateZ(rnd() * 6.3).rotateX((rnd() - 0.5) * 2.4).rotateY(rnd() * 6.3).translate(p.x, p.y, p.z);
      const normal = p.clone().sub(middle).normalize().multiplyScalar(0.7).add(d).addScaledVector(UP, 0.25).normalize();
      // Innen und unten dunkler: Ersatz für Umgebungsverdeckung.
      const shade = THREE.MathUtils.clamp((0.28 + 0.72 * ((depth - 0.55) / 0.5)) * (0.72 + 0.4 * (d.y * 0.5 + 0.5)), 0.22, 1.1);
      paintCard(card, normal, shade * (0.9 + rnd() * 0.2));
      parts.push(card);
    }
  });
  return mergeGeometries(parts);
}

function paintCard(g: THREE.BufferGeometry, normal: THREE.Vector3, shade: number): void {
  const n = g.getAttribute('normal');
  for (let k = 0; k < n.count; k++) n.setXYZ(k, normal.x, normal.y, normal.z);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n.count * 3).fill(shade), 3));
}

/** Alle Kronen sind 1 hoch und werden beim Setzen auf die Baumhöhe gestreckt. */
function crown(kind: TreeKind, seed: number): THREE.BufferGeometry {
  const rnd = random(seed);
  const ball = (x: number, y: number, z: number, r: number, tall = r): Lobe => ({ c: new THREE.Vector3(x, y, z), r: new THREE.Vector3(r, tall, r) });
  if (kind === 'fir') return firCrown(rnd);
  if (kind === 'poplar') {
    const lobes = Array.from({ length: 9 }, (_, i) => ball((rnd() - 0.5) * 0.05, 0.2 + i * 0.088, (rnd() - 0.5) * 0.05, 0.105 * Math.sin(0.55 + i * 0.27) + 0.015, 0.085));
    return foliage(lobes, 620, [0.06, 0.1], seed, new THREE.Vector3(0, 0.5, 0));
  }
  const wide = kind === 'maple' ? 1.18 : 1;
  const lobes: Lobe[] = [ball(0, 0.82, 0, 0.16, 0.15), ball(0, 0.62, 0, 0.2)];
  for (const [ring, count] of [[0.48, 7], [0.64, 6], [0.76, 4]] as const) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rnd() * 0.7;
      const out = (ring > 0.7 ? 0.12 : ring > 0.6 ? 0.2 : 0.24) * wide * (0.85 + rnd() * 0.3);
      const r = 0.1 + rnd() * 0.045;
      lobes.push(ball(Math.cos(a) * out, ring + (rnd() - 0.5) * 0.09, Math.sin(a) * out, r * wide, r * 0.85));
    }
  }
  return foliage(lobes, 1000, [0.075, 0.125], seed, new THREE.Vector3(0, 0.55, 0));
}

function firCrown(rnd: () => number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let layer = 0; layer < 21; layer++) {
    const t = layer / 20;
    const y = 0.1 + t * 0.86;
    const reach = 0.24 * (1 - t) ** 0.85 + 0.02;
    const count = Math.round(13 - t * 7);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + layer * 0.7 + rnd() * 0.3;
      const long = reach * (0.85 + rnd() * 0.3);
      const tilt = -0.5 - rnd() * 0.25 + t * 0.35;
      const shade = 0.6 + 0.4 * t + rnd() * 0.15;
      // Zwei gegeneinander gekippte Flächen, damit der Ast auch von der Seite dicht wirkt
      for (const roll of [-0.6, 0.6]) {
        const branch = new THREE.PlaneGeometry(long, long * 0.7).rotateX(-Math.PI / 2 + roll).translate(long / 2, 0, 0);
        branch.rotateZ(tilt).rotateY(a).translate(0, y, 0);
        paintCard(branch, new THREE.Vector3(Math.cos(a) * 0.7, 0.7, -Math.sin(a) * 0.7).normalize(), shade);
        parts.push(branch);
      }
    }
  }
  // Dichte Spitze aus gekreuzten, stehenden Zweigen
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    const y = 0.68 + (i / 14) * 0.26;
    const long = 0.13 - (i / 14) * 0.05;
    const tip = new THREE.PlaneGeometry(long, long * 0.6).translate(long / 2, 0, 0).rotateZ(1.05).rotateY(a).translate(0, y, 0);
    paintCard(tip, new THREE.Vector3(Math.cos(a), 0.4, -Math.sin(a)).normalize(), 1);
    parts.push(tip);
  }
  return mergeGeometries(parts);
}

/** Leicht gekrümmter Stamm mit Wurzelanlauf und Ästen */
function trunk(kind: TreeKind, seed: number): THREE.BufferGeometry {
  const rnd = random(seed);
  const straight = kind === 'fir' || kind === 'poplar';
  const tall = kind === 'fir' ? 0.93 : straight ? 0.8 : 0.66;
  const stem = new THREE.CylinderGeometry(1, 1, tall, 14, 12, true).translate(0, tall / 2, 0);
  const p = stem.getAttribute('position');
  const uv = stem.getAttribute('uv');
  const [bx, bz] = straight ? [0, 0] : [(rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.05];
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const angle = Math.atan2(p.getZ(i), p.getX(i));
    const root = Math.exp(-y * 28) * 0.016 * (1 + 0.45 * Math.sin(angle * 5 + seed));
    const r = 0.024 * (1 - (y / tall) * (straight ? 0.9 : 0.72)) + root + 0.0012 * Math.sin(angle * 3 + y * 20);
    const t = (y / tall) ** 2;
    p.setXYZ(i, Math.cos(angle) * r + bx * t, y, Math.sin(angle) * r + bz * t);
    uv.setY(i, y * 5);
  }
  stem.computeVertexNormals();
  const parts: THREE.BufferGeometry[] = [stem];
  if (!straight) {
    for (let i = 0; i < 11; i++) {
      const long = 0.17 + rnd() * 0.14;
      const limb = new THREE.CylinderGeometry(0.0025, 0.0095, long, 7, 1, true).translate(0, long / 2, 0);
      limb.rotateZ(0.55 + rnd() * 0.55).rotateY((i / 11) * 12.6 + rnd()).translate(bx * 0.3, 0.3 + (i / 11) * 0.3, bz * 0.3);
      parts.push(limb);
    }
  }
  return mergeGeometries(parts);
}

const LEAF_TONES: Record<TreeKind, [number, number, number]> = {
  linden: [0.235, 0.3, 0.8],
  maple: [0.2, 0.36, 0.82],
  poplar: [0.225, 0.22, 0.88],
  fir: [0.36, 0.16, 0.66],
};

export function trees(spots: TreeSpot[]): THREE.Group {
  const root = new THREE.Group();
  const bark = new THREE.MeshStandardMaterial({ map: photo('bark-color'), normalMap: photo('bark-normal'), roughness: 0.95, envMapIntensity: 0.6 });
  const rnd = random(90);
  const matrix = new THREE.Matrix4();
  const tint = new THREE.Color();
  const groups = new Map<string, TreeSpot[]>();
  // Je Art zwei Formen, damit Nachbarn nicht gleich aussehen.
  spots.forEach((s, i) => {
    const key = `${s.kind ?? (['linden', 'maple', 'linden'] as const)[i % 3]!}/${i % 2}`;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  });
  for (const [key, own] of groups) {
    const [kind, form] = key.split('/') as [TreeKind, string];
    const { map, alpha } = kind === 'fir' ? needleBranch() : leafCluster();
    const leaves = plantMaterial({ map, alphaMap: alpha, alphaTest: 0.42, vertexColors: true, alphaToCoverage: true }, 0.006, 0.9);
    const foliageMesh = new THREE.InstancedMesh(crown(kind, 50 + Number(form) * 7), leaves, own.length);
    const wood = new THREE.InstancedMesh(trunk(kind, 60 + Number(form)), bark, own.length);
    own.forEach((p, i) => {
      const width = p.height * (0.92 + rnd() * 0.22);
      matrix.compose(toScene(p, (p.base ?? 0) - 0.03), new THREE.Quaternion().setFromAxisAngle(UP, rnd() * 6.3), new THREE.Vector3(width, p.height, width));
      foliageMesh.setMatrixAt(i, matrix);
      wood.setMatrixAt(i, matrix);
      const [h, s, l] = LEAF_TONES[kind];
      foliageMesh.setColorAt(i, tint.setHSL(h + (rnd() - 0.5) * 0.05, s, l + (rnd() - 0.5) * 0.14));
    });
    foliageMesh.castShadow = wood.castShadow = true;
    foliageMesh.receiveShadow = wood.receiveShadow = true;
    root.add(foliageMesh, wood);
  }
  return root;
}

/** Geschnittene Hecke zwischen zwei Punkten */
export function hedge(a: Vec2, b: Vec2, height: number, depth = 0.7): THREE.Group {
  const rnd = random(Math.round(a.x * 13 + b.y * 7) + 200);
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const parts: THREE.BufferGeometry[] = [];
  const n = Math.round(length * 210 * height);
  for (let i = 0; i < n; i++) {
    const side = rnd();
    const normal = side < 0.34 ? UP : new THREE.Vector3(0, 0.25, side < 0.67 ? 1 : -1).normalize();
    const p = new THREE.Vector3((rnd() - 0.5) * length, side < 0.34 ? height : rnd() * height, side < 0.34 ? (rnd() - 0.5) * depth : (depth / 2) * Math.sign(normal.z));
    p.addScaledVector(normal, (rnd() - 0.6) * 0.09);
    const size = 0.17 + rnd() * 0.13;
    const card = new THREE.PlaneGeometry(size, size).rotateZ(rnd() * 6.3).rotateX((rnd() - 0.5) * 2).rotateY(rnd() * 6.3).translate(p.x, p.y, p.z);
    paintCard(card, normal, 0.42 + 0.5 * (p.y / height) + rnd() * 0.18);
    parts.push(card);
  }
  const { map, alpha } = leafCluster();
  const leaves = new THREE.InstancedMesh(mergeGeometries(parts), plantMaterial({ map, alphaMap: alpha, alphaTest: 0.42, vertexColors: true, color: 0xa9c08a }, 0.003, height), 1);
  leaves.setMatrixAt(0, new THREE.Matrix4());
  const core = new THREE.Mesh(new THREE.BoxGeometry(length, height * 0.94, depth * 0.84), new THREE.MeshStandardMaterial({ color: 0x18240f, roughness: 1 }));
  core.position.y = height * 0.47;
  leaves.castShadow = leaves.receiveShadow = core.castShadow = true;
  const g = new THREE.Group();
  g.add(leaves, core);
  g.position.copy(toScene({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }));
  g.rotation.y = Math.atan2(b.y - a.y, b.x - a.x);
  return g;
}

/** Lockere Büsche */
export function bushes(spots: (Vec2 & { size: number })[]): THREE.InstancedMesh {
  const rnd = random(130);
  const lobes: Lobe[] = Array.from({ length: 6 }, (_, i) => ({
    c: new THREE.Vector3(Math.cos(i * 1.2) * 0.28 * (i ? 1 : 0), 0.32 + rnd() * 0.16, Math.sin(i * 1.2) * 0.28 * (i ? 1 : 0)),
    r: new THREE.Vector3(0.28, 0.32, 0.28),
  }));
  const { map, alpha } = leafCluster();
  const mesh = new THREE.InstancedMesh(
    foliage(lobes, 330, [0.17, 0.27], 131, new THREE.Vector3(0, 0.2, 0)),
    plantMaterial({ map, alphaMap: alpha, alphaTest: 0.42, vertexColors: true }, 0.012, 0.8),
    spots.length,
  );
  const tint = new THREE.Color();
  spots.forEach((p, i) => {
    mesh.setMatrixAt(i, new THREE.Matrix4().compose(toScene(p, -0.02), new THREE.Quaternion().setFromAxisAngle(UP, rnd() * 6.3), new THREE.Vector3(p.size, p.size * (0.75 + rnd() * 0.3), p.size)));
    mesh.setColorAt(i, tint.setHSL(0.2 + rnd() * 0.08, 0.28, 0.72 + rnd() * 0.16));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export interface Area {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** Ein Büschel aus einzelnen, gebogenen Halmen, unten dunkel und an der Spitze hell */
function grassClump(): THREE.BufferGeometry {
  const rnd = random(70);
  const position: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  for (let b = 0; b < 9; b++) {
    const a = rnd() * 6.3;
    const [x, z] = [Math.cos(a) * rnd() * 0.075, Math.sin(a * 1.7) * rnd() * 0.075];
    const turn = rnd() * 6.3;
    const [wx, wz] = [Math.cos(turn) * 0.0034, Math.sin(turn) * 0.0034];
    const tall = 0.02 + rnd() * 0.026;
    const [lx, lz] = [(rnd() - 0.5) * 0.034, (rnd() - 0.5) * 0.034];
    const k = position.length / 3;
    position.push(x - wx, 0, z - wz, x + wx, 0, z + wz, x - wx * 0.8 + lx * 0.35, tall * 0.62, z - wz * 0.8 + lz * 0.35, x + wx * 0.8 + lx * 0.35, tall * 0.62, z + wz * 0.8 + lz * 0.35, x + lx, tall, z + lz);
    const tone = 0.85 + rnd() * 0.3;
    for (const l of [0.34, 0.34, 0.78, 0.78, 1.12]) color.push(l * tone, l * tone, l * tone);
    index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  // Nach oben gerichtete Normalen: gleiche Helligkeit wie der Rasen darunter.
  g.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  return g;
}

/**
 * Rasen aus echten Halmen. `density(p)` von 0 (nichts) bis 1 sagt, wie dicht es dort wächst.
 * Die Reihenfolge ist zufällig, deshalb darf die Qualitätsregelung einfach hinten abschneiden.
 */
export function lawn(count: number, area: Area, density: (p: Vec2) => number, seed = 71, ground: (p: Vec2) => number = () => 0): THREE.Group {
  const rnd = random(seed);
  const root = new THREE.Group();
  // In Kacheln, damit nur der sichtbare Teil gezeichnet wird.
  const tile = 8;
  const tiles = new Map<string, Vec2[]>();
  for (let i = 0; i < count; i++) {
    const p = { x: area.minX + rnd() * (area.maxX - area.minX), y: area.minY + rnd() * (area.maxY - area.minY) };
    if (rnd() > density(p)) continue;
    const key = `${Math.floor(p.x / tile)}/${Math.floor(p.y / tile)}`;
    const own = tiles.get(key);
    if (own) own.push(p);
    else tiles.set(key, [p]);
  }
  const geometry = grassClump();
  const material = plantMaterial({ vertexColors: true, roughness: 0.7 }, 0.007, 0.045);
  const matrix = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const tint = new THREE.Color();
  for (const own of tiles.values()) {
    const mesh = new THREE.InstancedMesh(geometry, material, own.length);
    own.forEach((p, i) => {
      const s = 0.7 + rnd() * 0.75;
      matrix.compose(toScene(p, ground(p) - 0.031), q.setFromAxisAngle(UP, rnd() * 6.3), new THREE.Vector3(s * 1.15, s, s * 1.15));
      mesh.setMatrixAt(i, matrix);
      const dry = Math.sin(p.x * 0.7 + Math.sin(p.y * 0.5) * 2) * 0.5 + 0.5;
      mesh.setColorAt(i, tint.setHSL(0.235 - dry * 0.035 + (rnd() - 0.5) * 0.03, 0.5 - dry * 0.1, 0.25 + rnd() * 0.09));
    });
    mesh.receiveShadow = true;
    mesh.userData.fullCount = own.length;
    root.add(mesh);
  }
  return root;
}

/** Gänseblümchen, Löwenzahn und trockenes Laub: kleine Punkte, die Flächen lebendig machen */
export function specks(kind: 'daisies' | 'dandelions' | 'leaves', count: number, area: Area, allowed: (p: Vec2) => boolean, ground: (p: Vec2) => number = () => 0): THREE.InstancedMesh {
  const rnd = random({ daisies: 301, dandelions: 302, leaves: 303 }[kind]);
  const flat = kind === 'leaves';
  const shape = flat ? leafShape() : new THREE.CircleGeometry(kind === 'daisies' ? 0.011 : 0.014, 9).rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(shape, new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }), count);
  const tint = new THREE.Color();
  let placed = 0;
  for (let tries = 0; placed < count && tries < count * 12; tries++) {
    const p = { x: area.minX + rnd() * (area.maxX - area.minX), y: area.minY + rnd() * (area.maxY - area.minY) };
    // Blumen wachsen in Gruppen.
    if (!allowed(p) || (!flat && Math.sin(p.x * 1.3) + Math.sin(p.y * 1.9 + 1) < 0.5)) continue;
    const s = flat ? 0.6 + rnd() * 0.7 : 0.8 + rnd() * 0.5;
    const tilt = new THREE.Euler((rnd() - 0.5) * (flat ? 0.5 : 0.7), rnd() * 6.3, (rnd() - 0.5) * (flat ? 0.5 : 0.7));
    mesh.setMatrixAt(placed, new THREE.Matrix4().compose(toScene(p, ground(p) + (flat ? 0.012 : 0.008 + rnd() * 0.01)), new THREE.Quaternion().setFromEuler(tilt), new THREE.Vector3(s, s, s)));
    mesh.setColorAt(placed, kind === 'daisies' ? tint.set(0xf6f4ea) : kind === 'dandelions' ? tint.set(0xf2c011) : tint.setHSL(0.07 + rnd() * 0.06, 0.5, 0.24 + rnd() * 0.16));
    placed++;
  }
  mesh.count = placed;
  mesh.receiveShadow = true;
  mesh.castShadow = flat;
  return mesh;
}

function leafShape(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.03, 0);
  s.quadraticCurveTo(-0.005, 0.022, 0.034, 0);
  s.quadraticCurveTo(-0.005, -0.022, -0.03, 0);
  const g = new THREE.ShapeGeometry(s, 5).rotateX(-Math.PI / 2);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setY(i, Math.abs(p.getZ(i)) * 0.7 + p.getX(i) ** 2 * 3);
  g.computeVertexNormals();
  return g;
}

/** Waldrand und Hügel ringsum. Schließt die Lücke zwischen Wiese und Himmel. */
export function horizon(center: Vec2): THREE.Group {
  const root = new THREE.Group();
  const ring = (radius: number, height: number, texture: THREE.Texture, repeat: number, order: number) => {
    texture.wrapS = THREE.RepeatWrapping;
    texture.repeat.x = repeat;
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, height, 72, 1, true),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false }),
    );
    m.position.copy(toScene(center, height / 2 - 0.6));
    m.renderOrder = order;
    root.add(m);
  };
  ring(290, 46, hills(), 2, -3);
  ring(150, 17, treeLine(9, [206, 19, 47], 150), 4, -2);
  ring(100, 12.5, treeLine(10, [98, 24, 27], 120), 4, -1);
  return root;
}

function hills(): THREE.Texture {
  const [c, g] = canvas(2048, 256);
  for (const [base, amp, tone, f] of [[158, 30, 'hsl(196,20%,62%)', 2], [188, 24, 'hsl(170,17%,50%)', 3]] as const) {
    g.fillStyle = tone;
    g.beginPath();
    g.moveTo(0, 256);
    for (let x = 0; x <= 2048; x += 4) {
      const t = (x / 2048) * Math.PI * 2;
      g.lineTo(x, base - amp * (Math.sin(t * f) * 0.5 + Math.sin(t * (f + 3) + 1) * 0.3 + Math.sin(t * 11) * 0.05));
    }
    g.lineTo(2048, 256);
    g.fill();
  }
  // Wälder und Felder als weiche Flecken, nur auf den Hügeln selbst
  const rnd = random(31);
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 520; i++) {
    g.fillStyle = `hsla(${rnd() < 0.7 ? 150 + rnd() * 30 : 85 + rnd() * 25},${14 + rnd() * 14}%,${44 + rnd() * 20}%,.35)`;
    g.beginPath();
    g.ellipse(rnd() * 2048, 90 + rnd() * 150, 20 + rnd() * 70, 3 + rnd() * 8, (rnd() - 0.5) * 0.2, 0, 7);
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  return colorTexture(c);
}

function treeLine(seed: number, [h, s, l]: [number, number, number], count: number): THREE.Texture {
  const [c, g] = canvas(4096, 512);
  const rnd = random(seed);
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < count; i++) {
      const x = rnd() * 4096;
      const tall = 150 + rnd() * 190 - layer * 45;
      const wide = 50 + rnd() * 62;
      const slim = rnd() < 0.2;
      const light = l + (2 - layer) * 4;
      for (let k = 0; k < 95; k++) {
        const a = rnd() * 6.3;
        const reach = Math.sqrt(rnd());
        const up = Math.sin(a) * reach;
        const px = x + Math.cos(a) * reach * wide * (slim ? 0.42 * (1 - up * 0.7) : 1);
        const py = 512 - tall * 0.62 - up * tall * 0.4;
        // Oben links trifft die Sonne, unten rechts ist es dunkel.
        g.fillStyle = `hsl(${h + (rnd() - 0.5) * 16},${s}%,${light + up * 7 - Math.cos(a) * reach * 5 + (rnd() - 0.5) * 7}%)`;
        for (const ox of [-4096, 0, 4096]) {
          if (px + ox < -40 || px + ox > 4136) continue;
          g.beginPath();
          g.ellipse(px + ox, py, 9 + rnd() * 13, 7 + rnd() * 10, rnd() * 3, 0, 7);
          g.fill();
        }
      }
    }
    g.fillStyle = `hsl(${h},${s}%,${l - 5}%)`;
    g.fillRect(0, 430 + layer * 20, 4096, 90);
  }
  return colorTexture(c);
}
