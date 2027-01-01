import type { Path } from '../core/path';
import type { SpeedProfile } from '../core/racingLine';

/** Kurve aus Sicht des Fahrers, Positionen in Metern auf der Ideallinie. */
export interface RaceCorner {
  id: string;
  dir: 1 | -1;
  /** Bremspunkt bei idealer Fahrt */
  sBrake: number;
  sEntry: number;
  sApex: number;
  sExit: number;
  needsBrake: boolean;
  idealSpeed: number;
  /** Kleinstes Solltempo im gemessenen Bereich; kleiner als am Scheitel, wenn man aus einer Kehre heraus beschleunigt */
  idealMinimum: number;
  /** Messabschnitt für den Zeitvergleich */
  from: number;
  to: number;
  idealTime: number;
}

export type Tip = 'clean' | 'brakeLate' | 'brakeEarly' | 'noBrake' | 'tooSlow' | 'tooFast' | 'missedApex' | 'offTrack' | 'barrier' | 'lowGas';

export interface CornerResult {
  corner: RaceCorner;
  tip: Tip;
  /** m, positiv = zu spät gebremst; fehlt ohne Bremsung */
  brakeDelta?: number;
  minSpeed: number;
  apexMiss: number;
  /** Sekunden gegenüber der Ideallinie */
  loss: number;
}

/** Das Tempo in der Kurve wird von kurz davor bis kurz danach gemessen, m */
const MEASURE_BEFORE = 1.5;
const MEASURE_AFTER = 0.5;

export function buildRaceCorners(center: Path, line: Path, profile: SpeedProfile, ids: string[]): RaceCorner[] {
  const v = profile.target;
  const n = v.length;
  const spans = center.corners().map((c) => {
    const sEntry = line.project(center.at(c.sEntry)).s;
    const sExit = line.project(center.at(c.sExit)).s;
    const iEntry = line.indexAt(sEntry);
    const span = Math.round(line.wrapS(sExit - sEntry) / line.step);
    let apex = iEntry;
    for (let i = 0; i <= span; i++) if (v[(iEntry + i) % n]! < v[apex]!) apex = (iEntry + i) % n;
    return { c, sEntry, sExit, apex };
  });
  const slowest = (sEntry: number, sExit: number) => {
    let min = Infinity;
    const span = line.wrapS(sExit - sEntry) + MEASURE_BEFORE + MEASURE_AFTER;
    for (let s = 0; s <= span; s += line.step) min = Math.min(min, v[line.indexAt(sEntry - MEASURE_BEFORE + s)]!);
    return min;
  };
  const corners = spans.map(({ c, sEntry, sExit, apex }, k): RaceCorner => {
    // Gebremst wird ab dem höchsten Tempo zwischen dem vorigen und diesem Scheitel.
    const prevApex = spans[(k - 1 + spans.length) % spans.length]!.apex;
    let brake = apex;
    for (let i = apex; i !== prevApex; i = (i - 1 + n) % n) if (v[i]! > v[brake]!) brake = i;
    // Den flachen Teil (Vollgas am Limit) nicht als Bremszone zählen.
    while (brake !== apex && v[brake]! - v[(brake + 5) % n]! < 0.12) brake = (brake + 1) % n;
    return {
      id: ids[k] ?? String(k + 1),
      dir: c.dir,
      sBrake: line.points[brake]!.s,
      sEntry,
      sApex: line.points[apex]!.s,
      sExit,
      needsBrake: v[brake]! - v[apex]! > 1.2,
      idealSpeed: v[apex]!,
      idealMinimum: slowest(sEntry, sExit),
      from: 0,
      to: 0,
      idealTime: 0,
    };
  });
  corners.forEach((c, k) => {
    const prev = corners[(k - 1 + corners.length) % corners.length]!;
    const early = line.wrapS(c.sBrake - 2);
    c.from = line.delta(prev.sApex, early) > 1 ? early : line.wrapS(prev.sApex + 1);
  });
  corners.forEach((c, k) => {
    c.to = corners[(k + 1) % corners.length]!.from;
    const count = Math.round(line.wrapS(c.to - c.from) / line.step);
    for (let i = 0; i < count; i++) c.idealTime += line.step / v[line.indexAt(c.from + i * line.step)]!;
  });
  return corners;
}

/**
 * Bremspunkt für die tatsächliche Geschwindigkeit: Wer langsamer ankommt, darf
 * später bremsen. Rückgabe als Position auf der Linie, null = nicht nötig.
 */
export function brakePointFor(line: Path, profile: SpeedProfile, corner: RaceCorner, speed: number): number | null {
  if (speed <= corner.idealSpeed + 0.3) return null;
  let i = line.indexAt(corner.sApex);
  const n = line.points.length;
  for (let k = 0; k < n / 2; k++) {
    if (profile.brakeLimit[i]! >= speed) return line.points[i]!.s;
    i = (i - 1 + n) % n;
  }
  return line.points[i]!.s;
}

export type BrakeEvent =
  | { type: 'announce'; corner: RaceCorner }
  /** Countdown 3, 2, 1 und 0 = jetzt bremsen */
  | { type: 'count'; n: 0 | 1 | 2 | 3 }
  | { type: 'corner'; result: CornerResult };

export interface BrakeInput {
  dt: number;
  s: number;
  offset: number;
  speed: number;
  throttle: number;
  onTrack: boolean;
  /** Gerade spürbar an eine Bande gestoßen */
  hit?: boolean;
}

