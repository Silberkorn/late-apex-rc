import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec2 } from '../core/math';
import { toScene } from './ground';

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);

/**
 * Sammelt viele kleine Teile und macht daraus je Material ein einziges Mesh. Die Halle hat
 * Hunderte Latten, Balken und Stuhlbeine; einzeln gezeichnet wären sie teurer als alle Dreiecke.
 */
export class Parts {
  private readonly groups = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private readonly tone = new THREE.Color();

  constructor(private readonly shadow = true) {}

  /** Alle Materialien hier brauchen `vertexColors`; `color` tönt das einzelne Teil. */
  add(material: THREE.Material, source: THREE.BufferGeometry, color: THREE.ColorRepresentation = 0xffffff): void {
    const g = source.index ? source.toNonIndexed() : source;
    const { count } = g.getAttribute('position');
    if (!g.hasAttribute('color')) {
      const { r, g: green, b } = this.tone.set(color);
      const values = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) values.set([r, green, b], 3 * i);
      g.setAttribute('color', new THREE.BufferAttribute(values, 3));
    }
    if (!g.hasAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    if (!g.hasAttribute('normal')) g.computeVertexNormals();
    const group = this.groups.get(material);
    if (group) group.push(g);
    else this.groups.set(material, [g]);
  }

  /** Quader mit Mittelpunkt `at` in der Ebene und Unterkante `base`; `turn` dreht gegen den Uhrzeigersinn */
  box(material: THREE.Material, w: number, h: number, d: number, at: Vec2, base: number, color?: THREE.ColorRepresentation, turn = 0): void {
    const p = toScene(at, base + h / 2);
    this.add(material, metricBox(w, h, d).rotateY(turn).translate(p.x, p.y, p.z), color);
  }

  /** Stab zwischen zwei Punkten der Szene */
  rod(material: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, radius: number, color?: THREE.ColorRepresentation, endRadius = radius, sides = 8): void {
    const g = new THREE.CylinderGeometry(endRadius, radius, a.distanceTo(b), sides);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, b.clone().sub(a).normalize()));
    const m = a.clone().add(b).multiplyScalar(0.5);
    this.add(material, g.translate(m.x, m.y, m.z), color);
  }

  /** Kantholz oder Brett zwischen zwei Punkten der Szene, deren Höhe die Unterkante ist */
  timber(material: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, w: number, h: number, color?: THREE.ColorRepresentation, grain = 0): void {
    const along = b.clone().sub(a);
    const g = metricBox(along.length(), h, w, Math.min(w, h) * 0.07);
    const uv = g.getAttribute('uv');
    // Jeder Balken zeigt ein anderes Stück Maserung.
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + grain * 0.37, uv.getY(i) + grain * 0.11);
    along.normalize();
    const side = new THREE.Vector3().crossVectors(along, Y).normalize();
    const up = new THREE.Vector3().crossVectors(side, along);
    const m = new THREE.Matrix4().makeBasis(along, up, side);
    m.setPosition(a.clone().add(b).multiplyScalar(0.5).addScaledVector(up, h / 2));
    this.add(material, g.applyMatrix4(m), color);
  }

  build(): THREE.Group {
    const root = new THREE.Group();
    for (const [material, geometry] of this.groups) {
      const mesh = new THREE.Mesh(mergeGeometries(geometry), material);
      mesh.castShadow = this.shadow && !material.transparent;
      mesh.receiveShadow = true;
      root.add(mesh);
    }
    return root;
  }
}

/** Quader mit Texturkoordinaten in m, u immer längs (x). `bevel` bricht die Längskanten, damit sie Licht fangen. */
export function metricBox(w: number, h: number, d: number, bevel = 0): THREE.BufferGeometry {
  if (!bevel) {
    const g = new THREE.BoxGeometry(w, h, d);
    const [p, n, uv] = [g.getAttribute('position'), g.getAttribute('normal'), g.getAttribute('uv')];
    for (let i = 0; i < uv.count; i++) {
      if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, p.getZ(i), p.getY(i));
      else uv.setXY(i, p.getX(i), Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i));
    }
    return g;
  }
  const [y, z] = [h / 2, d / 2];
  const ring = [[-y, z - bevel], [-y + bevel, z], [y - bevel, z], [y, z - bevel], [y, -z + bevel], [y - bevel, -z], [-y + bevel, -z], [-y, -z + bevel]] as const;
  const position: number[] = [];
  const uv: number[] = [];
  let around = 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const next = around + Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (const [x, c, v] of [[-w / 2, a, around], [w / 2, a, around], [w / 2, b, next], [-w / 2, a, around], [w / 2, b, next], [-w / 2, b, next]] as const) {
      position.push(x, c[0], c[1]);
      uv.push(x, v);
    }
    around = next;
  });
  for (const end of [1, -1]) for (let i = 1; i < ring.length - 1; i++) for (const c of end > 0 ? [ring[0]!, ring[i + 1]!, ring[i]!] : [ring[0]!, ring[i]!, ring[i + 1]!]) {
    position.push((end * w) / 2, c[0], c[1]);
    uv.push(c[1], c[0]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** Richtung in der Szene zu einem Winkel der Simulation */
export const headingVector = (angle: number): THREE.Vector3 => X.clone().applyAxisAngle(Y, angle);
