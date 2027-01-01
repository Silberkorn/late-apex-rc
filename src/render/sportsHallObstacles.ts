import * as THREE from 'three';
import { clamp, dist, lerp, type Vec2 } from '../core/math';
import { BEAMS, BOXES, CONES, DISC, DISCS, hallGround, PIPE, RAMPS, type Ramp } from '../courses/sportsHall';
import { toScene } from './ground';
import { metricBox, type Parts } from './sportsHallParts';
import { materials, pipeTexture } from './sportsHallTextures';
import { random } from './textures';

/**
 * Die Räder rollen auf einem Höhenraster, das Kanten um bis zu 1 cm abflacht. Etwas tiefer
 * gelegt, verschwinden Hilfslinien und Räder dort nicht in der Platte.
 */
const SUNK = 0.004;
const BEAM = 0.1;

/** Neben Rampen steht das Holz auf dem Boden, nur an der Steilwand folgt es der Fläche. */
const beamBase = (p: Vec2): number => (p.x < PIPE.wallX + PIPE.radius ? hallGround(p) : 0);

/** Kanthölzer: Wie in echt stoßen einzelne Stücke aneinander, nie ganz genau in einer Flucht. */
export function beams(parts: Parts): void {
  const { timber, plain } = materials();
  const rnd = random(501);
  const tone = new THREE.Color();
  let count = 0;
  for (const line of BEAMS) for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    const length = dist(a, b);
    if (length < 0.02) continue;
    const [ux, uy] = [(b.x - a.x) / length, (b.y - a.y) / length];
    const pieces = Math.max(1, Math.round(length / 2.1));
    for (let k = 0; k < pieces; k++) {
      count++;
      const shift = pieces > 1 ? (k % 2 ? 1 : -1) * (0.012 + rnd() * 0.018) : 0;
      const skew = (rnd() - 0.5) * 0.016;
      // Verschieden hoch, damit sich überlappende Oberseiten nicht flackernd durchdringen
      const height = BEAM + ((count * 5) % 7) * 0.0012;
      const [from, to] = [(length * k) / pieces - 0.025, (length * (k + 1)) / pieces + 0.025];
      const point = (s: number, t: number): THREE.Vector3 => {
        const side = shift + skew * (t - 0.5) * 2;
        const p = { x: a.x + ux * s - uy * side, y: a.y + uy * s + ux * side };
        return toScene(p, beamBase(p) - 0.002);
      };
      const bent = [0, 0.25, 0.5, 0.75, 1].some((t) => point(lerp(from, to, t), t).y > 0.02);
      const bits = bent ? Math.ceil((to - from) / 0.2) : 1;
      tone.setHSL(0.098 + rnd() * 0.012, 0.2 + rnd() * 0.14, 0.86 + rnd() * 0.1);
      const color = tone.getHex();
      for (let q = 0; q < bits; q++) {
        const [t0, t1] = [q / bits, (q + 1) / bits];
        parts.timber(timber, point(lerp(from, to, t0), t0), point(lerp(from, to, t1), t1), BEAM, height, color, count);
      }
      // Einige Stöße sind mit schwarzem Klebeband gesichert.
      if (!bent && rnd() < 0.2) {
        const s = to - 0.12 - rnd() * 0.1;
        parts.timber(plain, point(s, 1), point(s + 0.06, 1), BEAM + 0.004, height + 0.002, 0x1c1c1d);
      }
    }
  }
}

