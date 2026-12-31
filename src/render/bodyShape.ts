import * as THREE from 'three';
import { clamp, lerp } from '../core/math';

/**
 * Karosserie aus Kurvenzügen: Seitenwand (Schweller bis Gürtellinie), Fensterband
 * (Gürtellinie bis Dachkante) und Deckfläche (Haube, Scheiben, Dach, Heck).
 * x zeigt nach vorn, y nach oben, z > 0 ist rechts. Einheit Meter.
 */
export type Profile = [x: number, value: number][];

export interface BodyShape {
  nose: number;
  tail: number;
  sill: number;
  /** Radhalbmesser und Radausschnitt */
  wheel: number;
  arch: number;
  axles: [front: number, rear: number];
  top: Profile;
  shoulder: Profile;
  width: Profile;
  roof: Profile;
  /** Wölbung von Haube und Dach quer zur Fahrtrichtung */
  crown: number;
}

/** Weiche Kurve durch die Stützpunkte, ohne überzuschwingen (monotone kubische Interpolation) */
export function at(profile: Profile, x: number): number {
  const n = profile.length;
  if (x <= profile[0]![0]) return profile[0]![1];
  if (x >= profile[n - 1]![0]) return profile[n - 1]![1];
  let i = 1;
  while (x > profile[i]![0]) i++;
  const slope = (k: number) => (profile[k + 1]![1] - profile[k]![1]) / (profile[k + 1]![0] - profile[k]![0]);
  const tangent = (k: number) => {
    if (k === 0) return slope(0);
    if (k === n - 1) return slope(n - 2);
    const [a, b] = [slope(k - 1), slope(k)];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const [x0, v0] = profile[i - 1]!;
  const [x1, v1] = profile[i]!;
  const h = x1 - x0;
  const t = (x - x0) / h;
  return v0 * (1 + 2 * t) * (1 - t) ** 2 + tangent(i - 1) * h * t * (1 - t) ** 2 + v1 * t * t * (3 - 2 * t) + tangent(i) * h * t * t * (t - 1);
}

export class BodySurface {
  constructor(readonly s: BodyShape) {}

  private bottom(x: number): number {
    const { s } = this;
    for (const axle of s.axles) {
      const d = Math.abs(x - axle);
      if (d < s.arch) return Math.max(s.sill, s.wheel + Math.sqrt(s.arch ** 2 - d * d));
    }
    return s.sill;
  }

  /** Radlauf steht etwas über die Seitenwand vor. */
  private flare(x: number, y: number): number {
    const { s } = this;
    let out = 0;
    for (const axle of s.axles) {
      const d = Math.hypot(x - axle, y - s.wheel) / s.arch;
      out = Math.max(out, Math.exp(-(((d - 1) / 0.17) ** 2)));
    }
    return out * s.arch * 0.075;
  }

  /** Seitenwand, t 0 (unten) bis 1 (Gürtellinie) */
  side(x: number, t: number, sign: number): THREE.Vector3 {
    const { s } = this;
    const [low, high, w] = [this.bottom(x), at(s.shoulder, x), at(s.width, x)];
    const y = lerp(Math.min(low, high - 0.001), high, t);
    // Bauchige Seite mit Lichtkante im oberen Drittel
    const k = clamp((y - s.sill) / (high - s.sill), 0, 1);
    const bulge = 1 - 0.05 * (2 * k - 1.05) ** 2 - 0.014 * Math.exp(-(((k - 0.66) / 0.07) ** 2));
    return new THREE.Vector3(x, y, sign * (w * bulge + this.flare(x, y)));
  }

  /** Fensterband, t 0 (Gürtellinie) bis 1 (Dachkante) */
  band(x: number, t: number, sign: number): THREE.Vector3 {
    const { s } = this;
    const from = this.side(x, 1, 1);
    const y = lerp(from.y, at(s.top, x) - s.crown, t * 0.62 + 0.38 * Math.sin((t * Math.PI) / 2));
    return new THREE.Vector3(x, y, sign * lerp(from.z, at(s.roof, x), t * 0.82 + 0.18 * t * t));
  }

  /** Deckfläche, k -1 (links) bis 1 (rechts) */
  lid(x: number, k: number): THREE.Vector3 {
    const { s } = this;
    return new THREE.Vector3(x, at(s.top, x) - s.crown * Math.abs(k) ** 2.4, k * at(s.roof, x));
  }

  /** Umriss am Bug oder Heck, für den Abschluss nach vorn und hinten */
  outline(x: number): THREE.Vector3[] {
    const steps = [0, 0.25, 0.5, 0.75, 1];
    return [
      ...steps.map((t) => this.side(x, t, -1)),
      ...steps.slice(1).map((t) => this.band(x, t, -1)),
      ...[-0.7, -0.35, 0, 0.35, 0.7].map((k) => this.lid(x, k)),
      ...steps.map((t) => this.band(x, 1 - t, 1)),
      ...steps.slice(1).map((t) => this.side(x, 1 - t, 1)),
    ];
  }
}

type Uv = (p: THREE.Vector3) => [number, number];

/** Fläche aus einer Funktion f(u, v); `lift` hebt sie entlang der Normalen an (Scheiben, Leuchten). */
export function patch(f: (u: number, v: number) => THREE.Vector3, nu: number, nv: number, lift = 0, uv?: Uv): THREE.BufferGeometry {
  const position: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const middle = new THREE.Vector3();
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const p = f(i / nu, j / nv);
    middle.add(p);
    position.push(p.x, p.y, p.z);
    uvs.push(...(uv ? uv(p) : ([i / nu, j / nv] as [number, number])));
    if (i && j) {
      const [a, b, c, d] = [(i - 1) * (nv + 1) + j - 1, (i - 1) * (nv + 1) + j, i * (nv + 1) + j - 1, i * (nv + 1) + j];
      index.push(a, c, b, b, c, d);
    }
  }
  middle.divideScalar((nu + 1) * (nv + 1));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  // Außen ist, wo es von der Wagenmitte weggeht.
  const n = g.getAttribute('normal');
  let outward = 0;
  for (let i = 0; i < n.count; i++) outward += n.getY(i) * middle.y + n.getZ(i) * middle.z * 2;
  if (outward < 0) {
    for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2]!, index[i + 1]!];
    g.setIndex(index);
    g.computeVertexNormals();
  }
  if (lift) {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * lift, p.getY(i) + n.getY(i) * lift, p.getZ(i) + n.getZ(i) * lift);
  }
  return g;
}

