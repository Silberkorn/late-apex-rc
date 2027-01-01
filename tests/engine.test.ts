import { describe, expect, it } from 'vitest';
import { coastLoop, doppler, flutterLoop, hearing, noiseLoop, pullLoop, rattleLoop, soundLevels, type CarSound } from '../src/coach/engineSound';
import { CARS } from '../src/sim/carSpec';
import { carAt, drive } from './helpers';

const RATE = 48000;
const at = (change: Partial<CarSound>): CarSound => ({ vx: 8, motorLoad: 0, slide: 0, gearRatio: 5, wheelRadius: 0.032, onGrass: false, ...change });

describe('Fahrklang', () => {
  it('ist im Stand still und wird mit dem Tempo höher und lauter', () => {
    const still = soundLevels(at({ vx: 0, motorLoad: 1, slide: 1 }));
    expect([still.coast, still.pull, still.roll, still.scrub, still.rattle]).toEqual([0, 0, 0, 0, 0]);
    const slow = soundLevels(at({ vx: 3, motorLoad: 0.5 }));
    const fast = soundLevels(at({ vx: 12, motorLoad: 0.5 }));
    expect(fast.revs).toBeCloseTo(slow.revs * 4);
    expect(fast.pull).toBeGreaterThan(slow.pull);
    expect(fast.roll).toBeGreaterThan(slow.roll);
  });

  it('hat im Sprung kein Rollgeräusch, der Motor läuft weiter', () => {
    const air = soundLevels(at({ airborne: true, motorLoad: 1 }));
    expect([air.roll, air.rattle]).toEqual([0, 0]);
    expect(air.pull).toBeGreaterThan(0);
  });

  it('lässt Gas, Rollen und Bremsen unterscheiden', () => {
    const [gas, free, brake] = [1, 0, -1].map((motorLoad) => soundLevels(at({ motorLoad })).pull);
    expect(free).toBe(0);
    expect(brake).toBeGreaterThan(0.1);
    expect(gas).toBeGreaterThan(brake!);
  });

  it('bekommt vom Auto, was Motor und Reifen gerade tun', () => {
    const car = carAt(CARS.club, { x: 0, y: 0, heading: 0 }, 9);
    drive(car, 0.1, { steer: 0, throttle: 1 });
    expect(car.motorLoad).toBeGreaterThan(0.5);
    expect(car.slide).toBe(0);
    drive(car, 0.1, { steer: 0, throttle: 0 });
    expect(car.motorLoad).toBe(0);
    drive(car, 0.1, { steer: 0, throttle: -1 });
    expect(car.motorLoad).toBe(-1);
    const wild = carAt(CARS.club, { x: 0, y: 0, heading: 0 }, 11);
    drive(wild, 0.3, { steer: 1, throttle: 0 });
    expect(wild.slide).toBeGreaterThan(0.3);
  });

  it('klingt weiter weg leiser und dumpfer und kommt von der richtigen Seite', () => {
    const ear = { x: 0, y: -3, height: 2, right: { x: 1, y: 0 } };
    const near = hearing(ear, { x: 2, y: 0 });
    const far = hearing(ear, { x: -12, y: 20 });
    expect(far.gain).toBeLessThan(near.gain / 2);
    expect(far.cutoff).toBeLessThan(near.cutoff);
    expect(near.pan).toBeGreaterThan(0);
    expect(far.pan).toBeLessThan(0);
  });

  it('ist beim Herankommen höher, beim Wegfahren tiefer und ignoriert das Zurücksetzen', () => {
    expect(doppler(10, 9.8, 1 / 60)).toBeGreaterThan(1.02);
    expect(doppler(10, 10.2, 1 / 60)).toBeLessThan(0.98);
    expect(doppler(30, 5, 1 / 60)).toBe(1);
  });

  it('hat Schleifen ohne Übersteuern und ohne Knacken am Übergang', () => {
    for (const loop of [coastLoop(RATE), pullLoop(RATE), noiseLoop(RATE), flutterLoop(RATE), rattleLoop(RATE)]) {
      expect(loop.every((v) => Math.abs(v) < 6)).toBe(true);
      let jump = 0;
      for (let i = 1; i < loop.length; i++) jump = Math.max(jump, Math.abs(loop[i]! - loop[i - 1]!));
      expect(Math.abs(loop[0]! - loop.at(-1)!)).toBeLessThanOrEqual(jump);
    }
  });
});