/** Flache Kuppeln aus Gummi, so geformt wie der Buckel, über den die Räder rollen, Durchmesser 35 cm, manche mit weißem Klebeband umrandet */
export function discs(parts: Parts): THREE.InstancedMesh {
  const { disc, decal } = materials();
  const rnd = random(502);
  const profile = Array.from({ length: 9 }, (_, i) => {
    const r = 1 - i / 8;
    return new THREE.Vector2(Math.max(0.001, DISC.radius * r), DISC.height * (1 - r * r));
  });
  const mesh = new THREE.InstancedMesh(new THREE.LatheGeometry(profile, 28), disc, DISCS.length);
  const tone = new THREE.Color();
  DISCS.forEach((p, i) => {
    mesh.setMatrixAt(i, new THREE.Matrix4().makeRotationY(rnd() * 6).setPosition(toScene(p, hallGround(p) - 0.001)));
    mesh.setColorAt(i, tone.setHSL(0.005 + rnd() * 0.035, 0.75, 0.78 + rnd() * 0.2));
    if (rnd() < 0.35) tapeRing(parts, decal, p, 0.2, rnd);
  });
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Gerissene Klebestreifen rund um einen Gegenstand */
function tapeRing(parts: Parts, material: THREE.Material, p: Vec2, radius: number, rnd: () => number): void {
  const n = 11;
  for (let i = 0; i < n; i++) {
    if (rnd() < 0.2) continue;
    const a = (i / n) * Math.PI * 2 + rnd() * 0.2;
    const at = { x: p.x + Math.cos(a) * radius, y: p.y + Math.sin(a) * radius };
    // Am Fuß einer Rampe klebt nichts, das Band schwebte dort.
    if (Math.abs(hallGround(at) - hallGround(p)) > 0.005) continue;
    const strip = new THREE.PlaneGeometry(0.11 + rnd() * 0.04, 0.035 + rnd() * 0.02).rotateX(-Math.PI / 2).rotateY(a + Math.PI / 2 + (rnd() - 0.5) * 0.5);
    const c = toScene(at, hallGround(at) + 0.0015);
    parts.add(material, strip.translate(c.x, c.y, c.z), 0xdedfdd);
  }
}

/** Rot-weiße Pylonen mit breitem Fuß */
export function cones(parts: Parts): void {
  const { smooth, decal } = materials();
  const rnd = random(503);
  const rings: [number, number, number][] = [
    [0.165, 0, 0xc93a26], [0.16, 0.022, 0xc93a26], [0.105, 0.045, 0xc93a26], [0.088, 0.06, 0xd8402a], [0.071, 0.15, 0xd8402a],
    [0.071, 0.15, 0xe9e6e0], [0.058, 0.215, 0xe9e6e0], [0.058, 0.215, 0xe0432a], [0.046, 0.28, 0xe0432a], [0.046, 0.28, 0xe9e6e0], [0.039, 0.315, 0xe9e6e0], [0.039, 0.315, 0xf04a2c], [0.022, 0.4, 0xf04a2c], [0.001, 0.402, 0xf04a2c],
  ];
  for (const p of CONES) {
    for (let i = 1; i < rings.length; i++) {
      const [[r0, y0], [r1, y1, color]] = [rings[i - 1]!, rings[i]!];
      if (y0 === y1) continue;
      const g = new THREE.LatheGeometry([new THREE.Vector2(r0, y0), new THREE.Vector2(r1, y1)], 22);
      const c = toScene(p, hallGround(p));
      parts.add(smooth, g.translate(c.x, c.y, c.z), color);
    }
    tapeRing(parts, decal, p, 0.18, rnd);
  }
}

export const BOX_HEIGHT = 0.45;

/** Turnkasten aus zwei Rahmen mit gepolstertem Deckel */
export function vaultingBoxes(parts: Parts): void {
  const { timber, smooth, plain } = materials();
  for (const p of BOXES) {
    const [long, deep] = [0.82, 0.5];
    // `heading` ist die lange Seite.
    const across = p.heading + Math.PI / 2;
    for (const base of [0.03, 0.2]) {
      parts.box(timber, deep, 0.162, long, p, base, 0xe3b57c, across);
      // Griffloch auf beiden Breitseiten
      for (const side of [1, -1]) parts.box(plain, 0.006, 0.035, 0.14, { x: p.x + Math.cos(across) * side * (deep / 2), y: p.y + Math.sin(across) * side * (deep / 2) }, base + 0.09, 0x2a1d13, across);
    }
    parts.box(plain, deep - 0.05, 0.05, long - 0.05, p, 0, 0x33261b, across);
    parts.box(smooth, deep + 0.03, 0.07, long + 0.03, p, BOX_HEIGHT - 0.082, 0xc08c5a, across);
    parts.box(smooth, deep - 0.03, 0.013, long - 0.03, p, BOX_HEIGHT - 0.013, 0xc9966a, across);
  }
}

const THICK = 0.022;

/**
 * Längsschnitt einer Rampe, abgetastet aus `hallGround`. So passt die sichtbare Fläche auch dann
 * zum Boden der Autos, wenn sich dort die Ausrundung der Knicke ändert.
 */
class Section {
  /** Beginn und Ende des Anstiegs, der Ebene und des Gefälles in Fahrtrichtung, Mitte der Rampe = 0 */
  readonly foot: number;
  readonly crest: number;
  readonly edge: number;
  readonly end: number;

  constructor(private readonly r: Ramp) {
    this.crest = -r.flat / 2;
    this.edge = r.flat / 2;
    let [foot, end] = [this.crest, this.edge];
    while (this.height(foot) > 0.001) foot -= 0.01;
    while (this.height(end) > 0.001) end += 0.01;
    this.foot = foot;
    this.end = end;
  }

  height(x: number): number {
    const { at, heading } = this.r;
    return hallGround({ x: at.x + Math.cos(heading) * x, y: at.y + Math.sin(heading) * x });
  }

  /** Punkte der Oberfläche von `from` bis `to` */
  points(from: number, to: number): Vec2[] {
    const n = Math.max(1, Math.ceil((to - from) / 0.05));
    return Array.from({ length: n + 1 }, (_, i) => {
      const x = lerp(from, to, i / n);
      return { x, y: this.height(x) - SUNK };
    });
  }

  /** Gebogene Platte von `from` bis `to`; `z` ist die Mitte quer zur Fahrt. */
  sheet(from: number, to: number, width: number, z = 0): THREE.BufferGeometry {
    const line = this.points(from, to);
    const position: number[] = [];
    const normal: number[] = [];
    const uv: number[] = [];
    const quad = (corners: [number, number, number][], normals: [number, number, number][], uvs: [number, number][]) => {
      for (const k of [0, 1, 2, 0, 2, 3]) {
        position.push(...corners[k]!);
        normal.push(...normals[k]!);
        uv.push(...uvs[k]!);
      }
    };
    const up = (i: number): [number, number, number] => {
      const [p, q] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
      const l = dist(p, q);
      return [-(q.y - p.y) / l, (q.x - p.x) / l, 0];
    };
    let s = from;
    for (let i = 1; i < line.length; i++) {
      const [p, q, next] = [line[i - 1]!, line[i]!, s + dist(line[i - 1]!, line[i]!)];
      const [near, far] = [z + width / 2, z - width / 2];
      quad([[p.x, p.y, near], [q.x, q.y, near], [q.x, q.y, far], [p.x, p.y, far]], [up(i - 1), up(i), up(i), up(i - 1)], [[s, near], [next, near], [next, far], [s, far]]);
      quad([[p.x, p.y - THICK, near], [q.x, q.y - THICK, near], [q.x, q.y, near], [p.x, p.y, near]], Array(4).fill([0, 0, 1]), [[s, 0], [next, 0], [next, THICK], [s, THICK]]);
      quad([[q.x, q.y - THICK, far], [p.x, p.y - THICK, far], [p.x, p.y, far], [q.x, q.y, far]], Array(4).fill([0, 0, -1]), [[next, 0], [s, 0], [s, THICK], [next, THICK]]);
      // Unterseite: Schatten entstehen aus den Rückseiten, ohne sie fiele Licht durch die Platte.
      quad([[p.x, p.y - THICK, far], [q.x, q.y - THICK, far], [q.x, q.y - THICK, near], [p.x, p.y - THICK, near]], Array(4).fill([0, -1, 0]), [[s, far], [next, far], [next, near], [s, near]]);
      s = next;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return g;
  }

  /** Aufgeklebter Streifen mit der Mitte `x` */
  tape(x: number, long: number, width: number): THREE.BufferGeometry {
    const [a, b] = [this.height(x - long / 2), this.height(x + long / 2)];
    return new THREE.PlaneGeometry(long, width).rotateX(-Math.PI / 2).rotateZ(Math.atan2(b - a, long)).translate(x, (a + b) / 2 - SUNK + 0.0015, 0);
  }

  /** Senkrechte Wange unter der Platte. Sie beginnt erst, wo die Platte dafür hoch genug ist. */
  flank(from: number, to: number, z: number, thick: number): THREE.BufferGeometry {
    const line = this.points(from, to).filter((p) => p.y > THICK).map((p) => ({ x: p.x, y: p.y - THICK }));
    return upright([{ x: line[0]!.x, y: 0 }, { x: line[line.length - 1]!.x, y: 0 }, ...line.reverse()], z, thick);
  }
}

/** Senkrechte Platte mit dem Umriss `points`, `z` ist ihre Mitte quer dazu. */
function upright(points: Vec2[], z: number, thick: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(points.map((p) => new THREE.Vector2(p.x, p.y)));
  return new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }).translate(0, 0, z - thick / 2);
}

