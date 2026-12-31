import * as THREE from 'three';
import { lerp, type Vec2 } from '../core/math';
import { BodySurface, cap, glassMaterial, patch, skin, type BodyShape, type Profile } from './bodyShape';
import { toScene } from './ground';
import { labelTexture, softSpot } from './textures';
import { buildWheel } from './wheel';

export type StreetCarKind = 'hatch' | 'estate' | 'sedan' | 'suv';

interface Cabin {
  windshield: [number, number];
  rear: [number, number];
  /** Seitenfenster: [unten hinten, unten vorn, oben hinten, oben vorn] */
  windows: [number, number, number, number][];
}

const HATCH: BodyShape = {
  nose: 2.05, tail: -2.03, sill: 0.2, wheel: 0.32, arch: 0.375, axles: [1.27, -1.3], crown: 0.035,
  top: [[-2.03, 0.98], [-1.97, 1.08], [-1.72, 1.36], [-1.2, 1.45], [-0.4, 1.49], [0.15, 1.45], [0.5, 1.34], [1.18, 0.98], [1.55, 0.92], [1.88, 0.8], [2.05, 0.64]],
  shoulder: [[-2.03, 0.93], [-1.7, 0.99], [-0.8, 0.965], [0.4, 0.92], [1.15, 0.88], [1.6, 0.83], [1.9, 0.72], [2.05, 0.58]],
  width: [[-2.03, 0.76], [-1.85, 0.86], [-1.3, 0.895], [0, 0.875], [1.27, 0.885], [1.7, 0.85], [1.93, 0.75], [2.05, 0.6]],
  roof: [[-2.03, 0.7], [-1.72, 0.63], [-1.2, 0.6], [0.15, 0.6], [0.5, 0.63], [1.18, 0.77], [1.6, 0.78], [1.9, 0.68], [2.05, 0.52]],
};
const HATCH_CABIN: Cabin = { windshield: [1.14, 0.47], rear: [-1.98, -1.7], windows: [[-0.2, 0.93, -0.2, 0.45], [-1.12, -0.28, -1.05, -0.28], [-1.66, -1.2, -1.45, -1.13]] };

const stretch = (p: Profile, x: (x: number) => number, y = 1): Profile => p.map(([a, v]) => [x(a), v * y]);

function shapeOf(kind: StreetCarKind): [BodyShape, Cabin] {
  if (kind === 'hatch') return [HATCH, HATCH_CABIN];
  if (kind === 'sedan') {
    return [
      {
        ...HATCH, nose: 2.25, tail: -2.35, axles: [1.42, -1.4],
        top: [[-2.35, 0.9], [-2.28, 1.02], [-1.85, 1.07], [-1.6, 1.1], [-0.95, 1.4], [-0.3, 1.45], [0.2, 1.42], [0.6, 1.3], [1.28, 0.97], [1.7, 0.91], [2.08, 0.78], [2.25, 0.62]],
        shoulder: [[-2.35, 0.84], [-2.1, 0.96], [-1, 0.95], [0.4, 0.91], [1.3, 0.87], [1.8, 0.81], [2.1, 0.7], [2.25, 0.56]],
        width: [[-2.35, 0.76], [-2.1, 0.86], [-1.4, 0.905], [0, 0.885], [1.42, 0.895], [1.9, 0.85], [2.13, 0.75], [2.25, 0.6]],
        roof: [[-2.35, 0.68], [-1.9, 0.78], [-1.6, 0.75], [-0.95, 0.61], [0.2, 0.6], [0.6, 0.63], [1.28, 0.77], [1.75, 0.79], [2.1, 0.68], [2.25, 0.52]],
      },
      { windshield: [1.23, 0.56], rear: [-1.53, -1], windows: [[-0.12, 1.02, -0.12, 0.53], [-1.05, -0.2, -0.9, -0.2]] },
    ];
  }
  // Kombi und SUV: Kompaktwagen mit längerem Heck beziehungsweise höherem Aufbau
  const long = kind === 'estate' ? 1.17 : 1.09;
  const tall = kind === 'suv' ? 1.13 : 1;
  const x = (a: number) => (a < -0.2 ? -0.2 + (a + 0.2) * long : a * (kind === 'suv' ? 1.06 : 1.05));
  const move = (w: [number, number]): [number, number] => [x(w[0]), x(w[1])];
  const suv = kind === 'suv';
  return [
    {
      nose: x(HATCH.nose), tail: x(HATCH.tail), sill: suv ? 0.27 : 0.2, wheel: suv ? 0.365 : 0.325, arch: suv ? 0.43 : 0.38,
      axles: [x(1.27), x(-1.3) + (suv ? 0 : 0.12)], crown: 0.035,
      top: stretch(HATCH.top, x, tall), shoulder: stretch(HATCH.shoulder, x, tall * (suv ? 1.03 : 1)), width: stretch(HATCH.width, x, suv ? 1.045 : 1), roof: stretch(HATCH.roof, x, suv ? 1.08 : 1),
    },
    { windshield: move(HATCH_CABIN.windshield), rear: move(HATCH_CABIN.rear), windows: HATCH_CABIN.windows.map((w) => w.map(x) as [number, number, number, number]) },
  ];
}

