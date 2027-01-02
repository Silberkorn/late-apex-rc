import * as THREE from 'three';
import type { Vec2 } from '../core/math';
import type { HelpLevel } from '../core/storage';
import { HILL, HOSES, LEGS, PODIUM, RAILS, ROOM, SIDES, TABLE, tablePoint, WOOD } from '../courses/carpetOffroad';
import type { Circuit } from '../session/raceSession';
import { toScene } from './ground';
import { HallWorld, HOSE, RAIL, strip, WHITE } from './hallWorld';
import { carpetTexture } from './textures';

const length = Math.hypot(TABLE.to.x - TABLE.from.x, TABLE.to.y - TABLE.from.y);
const half = TABLE.width / 2;
/** Dicke der Platte und der Holzteile, m */
const PLATE = 0.022;
/** So weit liegt der aufgelegte Teppich über dem Boden, damit er nicht flimmert. */
const LIFT = 0.0015;
const BLACK = new THREE.Color(0x17181a);

/** Halle der Teppichstrecke, aufgebaut für Geländeautos: Tisch, Podest, Hügel und Holzrampe */
export class CarpetOffroadWorld extends HallWorld {
  constructor(circuit: Circuit, help: HelpLevel) {
    super(circuit, help, ROOM);
  }

  protected override course(circuit: Circuit): void {
    const { relief } = circuit.land!;
    const ground = (p: Vec2) => relief.height(p.x, p.y);
    // Linien und Reifenspuren bestehen aus kurzen geraden Stücken. An den Stufen liegt der Teppich
    // deshalb an der Oberkante etwas tiefer, sonst stößt er durch sie hindurch.
    const soft = (p: Vec2) => Math.min(ground(p), ...[[0.08, 0], [0, 0.08]].map(([dx, dy]) =>
      (ground({ x: p.x - dx!, y: p.y - dy! }) + ground({ x: p.x + dx!, y: p.y + dy! })) / 2));
    const wood = new THREE.MeshStandardMaterial({ color: 0xb98a55, roughness: 0.75, side: THREE.DoubleSide });
    const map = carpetTexture();
    // Heller als der Boden, damit man die Rampen vom Stand aus erkennt
    const carpet = new THREE.MeshStandardMaterial({ map, color: new THREE.Color(2.1, 2.1, 2.15), roughness: 0.97, bumpMap: map, bumpScale: 0.6, side: THREE.DoubleSide });

    // Teppich auf Rampen, Podest und Hügel; jedes Feld ist ein Viereck im Grundriss.
    const middle = PODIUM.middle;
    const sheets: [at: (u: number, v: number) => Vec2, across: number, along: number][] = [
      [(u, v) => tablePoint(-TABLE.up + u * TABLE.up, (v * 2 - 1) * half), 2, 20],
      [(u, v) => tablePoint(length + u * TABLE.down, (v * 2 - 1) * half), 2, 18],
      [(u, v) => ({ x: PODIUM.up[0] + u * (ROOM.pits.x - PODIUM.up[0]), y: PODIUM.minY + v * (13.2 + 0.25 * u - PODIUM.minY) }), 100, 70],
      [(u, v) => ({ x: HILL.x + (u * 2 - 1) * HILL.half, y: HILL.y + (v * 2 - 1) * HILL.reach }), 16, 24],
      [(u, v) => ({ x: WOOD.x + v * (ROOM.maxX - WOOD.x), y: WOOD.profile[0]![0] + u * (WOOD.profile.at(-1)![0] - WOOD.profile[0]![0]) }), 2, 44],
    ];
    for (const [at, n, m] of sheets) this.sheet(at, n, m, soft, carpet);

    // Weißes Klebeband, wo der Teppich auf den Boden trifft
    const tape = new THREE.MeshStandardMaterial({ color: 0xdedcd4, roughness: 0.6, side: THREE.DoubleSide });
    const bands: [Vec2, Vec2][] = [
      [tablePoint(-TABLE.up, -half), tablePoint(-TABLE.up, half)],
      [tablePoint(length + TABLE.down, -half), tablePoint(length + TABLE.down, half)],
      [{ x: PODIUM.up[0], y: middle + 0.05 }, { x: PODIUM.up[0], y: 13.1 }],
      [{ x: PODIUM.steps[0] - PODIUM.edge, y: PODIUM.minY }, { x: PODIUM.steps[0] - PODIUM.edge, y: middle - 0.05 }],
      [{ x: HILL.x - HILL.half, y: HILL.y - HILL.reach }, { x: HILL.x + HILL.half, y: HILL.y - HILL.reach }],
      [{ x: HILL.x - HILL.half, y: HILL.y + HILL.reach }, { x: HILL.x + HILL.half, y: HILL.y + HILL.reach }],
      [{ x: HILL.x - HILL.half, y: HILL.y - HILL.reach }, { x: HILL.x - HILL.half, y: HILL.y + HILL.reach }],
      [{ x: WOOD.x, y: WOOD.profile[0]![0] }, { x: ROOM.maxX, y: WOOD.profile[0]![0] }],
      [{ x: WOOD.x, y: WOOD.profile.at(-1)![0] }, { x: ROOM.maxX, y: WOOD.profile.at(-1)![0] }],
    ];
    for (const [a, b] of bands) {
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      const [nx, ny] = [(-(b.y - a.y) / l) * 0.03, ((b.x - a.x) / l) * 0.03];
      this.sheet((u, v) => ({ x: a.x + (b.x - a.x) * u + nx * (v * 2 - 1), y: a.y + (b.y - a.y) * u + ny * (v * 2 - 1) }), 2, 12, ground, tape, 0.004);
    }

    // Holz: Wangen der Rampen, offene Seite der rechten Rampe, Vorderkante des Podests
    for (const side of [-half, half]) {
      this.cheek(tablePoint(-TABLE.up, side), tablePoint(0, side), (t) => TABLE.height * t, wood);
      this.cheek(tablePoint(length, side), tablePoint(length + TABLE.down, side), (t) => TABLE.height * (1 - t), wood);
    }
    const along = (x: number, from: number, to: number) => (t: number) => ground({ x, y: from + t * (to - from) });
    const [start, end] = [WOOD.profile[0]![0], 6.3];
    this.cheek({ x: WOOD.x, y: start }, { x: WOOD.x, y: end }, along(WOOD.x + 0.1, start, end), wood);
    const foot = PODIUM.steps[0] - PODIUM.edge / 2;
    this.cheek({ x: foot, y: PODIUM.minY }, { x: ROOM.pits.x, y: PODIUM.minY }, (t) => ground({ x: foot + t * (ROOM.pits.x - foot), y: PODIUM.minY + 0.1 }), wood, 60);

    this.table(wood);

    const plastic = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
    const vinyl = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 });
    // Einfarbig: Rote Streifen wie im Original gingen neben der farbigen Ideallinie unter.
    const white = (black: number) => (s: number) => (Math.floor(s / 0.7) % black === black - 1 ? BLACK : WHITE);
    RAILS.forEach((line, i) => this.root.add(strip(line, RAIL, white(5), plastic, i < 3 ? ground : undefined)));
    for (const line of HOSES) this.root.add(strip(line, HOSE, white(7), vinyl));
    const edge = (p: Vec2) => this.tableHeight(p);
    for (const line of SIDES) this.root.add(strip(line, RAIL, () => BLACK, plastic, edge));
  }

  /** Höhe auf den Rampen des Tisches nach dem Weg entlang der Mittellinie */
  private tableHeight(p: Vec2): number {
    const along = ((p.x - TABLE.from.x) * (TABLE.to.x - TABLE.from.x) + (p.y - TABLE.from.y) * (TABLE.to.y - TABLE.from.y)) / length;
    return TABLE.height * Math.max(0, along < 0 ? 1 + along / TABLE.up : along > length ? 1 - (along - length) / TABLE.down : 1);
  }

  /** Teppichstück über dem Gelände: `u` und `v` von 0 bis 1 */
  private sheet(at: (u: number, v: number) => Vec2, n: number, m: number, ground: (p: Vec2) => number, material: THREE.Material, lift = LIFT): void {
    const position: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      const p = at(j / m, i / n);
      const s = toScene(p, this.onTable(p) ? this.tableHeight(p) + lift : ground(p) + lift);
      position.push(s.x, s.y, s.z);
      uv.push(p.x / 2, p.y / 2);
      if (i === n || j === m) continue;
      const k = j * (n + 1) + i;
      index.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
    }
    // Die Vorderseite muss nach oben zeigen, sonst wird der Teppich von unten beleuchtet.
    const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromArray(position, index[k]! * 3)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    if (b.sub(a).cross(c.sub(a)).y < 0) index.reverse();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    this.add(g, material);
  }

  private onTable(p: Vec2): boolean {
    const [dx, dy] = [(TABLE.to.x - TABLE.from.x) / length, (TABLE.to.y - TABLE.from.y) / length];
    const [x, y] = [p.x - TABLE.from.x, p.y - TABLE.from.y];
    const along = x * dx + y * dy;
    return Math.abs(y * dx - x * dy) < half + 0.01 && along > -TABLE.up - 0.01 && along < length + TABLE.down + 0.01;
  }

  /** Senkrechtes Brett vom Boden bis zur Höhe der Rampe */
  private cheek(a: Vec2, b: Vec2, height: (t: number) => number, material: THREE.Material, n = 24): void {
    const position: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= n; i++) {
      const p = { x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n };
      for (const z of [0, height(i / n)]) position.push(p.x, z, -p.y);
      if (i < n) index.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    this.add(g, material);
  }

  /** Vier helle Kunststoffplatten mit schwarzen Fugen auf zwei Holzböcken */
  private table(wood: THREE.Material): void {
    const sheet = new THREE.MeshStandardMaterial({ color: 0xc9cfd1, roughness: 0.28, metalness: 0.05 });
    const joint = new THREE.MeshStandardMaterial({ color: BLACK, roughness: 0.6 });
    const turn = Math.atan2(TABLE.to.y - TABLE.from.y, TABLE.to.x - TABLE.from.x);
    const board = (along: number, side: number, w: number, d: number, top: number, h: number, material: THREE.Material) => {
      const p = tablePoint(along, side);
      this.box(w, h, d, p.x, p.y, top - h, material).rotation.y = turn;
    };
    for (const a of [0.25, 0.75]) for (const s of [-0.5, 0.5]) board(a * length, s * half, length / 2 - 0.02, half - 0.02, TABLE.height, PLATE, sheet);
    // Stege der Kunststoffplatten, sie laufen quer zur Fahrt
    const rib = new THREE.MeshStandardMaterial({ color: 0xaab2b5, roughness: 0.35 });
    for (let a = 0.1; a < length; a += 0.1) board(a, 0, 0.012, TABLE.width - 0.04, TABLE.height + 0.0008, 0.002, rib);
    board(length / 2, 0, 0.03, TABLE.width, TABLE.height + 0.0015, PLATE, joint);
    for (const s of [-half, 0, half]) board(length / 2, s, length, 0.03, TABLE.height + (s ? 0.028 : 0.0015), s ? 0.05 : PLATE, joint);
    for (const leg of LEGS) {
      const middle = { x: (leg[0]!.x + leg[1]!.x) / 2, y: (leg[0]!.y + leg[1]!.y) / 2 };
      const along = Math.hypot(middle.x - TABLE.from.x, middle.y - TABLE.from.y);
      board(along, 0, 0.03, TABLE.width, TABLE.height - PLATE, 0.07, wood);
      for (const s of [-half + 0.05, -half / 2, 0, half / 2, half - 0.05]) board(along, s, 0.06, 0.06, TABLE.height - PLATE, TABLE.height - PLATE, wood);
    }
  }

  private add(g: THREE.BufferGeometry, material: THREE.Material): void {
    const m = new THREE.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    this.root.add(m);
  }
}