export function ramps(parts: Parts): void {
  const wood = RAMPS.filter((r) => r.kind === 'wood').sort((a, b) => a.at.y - b.at.y);
  RAMPS.forEach((r, i) => (r.kind === 'table' ? slatTable(parts, r) : plateRamp(parts, r, i, r === wood[0])));
}

/** Setzt ein Teil, das für Blick nach +x gebaut ist, an die Stelle der Rampe. */
function onRamp(r: Ramp): (g: THREE.BufferGeometry) => THREE.BufferGeometry {
  const at = toScene(r.at);
  return (g) => g.rotateY(r.heading).translate(at.x, at.y, at.z);
}

/** `matted`: mit Gittermatte, so liegt vorn die größte Rampe. */
function plateRamp(parts: Parts, r: Ramp, index: number, matted: boolean): void {
  const { ply, plain, mesh, timber, decal } = materials();
  const place = onRamp(r);
  const put = (m: THREE.Material, g: THREE.BufferGeometry, color?: number) => parts.add(m, place(g), color);
  const cut = new Section(r);
  const { foot, crest, edge, end } = cut;
  const w = r.width;
  // Die lange schwarze Rampe ist nur an der Anfahrt beklebt, oben liegt helles Holz.
  const patched = r.kind === 'black' && r.flat > 1.5;
  const black = r.kind === 'black' && !patched;
  // Flache Platten sind aus blanker Pappe und Holz.
  const bare = !black && r.height < 0.1;
  if (black) {
    put(ply, cut.sheet(foot, crest, w), 0x232325);
    put(ply, cut.sheet(crest, edge, w), 0x303032);
    put(ply, cut.sheet(edge, end, w), 0x232325);
    put(decal, cut.tape(foot + 0.03, 0.035, w), 0xd9a49c);
    put(decal, cut.tape(end - 0.05, 0.035, w), 0xb03a34);
  } else {
    if (matted) {
      put(ply, cut.sheet(foot, foot + 0.3, w), 0xe6d9a8);
      put(decal, cut.tape(foot + 0.16, 0.26, 0.09), 0x3a3527);
      put(mesh, cut.sheet(foot + 0.3, crest, w));
      put(mesh, cut.sheet(edge, end, w), 0xe2c4a4);
    } else {
      put(ply, cut.sheet(foot, crest, w), bare ? 0xc9a578 : 0x2a2a2c);
      put(ply, cut.sheet(edge, end, w), bare ? 0xc39c6e : 0xb98f62);
      // Ausgebesserte Stellen mit weißem Klebeband
      const rnd = random(510 + index);
      if (!bare) for (let k = 0; k < 16; k++) {
        const patch = cut.tape(lerp(foot, crest, 0.12 + rnd() * 0.76), 0.05 + rnd() * 0.06, 0.03 + rnd() * 0.07);
        put(decal, patch.translate(0, 0, (k < 9 ? (rnd() - 0.5) * 0.3 : rnd() - 0.5) * w * 0.86), 0xc4c7c6);
      }
    }
    // Deckplatte aus zwei Tafeln
    for (const side of [1, -1]) put(ply, cut.sheet(crest, edge, w / 2 - 0.002, (side * w) / 4), matted || bare ? (side > 0 ? 0xcfa468 : 0xd6ad72) : side > 0 ? 0xd9cdbc : 0xd2c5b2);
    if (!bare) put(decal, cut.tape(crest + 0.03, 0.05, w), 0x1d1c1b);
  }

  // Unterbau: vorn geschlossene Keile, dahinter offen und dunkel; flache Platten liegen auf.
  if (bare) return;
  const under = r.height - THICK - SUNK;
  for (const side of [1, -1]) {
    put(ply, cut.flank(foot, crest, side * (w / 2 - 0.012), 0.02), black ? 0xc79a60 : 0xc4965e);
    put(plain, cut.flank(crest, end, side * (w / 2 - 0.13), 0.01), 0x0d0d0f);
    for (const x of [crest + 0.02, 0, edge - 0.02]) {
      const tall = cut.height(x) - THICK - SUNK;
      put(plain, metricBox(0.035, tall, 0.035).translate(x, tall / 2, side * (w / 2 - 0.03)), 0x2b2723);
    }
    put(timber, metricBox(r.flat * 0.7, 0.03, 0.03).translate(0, under - 0.02, side * (w / 2 - 0.02)), 0x2b2723);
  }
}

