import { UnwindCoach, type CoachEvent, type CornerScore } from '../coach/unwind';
import { lerp, type Vec2 } from '../core/math';
import type { HelpLevel } from '../core/storage';
import type { BuiltLesson } from '../courses/parking';
import { GATE_WIDTH } from '../courses/parking';
import { holdSpeed, idealSteer } from '../sim/autopilot';
import { Car, lever, type DriverInput } from '../sim/car';
import { CARS, type CarId } from '../sim/carSpec';
import { makeCone, updateCones, type Cone } from './cones';

/** Auto der Pylonen-Übungen */
export const PARKING_CAR: CarId = 'trainer';

export interface TracePoint extends Vec2 {
  /** Hier hätte schon zurückgelenkt werden müssen. */
  overdue: boolean;
}

export type ParkingEvent = CoachEvent | { type: 'start' } | { type: 'cone' } | { type: 'finish'; result: ParkingResult };

export interface ParkingResult {
  stars: 1 | 2 | 3;
  scores: CornerScore[];
  conesHit: number;
  /** Übung wurde abgebrochen, weil das Auto zu weit weg war. */
  lost: boolean;
  /** Durch das Ziel-Tor gefahren */
  throughGate: boolean;
}

/** Vorlauf der Ansage zum Zurücklenken, s */
export const REACTION: Record<HelpLevel, number> = { full: 0.3, some: 0.2, none: 0 };
const LOST_DISTANCE = 3.6;

/** Ein Durchgang einer Pylonen-Übung, ohne Darstellung und Ton. */
export class ParkingSession {
  readonly car = new Car(CARS[PARKING_CAR]);
  readonly cones: Cone[];
  readonly trace: TracePoint[] = [];
  readonly coach: UnwindCoach;
  state: 'ready' | 'driving' | 'finished' = 'ready';
  /** Sollstellung des Lenkrads für die Marke in der Anzeige */
  guide = 0;
  s = 0;
  private conesHit = 0;
  private lostFor = 0;

  constructor(readonly course: BuiltLesson, help: HelpLevel) {
    const start = course.path.at(0);
    this.car.reset(start.x, start.y, start.heading);
    this.cones = course.cones.map(makeCone);
    this.coach = new UnwindCoach(course.path, REACTION[help]);
  }

  update(dt: number, input: DriverInput): ParkingEvent[] {
    const { car, coach } = this;
    const { path, lesson } = this.course;
    if (this.state === 'ready') {
      if (lever(input) < 0.4) return [];
      this.state = 'driving';
      return [{ type: 'start' }];
    }
    if (this.state === 'finished') {
      car.update(dt, { steer: input.steer, throttle: car.vx > 0.1 ? -0.4 : 0 });
      updateCones(this.cones, car, dt);
      return [];
    }

    this.guide = lerp(this.guide, idealSteer(car, path, this.s), 1 - Math.exp(-14 * dt));
    const throttle = lesson.autoSpeed ? holdSpeed(car, lesson.autoSpeed) : input.throttle;
    car.update(dt, { steer: input.steer, throttle });

    const events: ParkingEvent[] = [];
    const hits = updateCones(this.cones, car, dt);
    if (hits) {
      this.conesHit += hits;
      events.push({ type: 'cone' });
    }
    const p = path.project(car, this.s, 1.5);
    this.s = p.s;
    events.push(
      ...coach.update({ dt, s: p.s, heading: car.heading, yawRate: car.yawRate, speed: car.speed, steer: input.steer }),
    );
    const last = this.trace[this.trace.length - 1];
    if (!last || Math.hypot(last.x - car.x, last.y - car.y) > 0.05) this.trace.push({ x: car.x, y: car.y, overdue: coach.overdue });

    const nearest = path.at(p.s);
    const distance = Math.hypot(car.x - nearest.x, car.y - nearest.y);
    const spun = coach.scores.at(-1)?.verdict === 'missed';
    this.lostFor = distance > LOST_DISTANCE || spun ? this.lostFor + dt : 0;
    if (this.lostFor > 0.8) events.push(this.finish(true, false));
    else if (p.s >= path.length - 0.35) events.push(this.finish(false, Math.abs(p.offset) < GATE_WIDTH / 2));
    return events;
  }

  private finish(lost: boolean, throughGate: boolean): ParkingEvent {
    this.state = 'finished';
    let stars = this.coach.scores.length < this.coach.corners.length ? Math.min(2, this.coach.stars) : this.coach.stars;
    if (this.conesHit > 1 || !throughGate) stars--;
    if (lost) stars = 1;
    return {
      type: 'finish',
      result: { stars: Math.max(1, stars) as 1 | 2 | 3, scores: this.coach.scores, conesHit: this.conesHit, lost, throughGate },
    };
  }
}
