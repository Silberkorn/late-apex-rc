import * as THREE from 'three';
import type { Vec2 } from '../core/math';
import type { Path } from '../core/path';
import { photo } from './photos';
import { clayTexture, wornPaint } from './textures';

/** Umrechnung Simulation (x, y) nach Szene (x, Höhe, -y). */
export const toScene = (p: Vec2, height = 0): THREE.Vector3 => new THREE.Vector3(p.x, height, -p.y);

/** Fest oder abhängig vom Punkt und der Wegposition, für Strecken im Gelände */
export type Height = number | ((p: Vec2, s: number) => number);
const heightAt = (h: Height, p: Vec2, s: number): number => (typeof h === 'number' ? h : h(p, s));

export interface RibbonOptions {
  height: Height;
  /** Farbe je Wegposition; ohne Angabe gilt die Materialfarbe */
  color?: (s: number) => THREE.Color;
  from?: number;
  to?: number;
  step?: number;
}

/** Flaches Band entlang eines Weges zwischen zwei seitlichen Abständen (positiv = links). */
export function ribbon(path: Path, left: number, right: number, material: THREE.Material, o: RibbonOptions): THREE.Mesh {
  const from = o.from ?? 0;
  const length = (o.to ?? path.length) - from;
  const n = Math.max(2, Math.ceil(length / (o.step ?? 0.1)));
  const position: number[] = [];
  const uv: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  // Jedes Teilstück hat eigene Ecken, damit Farben hart aneinanderstoßen statt zu verlaufen.
  for (let i = 0; i < n; i++) {
    const c = o.color?.(path.wrapS(from + (length * (i + 0.5)) / n));
    for (const s of [from + (length * i) / n, from + (length * (i + 1)) / n]) {
      for (const offset of [left, right]) {
        const p = path.offsetPoint(s, offset);
        position.push(p.x, heightAt(o.height, p, path.wrapS(s)), -p.y);
        uv.push(p.x, p.y);
        if (c) color.push(c.r, c.g, c.b);
      }
    }
    const k = 4 * i;
    index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (o.color) g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  return mesh;
}

/** Verdeckt Wiederholungen: Zwei verdrehte Lagen derselben Textur wechseln sich fleckig ab. */
const VARIED = /* glsl */ `
float patchNoise( vec2 p ) {
  vec2 i = floor( p ), f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  vec4 h = fract( sin( vec4( dot( i, vec2( 12.99, 78.23 ) ), dot( i + vec2( 1, 0 ), vec2( 12.99, 78.23 ) ), dot( i + vec2( 0, 1 ), vec2( 12.99, 78.23 ) ), dot( i + 1.0, vec2( 12.99, 78.23 ) ) ) ) * 43758.55 );
  return mix( mix( h.x, h.y, f.x ), mix( h.z, h.w, f.x ), f.y );
}
vec4 varied( sampler2D t, vec2 uv ) {
  float k = smoothstep( 0.4, 0.6, patchNoise( uv * 0.43 ) * 0.7 + patchNoise( uv * 1.7 ) * 0.3 );
  vec2 other = mat2( 0.7986, -0.6018, 0.6018, 0.7986 ) * uv * 0.87 + vec2( 0.37, 0.71 );
  return mix( texture2D( t, uv ), texture2D( t, other ), k );
}
`;

interface SurfaceOptions {
  /** Kantenlänge der Fotokachel in m */
  size: number;
  /** Aufhellung oder Tönung des Fotos */
  tint: [number, number, number];
  bump: number;
  /** Stärke großflächiger Helligkeitsunterschiede */
  patches: number;
  /** Farbstich des Fotos: 1 behält ihn, 0 macht grau */
  chroma?: number;
  /** Eckenfarben mischen Ton (rgb) und Deckkraft (a) ein, für weiche Ränder */
  blend?: boolean;
  /** Selbst gezeichnete Kachel statt eines Fotos; helle Stellen gelten dann als erhaben. */
  drawn?: () => THREE.Texture;
}

/** Fotografierter Boden. Texturkoordinaten sind überall Meter in der Ebene, siehe `ribbon` und `slab`. */
function surface(name: string, o: SurfaceOptions): () => THREE.MeshStandardMaterial {
  let material: THREE.MeshStandardMaterial | undefined;
  return () => {
    if (material) return material;
    const [map, normalMap, roughnessMap] = (o.drawn ? [o.drawn()] : ['color', 'normal', 'rough'].map((k) => photo(`${name}-${k}`))).map((t) => {
      t.repeat.setScalar(1 / o.size);
      return t;
    });
    material = new THREE.MeshStandardMaterial({
      map: map!, normalMap: normalMap ?? null, roughnessMap: roughnessMap ?? null, ...(o.drawn && { bumpMap: map!, bumpScale: o.bump }), normalScale: new THREE.Vector2(o.bump, o.bump),
      color: new THREE.Color().setRGB(...o.tint), side: THREE.DoubleSide, envMapIntensity: 0.8,
      ...(o.blend && { vertexColors: true, transparent: true, depthWrite: false }),
    });
    material.userData.shared = true;
    material.onBeforeCompile = (s) => {
      const use = (chunk: 'map_fragment' | 'normal_fragment_maps' | 'roughnessmap_fragment', from: string, extra = '') => {
        s.fragmentShader = s.fragmentShader.replace(`#include <${chunk}>`, THREE.ShaderChunk[chunk].replaceAll(`texture2D( ${from}`, `varied( ${from}`) + `\n${extra}\n`);
      };
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${VARIED}`);
      use('map_fragment', 'map', `diffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.3333 ) ) ), diffuseColor.rgb, ${(o.chroma ?? 1).toFixed(3)} );