/** Niedriger Tisch aus Latten quer zur Fahrt, unten mit dunkler Anfahrkante */
function slatTable(parts: Parts, r: Ramp): void {
  const { timber, ply, plain } = materials();
  const place = onRamp(r);
  const rnd = random(520);
  const cut = new Section(r);
  const start = cut.foot + 0.22;
  parts.add(ply, place(cut.sheet(cut.foot, start, r.width)), 0x5a3f30);
  const n = Math.round((cut.end - start) / 0.085);
  const tone = new THREE.Color();
  for (let k = 0; k < n; k++) for (const side of [1, -1]) {
    const slat = cut.sheet(lerp(start, cut.end, k / n) + 0.002, lerp(start, cut.end, (k + 1) / n) - 0.002, r.width / 2 - 0.002, (side * r.width) / 4);
    // Die Maserung läuft längs der Latte, also quer zur Fahrt.
    const uv = slat.getAttribute('uv');
    const shift = rnd() * 2;
    for (let q = 0; q < uv.count; q++) uv.setXY(q, uv.getY(q) + shift, uv.getX(q) + shift);
    tone.setHSL(0.095, 0.4 + rnd() * 0.12, 0.76 + rnd() * 0.12);
    parts.add(timber, place(slat), tone.getHex());
  }
  for (const side of [1, -1]) parts.add(plain, place(cut.flank(cut.foot, cut.end, side * (r.width / 2 - 0.03), 0.02)), 0x4a3526);
}