/** Parkendes Auto in Originalgröße. Zeigt nebenbei, wie klein das RC-Auto ist. */
export function parkedCar(p: Vec2, heading: number, color: number, kind: StreetCarKind, plate: string): THREE.Group {
  const [shape, cabin] = shapeOf(kind);
  const surface = new BodySurface(shape);
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.36, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.15, side: THREE.DoubleSide });
  const trim = new THREE.MeshStandardMaterial({ color: 0x17191b, roughness: 0.72, side: THREE.DoubleSide });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd4d8dc, roughness: 0.18, metalness: 1 });
  const glass = glassMaterial(0x0d1418);
  const lamp = new THREE.MeshPhysicalMaterial({ color: 0xe8eef4, roughness: 0.06, clearcoat: 1, metalness: 0.35, side: THREE.DoubleSide });
  const lens = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, clearcoat: 1, emissive: 0xdfe8f2, emissiveIntensity: 0.35 });
  const red = new THREE.MeshPhysicalMaterial({ color: 0x9c0f10, roughness: 0.1, clearcoat: 1, side: THREE.DoubleSide });
  const add = (geometry: THREE.BufferGeometry, m: THREE.Material) => {
    const mesh = new THREE.Mesh(geometry, m);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };
  const box = (size: [number, number, number], x: number, y: number, z: number, m: THREE.Material) => {
    const mesh = add(new THREE.BoxGeometry(...size), m);
    mesh.position.set(x, y, z);
    return mesh;
  };
  const none = (): [number, number] => [0, 0];
  for (const s of skin(surface, none, none, 90)) add(s, paint);
  const { nose, tail, sill } = shape;
  add(cap(surface, nose, 0.05), paint);
  add(cap(surface, tail, -0.05), paint);
  const lid = (x0: number, x1: number, k: number) => add(patch((u, v) => surface.lid(lerp(x0, x1, u), lerp(-k, k, v)), 12, 12, 0.006), glass);
  lid(cabin.windshield[1], cabin.windshield[0], 0.92);
  lid(cabin.rear[0], cabin.rear[1], 0.88);
  const doors = [cabin.windows[0]![1] + 0.12, cabin.windows[0]![0] - 0.04, cabin.windows[1]![0] - 0.02];
  for (const sign of [-1, 1]) {
    for (const [lowBack, lowFront, highBack, highFront] of cabin.windows)
      add(patch((u, v) => surface.band(lerp(lerp(lowBack, lowFront, u), lerp(highBack, highFront, u), v), lerp(0.09, 0.9, v), sign), 10, 7, 0.006), glass);
    const side = (x0: number, x1: number, t0: number, t1: number, m: THREE.Material, lift = 0.006, n = 12) =>
      add(patch((u, v) => surface.side(lerp(x0, x1, u), lerp(t0, t1, v), sign), n, 5, lift), m);
    // Türfugen, Griffe, Schweller, Leuchten
    for (const x of doors) side(x, x + 0.009, 0.08, 1, trim, 0.002, 1);
    for (const x of doors.slice(1)) side(x + 0.1, x + 0.27, 0.8, 0.835, chrome, 0.022, 3);
    side(shape.axles[1] + shape.arch, shape.axles[0] - shape.arch, 0, 0.13, trim, 0.012, 20);
    side(nose - 0.4, nose - 0.05, 0.72, 0.97, lamp, 0.01);
    side(tail + 0.03, tail + 0.24, 0.7, 0.98, red, 0.01);
    const mirror = add(new THREE.SphereGeometry(0.11, 16, 12), paint);
    mirror.scale.set(0.62, 0.68, 1);
    const at = surface.side(cabin.windows[0]![1] - 0.06, 1, sign);
    mirror.position.set(at.x, at.y + 0.06, at.z + sign * 0.1);
    // Leuchten und Nebelschlussleuchte an Bug und Heck
    box([0.03, 0.15, 0.24], tail - 0.022, shape.shoulder[0]![1] - 0.13, sign * 0.52, red);
    const face = shape.shoulder.at(-1)![1] - 0.035;
    box([0.06, 0.17, 0.34], nose + 0.012, face, sign * 0.4, trim);
    box([0.03, 0.11, 0.15], nose + 0.035, face, sign * 0.47, lens);
    box([0.03, 0.09, 0.09], nose + 0.035, face, sign * 0.32, lens);
    box([0.04, 0.07, 0.16], nose + 0.03, sill + 0.11, sign * 0.46, trim);
  }
  const grille = shape.shoulder.at(-1)![1] - 0.05;
  box([0.05, 0.15, 0.5], nose + 0.032, grille, 0, trim);
  for (const y of [-0.045, 0, 0.045]) box([0.02, 0.012, 0.46], nose + 0.056, grille + y, 0, chrome);
  box([0.05, 0.1, 0.8], nose + 0.032, sill + 0.09, 0, trim);
  box([0.07, 0.2, 1.32], tail - 0.03, sill + 0.16, 0, trim);
  box([nose - tail - 0.5, 0.12, 1.4], (nose + tail) / 2, sill + 0.03, 0, trim);
  const number = new THREE.MeshStandardMaterial({ map: labelTexture(plate, '#f4f4f0', '#15181c', 256, 56), roughness: 0.5 });
  box([0.012, 0.11, 0.5], tail - 0.064, 0.62, 0, number);
  box([0.012, 0.11, 0.5], nose + 0.066, grille - 0.14, 0, number);
  if (kind === 'estate' || kind === 'suv') for (const z of [-0.56, 0.56]) box([1.9, 0.03, 0.035], -0.55, shape.top[4]![1] + 0.015, z, chrome);
  const antenna = box([0.16, 0.05, 0.03], -1.15, shape.top[3]![1] + 0.015, 0, trim);
  antenna.rotation.z = -0.2;

  const wheel = buildWheel({ radius: shape.wheel, width: 0.21, rim: 0.68, spokes: kind === 'suv' ? 6 : 5, double: kind !== 'hatch', color: 0xb9bdc2, metal: true, slick: false });
  for (const x of shape.axles) for (const sign of [-1, 1]) {
    const w = wheel.clone();
    if (sign < 0) w.rotation.y = Math.PI;
    w.rotation.z = x;
    w.position.set(x, shape.wheel, sign * 0.77 * (kind === 'suv' ? 1.05 : 1));
    g.add(w);
  }
  const shade = new THREE.Mesh(
    new THREE.PlaneGeometry((nose - tail) * 1.16, 2.35),
    new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: softSpot(), transparent: true, opacity: 0.9, depthWrite: false }),
  );
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = 0.007;
  g.add(shade);
  g.position.copy(toScene(p));
  g.rotation.y = heading;
  return g;
}
