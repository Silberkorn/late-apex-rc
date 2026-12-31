import { clamp, dist, lerp, wrapAngle, type Vec2 } from './math';

/** Eckpunkt eines Kurses. Die Ecke wird mit `r` (Meter) ausgerundet. */
export interface Waypoint extends Vec2 {
  r?: number;
}

export interface PathPoint extends Vec2 {
  /** Weg ab Start in Metern. */
  s: number;
  /** Fahrtrichtung, fortlaufend gezählt (springt nicht bei ±PI). */
  heading: number;
  /** Krümmung 1/m, positiv = Linkskurve. */
  curvature: number;
}

/** Zusammenhängende Kurve in eine Richtung. */
export interface Corner {
  sEntry: number;
  sExit: number;
  /** +1 = links, -1 = rechts. */
  dir: 1 | -1;
  entryHeading: number;
  exitHeading: number;
}

export interface Projection {
  s: number;
  /** Seitlicher Abstand, positiv = links vom Weg. */
  offset: number;
}

/**
 * Fahrweg als dichte Punktfolge. Grundlage für Parkplatz-Übungen,
 * Streckenmitte und Ideallinie.
 */
export class Path {
  readonly length: number;

  private constructor(
    readonly points: PathPoint[],
    readonly closed: boolean,
    length: number,
  ) {
    this.length = length;
  }

  /** Baut Geraden und Kreisbögen aus Eckpunkten mit Radius. */
  static fromWaypoints(waypoints: Waypoint[], closed: boolean, ds = 0.1): Path {
    const n = waypoints.length;
    const raw: Vec2[] = [];
    const add = (p: Vec2) => {
      const last = raw[raw.length - 1];
      if (!last || dist(last, p) > 1e-6) raw.push(p);
    };
    for (let i = 0; i < n; i++) {
      const p = waypoints[i]!;
      const isEnd = !closed && (i === 0 || i === n - 1);
      if (isEnd || !p.r) {
        add({ x: p.x, y: p.y });
        continue;
      }
      const prev = waypoints[(i - 1 + n) % n]!;
      const next = waypoints[(i + 1) % n]!;
      const hIn = Math.atan2(p.y - prev.y, p.x - prev.x);
      const hOut = Math.atan2(next.y - p.y, next.x - p.x);
      const turn = wrapAngle(hOut - hIn);
      const tangent = p.r * Math.tan(Math.abs(turn) / 2);
      const side = Math.sign(turn);
      const start = { x: p.x - Math.cos(hIn) * tangent, y: p.y - Math.sin(hIn) * tangent };
      const center = {
        x: start.x - Math.sin(hIn) * side * p.r,
        y: start.y + Math.cos(hIn) * side * p.r,
      };
      const steps = Math.max(4, Math.ceil((p.r * Math.abs(turn)) / ds));
      for (let k = 0; k <= steps; k++) {
        const h = hIn + (turn * k) / steps;
        add({
          x: center.x + Math.sin(h) * side * p.r,
          y: center.y - Math.cos(h) * side * p.r,
        });
      }
    }
    return Path.fromPoints(raw, closed, ds);
  }

  /** Tastet eine Punktfolge gleichmäßig ab und berechnet Richtung und Krümmung. */
  static fromPoints(raw: Vec2[], closed: boolean, ds = 0.1): Path {
    const src = closed ? [...raw, raw[0]!] : raw;
    const cum = [0];
    for (let i = 1; i < src.length; i++) cum.push(cum[i - 1]! + dist(src[i - 1]!, src[i]!));
    const total = cum[cum.length - 1]!;
    const segments = Math.max(8, Math.round(total / ds));
    const step = total / segments;
    const count = closed ? segments : segments + 1;
    const pts: Vec2[] = [];
    let j = 0;
    for (let i = 0; i < count; i++) {
      const s = i * step;
      while (j < src.length - 2 && cum[j + 1]! < s) j++;
      const t = clamp((s - cum[j]!) / (cum[j + 1]! - cum[j]!), 0, 1);
      pts.push({ x: lerp(src[j]!.x, src[j + 1]!.x, t), y: lerp(src[j]!.y, src[j + 1]!.y, t) });
    }
    const at = (i: number) => pts[closed ? (i + count) % count : clamp(i, 0, count - 1)]!;
    const headings: number[] = [];
    for (let i = 0; i < count; i++) {
      const a = at(i - 1);
      const b = at(i + 1);
      const h = Math.atan2(b.y - a.y, b.x - a.x);
      headings.push(i === 0 ? h : headings[i - 1]! + wrapAngle(h - headings[i - 1]!));
    }
    const points = pts.map((p, i): PathPoint => {
      const before = closed ? headings[(i - 1 + count) % count]! : headings[Math.max(0, i - 1)]!;
      const after = closed ? headings[(i + 1) % count]! : headings[Math.min(count - 1, i + 1)]!;
      return { ...p, s: i * step, heading: headings[i]!, curvature: wrapAngle(after - before) / (2 * step) };
    });
    return new Path(points, closed, total);
  }

