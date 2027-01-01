import { COUNT_INTERVAL } from '../coach/braking';
import { clamp } from '../core/math';
import { BRAKE_LANE } from '../courses/parking';
import { Car, lever, type DriverInput } from '../sim/car';
import type { CarSpec, PedalLimits } from '../sim/carSpec';

export const BRAKE_TRIES = 5;
/** Pause nach dem Anhalten, damit man sieht, wo das Auto steht, s */
const LOOK = 1.6;
/** Mit weniger Anteil am möglichen Tempo ist das Anhalten zu leicht. */
const ENOUGH_SPEED = 0.7;

export type BrakeVerdict = 'inBox' | 'tooShort' | 'tooLong' | 'tooSlow' | 'noBrake';

export interface BrakeTry {
  verdict: BrakeVerdict;
  /** m zur Mitte der Box, positiv = zu weit gefahren */
  miss: number;
}

export type BrakeLaneEvent = { type: 'start' } | { type: 'count'; n: 0 | 1 | 2 | 3 } | { type: 'try'; result: BrakeTry } | { type: 'again' } | { type: 'finish' };

export interface BrakePlan {
  /** Ab hier bremsen, m auf der Bahn */
  line: number;
  /** Mitte der Box */
  box: number;
  /** Tempo an der Linie mit vollem Gas, m/s */
  speed: number;
  /** Kürzester Bremsweg, m */
  distance: number;
}

/** Linie und Box passend zum Auto und zu seinen Grenzen für Gas und Bremse. Gerechnet wird mit der Fahrphysik selbst. */
export function brakePlan(spec: CarSpec, pedals: PedalLimits): BrakePlan {
  const dt = 1 / 120;
  for (let runUp = BRAKE_LANE.longestRunUp; ; runUp -= 0.5) {
    const car = new Car(spec);
    car.reset(BRAKE_LANE.start, BRAKE_LANE.y, 0);
    const line = BRAKE_LANE.start + runUp;
    for (let t = 0; car.x < line && t < 30; t += dt) car.update(dt, { steer: 0, throttle: pedals.gas });
    const [speed, from] = [car.vx, car.x];
    for (let t = 0; car.vx > 0.05 && t < 30; t += dt) car.update(dt, { steer: 0, throttle: -pedals.brake });
    const distance = car.x - from;
    // Etwas Luft: Wer an der Linie bremst, muss nicht voll bremsen.
    const box = line + distance * 1.3 + 0.2;
    if (box <= BRAKE_LANE.lastBox || runUp <= 3) return { line, box, speed, distance };
  }
}

/** Gas geben, geradeaus fahren, in der Box anhalten. Das Lenkrad hat keine Wirkung. */
export class BrakeSession {
  readonly car: Car;
  readonly plan: BrakePlan;
  readonly tries: BrakeTry[] = [];
  state: 'ready' | 'driving' | 'stopped' | 'finished' = 'ready';
  private topSpeed = 0;
  private nextCount = 3;
  private waited = 0;
  private braked = false;

  constructor(spec: CarSpec, pedals: PedalLimits) {
    this.plan = brakePlan(spec, pedals);
    this.car = new Car(spec);
    this.toStart();
  }

  /** Der Helfer stellt das Auto an den Start zurück; ein laufender Versuch beginnt von vorn. */
  marshal(): void {
    if (this.state === 'driving' || (this.state === 'stopped' && this.tries.length < BRAKE_TRIES)) this.toStart();
  }

  private toStart(): void {
    this.car.reset(BRAKE_LANE.start, BRAKE_LANE.y, 0);
    this.state = 'ready';
    this.topSpeed = 0;
    this.nextCount = 3;
    this.waited = 0;
    this.braked = false;
  }

  get inBox(): number {
    return this.tries.filter((t) => t.verdict === 'inBox').length;
  }

  get stars(): 1 | 2 | 3 {
    return this.inBox >= BRAKE_TRIES - 1 ? 3 : this.inBox >= 2 ? 2 : 1;
  }

