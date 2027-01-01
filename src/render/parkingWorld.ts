import * as THREE from 'three';
import type { Vec2 } from '../core/math';
import type { HelpLevel } from '../core/storage';
import type { Path } from '../core/path';
import { BRAKE_LANE, GATE_WIDTH, type BuiltLesson } from '../courses/parking';
import type { BrakePlan } from '../session/brakeSession';
import type { Cone } from '../session/cones';
import { grass, lotAsphalt, paint, paintByVertex, plane, ribbon, roadPaint, slab } from './ground';
import { bushes, hedge, horizon, lawn, specks, trees } from './nature';
import { ConeModels, TraceModel } from './props';
import { lampPost, litterBin, manhole, parkingSign, shopBuilding, stains, tarSeams, trolleyShelter } from './scenery';
import { parkedCar, type StreetCarKind } from './streetCar';
import { random } from './textures';

const LOT = { width: 34, depth: 26, center: { x: 0, y: 9 } };
/** Stellplätze in Originalgröße */
const BAY = { width: 2.6, depth: 4.8 };
/** Weg, auf dem zurückgelenkt wird (bei Übungstempo) */
const UNWIND_BEFORE = 0.75;
const UNWIND_AFTER = 0.35;

const COLORS = {
  straight: new THREE.Color(0x8fb8e8),
  hold: new THREE.Color(0xf6c21c),
  unwind: new THREE.Color(0x35c46a),
};

/** Parkplatz mit einer Übung. Die Bodenmarkierung richtet sich nach der Hilfestufe. */
export class ParkingWorld {
  readonly root = new THREE.Group();
  readonly moving: THREE.Object3D;
  readonly shadows = { center: { x: 0, y: 11 }, half: 24 };
  private readonly cones: ConeModels;

  constructor(cones: Cone[], course: BuiltLesson | null, help: HelpLevel) {
    this.root.add(slab(340, 340, LOT.center, -0.03, grass()));
    this.root.add(slab(LOT.width, LOT.depth, LOT.center, 0, lotAsphalt()));
    this.addBays();
    this.addWear();
    this.addSurroundings();
    if (course) {
      this.root.add(this.guideLine(course.path, help));
      this.addFinish(course.path.at(course.path.length - 0.3).heading, course.finish);
    }
    this.cones = new ConeModels(cones);
    this.moving = this.cones.root;
    this.root.add(this.cones.root);
  }

  private addBays(): void {
    const material = roadPaint(0xf2f1ea);
    const top = LOT.center.y + LOT.depth / 2;
    const side = LOT.width / 2;
    const line = (x: number, y: number, w: number, d: number) => this.root.add(slab(w, d, { x, y }, 0.004, material));
    for (let x = -side + 0.6; x <= side; x += BAY.width) line(x, top - BAY.depth / 2, 0.11, BAY.depth);
    for (const sign of [-1, 1]) for (let y = 0.4; y < top - BAY.depth; y += BAY.width) line(sign * (side - BAY.depth / 2), y, BAY.depth, 0.11);
    const bayX = (i: number) => -side + 0.6 + BAY.width * (i + 0.5);
    const row: [number, number, StreetCarKind][] = [[0, 0x2f4a3a, 'estate'], [1, 0x8d1c20, 'hatch'], [3, 0xe4e5e4, 'suv'], [4, 0x1f3f66, 'sedan'], [7, 0x45494e, 'estate'], [8, 0xd8a21b, 'hatch'], [10, 0xb4b9bd, 'sedan'], [11, 0x5a2f3c, 'suv']];
    for (const [i, color, kind] of row)
      this.root.add(parkedCar({ x: bayX(i), y: top - BAY.depth / 2 }, i % 3 ? Math.PI / 2 : -Math.PI / 2, color, kind, `FT ${107 + i * 23}`));
    this.root.add(parkedCar({ x: -side + BAY.depth / 2, y: 0.4 + BAY.width * 3.5 }, 0, 0xa3a8ac, 'sedan', 'FT 412'));
    this.root.add(parkedCar({ x: -side + BAY.depth / 2, y: 0.4 + BAY.width * 5.5 }, Math.PI, 0x2c5f8a, 'hatch', 'FT 88'));
    this.root.add(parkedCar({ x: side - BAY.depth / 2, y: 0.4 + BAY.width * 2.5 }, 0, 0x22252a, 'suv', 'FT 731'));
    this.root.add(parkedCar({ x: side - BAY.depth / 2, y: 0.4 + BAY.width * 4.5 }, Math.PI, 0xc9ccce, 'estate', 'FT 260'));
    // Fahrtrichtungspfeile
    for (const [x, y, turn] of [[-10.4, 13.4, 0], [10.4, 13.4, 0], [-10.4, 1.2, Math.PI]] as const) {
      const s = new THREE.Shape();
      s.moveTo(-0.9, -0.075).lineTo(0.3, -0.075).lineTo(0.3, -0.26).lineTo(0.95, 0).lineTo(0.3, 0.26).lineTo(0.3, 0.075).lineTo(-0.9, 0.075);
      const arrow = new THREE.Mesh(new THREE.ShapeGeometry(s), material);
      arrow.rotation.set(-Math.PI / 2, 0, turn);
      arrow.position.set(x, 0.004, -y);
      arrow.receiveShadow = true;
      this.root.add(arrow);
    }
  }