/** Stirnfläche über dem Umriss, leicht gewölbt */
export function cap(surface: BodySurface, x: number, bulge: number): THREE.BufferGeometry {
  const rim = surface.outline(x);
  const center = rim.reduce((a, b) => a.add(b), new THREE.Vector3()).divideScalar(rim.length);
  const rings = 4;
  return patchless(rim, center, rings, bulge);
}

function patchless(rim: THREE.Vector3[], center: THREE.Vector3, rings: number, bulge: number): THREE.BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  const n = rim.length;
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    for (const p of rim) {
      const q = p.clone().lerp(center, t);
      position.push(q.x + bulge * Math.sin((t * Math.PI) / 2), q.y, q.z);
    }
    if (r) for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [(r - 1) * n + i, (r - 1) * n + ((i + 1) % n), r * n + i, r * n + ((i + 1) % n)];
      index.push(...(bulge > 0 ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Karosseriehaut ohne Anbauteile */
export function skin(surface: BodySurface, uvSide: (p: THREE.Vector3) => [number, number], uvTop: Uv, segments: number): THREE.BufferGeometry[] {
  const { nose, tail } = surface.s;
  const x = (u: number) => lerp(tail, nose, u);
  return [
    ...[-1, 1].flatMap((sign) => [
      patch((u, v) => surface.side(x(u), v, sign), segments, 10, 0, uvSide),
      patch((u, v) => surface.band(x(u), v, sign), segments, 7, 0, uvSide),
    ]),
    patch((u, v) => surface.lid(x(u), v * 2 - 1), segments, 16, 0, uvTop),
  ];
}

export const glassMaterial = (tint = 0x0b1014): THREE.MeshPhysicalMaterial =>
  new THREE.MeshPhysicalMaterial({ color: tint, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.7, side: THREE.DoubleSide });