interface Recording {
  time: number;
  brake?: { delta: number };
  minSpeed: number;
  apexMiss: number;
  offTrack: boolean;
  hit: boolean;
}

export const COUNT_INTERVAL = 0.32;

export class BrakeCoach {
  private index: number;
  private rec: Recording = freshRecording();
  private nextCount: number = 3;
  private announced = false;
  /** Erst ab einem vollständig gefahrenen Abschnitt werten. */
  private complete = false;

  constructor(
    private readonly line: Path,
    private readonly profile: SpeedProfile,
    readonly corners: RaceCorner[],
    startS: number,
  ) {
    this.index = corners.findIndex((c) => line.wrapS(startS - c.from) < line.wrapS(c.to - c.from));
    if (this.index < 0) this.index = 0;
    const c = this.corner;
    this.complete = line.wrapS(startS - c.from) <= Math.max(0, line.delta(c.from, c.sBrake)) + 0.1;
  }

  get corner(): RaceCorner {
    return this.corners[this.index]!;
  }

  /** Sekunden bis zum Bremspunkt, null wenn für diese Kurve nicht gebremst werden muss. */
  secondsToBrake(s: number, speed: number): number | null {
    const c = this.corner;
    if (!c.needsBrake || this.line.delta(s, c.sApex) < 0) return null;
    const point = brakePointFor(this.line, this.profile, c, speed);
    return point === null ? null : this.line.delta(s, point) / Math.max(1, speed);
  }

  update(i: BrakeInput): BrakeEvent[] {
    const events: BrakeEvent[] = [];
    const c = this.corner;
    const { line, rec } = this;
    rec.time += i.dt;
    if (!i.onTrack) rec.offTrack = true;
    if (i.hit) rec.hit = true;

    const toApex = line.delta(i.s, c.sApex);
    if (!this.announced && toApex / Math.max(2, i.speed) < 1.9) {
      this.announced = true;
      events.push({ type: 'announce', corner: c });
    }
    const eta = this.secondsToBrake(i.s, i.speed);
    if (eta !== null && this.nextCount >= 0 && !rec.brake && eta <= this.nextCount * COUNT_INTERVAL) {
      while (this.nextCount > 0 && eta <= (this.nextCount - 1) * COUNT_INTERVAL) this.nextCount--;
      events.push({ type: 'count', n: this.nextCount as 0 | 1 | 2 | 3 });
      this.nextCount--;
    }
    if (!rec.brake && i.throttle < -0.12 && toApex > 0 && c.needsBrake) {
      const ideal = brakePointFor(line, this.profile, c, i.speed);
      rec.brake = { delta: ideal === null ? 0 : line.delta(ideal, i.s) };
    }
    if (line.delta(c.sEntry, i.s) > -MEASURE_BEFORE && line.delta(i.s, c.sExit) > -MEASURE_AFTER) rec.minSpeed = Math.min(rec.minSpeed, i.speed);
    if (Math.abs(toApex) < 0.8) rec.apexMiss = Math.min(rec.apexMiss, Math.abs(i.offset));

    if (line.delta(c.to, i.s) >= 0 && line.delta(c.sApex, i.s) > 0) {
      if (this.complete) events.push({ type: 'corner', result: judgeCorner(c, rec) });
      this.index = (this.index + 1) % this.corners.length;
      this.rec = freshRecording();
      this.nextCount = 3;
      this.announced = false;
      this.complete = true;
    }
    return events;
  }
}

const freshRecording = (): Recording => ({ time: 0, minSpeed: Infinity, apexMiss: Infinity, offTrack: false, hit: false });

/** Wählt den einen Hinweis, der am meisten bringt. */
export function judgeCorner(corner: RaceCorner, rec: Recording): CornerResult {
  const result = {
    corner,
    brakeDelta: rec.brake?.delta,
    minSpeed: Number.isFinite(rec.minSpeed) ? rec.minSpeed : 0,
    apexMiss: Number.isFinite(rec.apexMiss) ? rec.apexMiss : 0,
    loss: rec.time - corner.idealTime,
  };
  const slow = corner.idealMinimum - result.minSpeed;
  const tip = ((): Tip => {
    if (rec.offTrack) return result.brakeDelta !== undefined && result.brakeDelta > 0.6 ? 'brakeLate' : 'offTrack';
    if (rec.hit) return result.brakeDelta !== undefined && result.brakeDelta > 0.6 ? 'brakeLate' : 'barrier';
    if (result.brakeDelta === undefined) {
      if (corner.needsBrake && slow < -0.6) return 'noBrake';
    } else if (result.brakeDelta > 0.9) return 'brakeLate';
    // Früh angebremst, aber keine Zeit verloren: Das ist kein Fehler.
    else if (result.brakeDelta < -1.2 && result.loss > 0.05) return 'brakeEarly';
    if (slow < -0.8 && result.apexMiss > 0.6) return 'tooFast';
    if (result.apexMiss > 0.6) return 'missedApex';
    if (slow > 0.9) return 'tooSlow';
    // Kurve in Ordnung, Zeit trotzdem weg: Sie ging auf der Geraden davor verloren.
    if (result.loss > 0.35) return 'lowGas';
    return 'clean';
  })();
  return { ...result, tip };
}
