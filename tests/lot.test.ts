import { describe, expect, it } from 'vitest';
import { BRAKE_LANE, LOOP_IDS, LOOPS, loopCones, loopPath, LOT_SPACE } from '../src/courses/parking';
import { BRAKE_TRIES, brakeDriver, brakePlan, BrakeSession, type BrakeVerdict } from '../src/session/brakeSession';
import { LoopSession, type LoopEvent } from '../src/session/loopSession';
import { holdSpeed, idealSteer } from '../src/sim/autopilot';
import type { DriverInput } from '../src/sim/car';
import { CARS, type CarId } from '../src/sim/carSpec';
import { FRAME } from './helpers';

const IDS = Object.keys(CARS) as CarId[];
const FULL = { gas: 1, brake: 1 };

describe('Bremsübung', () => {
  const run = (s: BrakeSession, drive: (s: BrakeSession) => DriverInput) => {
    for (let t = 0; t < 120 && s.state !== 'finished'; t += FRAME) s.update(FRAME, drive(s));
    return s;
  };

  it.each(IDS)('passt auf den Platz und ist zu schaffen: %s', (id) => {
    for (const pedals of [FULL, { gas: 0.3, brake: 0.3 }, { gas: 1, brake: 0.3 }]) {
      const plan = brakePlan(CARS[id], pedals);
      expect(plan.box).toBeLessThanOrEqual(BRAKE_LANE.lastBox);
      expect(plan.line - BRAKE_LANE.start).toBeGreaterThan(3);
      const s = run(new BrakeSession(CARS[id], pedals), (b) => {
        const { throttle } = brakeDriver(b);
        return { steer: 0, throttle: throttle * (throttle > 0 ? pedals.gas : pedals.brake), trigger: throttle };
      });
      expect(s.tries.map((x) => x.verdict)).toEqual(Array(BRAKE_TRIES).fill('inBox'));
      expect(s.stars).toBe(3);
    }
  });

  it('nennt, was schiefging, und ignoriert das Lenkrad', () => {
    const stop = (drive: (s: BrakeSession) => number): BrakeVerdict => {
      const s = run(new BrakeSession(CARS.stock, FULL), (b) => ({ steer: 1, throttle: b.state === 'ready' ? 1 : b.state === 'driving' ? drive(b) : 0 }));
      expect(s.car.y).toBe(BRAKE_LANE.y);
      return s.advice;
    };
    expect(stop((b) => (b.car.x < b.plan.line - 2 ? 1 : -1))).toBe('tooShort');
    expect(stop((b) => (b.car.x < b.plan.box - 0.5 ? 1 : -1))).toBe('tooLong');
    expect(stop(() => 1)).toBe('tooLong');
    expect(stop((b) => (b.car.x < b.plan.box - 0.3 ? holdSpeed(b.car, 1.5) : -1))).toBe('tooSlow');
  });

  it('wertet Ausrollen nicht als Bremsen und lässt das Auto nicht rückwärts vom Platz', () => {
    const roll = new BrakeSession(CARS.trainer, FULL);
    for (let t = 0; t < 60 && !roll.tries.length; t += FRAME) roll.update(FRAME, { steer: 0, throttle: roll.state === 'ready' || roll.car.x < BRAKE_LANE.start + 4.8 ? 1 : 0 });
    expect(roll.tries[0]!.verdict).toBe('noBrake');
    const back = new BrakeSession(CARS.stock, FULL);
    back.update(FRAME, { steer: 0, throttle: 1 });
    for (let t = 0; t < 10; t += FRAME) back.update(FRAME, { steer: 0, throttle: t % 1 < 0.3 ? 0 : -1 });
    expect(back.car.x).toBeGreaterThanOrEqual(BRAKE_LANE.start - 0.1);
  });

  it('startet erst wieder, wenn der Hebel los war', () => {
    const s = new BrakeSession(CARS.trainer, FULL);
    for (let t = 0; t < 30 && s.state !== 'stopped'; t += FRAME) s.update(FRAME, brakeDriver(s));
    for (let t = 0; t < 4; t += FRAME) s.update(FRAME, { steer: 0, throttle: 1 });
    expect(s.state).toBe('stopped');
    s.update(FRAME, { steer: 0, throttle: 0 });
    expect(s.state).toBe('ready');
  });
});

describe('Rundkurse ohne Ende', () => {
  const go = (s: LoopSession, seconds: number, drive: (s: LoopSession) => DriverInput) => {
    const events: LoopEvent[] = s.update(FRAME, { steer: 0, throttle: 1 });
    for (let t = 0; t < seconds; t += FRAME) events.push(...s.update(FRAME, drive(s)));
    return events;
  };
  const follow = (s: LoopSession): DriverInput => ({ steer: idealSteer(s.car, s.path, s.s), throttle: holdSpeed(s.car, 2.5) });

  it('halten die Fahrbahn frei und bleiben auf dem Platz', () => {
    for (const id of LOOP_IDS) {
      const path = loopPath(LOOPS[id]);
      for (const c of loopCones(LOOPS[id])) {
        expect(Math.abs(path.project(c).offset)).toBeGreaterThan(0.85);
        expect(c.x > LOT_SPACE.minX && c.x < LOT_SPACE.maxX && c.y > LOT_SPACE.minY && c.y < LOT_SPACE.maxY).toBe(true);
      }
    }
    const radii = loopPath(LOOPS.rundkurs).corners();
    expect(new Set(radii.map((c) => c.dir)).size).toBe(2);
  });

  it.each(LOOP_IDS.flatMap((loop) => IDS.map((id) => [loop, id] as const)))('lassen sich endlos umrunden, mit Hinweisen in jeder Runde: %s, %s', (loop, id) => {
    const s = new LoopSession(loop, CARS[id], 'full');
    const events = go(s, 120, (o) => ({ steer: idealSteer(o.car, o.path, o.s), throttle: holdSpeed(o.car, 1.9) }));
    const corners = s.path.corners();
    expect(s.laps).toBeGreaterThan(3);
    expect(events.filter((e) => e.type === 'cone')).toEqual([]);
    const count = (type: LoopEvent['type']) => events.filter((e) => e.type === type).length;
    expect(count('turnIn')).toBeGreaterThanOrEqual(corners.length * s.laps);
    expect(count('unwind')).toBeGreaterThanOrEqual(corners.length * s.laps * 0.9);
    expect(events.some((e) => e.type === 'direction')).toBe(false);
  });

  it('wechselt mit, wenn man andersherum fährt, und stellt Pylonen wieder auf', () => {
    const s = new LoopSession('oval', CARS.trainer, 'full');
    const start = s.paths[-1].at(0);
    s.car.reset(start.x, start.y, start.heading, 1);
    expect(go(s, 3, (o) => ({ steer: idealSteer(o.car, o.paths[-1], o.paths[-1].project(o.car).s), throttle: 0.6 })).some((e) => e.type === 'direction' && e.dir === -1)).toBe(true);
    s.cones[3]!.hit = true;
    const events = go(s, 60, follow);
    expect(s.laps).toBeGreaterThan(2);
    expect(s.cones.some((c) => c.hit)).toBe(false);
    expect(events.some((e) => e.type === 'turnIn' && e.dir === -1)).toBe(true);
  });

  it('bleibt auf dem Platz, wenn man nur geradeaus fährt', () => {
    const s = new LoopSession('oval', CARS.club, 'none');
    go(s, 10, () => ({ steer: 0, throttle: 1 }));
    expect(s.car.x).toBeLessThanOrEqual(LOT_SPACE.maxX);
    expect(s.laps).toBe(0);
  });
});
