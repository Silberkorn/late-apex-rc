import { describe, expect, it } from 'vitest';
import { BEAMS, CARPET_AREA, hallGround, PIPE, RAMPS, SPORTS_HALL } from '../src/courses/sportsHall';
import { buildCircuit, LAPS_PER_STINT, RaceSession } from '../src/session/raceSession';
import { raceDriver } from '../src/sim/autopilot';
import { Barriers } from '../src/sim/barriers';
import { Car, type DriverInput } from '../src/sim/car';
import { CARS } from '../src/sim/carSpec';
import { FRAME } from './helpers';

const cars = ['buggyClassic', 'buggy4wd'] as const;
const circuits = { buggyClassic: buildCircuit(SPORTS_HALL, CARS.buggyClassic), buggy4wd: buildCircuit(SPORTS_HALL, CARS.buggy4wd) };

/** Vorführfahrer über alle Runden; `watch` sieht jedes Einzelbild. */
function drive(id: (typeof cars)[number], watch: (s: RaceSession) => void = () => {}, input?: (s: RaceSession) => DriverInput, seconds = 200) {
  const session = new RaceSession(circuits[id], CARS[id]);
  const { line, profile } = session.circuit;
  let resets = 0;
  for (let t = 0; t < seconds && session.state !== 'finished'; t += FRAME) {
    const control = session.state === 'ready' ? { steer: 0, throttle: 1 } : (input?.(session) ?? raceDriver(session.car, line, profile, session.s));
    resets += session.update(FRAME, control).filter((e) => e.type === 'reset').length;
    watch(session);
  }
  return { session, resets };
}