  /** Gebrauchsspuren: Flecken, Gullys, dunklere Fahrgasse */
  private addWear(): void {
    const rnd = random(17);
    const spots = Array.from({ length: 26 }, () => ({ x: (rnd() - 0.5) * 30, y: -1 + rnd() * 21, size: 0.15 + rnd() * rnd() * 0.8, strength: 0.06 + rnd() * 0.12 }));
    const aisles = Array.from({ length: 9 }, (_, i) => ({ x: -10 + i * 2.5, y: 8 + Math.sin(i * 2) * 5, size: 8, strength: 0.06 }));
    this.root.add(stains([...spots, ...aisles]), manhole({ x: -7.4, y: 13.6 }), manhole({ x: 8.6, y: 1.2 }));
    this.root.add(
      tarSeams([
        { from: { x: -17, y: 10.7 }, to: { x: 17, y: 11.3 } },
        { from: { x: -3.7, y: -4 }, to: { x: -4.4, y: 22 } },
        { from: { x: 7.9, y: 11.2 }, to: { x: 9.6, y: 22 } },
        { from: { x: -17, y: 3.1 }, to: { x: -3.9, y: 4.4 } },
      ]),
    );
  }

  private addSurroundings(): void {
    const kerb = new THREE.MeshStandardMaterial({ color: 0xb3b2ab, roughness: 0.95 });
    const top = LOT.center.y + LOT.depth / 2;
    const side = LOT.width / 2;
    // Einzelne Bordsteine mit Fugen
    const stone = new THREE.BoxGeometry(0.98, 0.14, 0.16);
    const spots: [number, number, number][] = [];
    for (let x = -side; x < side; x++) spots.push([x + 0.5, top + 0.08, 0]);
    for (let y = LOT.center.y - LOT.depth / 2; y < top; y++) spots.push([-side - 0.08, y + 0.5, Math.PI / 2], [side + 0.08, y + 0.5, Math.PI / 2]);
    const stones = new THREE.InstancedMesh(stone, kerb, spots.length);
    spots.forEach(([x, y, turn], i) => stones.setMatrixAt(i, new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0.05, -y)));
    stones.castShadow = stones.receiveShadow = true;
    this.root.add(stones);

