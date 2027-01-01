import { clamp, dist, lerp, type Vec2 } from '../core/math';
import type { Path } from '../core/path';
import type { Bank, Terrain } from '../courses/track';

export const CELL = 0.1;
const MARGIN = 6;
/** So weit neben der Fahrbahn ist das Gelände noch so hoch wie sie selbst. */
const SHOULDER = 0.15;
/** Weiter weg von jeder Fahrbahn gilt die vorgegebene Höhe, dazwischen ein Hang. */
const SLOPE_REACH = 3;
/** So weit vor dem Fuß beginnt die Ausrundung zur Steilwand, m */
const FOOT = 0.25;
/** Ausrundung an Rampenkanten */
const ROUNDING = 0.12;

/**
 * Höhenmodell einer Geländestrecke als Raster. Die Brücke liegt als zweite Ebene
 * darüber; wer von beiden gilt, weiß nur, wer die Stelle auf der Runde kennt.
 */
export class Relief {
  readonly minX: number;
  readonly minY: number;
  readonly nx: number;
  readonly ny: number;
  readonly cell = CELL;
  readonly heights: Float32Array;
  /** Wie `heights`, aber ohne Steilwände: der Boden, auf dem sie stehen */
  readonly under: Float32Array;
  /** 1 = Fahrbahn, 0 = Gelände, je Rasterpunkt */
  readonly lane: Uint8Array;
  /** Abstand zum Fahrbahnrand in m je Rasterpunkt; negativ = auf der Bahn, unendlich = weit weg */
  readonly edge: Float32Array;
  /** Rasterpunkte auf Steilwänden; sie gehören zur Strecke. */
  readonly banked = new Set<number>();
  /** Brücke auf der Mittellinie, in m ab Start */
  readonly bridge: { from: number; to: number } | null = null;
  private readonly deck: { from: Vec2; x: number; y: number; length: number; width: number; arch: number } | null = null;
  private readonly base: Float64Array;

  constructor(readonly center: Path, readonly terrain: Terrain, private readonly widths: number[]) {
    this.base = this.profile();
    if (terrain.bridge) {
      const { from, to, width, arch } = terrain.bridge;
      this.bridge = { from: center.project(from).s, to: center.project(to).s };
      const length = dist(from, to);
      this.deck = { from, x: (to.x - from.x) / length, y: (to.y - from.y) / length, length, width, arch };
    }

    const xs = center.points.map((p) => p.x);
    const ys = center.points.map((p) => p.y);
    this.minX = Math.min(...xs) - MARGIN;
    this.minY = Math.min(...ys) - MARGIN;
    this.nx = Math.ceil((Math.max(...xs) + MARGIN - this.minX) / CELL) + 1;
    this.ny = Math.ceil((Math.max(...ys) + MARGIN - this.minY) / CELL) + 1;
    this.heights = new Float32Array(this.nx * this.ny);
    this.lane = new Uint8Array(this.nx * this.ny);
    this.edge = new Float32Array(this.nx * this.ny).fill(Infinity);
    this.fill();
    this.under = this.heights.slice();
    for (const bank of terrain.banks ?? []) this.raise(bank);
  }

  /** Höhe der Fahrbahnmitte: Grundverlauf plus Sprünge */
  private profile(): Float64Array {
    const { center, terrain } = this;
    const { lanes, jumps } = terrain;
    const h = Float64Array.from(center.points, (p) => {
      const k = (p.s / center.length) * lanes.length;
      const i = Math.floor(k) % lanes.length;
      return lerp(lanes[i]!.height, lanes[(i + 1) % lanes.length]!.height, k - Math.floor(k));
    });
    for (const j of jumps) {
      const middle = center.project(j.at).s;
      center.points.forEach((p, i) => {
        const d = center.delta(middle, p.s);
        const ramp = d < 0 ? 1 - (-d - j.flat / 2) / j.up : 1 - (d - j.flat / 2) / j.down;
        h[i]! += j.height * clamp(ramp, 0, 1);
      });
    }
    const n = h.length;
    const reach = Math.round(ROUNDING / center.step);
    return h.map((_, i) => {
      let sum = 0;
      for (let k = -reach; k <= reach; k++) sum += h[(i + k + n) % n]!;
      return sum / (2 * reach + 1);
    });
  }

  /** Höhe der Fahrbahnmitte bei `s` */
  laneHeight(s: number): number {
    const { center, base, terrain } = this;
    if (terrain.exact) return terrain.ground(center.at(s));
    const k = center.wrapS(s) / center.step;
    const i = Math.floor(k) % base.length;
    return lerp(base[i]!, base[(i + 1) % base.length]!, k - Math.floor(k));
  }

  onBridge(s: number, slack = 0): boolean {
    return this.bridge !== null && s > this.bridge.from - slack && s < this.bridge.to + slack;
  }

