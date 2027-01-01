import { describe, expect, it } from 'vitest';
import type { DriverInput, Ground } from '../src/sim/car';
import { buildCircuit, LAPS_PER_STINT, RaceSession } from '../src/session/raceSession';
import { TRACKS } from '../src/courses/tracks';
import { FreeDrive } from '../src/session/freeDrive';
import { raceDriver } from '../src/sim/autopilot';
import { Car } from '../src/sim/car';
import { CARS, GRAVITY, tipLimit, type CarSpec } from '../src/sim/carSpec';
import { carAt, FRAME } from './helpers';

const van: CarSpec = CARS.monsterVan;
const sway = van.sway!;
const origin = { x: 0, y: 0, heading: 0 };
/** Alles darüber ist kein Einfedern mehr: Die Vorderräder hängen frei. */
const HANGING = 0.95 * (GRAVITY / sway.spring ** 2);
const frontUp = (car: Car) => car.travel[0] < -HANGING;

function run(car: Car, seconds: number, input: DriverInput | ((car: Car, t: number) => DriverInput), watch: (car: Car, t: number) => void = () => {}): Car {
  for (let t = 0; t < seconds; t += FRAME) {
    car.update(FRAME, typeof input === 'function' ? input(car, t) : input);
    watch(car, t);
  }
  return car;
}

describe('Monster-Van: Steigen', () => {
  it('steht ohne Gas ruhig auf allen vier Rädern', () => {
    const car = run(carAt(van, origin), 2, { steer: 0, throttle: 0 });
    expect(car.pitch).toBeCloseTo(0, 3);
    expect(car.roll).toBeCloseTo(0, 3);
    expect(car.z).toBeCloseTo(0, 3);
  });

  it('steigt bei Vollgas aus dem Stand, überschlägt sich nicht und kommt wieder herunter', () => {
    let [up, highest] = [0, 0];
    const car = run(carAt(van, origin), 2.5, { steer: 0, throttle: 1 }, (c) => {
      if (frontUp(c)) up += FRAME;
      highest = Math.max(highest, c.pitch);
    });
    expect(up).toBeGreaterThan(0.4);
    expect(up).toBeLessThan(1.5);
    expect(highest).toBeGreaterThan(0.3);
    // Die Stützrollen halten ihn.
    expect(highest).toBeLessThan(0.65);
    expect(frontUp(car)).toBe(false);
    expect(Math.abs(car.pitch)).toBeLessThan(0.05);
    expect(car.rolledOver).toBe(false);
  });

  it('kommt beim Gaswegnehmen sofort herunter', () => {
    const car = run(carAt(van, origin), 0.35, { steer: 0, throttle: 1 });
    expect(frontUp(car)).toBe(true);
    run(car, 0.4, { steer: 0, throttle: 0 });
    expect(frontUp(car)).toBe(false);
  });

  it('hebt bei halbem Gas nicht ab', () => {
    let up = 0;
    run(carAt(van, origin), 2, { steer: 0, throttle: 0.5 }, (c) => { if (frontUp(c)) up += FRAME; });
    expect(up).toBe(0);
  });

  it('lenkt mit den Vorderrädern in der Luft kaum', () => {
    const turned = (throttle: number) => {
      const car = run(carAt(van, origin), 0.25, { steer: 0, throttle: 1 });
      expect(frontUp(car)).toBe(true);
      if (!throttle) run(car, 0.4, { steer: 0, throttle: 0.3 });
      const before = car.heading;
      run(car, 0.25, { steer: 0.5, throttle: throttle || 0.3 });
      return Math.abs(car.heading - before);
    };
    expect(turned(1)).toBeLessThan(turned(0) * 0.15);
  });

  it('untersteuert unter Vollgas, weil die Vorderräder entlastet sind', () => {
    const yaw = (throttle: number) => {
      let sum = 0;
      run(carAt(van, origin, 2.2), 0.5, { steer: 0.4, throttle }, (c) => { sum += Math.abs(c.yawRate); });
      return sum;
    };
    expect(yaw(1)).toBeLessThan(yaw(0.33) * 0.75);
  });
});

