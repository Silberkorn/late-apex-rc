import { describe, expect, it } from 'vitest';
import { CARPET_HALL } from '../src/courses/carpetHall';
import { CLUB_TRACK } from '../src/courses/clubTrack';
import { buildTrackCenter } from '../src/courses/track';
import { buildCircuit, LAPS_PER_STINT, RaceSession, TRIES_PER_DRILL, type RaceEvent } from '../src/session/raceSession';
import { raceDriver } from '../src/sim/autopilot';
import { Barriers } from '../src/sim/barriers';
import { Car, CARPET, type DriverInput } from '../src/sim/car';
import { CARS } from '../src/sim/carSpec';
import { FRAME } from './helpers';

const circuits = { stock: buildCircuit(CARPET_HALL, CARS.stock), club: buildCircuit(CARPET_HALL, CARS.club) };

function drive(session: RaceSession, change: (i: DriverInput) => DriverInput = (i) => i, seconds = 200) {
  const { line, profile } = session.circuit;
  const events: RaceEvent[] = [];
  let impact = 0;
  for (let t = 0; t < seconds && session.state !== 'finished'; t += FRAME) {
    events.push(...session.update(FRAME, session.state === 'ready' ? { steer: 0, throttle: 1 } : change(raceDriver(session.car, line, profile, session.s))));
    impact = Math.max(impact, session.impact);
  }
  return { events, impact };
}

describe('Clubstrecke', () => {
  it('hat die im Menü genannte Länge', () => {
    expect(Math.round(buildTrackCenter(CLUB_TRACK).length)).toBe(126);
  });
});

describe('Teppichstrecke', () => {
  const { center, line, barriers, corners } = circuits.club;

  it('passt in die Halle und hat für jede Kurve einen Namen', () => {
    expect(center.length).toBeGreaterThan(75);
    expect(center.length).toBeLessThan(95);
    expect(center.corners()).toHaveLength(CARPET_HALL.cornerIds.length);
    expect(corners.map((c) => c.id)).toEqual(CARPET_HALL.cornerIds);
  });

  it('Ideallinie führt nie durch eine Bande und lässt Platz fürs Auto', () => {
    line.points.forEach((p, i) => expect(barriers!.open(p, line.points[(i + 1) % line.points.length]!)).toBe(true));
    for (const p of line.points) for (const side of [1, -1]) expect(barriers!.clearance(p, p.heading + (side * Math.PI) / 2, 1)).toBeGreaterThan(0.2);
  });

  it.each(['stock', 'club'] as const)('%s: fünf saubere Runden ohne Berührung', (id) => {
    const session = new RaceSession(circuits[id], CARS[id]);
    expect(drive(session).impact).toBe(0);
    expect(session.laps).toHaveLength(LAPS_PER_STINT);
    expect(session.laps.every((l) => l.valid)).toBe(true);
    expect(session.laps[1]!.results).toHaveLength(corners.length);
    for (const r of session.results) expect(r.tip, r.corner.id).toBe('clean');
  });

  it.each(corners.map((c, i) => [c.id, i] as const))('Einzelübung "%s" wertet genau diese Kurve', (id, i) => {
    const session = new RaceSession(circuits.stock, CARS.stock, { corner: i });
    drive(session);
    expect(session.results).toHaveLength(TRIES_PER_DRILL);
    expect(new Set(session.results.map((r) => r.corner.id))).toEqual(new Set([id]));
  });

  it('hält das Auto bei jeder wilden Fahrt in der Halle', () => {
    for (let run = 0; run < 6; run++) {
      const session = new RaceSession(circuits.club, CARS.club);
      drive(session, () => ({ steer: Math.sin(run * 2 + session.lapTime * (1 + run * 0.7)), throttle: 1 }), 20);
      const { x, y } = session.car;
      expect(x > -1 && x < 17 && y > -0.5 && y < 21.4, `Fahrt ${run}: ${x}, ${y}`).toBe(true);
      expect(x > 8.3 && y > 9.4, 'im Fahrerlager').toBe(false);
    }
  });

  it('meldet eine berührte Bande und stellt ein festgefahrenes Auto zurück', () => {
    const session = new RaceSession(circuits.stock, CARS.stock);
    const { events } = drive(session, () => ({ steer: 0, throttle: 0.6 }), 14);
    expect(events.some((e) => e.type === 'reset')).toBe(true);
    expect(events.some((e) => e.type === 'corner' && e.result.tip === 'barrier')).toBe(true);
  });
});

describe('Freies Fahren in der Halle', () => {
  const circuit = buildCircuit(CARPET_HALL, CARS.trainer);

  it('das langsame Auto kommt überall ohne Berührung herum', () => {
    const session = new RaceSession(circuit, CARS.trainer);
    expect(drive(session, undefined, 45).impact).toBe(0);
    expect(session.laps.length).toBeGreaterThan(0);
  });

  it('kommt rückwärts wieder von der Bande weg', () => {
    const car = new Car(CARS.trainer);
    const start = circuit.line.at(0);
    car.reset(start.x, start.y, 0);
    const go = (throttle: number, seconds: number) => {
      for (let t = 0; t < seconds; t += FRAME) circuit.barriers!.drive(car, FRAME, { steer: 0, throttle }, CARPET);
    };
    go(1, 3);
    const stuck = car.x;
    expect(car.speed).toBeLessThan(0.2);
    go(0, 0.5);
    go(-1, 1);
    expect(car.x).toBeLessThan(stuck - 0.2);
  });
});

describe('Banden', () => {
  const wall = new Barriers([[{ x: 5, y: -3 }, { x: 5, y: 3 }]]);
  const hit = (heading: number, speed: number) => {
    const car = new Car(CARS.club);
    car.reset(4, 0, heading, speed);
    let impact = 0;
    for (let t = 0; t < 0.6; t += 0.004) {
      car.update(0.004, { steer: 0, throttle: 0 }, CARPET);
      impact = Math.max(impact, wall.collide(car));
    }
    return { car, impact };
  };

  it('stoppen ein Auto auch bei Höchsttempo', () => {
    const { car, impact } = hit(0, CARS.club.topSpeed);
    expect(car.x).toBeLessThan(5);
    expect(impact).toBeGreaterThan(8);
    expect(car.speed).toBeLessThan(4);
  });

  it('lassen es bei flachem Winkel entlanggleiten', () => {
    const { car } = hit(1.25, 6);
    expect(car.x).toBeLessThan(5);
    expect(car.speed).toBeGreaterThan(2.5);
  });
});
