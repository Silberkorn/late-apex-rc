import { describe, expect, it } from 'vitest';
import { CLAY_TRACK } from '../src/courses/clayTrack';
import { FreeDrive } from '../src/session/freeDrive';
import { buildCircuit, LAPS_PER_STINT, RaceSession } from '../src/session/raceSession';
import { raceDriver } from '../src/sim/autopilot';
import { Car } from '../src/sim/car';
import { CARS } from '../src/sim/carSpec';
import { FRAME } from './helpers';

const cars = ['buggyClassic', 'buggy4wd'] as const;
const circuits = { buggyClassic: buildCircuit(CLAY_TRACK, CARS.buggyClassic), buggy4wd: buildCircuit(CLAY_TRACK, CARS.buggy4wd) };

/** Vorführfahrer über alle Runden; `watch` sieht jedes Einzelbild. */
function drive(id: (typeof cars)[number], watch: (s: RaceSession) => void = () => {}): RaceSession {
  const session = new RaceSession(circuits[id], CARS[id]);
  const { line, profile } = session.circuit;
  for (let t = 0; t < 200 && session.state !== 'finished'; t += FRAME) {
    session.update(FRAME, session.state === 'ready' ? { steer: 0, throttle: 1 } : raceDriver(session.car, line, profile, session.s));
    watch(session);
  }
  return session;
}

describe('Lehmstrecke', () => {
  const { center, corners, land, bridge } = circuits.buggy4wd;
  const relief = land!.relief;

  it('hat die im Menü genannte Länge und für jede Kurve einen Namen', () => {
    expect(Math.round(center.length)).toBe(101);
    expect(center.corners()).toHaveLength(CLAY_TRACK.cornerIds.length);
    expect(corners.map((c) => c.id)).toEqual(CLAY_TRACK.cornerIds);
  });

  it.each(cars)('%s: fünf gültige Runden, auf und unter der Brücke jeweils auf der richtigen Höhe', (id) => {
    let [over, under, impact] = [0, 0, 0];
    const session = drive(id, ({ car, s, impact: hit }) => {
      impact = Math.max(impact, hit);
      const deck = relief.deckHeight(car.x, car.y);
      // Am Rand der Platte steht das Auto schon halb daneben.
      if (deck === null || Math.min(Math.abs(s - bridge!.from), Math.abs(s - bridge!.to)) < 0.4) return;
      if (s > bridge!.from && s < bridge!.to) {
        over++;
        expect(Math.abs(car.z - deck)).toBeLessThan(0.12);
      } else {
        under++;
        expect(deck - car.z).toBeGreaterThan(0.25);
      }
    });
    expect(session.laps).toHaveLength(LAPS_PER_STINT);
    expect(session.laps.every((l) => l.valid)).toBe(true);
    expect(impact).toBe(0);
    expect(over).toBeGreaterThan(50);
    expect(under).toBeGreaterThan(20);
    const clean = session.results.filter((r) => r.tip === 'clean').length;
    expect(clean / session.results.length).toBeGreaterThan(0.9);
  });

  it('der schnelle Buggy springt sichtbar, der zahme bleibt fast am Boden', () => {
    const highest = Object.fromEntries(cars.map((id) => {
      let top = 0;
      drive(id, ({ car }) => { if (car.airborne) top = Math.max(top, car.z - car.groundZ); });
      return [id, top];
    }));
    expect(highest.buggy4wd).toBeGreaterThan(0.1);
    expect(highest.buggyClassic).toBeLessThan(highest.buggy4wd! / 2);
  });
});

describe('Fahrwerk im Gelände', () => {
  it('steht auf ebenem Boden ruhig und genau so wie ohne Gelände', () => {
    const car = new Car(CARS.buggy4wd);
    car.reset(0, 0, 0, 0, () => 0.3);
    for (let i = 0; i < 120; i++) car.update(FRAME, { steer: 0, throttle: 0 }, undefined, () => 0.3);
    expect(car.z).toBeCloseTo(0.3, 3);
    expect(car.pitch).toBeCloseTo(0, 3);
    expect(car.airborne).toBe(false);
  });

  it('in der Luft hebt Gas die Nase und Bremse senkt sie', () => {
    const pitch = (throttle: number) => {
      const car = new Car(CARS.buggy4wd);
      car.reset(0, 0, 0, 7, () => 0);
      car.z = 3;
      for (let i = 0; i < 15; i++) car.update(FRAME, { steer: 0, throttle }, undefined, () => 0);
      expect(car.airborne).toBe(true);
      return car.pitch;
    };
    expect(pitch(1)).toBeGreaterThan(pitch(0) + 0.05);
    expect(pitch(-1)).toBeLessThan(pitch(0) - 0.05);
  });

  it('rollt am Hang ohne Gas bergab', () => {
    const car = new Car(CARS.buggyClassic);
    const slope = (x: number) => -0.2 * x;
    car.reset(0, 0, 0, 0, slope);
    for (let i = 0; i < 60; i++) car.update(FRAME, { steer: 0, throttle: 0 }, undefined, slope);
    expect(car.vx).toBeGreaterThan(0.8);
  });
});

describe('Freies Fahren auf der Lehmstrecke', () => {
  it('fährt unter der Brücke durch und kommt oben über sie hinweg', () => {
    const { line, profile, land, bridge } = circuits.buggyClassic;
    const free = new FreeDrive(circuits.buggyClassic, CARS.buggyClassic);
    let s = 0;
    const seen = new Set<string>();
    for (let t = 0; t < 26; t += FRAME) {
      free.update(FRAME, raceDriver(free.car, line, profile, s));
      s = line.project(free.car, s).s;
      const deck = land!.relief.deckHeight(free.car.x, free.car.y);
      if (deck === null) continue;
      const above = Math.abs(free.car.z - deck) < 0.12;
      seen.add(above ? 'oben' : 'unten');
      expect(above).toBe(s > bridge!.from - 0.3 && s < bridge!.to + 0.3);
    }
    expect(seen).toEqual(new Set(['oben', 'unten']));
  });
});