describe('Monster-Van: Kippen', () => {
  it('kippt bei schneller voller Lenkung um und rutscht auf der Seite aus', () => {
    for (const [steer, throttle] of [[1, 0.3], [-1, 0.5], [1, 0.8]] as const) {
      const car = run(carAt(van, origin, 6), 1.5, { steer, throttle });
      expect(car.rolledOver).toBe(true);
      run(car, 3, { steer, throttle: 1 });
      expect(car.speed).toBeLessThan(0.05);
      // Er liegt auf Reifen und Dachkante, nicht im Boden und nicht in der Luft.
      expect(Math.abs(car.roll)).toBeGreaterThan(1.4);
      expect(Math.abs(car.roll)).toBeLessThan(2.3);
      expect(car.z).toBeGreaterThan(-0.01);
      expect(car.z).toBeLessThan(0.08);
    }
  });

  it('schiebt bei vollem Einschlag unter Vollgas geradeaus und kippt, sobald die Vorderräder wieder greifen', () => {
    const car = run(carAt(van, origin, 6), 1, { steer: 1, throttle: 1 });
    expect(car.rolledOver).toBe(false);
    run(car, 1, { steer: 1, throttle: 0.2 });
    expect(car.rolledOver).toBe(true);
  });

  it('ist auf der Seite nicht lenkbar, und reset stellt ihn wieder hin', () => {
    const car = run(carAt(van, origin, 6), 5, { steer: 1, throttle: 0.8 });
    expect(car.rolledOver).toBe(true);
    const before = car.heading;
    run(car, 1, { steer: -1, throttle: 1 });
    expect(car.heading).toBeCloseTo(before, 2);
    car.reset(0, 0, 0);
    expect(car.rolledOver).toBe(false);
    run(car, 1, { steer: 0, throttle: 0.4 });
    expect(car.vx).toBeGreaterThan(1);
    expect(Math.abs(car.roll)).toBeLessThan(0.02);
  });

  it('kippt bei ruhiger Fahrt nicht, auch nicht mit vollem Einschlag im langsamen Kreis', () => {
    for (const input of [{ steer: 0.5, throttle: 0.5 }, { steer: 1, throttle: 0.3 }, { steer: 0.25, throttle: 0.9 }]) {
      let lean = 0;
      const car = run(carAt(van, origin), 8, input, (c) => { lean = Math.max(lean, Math.abs(c.roll)); });
      expect(car.rolledOver).toBe(false);
      expect(lean).toBeLessThan(0.2);
      // Der weiche Aufbau neigt sich trotzdem sichtbar.
      expect(lean).toBeGreaterThan(0.05);
    }
  });

  it('lässt sich mit schon abgehobenen Rädern durch Aufmachen und Gaswegnehmen retten', () => {
    for (const speed of [3.2, 4.5, 6]) {
      let saving = false;
      const car = run(carAt(van, origin, speed), 4, (c) => {
        if (Math.abs(c.roll) > 0.3) saving = true;
        return saving ? { steer: c.roll > 0.1 ? 0.5 : c.roll < -0.1 ? -0.5 : 0, throttle: 0 } : { steer: 1, throttle: speed / van.topSpeed };
      });
      expect(saving, `${speed} m/s`).toBe(true);
      expect(car.rolledOver, `${speed} m/s`).toBe(false);
      expect(Math.abs(car.roll)).toBeLessThan(0.1);
    }
  });

  it('kippt, bevor die Reifen wegrutschen, die anderen Autos nie', () => {
    expect(tipLimit(van)).toBeLessThan(van.grip * GRAVITY);
    expect(tipLimit(CARS.buggy4wd)).toBe(Infinity);
    const car = run(carAt(CARS.buggy4wd, origin, 8), 2, { steer: 1, throttle: 0.8 });
    expect(car.rolledOver).toBe(false);
    expect(car.roll).toBe(0);
  });
});