diffuseColor.rgb *= 1.0 + ${o.patches.toFixed(3)} * ( patchNoise( vMapUv * 0.21 ) + patchNoise( vMapUv * 0.67 ) - 1.0 );`);
      s.fragmentShader = s.fragmentShader.replace('#include <bumpmap_pars_fragment>', THREE.ShaderChunk.bumpmap_pars_fragment.replaceAll('texture2D( bumpMap', 'varied( bumpMap'));
      use('normal_fragment_maps', 'normalMap');
      use('roughnessmap_fragment', 'roughnessMap');
    };
    material.customProgramCacheKey = () => `boden-${name}-${JSON.stringify(o)}`;
    return material;
  };
}

export const trackAsphalt = surface('track', { size: 2, tint: [3.7, 3.75, 3.8], bump: 1.1, patches: 0.22, chroma: 0.15 });
export const lotAsphalt = surface('lot', { size: 3, tint: [0.92, 0.92, 0.95], bump: 1.2, patches: 0.3 });
/** Festgefahrener, trockener Lehm */
export const clay = surface('lehm', { size: 3, tint: [0.94, 1, 1.12], bump: 2.2, patches: 0.34, blend: true, drawn: clayTexture });
export const gravel = surface('lot', { size: 2.6, tint: [1.7, 1.65, 1.6], bump: 1.6, patches: 0.3 });
export const grass = surface('grass', { size: 2.51, tint: [0.62, 1.02, 0.45], bump: 1.4, patches: 0.35 });

/** Waagerechte Fläche mit Texturkoordinaten in Metern */
export function slab(width: number, depth: number, center: Vec2, height: number, material: THREE.Material): THREE.Mesh {
  const mesh = plane(width, depth, center, height, material);
  const position = mesh.geometry.getAttribute('position');
  const uv = mesh.geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) + center.x, position.getY(i) + center.y);
  return mesh;
}

/** Fahrbahnmarkierung: nimmt Licht und Schatten an und ist leicht abgefahren. */
export const roadPaint = (color: number | null, wear = true): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({
    color: color ?? 0xffffff, vertexColors: color === null, roughness: 0.72, side: THREE.DoubleSide, envMapIntensity: 0.6,
    ...(wear && { alphaMap: wornPaint(), transparent: true, depthWrite: false }),
  });

/** Leuchtende Hilfslinien: bewusst ohne Schatten und Tonwertanpassung, damit sie immer gleich aussehen. */
export const paint = (color: number, opacity = 1): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: opacity < 1, opacity, side: THREE.DoubleSide, depthWrite: opacity === 1 });

export const paintByVertex = (opacity = 1): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: opacity < 1, opacity, side: THREE.DoubleSide, depthWrite: opacity === 1 });

/** Dunkler Streifen mit weichem Rand: Reifengummi auf der Ideallinie, Bremsspuren. */
export function softStripe(path: Path, halfWidth: number, strength: (s: number) => number, height: Height, center = 0, tone: [number, number, number] = [0.03, 0.03, 0.033]): THREE.Mesh {
  const n = Math.ceil(path.length / (typeof height === 'number' ? 0.25 : 0.1));
  const position: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const across = [-1, -0.45, 0.45, 1];
  for (let i = 0; i <= n; i++) {
    const s = (path.length * i) / n;
    const alpha = strength(path.wrapS(s));
    for (const a of across) {
      const p = path.offsetPoint(s, center + a * halfWidth);
      position.push(p.x, heightAt(height, p, path.wrapS(s)), -p.y);
      color.push(...tone, Math.abs(a) === 1 ? 0 : alpha);
    }
    if (i < n) for (let k = 0; k < 3; k++) {
      const q = i * 4 + k;
      index.push(q, q + 4, q + 1, q + 1, q + 4, q + 5);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 4));
  g.setIndex(index);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
}

export function plane(width: number, depth: number, center: Vec2, height: number, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.copy(toScene(center, height));
  mesh.receiveShadow = true;
  return mesh;
}

export function dispose(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o instanceof THREE.InstancedMesh) o.dispose();
    o.geometry.dispose();
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      // Gemeinsam genutztes bleibt im Grafikspeicher, sonst ruckelt jeder Neustart.
      if (m.userData.shared) continue;
      if ('map' in m && m.map instanceof THREE.Texture && !m.map.userData.shared) m.map.dispose();
      m.dispose();
    }
  });
}