describe('Sporthalle', () => {
  const { center, corners, barriers, line } = circuits.buggy4wd;

  it('hat die im Menü genannte Länge und für jede Kurve einen Namen', () => {
    expect(Math.round(center.length)).toBe(146);
    expect(center.corners()).toHaveLength(SPORTS_HALL.cornerIds.length);
    expect(corners.map((c) => c.id)).toEqual(SPORTS_HALL.cornerIds);
  });

  it('wendet links herum auf der Steilwand und fährt im unteren Teil zum Stand zurück', () => {
    const wall = corners.find((c) => c.id === 'steepWall')!;
    expect(wall.dir).toBe(1);
    const [before, after] = [line.at(wall.sApex - 4), line.at(wall.sApex + 4)];
    expect(before.y).toBeGreaterThan(PIPE.divider);
    expect(after.y).toBeLessThan(PIPE.divider);
  });

  it('führt über jede Rampe, und zwar in deren Fahrtrichtung', () => {
    for (const r of RAMPS) {
      const p = line.at(line.project(r.at).s);
      expect(Math.hypot(p.x - r.at.x, p.y - r.at.y)).toBeLessThan(r.width / 2);
      // Den Lattentisch nehmen die Autos schräg, wie im Video.
      expect(Math.cos(p.heading - r.heading)).toBeGreaterThan(r.kind === 'table' ? 0.5 : 0.9);
      expect(hallGround(r.at)).toBeGreaterThan(r.height * 0.85);
    }
  });

  it.each(cars)('%s: Ideallinie schneidet keinen Balken und lässt Platz fürs Auto', (id) => {
    const points = circuits[id].line.points;
    const beams = new Barriers(BEAMS);
    points.forEach((p, i) => {
      const next = points[(i + 1) % points.length]!;
      expect(beams.open(p, next)).toBe(true);
      expect(barriers!.open(p, next)).toBe(true);
      for (const side of [1, -1]) expect(barriers!.clearance(p, p.heading + (side * Math.PI) / 2, 1)).toBeGreaterThan(0.2);
    });
  });

  it.each(cars)('%s: fünf gültige Runden ohne Berührung und ohne Rücksetzen', (id) => {
    let impact = 0;
    const { session, resets } = drive(id, (s) => { impact = Math.max(impact, s.impact); });
    expect(session.laps).toHaveLength(LAPS_PER_STINT);
    expect(session.laps.every((l) => l.valid)).toBe(true);
    expect(resets).toBe(0);
    expect(impact).toBe(0);
  });

  it.each(cars)('%s: jede Kurve wird als sauber gewertet', (id) => {
    const { session } = drive(id);
    expect(session.laps[1]!.results).toHaveLength(corners.length);
    for (const r of session.results) expect(r.tip, r.corner.id).toBe('clean');
  });

  it('der schnelle Buggy springt über die großen Rampen und landet wieder', () => {
    let [jumps, highest, flight] = [0, 0, 0];
    drive('buggy4wd', ({ car }) => {
      if (car.airborne) {
        flight += FRAME;
        highest = Math.max(highest, car.z - car.groundZ);
      } else {
        if (flight > 0.1) jumps++;
        flight = 0;
      }
      expect(flight).toBeLessThan(0.8);
    });
    // Mindestens eine Rampe in jeder der fünf Runden
    expect(jumps).toBeGreaterThanOrEqual(LAPS_PER_STINT);
    expect(highest).toBeGreaterThan(0.1);
  });

  it.each(cars)('%s: kommt auf der Steilwand mindestens 30 cm hoch', (id) => {
    let highest = 0;
    drive(id, ({ car }) => { if (car.x < PIPE.wallX + PIPE.radius) highest = Math.max(highest, car.z); });
    expect(highest).toBeGreaterThan(0.3);
    expect(highest).toBeLessThan(PIPE.height);
  });

  it.each(SPORTS_HALL.cars)('%s: fährt mit Schwung bis weit hinauf an die Steilwand und nie darüber hinaus', (id) => {
    const circuit = circuits[id as 'buggyClassic'] ?? buildCircuit(SPORTS_HALL, CARS[id]);
    const ground = (x: number, y: number) => circuit.land!.relief.height(x, y);
    let highest = 0;
    for (const speed of [5, 7]) for (const late of [0, 0.4, 0.8, 9]) {
      const car = new Car(CARS[id]);
      car.reset(-5.2, 5.97, Math.PI, speed, ground);
      for (let t = 0; t < 3; t += FRAME) {
        circuit.barriers!.drive(car, FRAME, { steer: car.x < PIPE.wallX + 2.2 - late ? -1 : 0, throttle: 0.8 }, SPORTS_HALL.surface, ground);
        if (car.x < PIPE.wallX + PIPE.radius) highest = Math.max(highest, car.groundZ);
        expect(car.x).toBeGreaterThan(PIPE.wallX);
        expect(car.z).toBeLessThan(3);
        expect(car.speed).toBeLessThan(10);
      }
    }
    expect(highest).toBeGreaterThan(PIPE.height * 0.75);
  });

  it.each(SPORTS_HALL.cars)('%s: bleibt an keinem roten Kissen hängen, sondern fährt darüber oder springt', (id) => {
    const spec = CARS[id];
    const circuit = circuits[id as 'buggyClassic'] ?? buildCircuit(SPORTS_HALL, spec);
    const { relief } = circuit.land!;
    let highest = 0;
    for (const { at } of SPORTS_HALL.terrain!.bumps!.slice(0, 20)) for (const speed of [1, 4, 7]) {
      // Nur Richtungen, in denen sonst nichts im Weg steht
      const heading = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => (k * Math.PI) / 4).find((h) => circuit.barriers!.clearance({ x: at.x - Math.cos(h) * 0.6, y: at.y - Math.sin(h) * 0.6 }, h, 2) > 1.9);
      if (heading === undefined) continue;
      const car = new Car(spec);
      const ground = (x: number, y: number) => relief.height(x, y);
      car.reset(at.x - Math.cos(heading) * 0.6, at.y - Math.sin(heading) * 0.6, heading, speed, ground);
      for (let t = 0; t < 1.2 / speed + 0.5; t += FRAME) {
        car.update(FRAME, { steer: 0, throttle: 0.4 }, SPORTS_HALL.surface, ground);
        highest = Math.max(highest, car.z - relief.height(car.x, car.y));
      }
      expect((car.x - at.x) * Math.cos(heading) + (car.y - at.y) * Math.sin(heading), `${at.x}/${at.y} mit ${speed} m/s`).toBeGreaterThan(0.4);
    }
    expect(highest).toBeGreaterThan(0.05);
    expect(highest).toBeLessThan(0.8);
  });

  it('hält das Auto bei wilder Fahrt auf dem Teppich', () => {
    for (let run = 0; run < 6; run++) {
      const { session } = drive('buggyClassic', () => {}, (s) => ({ steer: Math.sin(run * 2 + s.lapTime * (1 + run * 0.7)), throttle: 0.7 }), 20);
      const { x, y } = session.car;
      expect(x > CARPET_AREA.minX && x < CARPET_AREA.maxX && y > CARPET_AREA.minY && y < CARPET_AREA.maxY, `Fahrt ${run}: ${x}, ${y}`).toBe(true);
    }
  });
});
