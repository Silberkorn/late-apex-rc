import { clamp, type Vec2 } from '../core/math';
import type { Car, DriverInput, Ground, Surface } from './car';

interface Segment {
  a: Vec2;
  b: Vec2;
}

/** Halbe Dicke der Banden */
const THICKNESS = 0.03;
/** Das Auto besteht für Stöße aus drei Kreisen: Bug, Mitte, Heck. */
const HALF_WIDTH = 0.095;
const CIRCLES = [0.115, 0, -0.115];
const REACH = HALF_WIDTH + THICKNESS;
/** Schaumstoff und Schlauch schlucken fast alles, das Auto prallt kaum ab. */
const BOUNCE = 0.15;
const RUB = 0.25;
/** Ab dieser Höhe über dem Boden stößt das Auto nicht mehr an, m */
const HOP = 0.1;
const CELL = 1;
/** So oft wird beim Fahren auf Banden geprüft (s), damit kein Auto hindurchspringt. */
const CHECK_EVERY = 0.004;

/** Feste Banden, Schläuche und Wände, an denen das Auto hängen bleibt oder abprallt. */
export class Barriers {
  private readonly segments: Segment[];
  private readonly cells = new Map<string, Segment[]>();

  private readonly high?: Barriers;

  constructor(lines: Vec2[][], high?: Vec2[][]) {
    if (high) this.high = new Barriers(high);
    this.segments = lines.flatMap((l) => l.slice(1).map((b, i) => ({ a: l[i]!, b })));
    for (const s of this.segments) {
      const [x0, x1] = [Math.min(s.a.x, s.b.x) - REACH, Math.max(s.a.x, s.b.x) + REACH].map((v) => Math.floor(v / CELL)) as [number, number];
      const [y0, y1] = [Math.min(s.a.y, s.b.y) - REACH, Math.max(s.a.y, s.b.y) + REACH].map((v) => Math.floor(v / CELL)) as [number, number];
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
        const key = `${x},${y}`;
        this.cells.set(key, [...(this.cells.get(key) ?? []), s]);
      }
    }
  }

  /** Freier Weg von `p` in Richtung `angle`, höchstens `max` */
  clearance(p: Vec2, angle: number, max: number): number {
    return max * this.firstHit(p, { x: p.x + Math.cos(angle) * max, y: p.y + Math.sin(angle) * max });
  }

  /** Steht nichts zwischen zwei Punkten? */
  open(p: Vec2, q: Vec2): boolean {
    return this.firstHit(p, q) === 1;
  }

  /** Anteil der Strecke von p nach q bis zum ersten Hindernis, 1 = frei */
  private firstHit(p: Vec2, q: Vec2): number {
    const d = { x: q.x - p.x, y: q.y - p.y };
    let best = 1;
    for (const { a, b } of this.segments) {
      const e = { x: b.x - a.x, y: b.y - a.y };
      const den = d.x * e.y - d.y * e.x;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((a.x - p.x) * e.y - (a.y - p.y) * e.x) / den;
      const u = ((a.x - p.x) * d.y - (a.y - p.y) * d.x) / den;
      if (t >= 0 && t < best && u >= 0 && u <= 1) best = t;
    }
    return best;
  }

  /** Fährt ein Stück zwischen den Banden. Rückgabe: stärkster Aufprall in m/s */
  drive(car: Car, dt: number, input: DriverInput, surface: Surface, ground?: Ground): number {
    let impact = 0;
    const steps = Math.ceil(dt / CHECK_EVERY);
    for (let i = 0; i < steps; i++) {
      car.update(dt / steps, input, surface, ground);
      // Wer hoch genug springt, fliegt über Bretter hinweg.
      const solid = car.z - car.groundZ < HOP ? this : this.high;
      if (!solid) continue;
      const { vx, vy } = car;
      const hit = solid.collide(car);
      if (hit > 0 && ground) car.keepToGround(vx, vy, ground);
      impact = Math.max(impact, hit);
    }
    return impact;
  }

  /** Schiebt das Auto aus den Banden. Rückgabe: Aufprall quer zur Bande in m/s, 0 = keine Berührung. */
  collide(car: Car): number {
    let impact = 0;
    // An einer Steilwand ragt das Auto von oben gesehen kaum noch nach vorn oder zur Seite.
    const [long, wide] = [Math.cos(car.pitch), Math.cos(car.roll)];
    for (const middle of CIRCLES) {
      const along = middle * long;
      const [cos, sin] = [Math.cos(car.heading), Math.sin(car.heading)];
      const p = { x: car.x + cos * along, y: car.y + sin * along };
      for (const { a, b } of this.cells.get(`${Math.floor(p.x / CELL)},${Math.floor(p.y / CELL)}`) ?? []) {
        const e = { x: b.x - a.x, y: b.y - a.y };
        const t = clamp(((p.x - a.x) * e.x + (p.y - a.y) * e.y) / (e.x * e.x + e.y * e.y || 1), 0, 1);
        const away = { x: p.x - a.x - e.x * t, y: p.y - a.y - e.y * t };
        const distance = Math.hypot(away.x, away.y);
        if (distance >= REACH || distance < 1e-6) continue;
        const n = { x: away.x / distance, y: away.y / distance };
        const push = THICKNESS + HALF_WIDTH * Math.hypot((n.x * cos + n.y * sin) * long, (n.y * cos - n.x * sin) * wide) - distance;
        if (push <= 0) continue;
        car.x += n.x * push;
        car.y += n.y * push;
        p.x += n.x * push;
        p.y += n.y * push;
        impact = Math.max(impact, this.bounce(car, n, along));
      }
    }
    return impact;
  }

  /** Stoß an einem Punkt der Mittelachse: bremst quer zur Bande und dreht das Auto. */
  private bounce(car: Car, n: Vec2, along: number): number {
    const { mass, yawInertia } = car.spec;
    const [cos, sin] = [Math.cos(car.heading), Math.sin(car.heading)];
    // Normale und Bewegung des Berührpunkts im System des Autos (längs, quer)
    const [nx, ny] = [n.x * cos + n.y * sin, -n.x * sin + n.y * cos];
    const [ux, uy] = [car.vx, car.vy + car.yawRate * along];
    const into = -(ux * nx + uy * ny);
    if (into <= 0) return 0;
    const lever = along * ny;
    const impulse = ((1 + BOUNCE) * into) / (1 / mass + (lever * lever) / yawInertia);
    const [tx, ty] = [-ny, nx];
    const slip = ux * tx + uy * ty;
    const rub = -Math.sign(slip) * Math.min(RUB * impulse, Math.abs(slip) * mass);
    car.vx += (nx * impulse + tx * rub) / mass;
    car.vy += (ny * impulse + ty * rub) / mass;
    car.yawRate += (lever * impulse) / yawInertia;
    return into;
  }
}
