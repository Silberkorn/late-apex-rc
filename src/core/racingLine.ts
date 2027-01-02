import type { CarSpec, PedalLimits } from '../sim/carSpec';
import { dragForce, GRAVITY, liftForce, motorForce, tipLimit } from '../sim/carSpec';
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
/** Hohe Autos kippen, statt zu rutschen; dazu braucht es mehr Abstand. */
const TIP_USE = 0.7;
/** Im Gelände schaukeln sie sich auf und landen selten auf allen vier Rädern zugleich: gemütlicher fahren. */
const ROUGH_TIP_USE = 0.55;
const ROUGH_SPEED = 0.78;
/** Steile Rampen werfen sie um, wenn sie schräg oder schnell darauf treffen: Tempo in m/s ab dieser Steigung, samt Anlauf. */
const RAMP = { slope: 0.25, speed: 2.4, margin: 3 };

/** Auf einer Steilwand kippen hohe Autos nicht so leicht: so viel mehr Querbeschleunigung geht dort, m/s². */
const WALL_HELP = 2;
/** Flache Autos fliegen schneller als so über steile Rampen hinaus und verlieren in der Luft die Richtung, m/s */
const JUMP_SPEED = 7.6;
/** Hinunter werden die hohen zu schnell für die Kurve am Fuß: Tempo in m/s, bis so viele Punkte dahinter. */
const WALL_EXIT = { speed: 3.4, margin: 6 };

/** Mit `heights` (je Punkt der Linie) zählen Steigung, Kuppen und Sprünge mit: In der Luft kann niemand bremsen. `onWall`: Punkte auf Steilwänden, die man mit Schwung nimmt. */
export function computeSpeedProfile(line: Path, spec: CarSpec, pedals: PedalLimits = { gas: 1, brake: 1 }, heights?: Float64Array, onWall?: boolean[]): SpeedProfile {
  if (!heights) return profileWith(line, spec, pedals);
  const n = line.points.length;
  const slope = heights.map((h, i) => (heights[(i + 1) % n]! - h) / line.step);
  let load = new Float64Array(n).fill(1);
  let profile = profileWith(line, spec, pedals, { load, slope, onWall });
  // Wo das Auto abhebt, hängt vom Tempo ab und umgekehrt; das pendelt sich rasch ein.
  for (let round = 0; round < 6; round++) {
    const next = wheelLoad(line, heights, profile.target);
    load = load.map((v, i) => (v + next[i]!) / 2);
    profile = profileWith(line, spec, pedals, { load, slope, onWall });
  }
  return profile;
}

/** Radlast je Punkt im Verhältnis zum Gewicht: 0 im Flug, unter 1 auf Kuppen */
export function wheelLoad(line: Path, heights: Float64Array, speed: Float64Array): Float64Array {
  const n = heights.length;
  const ds = line.step;
  const out = new Float64Array(n).fill(1);
  let [z, vz, flying] = [heights[0]!, 0, false];
  for (let k = 0; k < 2 * n; k++) {
    const [i, j] = [k % n, (k + 1) % n];
    const dt = ds / speed[i]!;
    const rise = (heights[j]! - heights[i]!) / dt;
    const fall = vz - GRAVITY * dt;
    // Kleine Absätze gleicht die Federung aus.
    if (!flying && rise < fall - 0.02) [flying, z] = [true, heights[i]!];
    if (flying) {
      vz = fall;
      z += vz * dt;
      if (z <= heights[j]!) flying = false;
      out[i] = z - heights[j]! > 0.012 ? 0 : 0.5;
    } else {
      out[i] = clamp(1 + (rise - vz) / dt / GRAVITY, 0.4, 1);
      vz = rise;
    }
  }
  return out;
}

function profileWith(line: Path, spec: CarSpec, pedals: PedalLimits, hills?: { load: Float64Array; slope: Float64Array; onWall?: boolean[] | undefined }): SpeedProfile {
  const n = line.points.length;
  const ds = line.step;
  const aLat = Math.min(spec.grip * GRAVITY * GRIP_USE, tipLimit(spec) * (hills ? ROUGH_TIP_USE : TIP_USE));
  const top = spec.sway && hills ? spec.topSpeed * ROUGH_SPEED : spec.topSpeed;
  const aBrake = Math.min((spec.brakeForce * pedals.brake) / spec.mass, spec.grip * GRAVITY) * BRAKE_USE;
  const smooth = smoothCurvature(line, 4);
  const grip = (i: number) => aLat + (spec.sway && hills?.onWall?.[i] ? WALL_HELP : 0);
  const corner = Float64Array.from(smooth, (k, i) => Math.min(top, Math.sqrt(grip(i) / Math.max(1e-4, Math.abs(k)))));
  if (spec.sway && hills) {
    for (let i = 0; i < n; i++) {
      if (hills.onWall?.[i] && hills.slope[i]! < -RAMP.slope) {
        for (let k = 0; k <= WALL_EXIT.margin; k++) corner[(i + k) % n] = Math.min(corner[(i + k) % n]!, WALL_EXIT.speed);
      }
      if (hills.slope[i]! < RAMP.slope || hills.onWall?.[i]) continue;
      for (let k = -RAMP.margin; k <= RAMP.margin; k++) corner[(i + k + n) % n] = Math.min(corner[(i + k + n) % n]!, RAMP.speed);
    }
  }
  if (!spec.sway && hills) for (let i = 0; i < n; i++) if (hills.slope[i]! >= RAMP.slope && !hills.onWall?.[i]) corner[i] = Math.min(corner[i]!, JUMP_SPEED);
  const load = (i: number) => hills?.load[i]! ?? 1;
  /** Hangabtrieb in Fahrtrichtung */
  const pull = (i: number) => (hills ? -GRAVITY * clamp(hills.slope[i]!, -0.5, 0.5) * load(i) : 0);
  const lateralShare = (v: number, i: number) => Math.sqrt(Math.max(0, 1 - ((v * v * Math.abs(smooth[i]!)) / grip(i)) ** 2));

  // Zwei Umläufe, damit der Übergang über Start/Ziel stimmt.
  const brakeLimit = corner.slice();
  for (let k = 2 * n - 1; k >= 0; k--) {
    const i = k % n;
    const next = brakeLimit[(i + 1) % n]!;
    const a = Math.max(0, aBrake * lateralShare(next, i) * load(i) - pull(i));
    brakeLimit[i] = Math.min(corner[i]!, Math.sqrt(next * next + 2 * a * ds));
  }
  const target = brakeLimit.slice();
  for (let k = 0; k < 2 * n; k++) {
    const i = k % n;
    const prev = target[(i - 1 + n) % n]!;
    const drive = (Math.min(motorForce(spec, prev, pedals.gas), liftForce(spec)) - dragForce(prev)) / spec.mass;
    const a = Math.min(drive, aLat) * lateralShare(prev, i) * load(i) + pull(i);
    target[i] = Math.min(brakeLimit[i]!, Math.sqrt(Math.max(1, prev * prev + 2 * a * ds)));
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