let pipeSkin: THREE.MeshStandardMaterial | undefined;

/** Steilwand: Lattenfläche nach denselben Maßen wie `hallGround`, Seitenwangen, Trennflosse, Gurte */
export function quarterPipe(parts: Parts): THREE.Mesh {
  const { ply, plain, steel } = materials();
  const { wallX, from, to, radius: R, height: H, divider } = PIPE;
  const top = Math.acos(clamp((R - H) / R, -1, 1));
  /** Punkt der Fläche beim Winkel `a`: Abstand von der Wand und Höhe */
  const curve = (a: number): Vec2 => ({ x: R - R * Math.sin(a), y: R - R * Math.cos(a) });
  const ledge = curve(top).x;
  const length = R * top + ledge;
  const rows = 40;
  const line = [...Array.from({ length: rows + 1 }, (_, i) => ({ ...curve((top * i) / rows), v: (R * top * i) / rows / length, a: (top * i) / rows })), { x: 0, y: H, v: 1, a: 0 }];

  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  line.forEach((p, i) => {
    for (const [u, y] of [[0, from], [1, to]] as const) {
      position.push(wallX + p.x, p.y + 0.0015, -y);
      normal.push(Math.sin(p.a), Math.cos(p.a), 0);
      uv.push(u, p.v);
    }
    if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  if (!pipeSkin) {
    const map = pipeTexture(to - from, length, (divider - from) / (to - from));
    pipeSkin = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.8, roughness: 0.6 });
    pipeSkin.userData.shared = true;
  }
  const skin = new THREE.Mesh(g, pipeSkin);
  skin.castShadow = skin.receiveShadow = true;

  const cheek = [{ x: 0, y: 0 }, ...line.map((p) => ({ x: p.x, y: Math.max(0, p.y - 0.004) }))];
  for (const y of [from - 0.02, to + 0.02]) parts.add(ply, upright(cheek, 0, 0.04).translate(wallX, 0, -y), 0xc99d63);

  // Dunkle Kappe über dem Trennbalken. Sie endet mit der festen Bande, sonst führen Autos sichtbar hindurch.
  const tip = Math.min(...BEAMS.flat().filter((p) => Math.abs(p.y - divider) < 0.3).map((p) => p.x - wallX), R);
  const reach = Math.min(Math.asin(clamp((R - tip) / R, 0, 1)) + 0.05, top * 0.62);
  const arc = Array.from({ length: 9 }, (_, i) => curve((reach * i) / 8));
  const over = (p: Vec2, i: number) => new THREE.Vector2(p.x, p.y + 0.118 + 0.05 * Math.sin((i / 8) * Math.PI));
  const cap = new THREE.Shape([new THREE.Vector2(R + 0.12, 0), new THREE.Vector2(R + 0.12, 0.114), ...arc.map(over), ...arc.reverse().map((p) => new THREE.Vector2(p.x, p.y - 0.01))]);
  parts.add(ply, new THREE.ExtrudeGeometry(cap, { depth: 0.13, bevelEnabled: false }).translate(wallX, 0, -divider - 0.065), 0x4a3024);

  // Zurrgurte halten die Wand an der Halle fest.
  for (const h of [H * 0.62, H * 0.3]) {
    const [hook, wall] = [toScene({ x: wallX + 0.28, y: from - 0.04 }, h), toScene({ x: wallX + 0.03, y: from - 0.95 }, h + 0.03)];
    parts.timber(plain, hook, wall, 0.008, 0.045, 0x1c4f9c);
    parts.rod(steel, wall, wall.clone().add(new THREE.Vector3(-0.03, 0.02, 0.09)), 0.014, 0x9aa0a4);
  }
  return skin;
}
