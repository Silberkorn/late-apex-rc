import { UnwindCoach, type CoachEvent } from '../coach/unwind';
import { clamp, lerp, wrapAngle, type Vec2 } from '../core/math';
import type { Path } from '../core/path';
import type { HelpLevel } from '../core/storage';
import { LOOPS, loopCones, loopPath, LOT_SPACE, type LoopId } from '../courses/parking';
import { idealSteer } from '../sim/autopilot';
import { Car, lever, type DriverInput } from '../sim/car';
import type { CarSpec } from '../sim/carSpec';
import { makeCone, updateCones, type Cone } from './cones';
import { REACTION } from './parkingSession';

/** So lange muss man andersherum fahren, bis die Hilfen mitwechseln, s */
const TURN_ROUND = 0.8;
/** Weiter weg vom Weg gibt es keine Hinweise zum Lenken, m */
const NEAR = 2;

export type LoopEvent = CoachEvent | { type: 'start' } | { type: 'cone' } | { type: 'lap'; seconds: number } | { type: 'direction'; dir: 1 | -1 };

/** Endlos auf einem Rundkurs aus Pylonen, links oder rechts herum. Zählt Runden, bewertet aber nicht. */
export class LoopSession {
  readonly car: Car;
  readonly cones: Cone[];
  /** Wege links und rechts herum, beide beginnen vor dem Fahrer. */
  readonly paths: Record<1 | -1, Path>;
  dir: 1 | -1 = 1;
  state: 'ready' | 'driving' = 'ready';
  guide = 0;
  laps = 0;
  lapTime = 0;
  s = 0;
  /** Weg seit Beginn der Runde, m */
  private progress = 0;
  private wrongFor = 0;
  private coach: UnwindCoach | null;

  private readonly places: Vec2[];

  constructor(id: LoopId, spec: CarSpec, private readonly help: HelpLevel) {
    const loop = LOOPS[id];
    this.paths = { 1: loopPath(loop), [-1]: loopPath(loop, -1) } as Record<1 | -1, Path>;
    this.places = loopCones(loop);
    this.cones = this.places.map(makeCone);
    const start = this.path.at(0);
    this.car = new Car(spec);
    this.car.reset(start.x, start.y, start.heading);
    this.coach = this.newCoach();
  }

  get path(): Path {
    return this.paths[this.dir];
  }

  private newCoach = (): UnwindCoach => new UnwindCoach(this.path, REACTION[this.help]);

  update(dt: number, input: DriverInput): LoopEvent[] {
    const { car } = this;
    if (this.state === 'ready') {
      if (lever(input) < 0.4) return [];
      this.state = 'driving';
      return [{ type: 'start' }];
    }
    const events: LoopEvent[] = [];
    car.update(dt, input);
    const x = clamp(car.x, LOT_SPACE.minX, LOT_SPACE.maxX);
    const y = clamp(car.y, LOT_SPACE.minY, LOT_SPACE.maxY);
    if (x !== car.x || y !== car.y) Object.assign(car, { x, y, vx: car.vx * 0.5, vy: 0 });
    if (updateCones(this.cones, car, dt)) events.push({ type: 'cone' });
    this.lapTime += dt;

    const p = this.path.project(car);
    const here = this.path.at(p.s);
    const turned = wrapAngle(car.heading - here.heading);
    this.progress += this.path.delta(this.s, p.s);
    this.s = p.s;
    this.guide = lerp(this.guide, idealSteer(car, this.path, this.s), 1 - Math.exp(-14 * dt));

    this.wrongFor = Math.cos(turned) < -0.5 && car.vx > 0.5 ? this.wrongFor + dt : 0;
    if (this.wrongFor > TURN_ROUND) {
      this.dir = this.dir === 1 ? -1 : 1;
      this.s = this.path.project(car).s;
      this.restartLap();
      // Hinweise erst wieder ab Beginn der Runde, sonst beziehen sie sich auf die falsche Kurve.
      this.coach = null;
      events.push({ type: 'direction', dir: this.dir });
      return events;
    }
    if (this.progress >= this.path.length) {
      this.laps++;
      events.push({ type: 'lap', seconds: this.lapTime });
      this.restartLap();
    }
    if (Math.abs(p.offset) > NEAR || Math.cos(turned) < 0) this.coach = null;
    else if (this.coach) {
      events.push(...this.coach.update({ dt, s: p.s, heading: here.heading + turned, yawRate: car.yawRate, speed: car.speed, steer: input.steer }));
      if (this.coach.done) this.coach = null;
    } else if (p.s < 1) this.coach = this.newCoach();
    return events;
  }

  /** Der Helfer stellt das Auto auf die Linie, neben der es gerade ist. */
  marshal(): void {
    const p = this.path.at(this.path.project(this.car).s);
    this.car.reset(p.x, p.y, p.heading);
    this.coach = null;
  }

  /** Umgefallene Pylonen stehen in der nächsten Runde wieder. */
  private restartLap(): void {
    this.progress = 0;
    this.lapTime = 0;
    this.wrongFor = 0;
    this.cones.forEach((c, i) => Object.assign(c, makeCone(this.places[i]!)));
  }
}
