import type { CarSpec, PedalLimits } from '../sim/carSpec';
import { dragForce, GRAVITY, motorForce } from '../sim/carSpec';
import { clamp, type Vec2 } from './math';
import { Path } from './path';

/** Platz neben der Streckenmitte in m, je Punkt der Mittellinie */
export interface Room {
  left: number[];
  right: number[];
}

/** Überall gleich breit */
export const evenRoom = (center: Path, width: number): Room => ({ left: center.points.map(() => width), right: center.points.map(() => width) });

/**
 * Ideallinie: verschiebt die Punkte der Streckenmitte quer zur Fahrbahn, bis die
 * Biegung insgesamt minimal ist (Energie einer elastischen Latte zwischen den Rändern).
 */
export function computeRacingLine(center: Path, room: Room, sweeps = 5000): Path {
  const coarse = Path.fromPoints(center.points, true, 0.4);
  const n = coarse.points.length;
  const left = coarse.points.map((p) => room.left[center.indexAt(p.s)]!);
  const right = coarse.points.map((p) => room.right[center.indexAt(p.s)]!);
  const nx = coarse.points.map((p) => -Math.sin(p.heading));
  const ny = coarse.points.map((p) => Math.cos(p.heading));
  const offset = new Float64Array(n);
  const x = Float64Array.from(coarse.points, (p) => p.x);
  const y = Float64Array.from(coarse.points, (p) => p.y);
  const bend = (a: Float64Array, i: number) => a[(i - 1 + n) % n]! - 2 * a[i]! + a[(i + 1) % n]!;
  for (let sweep = 0; sweep < sweeps; sweep++) {
    for (let i = 0; i < n; i++) {
      const gx = bend(x, (i - 1 + n) % n) - 2 * bend(x, i) + bend(x, (i + 1) % n);
      const gy = bend(y, (i - 1 + n) % n) - 2 * bend(y, i) + bend(y, (i + 1) % n);
      const gradient = gx * nx[i]! + gy * ny[i]!;
      // 6 = Diagonale der Steifigkeit, 1.6 = Überrelaxation für schnellere Konvergenz.
      const next = clamp(offset[i]! - (1.6 * gradient) / 6, -right[i]!, left[i]!);
      offset[i] = next;
      x[i] = coarse.points[i]!.x + nx[i]! * next;
      y[i] = coarse.points[i]!.y + ny[i]! * next;
    }
  }
  return Path.fromPoints(refine(x, y, 4), true, 0.1);
}

/** Catmull-Rom zwischen den groben Punkten, damit die Krümmung nicht springt. */
function refine(x: Float64Array, y: Float64Array, parts: number): Vec2[] {
  const n = x.length;
  const out: Vec2[] = [];
  const cr = (a: number, b: number, c: number, d: number, t: number) =>
    0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < n; i++) {
    const i0 = (i - 1 + n) % n;
    const i2 = (i + 1) % n;
    const i3 = (i + 2) % n;
    for (let k = 0; k < parts; k++) {
      const t = k / parts;
      out.push({ x: cr(x[i0]!, x[i]!, x[i2]!, x[i3]!, t), y: cr(y[i0]!, y[i]!, y[i2]!, y[i3]!, t) });
    }
  }
  return out;
}

export interface SpeedProfile {
  /** Sollgeschwindigkeit je Punkt der Linie, mit begrenzter Beschleunigung. */
  target: Float64Array;
  /**
   * Bremskurve je Punkt: so schnell darf man hier höchstens sein und schafft die
   * nächste Kurve noch. Unabhängig davon, wie schnell man tatsächlich ankommt.
   */
  brakeLimit: Float64Array;
  lapTime: number;
}

/** Wie viel vom physikalischen Grenzbereich ein guter Fahrer dauerhaft nutzt. */
const GRIP_USE = 0.86;
const BRAKE_USE = 0.72;

export function computeSpeedProfile(line: Path, spec: CarSpec, pedals: PedalLimits = { gas: 1, brake: 1 }): SpeedProfile {
  const n = line.points.length;
  const ds = line.step;
  const aLat = spec.grip * GRAVITY * GRIP_USE;
  const aBrake = Math.min((spec.brakeForce * pedals.brake) / spec.mass, spec.grip * GRAVITY) * BRAKE_USE;
  const smooth = smoothCurvature(line, 4);
  const corner = Float64Array.from(smooth, (k) => Math.min(spec.topSpeed, Math.sqrt(aLat / Math.max(1e-4, Math.abs(k)))));
  const lateralShare = (v: number, i: number) => Math.sqrt(Math.max(0, 1 - ((v * v * Math.abs(smooth[i]!)) / aLat) ** 2));

  // Zwei Umläufe, damit der Übergang über Start/Ziel stimmt.
  const brakeLimit = corner.slice();
  for (let k = 2 * n - 1; k >= 0; k--) {
    const i = k % n;
    const next = brakeLimit[(i + 1) % n]!;
    const a = aBrake * lateralShare(next, i);
    brakeLimit[i] = Math.min(corner[i]!, Math.sqrt(next * next + 2 * a * ds));
  }
  const target = brakeLimit.slice();
  for (let k = 0; k < 2 * n; k++) {
    const i = k % n;
    const prev = target[(i - 1 + n) % n]!;
    const drive = (motorForce(spec, prev, pedals.gas) - dragForce(prev)) / spec.mass;
    const a = Math.min(drive, aLat) * lateralShare(prev, i);
    target[i] = Math.min(brakeLimit[i]!, Math.sqrt(prev * prev + 2 * a * ds));
  }
  let lapTime = 0;
  for (let i = 0; i < n; i++) lapTime += ds / target[i]!;
  return { target, brakeLimit, lapTime };
}

function smoothCurvature(line: Path, radius: number): Float64Array {
  const n = line.points.length;
  return Float64Array.from(line.points, (_, i) => {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) sum += line.points[(i + k + n) % n]!.curvature;
    return sum / (2 * radius + 1);
  });
}
