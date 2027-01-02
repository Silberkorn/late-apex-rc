import { describe, expect, it } from 'vitest';
import { CLAY_TRACK } from '../src/courses/clayTrack';
import { applyTrigger } from '../src/input/epa';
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
    expect(Math.round(center.length)).toBe(104);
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

describe('Steilwand der Lehmstrecke', () => {
  const { land } = circuits.buggy4wd;
  const relief = land!.relief;
  const bank = CLAY_TRACK.terrain!.banks![0]!;
  const length = Math.hypot(bank.to.x - bank.from.x, bank.to.y - bank.from.y);
  const height = (along: number, out: number) => {
    const p = relief.bankPoint(bank, along, out);
    return relief.height(p.x, p.y);
  };

  it('steigt vom Fuß bis zur Oberkante stetig an', () => {
    for (const share of [0.3, 0.5, 0.7]) {
      let last = height(share * length, 0);
      expect(Math.abs(last - bank.base)).toBeLessThan(0.1);
      for (let out = 0.1; out <= bank.depth; out += 0.1) {
        expect(height(share * length, out)).toBeGreaterThan(last);
        last = height(share * length, out);
      }
      expect(last - bank.base).toBeGreaterThan(bank.height * 0.9);
    }
  });

  it.each(cars)('%s: die Strecke führt hinauf, um den Balken und wieder herunter', (id) => {
    const circuit = circuits[id];
    const session = new RaceSession(circuit, CARS[id]);
    session.update(FRAME, { steer: 0, throttle: 1 });
    let [top, climbs, was] = [0, 0, false] as [number, number, boolean];
    for (let t = 0; t < 70 && session.laps.length < 2; t += FRAME) {
      session.update(FRAME, raceDriver(session.car, circuit.line, circuit.profile, session.s));
      const on = circuit.land!.relief.onBank(session.car) && session.car.z > bank.base + 0.5;
      if (on && !was) climbs++;
      was = on;
      if (on) top = Math.max(top, session.car.z - bank.base);
      expect(session.impact).toBe(0);
      expect(session.car.rolledOver).toBe(false);
    }
    expect(session.laps.map((l) => l.valid)).toEqual([true, true]);
    expect(climbs).toBe(2);
    expect(top).toBeGreaterThan(bank.divider.up * (bank.height / bank.depth));
  });

  it.each(['buggyClassic', 'buggy4wd', 'monsterVan'] as const)('%s: auch mit halbem Gas kommt man mit dem Helfer hinüber', (id) => {
    const pedals = { gas: 0.5, brake: 1 };
    const { line, profile, ...rest } = buildCircuit(CLAY_TRACK, CARS[id], pedals);
    const free = new FreeDrive({ line, profile, ...rest }, CARS[id]);
    let [s, far] = [line.project(free.car).s, 0];
    for (let t = 0; t < 100 && far < line.length; t += FRAME) {
      const d = raceDriver(free.car, line, profile, s);
      free.update(FRAME, { ...d, throttle: applyTrigger(d.throttle, { ...pedals }), trigger: d.throttle > 0 ? 1 : d.throttle });
      if (free.crashed) free.marshal();
      const now = line.project(free.car, s).s;
      far += line.delta(s, now);
      s = now;
    }
    expect(far).toBeGreaterThanOrEqual(line.length);
  });

  it('der Balken lässt sich unten nicht abkürzen', () => {
    const [from, , end] = relief.bankDivider(bank);
    const mid = relief.bankPoint(bank, 0, 0);
    const way = Math.atan2(bank.to.y - bank.from.y, bank.to.x - bank.from.x);
    const free = new FreeDrive(circuits.buggy4wd, CARS.buggy4wd);
    const [x, y] = [(from!.x + end!.x) / 2 - Math.cos(way) * 1.2, (from!.y + end!.y) / 2 - Math.sin(way) * 1.2];
    free.car.reset(x, y, way, 2, (px, py) => relief.height(px, py));
    for (let t = 0; t < 1.5; t += FRAME) free.update(FRAME, { steer: 0, throttle: 0.2 });
    const passed = (free.car.x - mid.x) * Math.cos(way) + (free.car.y - mid.y) * Math.sin(way);
    expect(passed).toBeLessThan((end!.x - mid.x) * Math.cos(way) + (end!.y - mid.y) * Math.sin(way));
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

  it.each(cars)('%s: das Brett oben an der Steilwand schleudert niemanden hoch', (id) => {
    const { relief, boards } = circuits[id].land!;
    const ground = (x: number, y: number) => relief.height(x, y);
    const bank = CLAY_TRACK.terrain!.banks![0]!;
    let impact = 0;
    for (const along of [0.8, 1]) for (const slant of [-0.5, 0, 0.5]) for (const speed of [4, 6, 8]) {
      const from = relief.bankPoint(bank, along, -0.6);
      const to = relief.bankPoint(bank, along, 1);
      const car = new Car(CARS[id]);
      car.reset(from.x, from.y, Math.atan2(to.y - from.y, to.x - from.x) + slant, speed, ground);
      let hop = 0;
      for (let t = 0; t < 1; t += FRAME) {
        impact = Math.max(impact, boards.drive(car, FRAME, { steer: 0, throttle: 0.5 }, CLAY_TRACK.surface, ground));
        if (relief.onBank(car)) hop = Math.max(hop, car.z - car.groundZ);
      }
      expect(hop, `${along} m, Richtung ${slant}, ${speed} m/s`).toBeLessThan(0.15);
    }
    // Die schnellen sind wirklich oben angestoßen.
    expect(impact).toBeGreaterThan(2);
  });
});