  /** Was am häufigsten schiefging; bei drei Sternen gibt es nichts zu verbessern. */
  get advice(): BrakeVerdict {
    if (this.stars === 3) return 'inBox';
    const count = (v: BrakeVerdict) => this.tries.filter((t) => t.verdict === v).length;
    return (['noBrake', 'tooSlow', 'tooLong', 'tooShort'] as const).reduce((a, b) => (count(b) > count(a) ? b : a));
  }

  /** Es geht erst weiter, wenn der Hebel einmal los war. */
  get waitsForRelease(): boolean {
    return this.state === 'stopped' && this.waited >= LOOK;
  }

  update(dt: number, input: DriverInput): BrakeLaneEvent[] {
    const { car, plan } = this;
    switch (this.state) {
      case 'ready':
        if (lever(input) < 0.4) return [];
        this.state = 'driving';
        return [{ type: 'start' }];
      case 'finished':
        return [];
      case 'stopped':
        this.waited += dt;
        // Erst loslassen, sonst fährt das Auto mit noch gezogenem Hebel sofort wieder los.
        if (this.waited < LOOK || Math.abs(lever(input)) > 0.15) return [];
        if (this.tries.length >= BRAKE_TRIES) {
          this.state = 'finished';
          return [{ type: 'finish' }];
        }
        this.toStart();
        return [{ type: 'again' }];
    }
    car.update(dt, { steer: 0, throttle: input.throttle });
    // Rückwärts geht es nicht vom Platz.
    if (car.x < BRAKE_LANE.start) car.reset(BRAKE_LANE.start, BRAKE_LANE.y, 0);
    this.braked ||= car.vx > 0.3 && lever(input) < -0.1;
    this.topSpeed = Math.max(this.topSpeed, car.vx);
    const events: BrakeLaneEvent[] = [];
    const eta = (plan.line - car.x) / Math.max(0.5, car.vx);
    while (this.nextCount >= 0 && eta <= this.nextCount * COUNT_INTERVAL) {
      // Nach einem Ruckler nur die letzte fällige Zahl melden.
      if (this.nextCount === 0 || eta > (this.nextCount - 1) * COUNT_INTERVAL) events.push({ type: 'count', n: this.nextCount as 0 | 1 | 2 | 3 });
      this.nextCount--;
    }
    const gone = car.x > BRAKE_LANE.end;
    const standing = this.topSpeed > 0.5 && car.vx < 0.08;
    if (gone || standing) events.push({ type: 'try', result: this.judge() });
    return events;
  }

  private judge(): BrakeTry {
    const miss = this.car.x - this.plan.box;
    const fast = this.topSpeed >= this.plan.speed * ENOUGH_SPEED;
    const verdict: BrakeVerdict = miss > BRAKE_LANE.boxHalf ? 'tooLong' : !fast ? 'tooSlow' : !this.braked ? 'noBrake' : miss < -BRAKE_LANE.boxHalf ? 'tooShort' : 'inBox';
    const result = { verdict, miss };
    this.tries.push(result);
    this.state = 'stopped';
    this.car.reset(clamp(this.car.x, BRAKE_LANE.start, BRAKE_LANE.end), BRAKE_LANE.y, 0);
    return result;
  }
}

/** Bremst so, dass das Auto in der Mitte der Box steht. Für die Vorführfahrt und Tests. */
export function brakeDriver({ car, plan, state }: BrakeSession): DriverInput {
  if (state === 'ready') return { steer: 0, throttle: 1 };
  if (state !== 'driving') return { steer: 0, throttle: 0 };
  if (car.x < plan.line) return { steer: 0, throttle: 1 };
  const left = Math.max(0.02, plan.box - car.x);
  const full = plan.speed ** 2 / (2 * plan.distance);
  return { steer: 0, throttle: -clamp(car.vx ** 2 / (2 * left * full), 0.05, 1) };
}