    this.root.add(shopBuilding({ x: 3, y: top + 16 }, 36));
    this.root.add(lampPost({ x: -8.6, y: top + 0.6 }, Math.PI / 2), lampPost({ x: 8.6, y: top + 0.6 }, Math.PI / 2));
    this.root.add(trolleyShelter({ x: -0.4, y: top + 2.6 }, 0), litterBin({ x: 2.6, y: top + 1.2 }), litterBin({ x: -12.6, y: top + 1.1 }));
    this.root.add(parkingSign({ x: -6, y: top + 0.7 }, 0), parkingSign({ x: 13.4, y: top + 0.7 }, 0));
    this.root.add(hedge({ x: -side, y: top + 1.7 }, { x: -9.8, y: top + 1.7 }, 0.95), hedge({ x: 4.6, y: top + 1.7 }, { x: side, y: top + 1.7 }, 0.95));
    this.root.add(hedge({ x: -side - 1.5, y: 4 }, { x: -side - 1.5, y: top - 1 }, 0.8), hedge({ x: side + 1.5, y: 4 }, { x: side + 1.5, y: top - 1 }, 0.8));
    this.root.add(
      trees([
        ...[-15, -10.6, 6.5, 11.5, 16].map((x, i) => ({ x, y: top + 3.8 + (i % 3) * 0.9, height: 4.6 + (i % 4) * 0.7, kind: (['linden', 'maple'] as const)[i % 2]! })),
        ...Array.from({ length: 8 }, (_, i) => ({ x: -side - 4 - (i % 2) * 1.8, y: -1 + i * 3.4, height: 5 + (i % 3), kind: (['maple', 'linden', 'fir'] as const)[i % 3]! })),
        ...Array.from({ length: 8 }, (_, i) => ({ x: side + 4 + (i % 2) * 1.8, y: -1 + i * 3.4, height: 4.8 + ((i + 1) % 3), kind: (['linden', 'poplar', 'maple'] as const)[i % 3]! })),
        ...Array.from({ length: 20 }, (_, i) => ({ x: -52 + i * 5.4, y: top + 28 + (i % 3) * 3, height: 8 + (i % 4), kind: (['maple', 'fir', 'linden', 'poplar'] as const)[(i * 7) % 4]! })),
      ]),
    );
    this.root.add(bushes([-side - 3, side + 3.2, -side - 2.8, side + 2.6].flatMap((x, i) => [0, 1].map((k) => ({ x, y: 0.5 + i + k * 9.5, size: 0.9 + ((i + k) % 3) * 0.25 })))));
    const outside = (p: Vec2) => Math.abs(p.x) > side + 0.18 || p.y > top + 0.18;
    const area = { minX: -side - 7, maxX: side + 7, minY: -4, maxY: top + 9 };
    this.root.add(lawn(90000, area, (p) => (outside(p) ? 1 : 0)));
    this.root.add(specks('daisies', 420, area, outside), specks('dandelions', 130, area, outside));
    // Laub sammelt sich am Rand.
    this.root.add(specks('leaves', 260, { minX: -side, maxX: side, minY: -3.5, maxY: top }, (p) => Math.abs(p.x) > side - 1.4 - Math.abs(Math.sin(p.y * 2)) || p.y > top - 1.2));
    this.root.add(horizon(LOT.center));
  }

  /** Rundkurs: Farbband je Fahrtrichtung, sichtbar ist nur das passende. */
  addLoop(paths: Record<1 | -1, Path>, help: HelpLevel): (dir: 1 | -1) => void {
    const lines = { 1: this.guideLine(paths[1], help), [-1]: this.guideLine(paths[-1], help) } as Record<1 | -1, THREE.Group>;
    this.root.add(lines[1], lines[-1]);
    const show = (dir: 1 | -1) => {
      lines[1].visible = dir === 1;
      lines[-1].visible = dir === -1;
    };
    show(1);
    return show;
  }

  /** Bremsbahn: Box zum Anhalten, mit Hilfe auch die Linie, ab der gebremst wird. */
  addBrakeLane({ line, box }: BrakePlan, help: HelpLevel): void {
    const { y, boxHalf, halfWidth, start } = BRAKE_LANE;
    const white = roadPaint(0xffffff, false);
    const mark = (x: number, width: number, depth: number, material: THREE.Material, dy = 0) => this.root.add(slab(width, depth, { x, y: y + dy }, 0.01, material));
    mark(box, 2 * boxHalf, 2 * halfWidth, paint(0x35c46a, 0.55));
    for (const side of [-1, 1]) {
      mark(box + side * boxHalf, 0.1, 2 * halfWidth, white);
      mark(box, 2 * boxHalf, 0.1, white, side * halfWidth);
      mark((start + box) / 2, box - start, 0.06, white, side * (halfWidth + 0.25));
    }
    if (help !== 'none') mark(line, 0.22, 2 * halfWidth + 0.5, paint(0xe5352b, 0.95));
  }

  private guideLine(path: Path, help: HelpLevel): THREE.Group {
    const root = new THREE.Group();
    const corners = path.corners();
    const colorAt = (s: number): THREE.Color => {
      for (const c of corners) {
        if (s >= c.sExit - UNWIND_BEFORE && s <= c.sExit + UNWIND_AFTER) return COLORS.unwind;
        if (s >= c.sEntry - 0.2 && s < c.sExit - UNWIND_BEFORE) return COLORS.hold;
      }
      return COLORS.straight;
    };
    if (help === 'full') root.add(ribbon(path, 0.26, -0.26, paintByVertex(0.6), { height: 0.008, color: colorAt }));
    if (help === 'some') root.add(ribbon(path, 0.05, -0.05, paint(0xffffff, 0.45), { height: 0.008 }));
    if (help !== 'none') {
      for (const c of corners) {
        const from = c.sExit - UNWIND_BEFORE;
        root.add(ribbon(path, 0.6, -0.6, paint(0x35c46a, 0.95), { height: 0.01, from, to: from + 0.12 }));
      }
    }
    return root;
  }

  private addFinish(heading: number, [a, b]: [Vec2, Vec2]): void {
    const cells = 10;
    for (let i = 0; i < cells; i++) {
      for (let row = 0; row < 2; row++) {
        const t = (i + 0.5) / cells;
        const shift = (row - 0.5) * 0.17;
        const p = { x: a.x + (b.x - a.x) * t + Math.cos(heading) * shift, y: a.y + (b.y - a.y) * t + Math.sin(heading) * shift };
        const cell = plane(0.17, GATE_WIDTH / cells, p, 0.012, roadPaint((i + row) % 2 ? 0x16181b : 0xffffff, false));
        cell.rotation.z = heading;
        this.root.add(cell);
      }
    }
  }

  showTrace(points: (Vec2 & { overdue: boolean })[]): void {
    if (points.length > 1) this.root.add(new TraceModel(points).mesh);
  }

  update(): void {
    this.cones.update();
  }
}