  private fill(): void {
    const { center, terrain, nx, ny, heights, lane, minX, minY } = this;
    const nearest = this.edge;
    const free = new Uint8Array(nx * ny).fill(1);
    center.points.forEach((p, i) => {
      if (this.onBridge(p.s)) return;
      const half = this.widths[i]! / 2;
      const r = Math.ceil((half + SLOPE_REACH) / CELL);
      const [cx, cy] = [Math.round((p.x - minX) / CELL), Math.round((p.y - minY) / CELL)];
      const [cos, sin] = [Math.cos(p.heading), Math.sin(p.heading)];
      for (let y = Math.max(0, cy - r); y <= Math.min(ny - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(nx - 1, cx + r); x++) {
        const [dx, dy] = [minX + x * CELL - p.x, minY + y * CELL - p.y];
        const d = Math.hypot(dx, dy) - half;
        const k = y * nx + x;
        if (d >= nearest[k]!) continue;
        const along = dx * cos + dy * sin;
        const inLane = d < SHOULDER && Math.abs(along) <= center.step;
        if (!inLane && free[k] === 0) continue;
        nearest[k] = d;
        if (inLane) {
          free[k] = 0;
          lane[k] = d < 0 ? 1 : 0;
          heights[k] = this.laneHeight(p.s + along);
        }
      }
    });
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const k = y * nx + x;
      if (!free[k]) continue;
      heights[k] = terrain.ground({ x: minX + x * CELL, y: minY + y * CELL });
      if (nearest[k]! > SLOPE_REACH || x === 0 || y === 0 || x === nx - 1 || y === ny - 1) free[k] = 0;
    }
    if (terrain.exact) {
      for (let k = 0; k < heights.length; k++) heights[k] = terrain.ground({ x: minX + (k % nx) * CELL, y: minY + Math.floor(k / nx) * CELL });
      return;
    }
    // Böschungen spannen sich wie ein Tuch zwischen Fahrbahnen und Umgebung.
    for (let sweep = 0; sweep < 240; sweep++) for (let k = nx; k < nx * (ny - 1); k++) {
      if (free[k]) heights[k]! += (sweep < 200 ? 1.8 : 1) * ((heights[k - 1]! + heights[k + 1]! + heights[k - nx]! + heights[k + nx]!) / 4 - heights[k]!);
    }
  }

  /** Steilwand ins Raster eintragen. Sie steht auf dem Gelände, dessen Höhe in `under` erhalten bleibt. */
  private raise(bank: Bank): void {
    const { nx, ny, heights, minX, minY } = this;
    for (let k = 0; k < nx * ny; k++) {
      const { along, out, length } = onWall(bank, { x: minX + (k % nx) * CELL, y: minY + Math.floor(k / nx) * CELL });
      // Eine Rasterweite mehr, damit die Fläche bis zu den Kanten stimmt
      if (along < -CELL || along > length + CELL || out < -FOOT || out > bank.depth + 2 * CELL) continue;
      heights[k] = bank.base + wallHeight(bank, Math.min(out, bank.depth));
      this.banked.add(k);
    }
  }

  /** Punkt auf einer Steilwand: `along` von `from` nach `to`, `out` ab ihrem Fuß, m */
  bankPoint(bank: Bank, along: number, out: number): Vec2 {
    const { from, to } = bank;
    const length = dist(from, to);
    const [x, y] = [(to.x - from.x) / length, (to.y - from.y) / length];
    return { x: from.x + x * along + y * out, y: from.y + y * along - x * out };
  }

  /** Bretter an den Seiten und oben, dazu der Balken in der Mitte */
  bankBoards(): Vec2[][] {
    return (this.terrain.banks ?? []).flatMap((bank) => [this.bankRim(bank), this.bankDivider(bank)]);
  }

  bankRim(bank: Bank): Vec2[] {
    const length = dist(bank.from, bank.to);
    return [[0, 0.6], [0, bank.depth], [length, bank.depth], [length, 0.6]].map(([a, o]) => this.bankPoint(bank, a!, o!));
  }

  bankDivider(bank: Bank): Vec2[] {
    const { along } = onWall(bank, bank.divider.from);
    return [bank.divider.from, this.bankPoint(bank, along, 0), this.bankPoint(bank, along, bank.divider.up)];
  }

  /** Höhe des Geländes; `deck`: Das Auto ist auf der Brücke und nicht darunter. */
  height(x: number, y: number, deck = false): number {
    if (deck) {
      const h = this.deckHeight(x, y);
      if (h !== null) return h;
    }
    const { nx, ny, heights } = this;
    let bump = 0;
    for (const b of this.terrain.bumps ?? []) {
      const r2 = ((x - b.at.x) ** 2 + (y - b.at.y) ** 2) / b.radius ** 2;
      if (r2 < 1) bump = Math.max(bump, b.height * (1 - r2));
    }
    const gx = clamp((x - this.minX) / CELL, 0, nx - 1.001);
    const gy = clamp((y - this.minY) / CELL, 0, ny - 1.001);
    const [i, j] = [Math.floor(gx), Math.floor(gy)];
    const [u, v] = [gx - i, gy - j];
    const k = j * nx + i;
    return bump + (heights[k]! * (1 - u) + heights[k + 1]! * u) * (1 - v) + (heights[k + nx]! * (1 - u) + heights[k + nx + 1]! * u) * v;
  }