  get step(): number {
    return this.length / (this.closed ? this.points.length : this.points.length - 1);
  }

  wrapS(s: number): number {
    if (!this.closed) return clamp(s, 0, this.length);
    return ((s % this.length) + this.length) % this.length;
  }

  /** Vorwärtsabstand von a nach b; auf Rundkursen immer im Bereich -L/2..L/2. */
  delta(a: number, b: number): number {
    if (!this.closed) return b - a;
    const d = this.wrapS(b - a);
    return d > this.length / 2 ? d - this.length : d;
  }

  indexAt(s: number): number {
    const i = Math.round(this.wrapS(s) / this.step);
    return this.closed ? i % this.points.length : Math.min(i, this.points.length - 1);
  }

  at(s: number): PathPoint {
    return this.points[this.indexAt(s)]!;
  }

  /** Punkt neben dem Weg; `offset` positiv = links. */
  offsetPoint(s: number, offset: number): Vec2 {
    const p = this.at(s);
    return { x: p.x - Math.sin(p.heading) * offset, y: p.y + Math.cos(p.heading) * offset };
  }

  /**
   * Nächster Punkt auf dem Weg. Mit `near` wird nur in dessen Umgebung gesucht,
   * damit sich kreuzende Wege (die Acht) nicht verwechselt werden.
   */
  project(p: Vec2, near?: number, window = 3): Projection {
    let best = 0;
    let bestD = Infinity;
    const consider = (i: number) => {
      const q = this.points[i]!;
      const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    };
    const n = this.points.length;
    if (near === undefined) {
      for (let i = 0; i < n; i++) consider(i);
    } else {
      const c = this.indexAt(near);
      const w = Math.ceil(window / this.step);
      for (let k = -w; k <= w; k++) {
        const i = c + k;
        if (this.closed) consider((i + n) % n);
        else if (i >= 0 && i < n) consider(i);
      }
    }
    const q = this.points[best]!;
    const dx = p.x - q.x;
    const dy = p.y - q.y;
    const along = dx * Math.cos(q.heading) + dy * Math.sin(q.heading);
    return {
      s: this.wrapS(q.s + clamp(along, -this.step, this.step)),
      offset: -dx * Math.sin(q.heading) + dy * Math.cos(q.heading),
    };
  }

  /** Findet Kurven; gleichsinnige Bögen mit kleiner Lücke zählen als eine Kurve. */
  corners(maxGap = 1.3, minCurvature = 0.08): Corner[] {
    const found: Corner[] = [];
    let open: { from: number; dir: 1 | -1 } | null = null;
    const n = this.points.length;
    for (let i = 0; i <= n; i++) {
      const k = i < n ? this.points[i]!.curvature : 0;
      const dir = Math.abs(k) > minCurvature ? (Math.sign(k) as 1 | -1) : 0;
      if (open && dir !== open.dir) {
        const a = this.points[open.from]!;
        const b = this.points[i - 1]!;
        const last = found[found.length - 1];
        if (last && last.dir === open.dir && a.s - last.sExit <= maxGap) {
          last.sExit = b.s;
          last.exitHeading = b.heading;
        } else {
          found.push({ sEntry: a.s, sExit: b.s, dir: open.dir, entryHeading: a.heading, exitHeading: b.heading });
        }
        open = null;
      }
      if (!open && dir !== 0) open = { from: i, dir };
    }
    return found.filter((c) => Math.abs(c.exitHeading - c.entryHeading) > 0.2);
  }
}
