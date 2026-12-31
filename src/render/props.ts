import * as THREE from 'three';
import type { Vec2 } from '../core/math';
import type { Cone } from '../session/cones';
import { toScene } from './ground';

const CONE_HEIGHT = 0.32;

/** Pylonen; Lage kommt bei jedem Bild aus der Simulation. */
export class ConeModels {
  readonly root = new THREE.Group();
  private readonly items: THREE.Group[];

  constructor(private readonly cones: Cone[]) {
    const orange = new THREE.MeshStandardMaterial({ color: 0xff4d0a, roughness: 0.48, side: THREE.DoubleSide });
    const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, emissive: 0xffffff, emissiveIntensity: 0.12 });
    const black = new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.85 });
    const radius = (y: number) => THREE.MathUtils.lerp(0.078, 0.02, (y - 0.03) / (CONE_HEIGHT - 0.03));
    const turned = (points: [number, number][]) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 32);
    const body = turned([[0.094, 0.018], [0.09, 0.026], [0.08, 0.03], [radius(0.05), 0.05], [radius(0.3), 0.3], [0.019, CONE_HEIGHT - 0.004], [0.015, CONE_HEIGHT], [0.011, CONE_HEIGHT - 0.003], [0.011, CONE_HEIGHT - 0.03]]);
    const band = (from: number, to: number) => turned([[radius(from) + 0.0012, from], [radius(to) + 0.0012, to]]);
    const foot = footGeometry();
    const parts: [THREE.BufferGeometry, THREE.Material][] = [[body, orange], [band(0.13, 0.195), white], [band(0.235, 0.27), white], [foot, black]];
    this.items = cones.map(() => {
      const g = new THREE.Group();
      for (const [geometry, material] of parts) {
        const m = new THREE.Mesh(geometry, material);
        m.castShadow = m.receiveShadow = true;
        g.add(m);
      }
      this.root.add(g);
      return g;
    });
    this.update();
  }

  update(): void {
    this.items.forEach((g, i) => {
      const c = this.cones[i]!;
      g.position.copy(toScene(c, c.tilt * 0.08));
      const axis = new THREE.Vector3(-Math.sin(c.fallDirection), 0, -Math.cos(c.fallDirection));
      g.quaternion.setFromAxisAngle(axis, c.tilt * 1.35);
    });
  }
}

/** Schwerer Gummifuß mit runden Ecken */
function footGeometry(): THREE.BufferGeometry {
  const half = 0.108;
  const r = 0.028;
  const s = new THREE.Shape();
  s.moveTo(-half + r, -half);
  s.lineTo(half - r, -half).quadraticCurveTo(half, -half, half, -half + r);
  s.lineTo(half, half - r).quadraticCurveTo(half, half, half - r, half);
  s.lineTo(-half + r, half).quadraticCurveTo(-half, half, -half, half - r);
  s.lineTo(-half, -half + r).quadraticCurveTo(-half, -half, -half + r, -half);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0.004, 0);
  return g;
}

/** Fahrspur, am Ende der Übung sichtbar. Orange = zu lange eingelenkt gehalten. */
export class TraceModel {
  readonly mesh: THREE.Mesh;

  constructor(points: (Vec2 & { overdue: boolean })[]) {
    const position: number[] = [];
    const color: number[] = [];
    const index: number[] = [];
    const ok = new THREE.Color(0xffffff);
    const late = new THREE.Color(0xff6212);
    points.forEach((p, i) => {
      const a = points[Math.max(0, i - 1)]!;
      const b = points[Math.min(points.length - 1, i + 1)]!;
      const h = Math.atan2(b.y - a.y, b.x - a.x);
      const c = p.overdue ? late : ok;
      const half = p.overdue ? 0.09 : 0.045;
      for (const side of [1, -1]) {
        position.push(p.x - Math.sin(h) * half * side, 0.016, -(p.y + Math.cos(h) * half * side));
        color.push(c.r, c.g, c.b);
      }
      if (i < points.length - 1) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
  }
}
