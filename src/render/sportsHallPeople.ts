import * as THREE from 'three';
import type { Vec2 } from '../core/math';
import { toScene } from './ground';
import type { Parts } from './sportsHallParts';
import { materials } from './sportsHallTextures';

export type Pose = 'stand' | 'wait' | 'sit' | 'kneel';

export interface Person extends Vec2 {
  /** Blickrichtung wie in der Simulation */
  heading: number;
  pose: Pose;
  /** Größe gegenüber einem Erwachsenen */
  size?: number;
  /** Höhe, auf der die Füße stehen */
  base?: number;
  shirt: number;
  trousers: number;
  hair: number;
  cap?: boolean;
}

type P = [number, number, number];
/** Gelenke in m, Blick nach +x, z zur Seite; Hüfte und Schulter sind die Körpermitte. */
interface Joints {
  hip: P;
  chest: P;
  head: P;
  /** Je Seite: Knie, Fuß, Ellbogen, Hand */
  sides: [P, P, P, P][];
}

const POSES: Record<Pose, Joints> = {
  stand: { hip: [0, 0.92, 0], chest: [0, 1.36, 0], head: [0.02, 1.64, 0], sides: [[[0.02, 0.5, 0.1], [0, 0.05, 0.12], [-0.05, 1.12, 0.27], [0.06, 0.88, 0.25]], [[0.05, 0.5, -0.1], [0.05, 0.05, -0.13], [-0.03, 1.12, -0.27], [0.1, 0.89, -0.24]]] },
  // Arme verschränkt
  wait: { hip: [0, 0.92, 0], chest: [-0.02, 1.36, 0], head: [0.03, 1.64, 0], sides: [[[0.03, 0.5, 0.12], [0.02, 0.05, 0.16], [0.08, 1.13, 0.26], [0.22, 1.2, -0.04]], [[0.02, 0.5, -0.1], [-0.02, 0.05, -0.12], [0.08, 1.11, -0.26], [0.23, 1.15, 0.05]]] },
  sit: { hip: [0, 0.55, 0], chest: [0.13, 0.97, 0], head: [0.24, 1.23, 0], sides: [[[0.42, 0.52, 0.14], [0.43, 0.05, 0.16], [0.26, 0.74, 0.27], [0.5, 0.62, 0.04]], [[0.43, 0.52, -0.13], [0.52, 0.05, -0.15], [0.27, 0.74, -0.26], [0.51, 0.64, -0.03]]] },
  kneel: { hip: [-0.02, 0.47, 0], chest: [0.16, 0.88, 0], head: [0.27, 1.14, 0], sides: [[[0.36, 0.48, 0.13], [0.34, 0.05, 0.15], [0.34, 0.68, 0.25], [0.5, 0.52, 0.12]], [[0.14, 0.08, -0.12], [-0.32, 0.07, -0.13], [0.33, 0.62, -0.25], [0.45, 0.36, -0.2]]] },
};

const SKIN = 0xd9a888;
const SHOES = 0x24252a;

/** Einfache Figur ohne Gesicht */
export function person(parts: Parts, o: Person): void {
  const { plain } = materials();
  const size = o.size ?? 1;
  const at = toScene(o, o.base ?? 0);
  // Kinder haben im Verhältnis größere Köpfe.
  const headSize = size < 0.85 ? 1.2 : 1;
  const turned = new THREE.Matrix4().makeRotationY(o.heading).scale(new THREE.Vector3(size, size, size)).setPosition(at);
  const v = (p: P) => new THREE.Vector3(...p);
  const put = (g: THREE.BufferGeometry, color: number) => parts.add(plain, g.applyMatrix4(turned), color);
  const ball = (p: P, r: P, color: number) => put(new THREE.SphereGeometry(1, 9, 6).scale(...r).translate(...p), color);
  /** Glied mit runden Enden, damit Knie und Ellbogen nicht klaffen */
  const limb = (a: P, b: P, from: number, to: number, color: number) => {
    const [p, q] = [v(a), v(b)];
    const g = new THREE.CylinderGeometry(to, from, p.distanceTo(q), 9, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()));
    put(g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2), color);
    ball(a, [from, from, from], color);
    ball(b, [to, to, to], color);
  };
  const { hip, chest, head, sides } = POSES[o.pose];
  const lean = Math.atan2(chest[0] - hip[0], chest[1] - hip[1]);
  const torso = new THREE.CapsuleGeometry(0.145, 0.38, 4, 12).scale(0.8, 1, 1.28).rotateZ(-lean);
  put(torso.translate((hip[0] + chest[0]) / 2, (hip[1] + chest[1]) / 2 + 0.02, 0), o.shirt);
  ball([hip[0], hip[1] - 0.02, 0], [0.135, 0.12, 0.175], o.trousers);
  limb([chest[0] * 0.8, chest[1] + 0.05, 0], [head[0] * 0.95, head[1] - 0.06, 0], 0.055, 0.05, SKIN);
  for (const [i, [knee, foot, elbow, hand]] of sides.entries()) {
    const side = i ? -1 : 1;
    limb([hip[0], hip[1] - 0.02, side * 0.09], knee, 0.088, 0.062, o.trousers);
    limb(knee, [foot[0], foot[1] + 0.05, foot[2]], 0.062, 0.045, o.trousers);
    ball([foot[0] + 0.06, foot[1], foot[2]], [0.135, 0.05, 0.05], SHOES);
    limb([chest[0], chest[1] + 0.04, side * 0.17], elbow, 0.06, 0.048, o.shirt);
    limb(elbow, hand, 0.046, 0.033, o.shirt);
    ball(hand, [0.045, 0.042, 0.036], SKIN);
  }
  const r = 0.105 * headSize;
  ball(head, [r, r * 1.2, r * 0.9], SKIN);
  const hair = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(r * 1.09, r * 1.26, r * 1.02).rotateZ(o.cap ? 0.05 : 0.42);
  put(hair.translate(head[0], head[1] + 0.012, 0), o.hair);
  if (o.cap) put(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 12).scale(1.2, 1, 1).translate(head[0] + 0.1, head[1] + 0.035, 0), o.hair);
}
