import * as THREE from 'three';
import type { Vec2 } from '../core/math';
import type { HelpLevel } from '../core/storage';
import { DISCS, FILLETS, HALL, HOSES, RAILS } from '../courses/carpetHall';
import { t } from '../i18n';
import type { Circuit } from '../session/raceSession';
import { drivingAids, rubber, startLine } from './aids';
import { slab, toScene } from './ground';
import { carOnStand } from './scenery';
import type { Light } from './sunlight';
import { carpetTexture, ceilingTexture, clubTexture, hazardTexture, labelTexture, type ClubStyle } from './textures';

const CEILING = 2.95;
/** Teppichfläche, Ecke des Fahrerlagers und Säule, in m */
export interface HallPlan {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  pits: Vec2;
  pillar: Vec2 & { size?: number };
}

const standard = (color: number, roughness = 0.85, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
/** Etwas Eigenlicht ersetzt das Streulicht, das in einem weißen Raum von überall kommt. */
const glowing = (color: number, roughness: number, glow: number) => new THREE.MeshStandardMaterial({ color, roughness, emissive: color, emissiveIntensity: glow });
const paint = {
  wall: glowing(0xefede6, 0.92, 0.16), grey: standard(0x9aa0a4, 0.8), dark: standard(0x1b1d20, 0.7),   frame: standard(0x8fae9f, 0.55), steel: standard(0xb4babd, 0.45, 0.35), pipe: glowing(0xc9ccca, 0.55, 0.22), desk: standard(0xd9d8d2, 0.6), floor: standard(0x6f7478, 0.75),
  chair: standard(0x1d5a5c, 0.7), wood: standard(0x9a7148, 0.75),
};
for (const m of Object.values(paint)) m.userData.shared = true;

/** Vereinshalle mit Teppich, Banden, Säule, Fahrerlager und Fahrerstand hinter der Mauer */
export class HallWorld {
  readonly root = new THREE.Group();
  readonly light: Light = 'hall';
  readonly shadows: { center: Vec2; half: number };
  /** Der Raum reicht über die Bahn hinaus: Gang hinter dem Fahrerstand, Vereinsheim, Fensterbank. */
  private readonly space: { minX: number; maxX: number; minY: number; maxY: number };

  constructor(circuit: Circuit, help: HelpLevel, private readonly plan: HallPlan = HALL) {
    const { minX, maxX, minY, maxY } = plan;
    this.shadows = { center: { x: (minX + maxX) / 2, y: (minY + maxY) / 2 }, half: 14 };
    this.space = { minX: minX - 0.55, maxX: maxX + 0.12, minY: minY - 1.9, maxY: maxY + 4.2 };
    this.floor();
    this.root.add(rubber(circuit), startLine(circuit));
    this.course(circuit);
    this.walls();
    this.ceiling();
    this.pits();
    this.root.add(drivingAids(circuit, help));
  }

  /** Quader mit Mittelpunkt in der Ebene und Unterkante `base` */
  protected box(w: number, h: number, d: number, x: number, y: number, base: number, material: THREE.Material, shadow = true): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.copy(toScene({ x, y }, base + h / 2));
    m.castShadow = shadow;
    m.receiveShadow = true;
    this.root.add(m);
    return m;
  }

  private floor(): void {
    const { minX, maxX, minY, maxY, pits } = this.plan;
    const ROOM = this.space;
    const map = carpetTexture();
    map.repeat.setScalar(1 / 2);
    const carpet = new THREE.MeshStandardMaterial({ map, roughness: 0.97, bumpMap: map, bumpScale: 0.6 });
    this.root.add(slab(maxX - minX, pits.y - minY, { x: (minX + maxX) / 2, y: (minY + pits.y) / 2 }, 0, carpet));
    this.root.add(slab(pits.x - minX, maxY - pits.y, { x: (minX + pits.x) / 2, y: (pits.y + maxY) / 2 }, 0, carpet));
    this.root.add(slab(ROOM.maxX - ROOM.minX, ROOM.maxY - ROOM.minY, { x: (ROOM.minX + ROOM.maxX) / 2, y: (ROOM.minY + ROOM.maxY) / 2 }, -0.02, paint.floor));
    // Nähte zwischen den Bahnen, 4 m breit verlegt
    const seam = new THREE.MeshBasicMaterial({ color: 0x0c0c0d, transparent: true, opacity: 0.55 });
    const tape = new THREE.MeshBasicMaterial({ color: 0x77777a, transparent: true, opacity: 0.2 });
    for (let x = minX + 4; x < maxX; x += 4) {
      const top = x < pits.x ? maxY : pits.y;
      this.root.add(slab(0.014, top - minY, { x, y: (top + minY) / 2 }, 0.001, seam));
      for (let y = minY + 1.3; y < top - 1; y += 3.7) this.root.add(slab(0.05, 0.5 + (y % 1), { x: x + 0.01, y }, 0.0015, tape));
    }
    // Gelbe Klebemarken am Rand der Geraden
    const mark = new THREE.MeshBasicMaterial({ color: 0xc9a21a });
    for (const y of [4.2, 7.6, 11.4, 15.1]) this.root.add(slab(0.36, 0.04, { x: minX + 0.24, y }, 0.0016, mark));
  }

  /** Aufbau auf dem Teppich: Banden, Schläuche, Rampen */
  protected course(_circuit: Circuit): void {
    const plastic = standard(0xe4e3dd, 0.5);
    for (const line of RAILS) this.root.add(strip(line, RAIL, () => WHITE, plastic));
    const vinyl = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 });
    for (const line of HOSES) this.root.add(strip(line, HOSE, (s) => (Math.floor(s / 0.24) % 2 ? RED : WHITE), vinyl));
    const blue = new THREE.MeshStandardMaterial({ color: 0x1668c4, roughness: 0.7, side: THREE.DoubleSide });
    for (const { corner, arc } of FILLETS) {
      const area = new THREE.Shape([corner, ...arc].map((p) => new THREE.Vector2(p.x, p.y)));
      const patch = new THREE.Mesh(new THREE.ShapeGeometry(area).rotateX(-Math.PI / 2), blue);
      patch.position.y = 0.012;
      patch.receiveShadow = true;
      this.root.add(patch, strip(arc, LIP, () => WHITE, plastic));
    }
    DISCS.forEach((p, i) => {
      for (const [r, h, color] of [[0.2, 0.014, i % 2 ? 0xeceae4 : 0xcf2a22], [0.12, 0.022, i % 2 ? 0xcf2a22 : 0xeceae4]] as const) {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.012, h, 6), standard(color, 0.5));
        disc.position.copy(toScene(p, h / 2));
        disc.castShadow = disc.receiveShadow = true;
        this.root.add(disc);
      }
    });
  }

  private walls(): void {
    const { minX, maxX, minY, maxY, pits } = this.plan;
    const ROOM = this.space;
    const [w, d] = [maxX - minX, maxY - minY];
    const [cx, cy] = [(minX + maxX) / 2, (minY + maxY) / 2];
    // Mauer vor dem Fahrerstand mit dunkler Abdeckung
    this.box(w, 1.12, 0.12, cx, minY - 0.06, 0, paint.wall);
    this.box(w, 0.04, 0.17, cx, minY - 0.06, 1.12, paint.dark);
    this.box(w, 0.62, 1.7, cx, minY - 1.0, 0, paint.grey);
    this.box(ROOM.maxX - ROOM.minX, CEILING, 0.1, (ROOM.minX + ROOM.maxX) / 2, ROOM.minY, 0, paint.wall, false);

    // Links: Brüstung, tiefe Fensterbank, Fenster dahinter
    this.box(0.08, 0.92, d + 0.3, minX - 0.04, cy, 0, paint.wall);
    this.box(0.55, 0.05, d + 0.3, minX - 0.28, cy, 0.9, paint.desk);
    this.windows(ROOM.minX, ROOM.minY, ROOM.maxY, 1);
    // Rechts und im Fahrerlager: Mauer mit Fenstern darüber
    this.box(0.12, 1.12, ROOM.maxY - ROOM.minY, ROOM.maxX, (ROOM.minY + ROOM.maxY) / 2, 0, paint.wall);
    this.windows(ROOM.maxX, ROOM.minY, ROOM.maxY, -1);
    // Hinten: graue Mauer, dahinter das Vereinsheim
    this.box(pits.x - minX, 0.98, 0.12, (minX + pits.x) / 2, maxY + 0.06, 0, paint.grey);
    this.box(ROOM.maxX - ROOM.minX, CEILING, 0.1, (ROOM.minX + ROOM.maxX) / 2, ROOM.maxY, 0, paint.wall, false);
    this.clubhouse();

    // Fahrerlager: halbhohe Mauern mit schwarzer Ablage
    this.box(0.12, 0.92, ROOM.maxY - pits.y, pits.x + 0.06, (pits.y + ROOM.maxY) / 2, 0, paint.wall);
    this.box(0.4, 0.04, ROOM.maxY - pits.y, pits.x + 0.2, (pits.y + ROOM.maxY) / 2, 0.92, paint.dark);
    this.box(maxX - pits.x, 0.3, 0.12, (pits.x + maxX) / 2, pits.y + 0.06, 0, paint.wall);

    // Schwarze Fußleisten und gelb-schwarze Warnkanten
    for (const [bw, bd, x, y] of [[w, 0.02, cx, minY + 0.01], [0.02, d, minX + 0.01, cy], [pits.x - minX, 0.02, (minX + pits.x) / 2, maxY - 0.01], [0.02, maxY - pits.y, pits.x - 0.01, (pits.y + maxY) / 2]] as const)
      this.box(bw, 0.08, bd, x, y, 0, paint.dark, false);
    this.root.add(hazard({ x: maxX - 0.02, y: minY }, { x: maxX - 0.02, y: pits.y }), hazard({ x: maxX, y: pits.y - 0.02 }, { x: pits.x, y: pits.y - 0.02 }));

    // Banner an den Wänden, Tafeln unter der Fensterbank
    const sign = (map: THREE.Texture, width: number, height: number, x: number, y: number, middle: number, turn: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ map, roughness: 0.7 }));
      m.position.copy(toScene({ x, y }, middle));
      m.rotation.y = turn;
      m.receiveShadow = true;
      this.root.add(m);
    };
    const club = (style: ClubStyle, width: number, x: number, y: number, middle: number, turn: number) => sign(clubTexture(style), width, (width * 320) / 1536, x, y, middle, turn);
    club('white', 3.4, ROOM.maxX - 0.07, 6.6, 0.72, -Math.PI / 2);
    sign(labelTexture(t.signs.glue, '#14232b', '#ffb07a', 1024, 190), 3, 0.56, ROOM.maxX - 0.07, 2.2, 0.72, -Math.PI / 2);
    club('orange', 3.6, (minX + pits.x) / 2, maxY - 0.02, 0.5, 0);
    club('dark', 3, minX + 0.01, 13.2, 0.47, Math.PI / 2);
    club('white', 3, minX + 0.01, 5.4, 0.47, Math.PI / 2);
    const slogans = [[t.signs.tyres, '#1b1e22', '#f0ede2'], [t.signs.calm, '#2e7d4f', '#ffffff'], [t.signs.battery, '#e0a21a', '#15181c'], [t.signs.order, '#c9302a', '#ffffff']] as const;
    slogans.forEach(([text, ground, color], i) => sign(labelTexture(text, ground, color, 1024, 256), 2.2, 0.55, minX + 0.01, [2.2, 8.6, 10.4 + 6, 19.4][i]!, 0.47, Math.PI / 2));
  }

  /** Fensterband mit Rahmen und Wandpfeilern; draußen ist heller Tag. */
  private windows(x: number, from: number, to: number, inward: 1 | -1): void {
    const [bottom, top] = [1.12, 2.35];
    const middle = (from + to) / 2;
    const length = to - from;
    this.box(0.1, bottom, length, x, middle, 0, paint.wall, false);
    this.box(0.1, CEILING - top, length, x, middle, top, paint.wall, false);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(length, top - bottom), new THREE.MeshBasicMaterial({ color: 0xd3e2ea }));
    pane.position.copy(toScene({ x: x - inward * 0.03, y: middle }, (top + bottom) / 2));
    pane.rotation.y = (inward * Math.PI) / 2;
    this.root.add(pane);
    const bay = 2.9;
    const count = Math.floor(length / bay);
    for (let i = 0; i <= count; i++) {
      const y = from + (length * i) / count;
      this.box(0.18, top - bottom, 0.42, x, y, bottom, paint.wall, false);
      if (i === count) break;
      const width = length / count - 0.42;
      const at = y + 0.21;
      for (let k = 0; k <= 3; k++) this.box(0.06, top - bottom, 0.055, x + inward * 0.03, at + (width * k) / 3, bottom, paint.frame, false);
      for (const h of [bottom, 1.92, top - 0.05]) this.box(0.06, 0.05, width, x + inward * 0.03, at + width / 2, h, paint.frame, false);
    }
  }

  /** Regal mit Modellautos, Schränke und Theke hinter der Rückwand */
  private clubhouse(): void {
    const { minX, maxY, pits } = this.plan;
    const ROOM = this.space;
    const y = ROOM.maxY - 0.35;
    this.box(5.2, 2.6, 0.04, minX + 3, ROOM.maxY - 0.08, 0, paint.wood, false);
    this.box(3.6, 0.95, 0.6, minX + 2.6, y, 0, paint.desk);
    this.box(3.7, 0.05, 0.7, minX + 2.6, y, 0.95, paint.dark);
    this.box(3.6, 0.7, 0.35, minX + 2.6, y + 0.1, 1.55, paint.desk);
    const x = pits.x - 1.5;
    for (const h of [0.5, 1.0, 1.42, 1.84, 2.24]) this.box(2.2, 0.03, 0.5, x, maxY + 1.1, h, paint.steel);
    for (const dx of [-1.1, 1.1]) for (const dy of [-0.24, 0.24]) this.box(0.035, 2.3, 0.035, x + dx, maxY + 1.1 + dy, 0, paint.steel);
    const colors = [0xd8322a, 0x1f6fd6, 0x2e9d55, 0xf6c21c, 0xe9e7df, 0xe0701a];
    colors.forEach((c, i) => this.root.add(carOnStand({ x: x - 0.7 + (i % 3) * 0.7, y: maxY + 1.05 }, i < 3 ? 1.03 : 1.45, 0.3, c)));
  }

  private ceiling(): void {
    const { minX, maxX, minY, maxY, pits, pillar } = this.plan;
    const ROOM = this.space;
    // Unterzüge auf den Säulen
    const beams = [pillar.y, pillar.y + 9.6];
    for (const y of beams) this.box(ROOM.maxX - ROOM.minX, 0.38, 0.42, (ROOM.minX + ROOM.maxX) / 2, y, CEILING - 0.38, paint.wall, false);
    const column = pillar.size ?? 0.42;
    for (const y of beams) this.box(column, CEILING, column, pillar.x + (y > pits.y ? 0.35 : 0), y, 0, paint.wall);
    this.box(column + 0.02, 0.5, column + 0.02, pillar.x, pillar.y, 0, paint.grey);

    // Leuchtstoffröhren in Reihen
    const glow = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const spots: Vec2[] = [];
    for (let y = 1.2; y < ROOM.maxY - 1; y += 2.75) for (let x = minX + 2.6; x < maxX - 1; x += 3.3) if (beams.every((b) => Math.abs(b - y) > 0.4)) spots.push({ x, y });
    // Putzdecke, um die Röhren herum heller
    const size = { x: ROOM.maxX - ROOM.minX, y: ROOM.maxY - ROOM.minY };
    const lit = spots.map((p) => ({ x: (p.x - ROOM.minX) / size.x, y: (ROOM.maxY - p.y) / size.y }));
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(size.x, size.y).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ceilingTexture(lit, size), side: THREE.DoubleSide }));
    roof.position.copy(toScene({ x: ROOM.minX + size.x / 2, y: ROOM.minY + size.y / 2 }, CEILING));
    this.root.add(roof);
    const tubes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.02, 1.46, 8).rotateZ(Math.PI / 2), glow, spots.length);
    const trays = new THREE.InstancedMesh(new THREE.BoxGeometry(1.54, 0.05, 0.13), paint.desk, spots.length);
    spots.forEach((p, i) => {
      tubes.setMatrixAt(i, new THREE.Matrix4().setPosition(toScene(p, CEILING - 0.155)));
      trays.setMatrixAt(i, new THREE.Matrix4().setPosition(toScene(p, CEILING - 0.1)));
    });
    this.root.add(tubes, trays);

    // Heizungsrohre und Kabeltrasse über der Geraden
    const length = ROOM.maxY - ROOM.minY;
    const middle = (ROOM.maxY + ROOM.minY) / 2;
    for (const [x, r] of [[minX + 0.05, 0.1], [minX + 0.36, 0.12], [minX + 0.66, 0.08]] as const) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(r, r, length, 18).rotateX(Math.PI / 2), paint.pipe);
      pipe.position.copy(toScene({ x, y: middle }, 2.42));
      this.root.add(pipe);
    }
    this.box(0.42, 0.03, length, minX + 1.25, middle, 2.47, paint.steel, false);
    for (const dx of [-0.21, 0.21]) this.box(0.015, 0.08, length, minX + 1.25 + dx, middle, 2.47, paint.steel, false);
    for (let y = minY + 1; y < maxY; y += 2.4) this.box(1.6, 0.04, 0.04, minX + 0.7, y, 2.28, paint.steel, false);
  }

  /** Schraubertische mit Stühlen, Koffern und Autos */
  private pits(): void {
    const { pits } = this.plan;
    const rows = [pits.y + 2.1, pits.y + 5.1, pits.y + 8.1, pits.y + 11.1];
    const boxes = [0x2f3338, 0xc22d25, 0x1f5fae, 0x3f4a50, 0xe0a21a];
    rows.forEach((y, r) => {
      for (let i = 0; i < 4; i++) {
        const x = pits.x + 1.9 + i * 1.75;
        this.box(1.6, 0.04, 0.75, x, y, 0.72, paint.desk);
        this.box(0.05, 0.72, 0.65, x - 0.72, y, 0, paint.steel);
        this.box(0.05, 0.72, 0.65, x + 0.72, y, 0, paint.steel);
        this.box(0.42, 0.24, 0.3, x - 0.4 + ((i * 7 + r) % 3) * 0.12, y + 0.1, 0.76, standard(boxes[(i + r * 2) % 5]!, 0.6));
        this.box(0.44, 0.04, 0.42, x + 0.1, y + 0.78, 0.44, paint.chair);
        this.box(0.44, 0.36, 0.03, x + 0.1, y + 1.0, 0.56, paint.chair);
        for (const dx of [-0.18, 0.18]) for (const dy of [-0.17, 0.17]) this.box(0.02, 0.44, 0.02, x + 0.1 + dx, y + 0.78 + dy, 0, paint.steel);
      }
    });
    this.root.add(carOnStand({ x: pits.x + 1.9, y: rows[0]! - 0.12 }, 0.76, 0.6, 0x1f6fd6), carOnStand({ x: pits.x + 5.4, y: rows[0]! - 0.1 }, 0.76, 2.4, 0xd8322a), carOnStand({ x: pits.x + 0.2, y: pits.y + 1.1 }, 0.96, 1.4, 0xf6c21c), carOnStand({ x: pits.x + 0.2, y: pits.y + 3 }, 0.96, 1.7, 0x2e9d55));
  }
}

