import type { Corner, Path } from '../core/path';

/**
 * Trainer für das Zurücklenken. Im RC-Rennsport wird das Lenkrad nie losgelassen,
 * sondern gleichmäßig auf null zurückgeführt. Bewertet wird deshalb,
 *  1. ob man rechtzeitig damit anfängt (Maß: wie weit dreht das Auto über das Ziel hinaus) und
 *  2. ob er führt, statt das Lenkrad zurückschnappen zu lassen.
 */
export type Verdict = 'clean' | 'ok' | 'late' | 'missed' | 'snapped' | 'short';

export interface CornerScore {
  verdict: Verdict;
  stars: 1 | 2 | 3;
  /** Grad, die das Auto über die Zielrichtung hinaus gedreht hat */
  overshootDeg: number;
  /** Sekunden für den Weg des Lenkrads zurück zur Mitte */
  unwindSeconds: number;
}

export type CoachEvent = { type: 'turnIn'; dir: 1 | -1 } | { type: 'unwind' } | { type: 'score'; score: CornerScore };

/** So lange dauert ruhiges Zurückführen; daraus folgt, wann man anfangen muss. */
const UNWIND_TIME = 0.55;
/** Verzögerung von Servo und Auto */
const CAR_LAG = 0.08;
/** Schneller als das schafft es nur die Feder im Lenkrad. Knapp gewählt: Zügiges Führen soll nichts kosten. */
const SNAP_SECONDS = 0.1;
/** So weit schlägt das Lenkrad nur beim Loslassen auf die Gegenseite; darunter ist es eine Korrektur. */
const SNAP_COUNTER = 0.45;
const DEG = 180 / Math.PI;

export interface UnwindInput {
  dt: number;
  s: number;
  heading: number;
  yawRate: number;
  speed: number;
  /** Einschlag nach Expo: In Lenkradstellung würden kleine Korrekturen um die Mitte als Lenken zählen. */
  steer: number;
}

export class UnwindCoach {
  readonly corners: Corner[];
  readonly scores: CornerScore[] = [];
  /** Jetzt müsste zurückgelenkt werden, das Rad ist aber noch eingeschlagen. */
  overdue = false;
  /** Die Ansage läuft (kurz vor dem idealen Moment bis zum Ende des Zurücklenkens). */
  cueActive = false;

  private index = 0;
  private announced = false;
  private cued = false;
  /**
   * Einschlag, der gerade gehalten wird. Folgt langsam nach unten, falls er in der Kurve
   * weniger braucht, aber nie unter 60 % des Höchstwerts: Sonst würde ein sehr ruhiges
   * Zurückführen als weiteres Halten gelten.
   */
  private held = 0;
  private peak = 0;
  /** In dieser Kurve wurde schon spürbar eingelenkt. */
  private steered = false;
  private time = 0;
  private lastHeldAt = 0;
  private centred: { at: number; seconds: number; wait: number; counter: boolean } | null = null;
  private overshoot = 0;

  /** `reaction`: so viele Sekunden vor dem idealen Moment kommt die Ansage. */
  constructor(path: Path, private readonly reaction: number) {
    this.corners = path.corners();
  }

  get done(): boolean {
    return this.index >= this.corners.length;
  }

  get stars(): 1 | 2 | 3 {
    if (this.scores.length === 0) return 1;
    const mean = this.scores.reduce((sum, c) => sum + c.stars, 0) / this.scores.length;
    return Math.max(1, Math.floor(mean + 0.34)) as 1 | 2 | 3;
  }

  update(i: UnwindInput): CoachEvent[] {
    const events: CoachEvent[] = [];
    const corner = this.corners[this.index];
    this.overdue = false;
    this.cueActive = false;
    if (!corner) return events;
    this.time += i.dt;

    if (!this.announced && corner.sEntry - i.s < i.speed * 0.45) {
      this.announced = true;
      events.push({ type: 'turnIn', dir: corner.dir });
    }
    if (i.s < corner.sEntry - 1) return events;

    const into = -corner.dir * i.steer;
    const remaining = corner.dir * (corner.exitHeading - i.heading);
    const turning = Math.max(0, corner.dir * i.yawRate);
    this.overshoot = Math.max(this.overshoot, -remaining);

    this.peak = Math.max(this.peak, into);
    this.held = Math.max(into, this.held - 0.3 * i.dt, this.peak * 0.6);
    if (into > 0.2 && into >= this.held * 0.8) {
      this.steered = true;
      this.lastHeldAt = this.time;
      this.centred = null;
    }

    const lead = UNWIND_TIME / 2 + CAR_LAG;
    const holding = into > 0.2 && into >= this.held * 0.8;
    if (!this.cued && into > 0.2 && remaining <= turning * (lead + this.reaction)) {
      this.cued = true;
      events.push({ type: 'unwind' });
    }
    this.cueActive = this.cued && this.centred === null;
    this.overdue = holding && remaining <= turning * lead;

    if (into < Math.min(0.12, this.held * 0.4) && this.steered && !this.centred && remaining * DEG < 30) {
      this.centred = { at: this.time, seconds: this.time - this.lastHeldAt, wait: 0, counter: false };
    }
    if (this.centred) {
      this.centred.wait += i.dt;
      if (into < -SNAP_COUNTER && !this.oppositeCornerNear(corner)) this.centred.counter = true;
    }

    const next = this.corners[this.index + 1];
    const settled = this.centred && (this.centred.wait > 0.5 || (next && i.s > next.sEntry - 0.2));
    const spunAway = -remaining * DEG > 100;
    const ranWide = i.s > corner.sExit + 2 && (remaining * DEG > 30 || !this.steered);
    if (settled || spunAway || ranWide) {
      const score = this.judge(corner, spunAway, ranWide);
      this.scores.push(score);
      events.push({ type: 'score', score });
      this.nextCorner();
    }
    return events;
  }

  private judge(corner: Corner, spunAway: boolean, ranWide: boolean): CornerScore {
    const overshootDeg = Math.max(0, this.overshoot * DEG);
    const unwindSeconds = this.centred?.seconds ?? 0;
    const base = { overshootDeg, unwindSeconds };
    if (spunAway) return { ...base, verdict: 'missed', stars: 1 };
    if (ranWide) return { ...base, verdict: 'short', stars: 1 };
    if (overshootDeg > 22) return { ...base, verdict: 'late', stars: 1 };
    // Folgt sofort die Gegenkurve (Slalom), ist zügiges Umlenken richtig.
    const mayBeQuick = this.oppositeCornerNear(corner);
    if (!mayBeQuick && (unwindSeconds < SNAP_SECONDS || this.centred?.counter)) return { ...base, verdict: 'snapped', stars: 2 };
    if (overshootDeg > 13) return { ...base, verdict: 'ok', stars: 2 };
    return { ...base, verdict: 'clean', stars: 3 };
  }

  private oppositeCornerNear(corner: Corner): boolean {
    const next = this.corners[this.index + 1];
    return !!next && next.dir !== corner.dir && next.sEntry - corner.sExit < 2.5;
  }

  private nextCorner(): void {
    this.index++;
    this.announced = false;
    this.cued = false;
    this.held = 0;
    this.peak = 0;
    this.steered = false;
    this.centred = null;
    this.overshoot = 0;
    this.lastHeldAt = this.time;
    this.overdue = false;
    this.cueActive = false;
  }
}
