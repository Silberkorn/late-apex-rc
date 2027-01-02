import { describe, expect, it } from 'vitest';
import { CARPET, CLAY } from '../src/sim/car';
import { CARS } from '../src/sim/carSpec';
import { carAt, drive } from './helpers';

const origin = { x: 0, y: 0, heading: Math.PI / 2 };

describe('Auto', () => {
  it('lenkt nach rechts, wenn das Lenkrad nach rechts gedreht wird', () => {
    const car = carAt(CARS.trainer, origin, 1.5);
    drive(car, 1, { steer: 0.5, throttle: 0.5 });
    expect(car.x).toBeGreaterThan(0.1);
    expect(car.yawRate).toBeLessThan(0);
  });

  it('fährt nach dem Zurücklenken wieder geradeaus', () => {
    const car = carAt(CARS.trainer, origin, 1.7);
    drive(car, 1, { steer: 0.6, throttle: 0.5 });
    drive(car, 0.6, { steer: 0, throttle: 0.5 });
    expect(Math.abs(car.yawRate)).toBeLessThan(0.05);
  });

  it('der Allrad-Buggy lenkt bei halber Lenkung nicht viel schärfer ein als der klassische', () => {
    for (const surface of [CLAY, CARPET]) for (const speed of [4, 6]) {
      const turning = [CARS.buggyClassic, CARS.buggy4wd].map((spec) => {
        const car = carAt(spec, origin, speed);
        let most = 0;
        for (let i = 0; i < 240; i++) {
          car.update(1 / 240, { steer: 0.5, throttle: 0.4 }, surface);
          most = Math.max(most, Math.abs(car.yawRate));
        }
        return most;
      });
      expect(turning[1]!).toBeLessThan(turning[0]! * 1.06);
    }
  });

  it('der Allrad-Buggy zieht aus dem Stand viel kräftiger an als der klassische', () => {
    const [classic, awd] = [CARS.buggyClassic, CARS.buggy4wd].map((spec) => {
      const car = carAt(spec, origin);
      for (let i = 0; i < 120; i++) car.update(1 / 240, { steer: 0, throttle: 1 }, CARPET);
      return car.speed;
    });
    expect(awd!).toBeGreaterThan(classic! * 2);
  });

  it('kommt der Höchstgeschwindigkeit nahe, überschreitet sie aber nicht', () => {
    for (const spec of Object.values(CARS)) {
      const car = carAt(spec, origin);
      drive(car, 12, { steer: 0, throttle: 1 });
      expect(car.vx).toBeGreaterThan(spec.topSpeed * 0.75);
      expect(car.vx).toBeLessThanOrEqual(spec.topSpeed * 1.02);
    }
  });

  it('bremst bis zum Stand und fährt erst nach Neutral rückwärts', () => {
    const car = carAt(CARS.club, origin, 8);
    drive(car, 3, { steer: 0, throttle: -1 });
    expect(Math.abs(car.vx)).toBeLessThan(0.05);
    drive(car, 0.2, { steer: 0, throttle: 0 });
    drive(car, 1, { steer: 0, throttle: -1 });
    expect(car.vx).toBeLessThan(-0.3);
  });

  it('bleibt bei jeder Eingabe numerisch stabil', () => {
    for (const spec of Object.values(CARS)) {
      const car = carAt(spec, origin, 6);
      for (let i = 0; i < 2000; i++) {
        car.update(1 / 60, { steer: Math.sin(i * 0.9) > 0 ? 1 : -1, throttle: Math.sin(i * 0.13) });
        expect(Number.isFinite(car.x + car.y + car.heading)).toBe(true);
        expect(car.speed).toBeLessThan(20);
      }
    }
  });

  it('dreht sich bei Vollgas und Volleinschlag nicht weg (gutmütiger 4WD)', () => {
    const car = carAt(CARS.club, origin, 6);
    drive(car, 1.5, { steer: 1, throttle: 0.6 });
    expect(Math.abs(Math.atan2(car.vy, car.vx))).toBeLessThan(0.35);
  });
});
