import { describe, expect, it } from 'vitest';
import type { CornerResult } from '../src/coach/braking';
import { Store } from '../src/core/storage';
import { CLUB_TRACK } from '../src/courses/clubTrack';
import { buildLesson, LESSONS } from '../src/courses/parking';
import { ParkingSession, type ParkingResult } from '../src/session/parkingSession';
import { buildCircuit, LAPS_PER_STINT, RaceSession, recommend, summarize, TRIES_PER_DRILL } from '../src/session/raceSession';
import { holdSpeed, idealSteer, raceDriver } from '../src/sim/autopilot';
import type { DriverInput } from '../src/sim/car';
import { CARS } from '../src/sim/carSpec';
import { FRAME } from './helpers';

function park(id: string, drive: (s: ParkingSession) => DriverInput): ParkingResult | null {
  const session = new ParkingSession(buildLesson(LESSONS.find((l) => l.id === id)!), 'full');
  session.update(FRAME, { steer: 0, throttle: 1 });
  for (let t = 0; t < 60; t += FRAME)
    for (const e of session.update(FRAME, drive(session))) if (e.type === 'finish') return e.result;
  return null;
}
const good = (s: ParkingSession): DriverInput => ({ steer: idealSteer(s.car, s.course.path, s.s), throttle: holdSpeed(s.car, 1.7) });

describe('Pylonen-Übung', () => {
  it.each(LESSONS.map((l) => l.id))('"%s" ist fehlerfrei mit 3 Sternen fahrbar', (id) => {
    expect(park(id, good)).toMatchObject({ stars: 3, conesHit: 0, lost: false, throughGate: true });
  });

  it('endet mit einem Stern, wenn das Lenkrad eingeschlagen bleibt', () => {
    let turned = false;
    const r = park('rechts', (s) => {
      const i = good(s);
      turned ||= i.steer > 0.4;
      return turned ? { ...i, steer: 0.6 } : i;
    });
    expect(r).toMatchObject({ stars: 1, lost: true });
    expect(r!.scores[0]!.verdict).toBe('missed');
  });
});

describe('Hilfestufen', () => {
  it('ändern nie das Tempo, auch nicht bei zu spätem Zurücklenken', () => {
    const position = (help: 'full' | 'none') => {
      const s = new ParkingSession(buildLesson(LESSONS[0]!), help);
      s.update(FRAME, { steer: 0, throttle: 1 });
      for (let t = 0; t < 5; t += FRAME) s.update(FRAME, { steer: t > 2.4 ? 0.5 : 0, throttle: 0 });
      return [s.car.x, s.car.y, s.car.heading];
    };
    expect(position('full')).toEqual(position('none'));
  });
});

describe('Rennstrecke', () => {
  const spec = CARS.stock;
  const circuit = buildCircuit(CLUB_TRACK, spec);
  const run = (session: RaceSession, drive = (s: RaceSession): DriverInput => raceDriver(s.car, circuit.line, circuit.profile, s.s)) => {
    for (let t = 0; t < 300 && session.state !== 'finished'; t += FRAME) session.update(FRAME, session.state === 'ready' ? { steer: 0, throttle: 1 } : drive(session));
    return session;
  };

  it('wertet fünf saubere Runden', () => {
    const s = run(new RaceSession(circuit, spec));
    expect(s.laps).toHaveLength(LAPS_PER_STINT);
    expect(s.laps.every((l) => l.valid)).toBe(true);
    expect(s.laps[1]!.results).toHaveLength(circuit.corners.length);
  });

  it.each(circuit.corners.map((c, i) => [c.id, i] as const))('Einzelübung "%s" wertet genau diese Kurve', (id, i) => {
    const s = run(new RaceSession(circuit, spec, { corner: i }));
    expect(s.results).toHaveLength(TRIES_PER_DRILL);
    expect(new Set(s.results.map((r) => r.corner.id))).toEqual(new Set([id]));
  });

  it('fasst den gemessenen Abstand zum Scheitelpunkt zusammen', () => {
    const corner = circuit.corners[0]!;
    const pass = (tip: 'missedApex' | 'clean', apexMiss: number) => ({ corner, tip, apexMiss, minSpeed: 3, loss: 0.1 }) as CornerResult;
    const [s] = summarize([pass('missedApex', 1), pass('missedApex', 1.4), pass('clean', 0.1)]);
    expect(s!.tip).toBe('missedApex');
    expect(s!.meanApexMiss).toBeCloseTo(1.2);
  });

  it('empfiehlt die teuerste Kurve, zu der es einen Tipp gibt', () => {
    const pass = (i: number, tip: 'missedApex' | 'clean', loss: number) => ({ corner: circuit.corners[i]!, tip, apexMiss: 1, minSpeed: circuit.corners[i]!.idealMinimum, loss }) as CornerResult;
    expect(recommend(summarize([pass(0, 'clean', 0.3), pass(1, 'missedApex', 0.2)]))!.corner).toBe(circuit.corners[1]);
    expect(recommend(summarize([pass(1, 'missedApex', 0.05)]))).toBeNull();
  });

  it('nennt die Gerade als Ursache, wenn nur dort Tempo fehlt', () => {
    const s = run(new RaceSession(circuit, spec), (x) => {
      const i = raceDriver(x.car, circuit.line, circuit.profile, x.s);
      return { ...i, throttle: Math.min(i.throttle, 0.7) };
    });
    expect(summarize(s.results).find((c) => c.corner.id === 'top')!.tip).toBe('lowGas');
  });

  it('stellt ein umgekipptes Auto nach kurzer Zeit von selbst zurück', () => {
    const s = new RaceSession(circuit, spec);
    s.update(FRAME, { steer: 0, throttle: 1 });
    for (let t = 0; t < 3; t += FRAME) s.update(FRAME, { steer: 0.6, throttle: 1 });
    s.car.rolledOver = true;
    let after = 0;
    for (; after < 8 && s.car.rolledOver; after += FRAME) s.update(FRAME, { steer: 0, throttle: 0 });
    expect(after).toBeGreaterThan(1.8);
    expect(after).toBeLessThan(2.3);
    s.update(FRAME, { steer: 0, throttle: 0 });
    expect(s.onTrack).toBe(true);
  });
});

describe('Speicher', () => {
  const memory = (initial?: string) => {
    let value = initial ?? null;
    return { getItem: () => value, setItem: (_: string, v: string) => void (value = v) };
  };
  it('behält nur Verbesserungen', () => {
    const backend = memory();
    const store = new Store(backend);
    store.recordStars('rechts', 'full', 3);
    store.recordStars('rechts', 'full', 1);
    expect(store.recordLap('club/stock', 20)).toBe(true);
    expect(store.recordLap('club/stock', 21)).toBe(false);
    expect(new Store(backend).data).toMatchObject({ stars: { 'rechts/full': 3 }, bestLaps: { 'club/stock': 20 } });
  });
  it('startet bei beschädigten Daten neu', () => {
    expect(new Store(memory('{kaputt')).data.stars).toEqual({});
  });
});