describe('Monster-Van: Federung und Tempo', () => {
  it('wippt nach einem Fall länger nach als der Allrad-Buggy', () => {
    const flat: Ground = () => 0;
    const settle = (id: 'monsterVan' | 'buggy4wd') => {
      const car = new Car(CARS[id]);
      car.reset(0, 0, 0, 0, flat);
      car.z = 0.15;
      let last = 0;
      for (let t = 0; t < 4; t += FRAME) {
        car.update(FRAME, { steer: 0, throttle: 0 }, undefined, flat);
        if (Math.abs(car.z) > 0.001) last = t;
      }
      expect(car.z).toBeCloseTo(0, 3);
      return last;
    };
    expect(settle('monsterVan')).toBeGreaterThan(settle('buggy4wd') * 1.4);
  });

  it('erreicht rund 24 km/h und ist damit langsamer als die Buggys', () => {
    const car = run(carAt(van, origin), 8, { steer: 0, throttle: 1 });
    expect(car.vx).toBeGreaterThan(6);
    expect(car.vx).toBeLessThan(7);
    expect(van.topSpeed).toBeLessThan(CARS.buggyClassic.topSpeed);
  });

  it('fährt ohne Geländefunktion genauso wie auf ausdrücklich ebenem Boden', () => {
    const [a, b] = [carAt(van, origin, 3), carAt(van, origin, 3)];
    for (let i = 0; i < 300; i++) {
      const input = { steer: Math.sin(i * 0.05) * 0.5, throttle: 0.6 };
      a.update(FRAME, input);
      b.update(FRAME, input, undefined, () => 0);
    }
    expect([a.x, a.y, a.roll]).toEqual([b.x, b.y, b.roll]);
  });
});

describe('Monster-Van: Vorführfahrer', () => {
  it.each(['club', 'hall', 'clay', 'arena'] as const)('%s: alle Runden gültig und ohne Umkippen', (id) => {
    const circuit = buildCircuit(TRACKS[id], van);
    const session = new RaceSession(circuit, van);
    let impact = 0;
    for (let t = 0; t < 200 && session.state !== 'finished'; t += FRAME) {
      session.update(FRAME, session.state === 'ready' ? { steer: 0, throttle: 1 } : raceDriver(session.car, circuit.line, circuit.profile, session.s));
      expect(session.car.rolledOver).toBe(false);
      impact = Math.max(impact, session.impact);
    }
    expect(session.laps).toHaveLength(LAPS_PER_STINT);
    expect(session.laps.every((l) => l.valid)).toBe(true);
    expect(impact).toBe(0);
  });
});

describe('Aufstellen nach dem Umkippen', () => {
  const still = { steer: 0, throttle: 0 };
  const wait = (seconds: number, step: () => void) => { for (let t = 0; t < seconds; t += FRAME) step(); };

  it.each(['hall', 'clay', 'arena'] as const)('stellt ihn beim freien Fahren dort auf, wo er liegt: %s', (id) => {
    const drive = new FreeDrive(buildCircuit(TRACKS[id], van), van);
    const { car } = drive;
    car.roll = 1.6;
    wait(1, () => drive.update(FRAME, still));
    expect(car.rolledOver).toBe(true);
    const { x, y } = car;
    wait(1.2, () => drive.update(FRAME, still));
    expect(car.rolledOver).toBe(false);
    expect(Math.abs(car.roll)).toBeLessThan(0.1);
    expect(Math.hypot(car.x - x, car.y - y)).toBeLessThan(0.3);
  });

  it('setzt ihn im Rennen auf die Linie zurück', () => {
    const session = new RaceSession(buildCircuit(TRACKS.club, van), van);
    const events: string[] = [];
    const step = () => events.push(...session.update(FRAME, still).map((e) => e.type));
    session.update(FRAME, { steer: 0, throttle: 1 });
    session.car.roll = 1.6;
    wait(3, step);
    expect(events).toContain('reset');
    expect(session.car.rolledOver).toBe(false);
  });
});