export const WHITE = new THREE.Color(0xeeece6);
export const RED = new THREE.Color(0xcc2119);

/** Querschnitte in m: seitlich, Höhe */
type Section = [number, number][];
export const RAIL: Section = [[-0.035, 0], [-0.03, 0.042], [-0.022, 0.05], [0.022, 0.05], [0.03, 0.042], [0.035, 0]];
export const HOSE: Section = Array.from({ length: 7 }, (_, i) => [-Math.cos((i / 6) * Math.PI) * 0.045, Math.sin((i / 6) * Math.PI) * 0.042]);
const LIP: Section = [[-0.024, 0], [-0.02, 0.022], [0.02, 0.022], [0.024, 0]];

/** Profil entlang eines Linienzugs; Farbwechsel sind scharf, weil jedes Teilstück eigene Ecken hat. */
export function strip(line: Vec2[], section: Section, color: (s: number) => THREE.Color, material: THREE.Material, ground: (p: Vec2) => number = () => 0): THREE.Mesh {
  const curve = new THREE.CurvePath<THREE.Vector2>();
  for (let i = 1; i < line.length; i++) curve.add(new THREE.LineCurve(new THREE.Vector2(line[i - 1]!.x, line[i - 1]!.y), new THREE.Vector2(line[i]!.x, line[i]!.y)));
  const length = curve.getLength();
  const n = Math.max(1, Math.round(length / 0.06));
  const points = Array.from({ length: n + 1 }, (_, i) => curve.getPointAt(i / n));
  const normals = points.map((_, i) => {
    const [a, b] = [points[Math.max(0, i - 1)]!, points[Math.min(n, i + 1)]!];
    const d = b.clone().sub(a).normalize();
    return new THREE.Vector2(-d.y, d.x);
  });
  // Senkrecht auf dem Querschnitt, damit die Teilstücke ohne Kante ineinander übergehen
  const facing = section.map((_, k) => {
    const [a, b] = [section[Math.max(0, k - 1)]!, section[Math.min(section.length - 1, k + 1)]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] as const;
  });
  const position: number[] = [];
  const normal: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const m = section.length;
  for (let i = 0; i < n; i++) {
    const c = color((length * (i + 0.5)) / n);
    const base = position.length / 3;
    for (const k of [i, i + 1]) for (const [q, [side, height]] of section.entries()) {
      const lift = ground(points[k]!);
      normal.push(normals[k]!.x * facing[q]![0], facing[q]![1], -normals[k]!.y * facing[q]![0]);
      position.push(points[k]!.x + normals[k]!.x * side, height + lift, -(points[k]!.y + normals[k]!.y * side));
      colors.push(c.r, c.g, c.b);
    }
    for (let q = 0; q < m - 1; q++) index.push(base + q, base + q + m, base + q + 1, base + q + 1, base + q + m, base + q + m + 1);
  }
  // Enden schließen
  for (const [at, flip] of [[0, false], [position.length / 3 - m, true]] as const)
    for (let q = 1; q < m - 1; q++) index.push(at, ...(flip ? [at + q + 1, at + q] : [at + q, at + q + 1]));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(index);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  material.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(g, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Kante mit Warnstreifen, 12 cm hoch */
function hazard(a: Vec2, b: Vec2): THREE.Group {
  const g = new THREE.Group();
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const material = new THREE.MeshStandardMaterial({ map: hazardTexture(), roughness: 0.6 });
  for (const [h, d, y, z] of [[0.12, 0.001, 0.24, 0.041], [0.001, 0.08, 0.3, 0]] as const) {
    const geometry = new THREE.BoxGeometry(length, h, d);
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (length / 0.8));
    const m = new THREE.Mesh(geometry, material);
    m.position.set(0, y, z);
    g.add(m);
  }
  const core = new THREE.Mesh(new THREE.BoxGeometry(length, 0.3, 0.078), paint.wall);
  core.position.y = 0.149;
  core.castShadow = core.receiveShadow = true;
  g.add(core);
  g.position.copy(toScene({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }));
  g.rotation.y = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI;
  return g;
}