  /** Lage zur Brücke in m ab ihrem Anfang; null, wenn der Punkt seitlich daneben liegt */
  alongDeck(x: number, y: number): { along: number; length: number } | null {
    if (!this.deck) return null;
    const { x: ax, y: ay, length, width, from } = this.deck;
    const [dx, dy] = [x - from.x, y - from.y];
    return Math.abs(dy * ax - dx * ay) > width / 2 ? null : { along: dx * ax + dy * ay, length };
  }

  /** Höhe der Brückenplatte oder null, wenn der Punkt daneben liegt */
  deckHeight(x: number, y: number): number | null {
    const at = this.alongDeck(x, y);
    return at && at.along >= 0 && at.along <= at.length ? this.deckZ(at.along / at.length) : null;
  }

  /** Abstand zum nächsten Fahrbahnrand, grob gerastert; auf Steilwänden 0 */
  edgeAt({ x, y }: Vec2): number {
    const k = this.cellAt(x, y);
    return k === null ? Infinity : this.banked.has(k) ? 0 : this.edge[k]!;
  }

  get hasBanks(): boolean {
    return this.banked.size > 0;
  }

  onBank({ x, y }: Vec2): boolean {
    const k = this.cellAt(x, y);
    return k !== null && this.banked.has(k);
  }

  private cellAt(x: number, y: number): number | null {
    const [i, j] = [Math.round((x - this.minX) / CELL), Math.round((y - this.minY) / CELL)];
    return i < 0 || j < 0 || i >= this.nx || j >= this.ny ? null : j * this.nx + i;
  }

  private deckZ(t: number): number {
    const { from, to } = this.bridge!;
    return lerp(this.laneHeight(from), this.laneHeight(to), t) + 4 * this.deck!.arch * t * (1 - t);
  }

  /** Punkt auf der Brücke; nur für Strecken mit Brücke: `t` 0 bis 1 in Fahrtrichtung, `side` in m nach links */
  deckPoint(t: number, side: number): Vec2 & { z: number } {
    const { x: ax, y: ay, length, from } = this.deck!;
    return { x: from.x + ax * t * length - ay * side, y: from.y + ay * t * length + ax * side, z: this.deckZ(t) };
  }

  /** Geländer links und rechts der Brücke */
  rails(): Vec2[][] {
    if (!this.deck || !this.terrain.bridge) return [];
    const { x, y } = this.deck;
    const { from, to, width } = this.terrain.bridge;
    return [1, -1].map((side) => [from, to].map((p) => ({ x: p.x - y * side * (width / 2 + 0.02), y: p.y + x * side * (width / 2 + 0.02) })));
  }
}

/** Lage zu einer Steilwand: `along` von `from` nach `to`, `out` nach rechts ab ihrem Fuß, m */
function onWall({ from, to }: Bank, p: Vec2): { along: number; out: number; length: number } {
  const length = dist(from, to);
  const [x, y] = [(to.x - from.x) / length, (to.y - from.y) / length];
  const [dx, dy] = [p.x - from.x, p.y - from.y];
  return { along: dx * x + dy * y, out: dx * y - dy * x, length };
}

/** Viertelrohr oder ebene Platte mit ausgerundetem Fuß */
function wallHeight({ depth, height, quarterPipe }: Bank, out: number): number {
  if (quarterPipe) return height * (1 - Math.sqrt(1 - clamp(out / depth, 0, 1) ** 2));
  const rise = (v: number) => (v < FOOT ? Math.max(0, v + FOOT) ** 2 / (4 * FOOT) : v);
  return (height * rise(out)) / rise(depth);
}

/** Höhenverlauf entlang einer Linie auf der Strecke, je Punkt, und wo sie über die Brücke führt */
export function heightsAlong(relief: Relief, path: Path): { heights: Float64Array; bridge: { from: number; to: number } | null } {
  let s = relief.center.project(path.points[0]!).s;
  let [from, to] = [Infinity, 0];
  const heights = Float64Array.from(path.points, (p) => {
    s = relief.center.project(p, s).s;
    const deck = relief.onBridge(s);
    if (deck) [from, to] = [Math.min(from, p.s), Math.max(to, p.s)];
    return relief.height(p.x, p.y, deck);
  });
  return { heights, bridge: relief.bridge && { from, to } };
}

