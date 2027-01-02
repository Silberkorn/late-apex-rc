import { describe, expect, it } from 'vitest';
import { Path } from '../src/core/path';
import { END, LIME, MAT, PIPE, PLATES, RAMPS, HANGAR, rampPoint, RED } from '../src/courses/hangar';
import { LANGUAGE_IDS, setLanguage, t } from '../src/i18n';
import { buildCircuit, LAPS_PER_STINT, RaceSession } from '../src/session/raceSession';
import { holdSpeed, idealSteer, raceDriver } from '../src/sim/autopilot';
import { Car } from '../src/sim/car';
import { CARS } from '../src/sim/carSpec';
import { FRAME } from './helpers';

const cars = HANGAR.cars.map((id) => ({ id, circuit: buildCircuit(HANGAR, CARS[id]) }));
const { center, line, corners, land, barriers } = cars[0]!.circuit;
const { relief } = land!;

function step(s: RaceSession) {
  const { line, profile } = s.circuit;
  const control = s.state === 'ready' ? { steer: 0, throttle: 1 } : raceDriver(s.car, line, profile, s.s);
  return s.update(FRAME, control);
}

describe('Hangar', () => {
  it('hat die Länge aus dem Menü und für jede Kurve einen Namen in allen vier Sprachen', () => {
    expect(Math.round(center.length)).toBe(141);
    expect(center.corners()).toHaveLength(HANGAR.cornerIds.length);
    expect(corners.map((c) => c.id)).toEqual(HANGAR.cornerIds);
    for (const language of LANGUAGE_IDS) {
      setLanguage(language);
      for (const c of corners) expect(t.spoken.corners[c.id], language + ' ' + c.id).toBeTruthy();
    }
    setLanguage('de');
  });

  it('lässt zwischen den Banden und Reifen Platz für das Auto', () => {
    for (const path of [center, line]) {
      path.points.forEach((p, i) => {
        expect(barriers!.open(p, path.points[(i + 1) % path.points.length]!)).toBe(true);
        for (const side of [-1, 1]) expect(barriers!.clearance(p, p.heading + side * Math.PI / 2, 1)).toBeGreaterThan(0.25);
      });
    }
  });

  it('führt in Fahrtrichtung über alle Kuppen und durch die Senke der Doppelwelle', () => {
    for (const ramp of RAMPS) for (const [d, height] of ramp.profile.slice(1, -1)) {
      const p = line.at(line.project(rampPoint(ramp, d)).s);
      expect(Math.cos(p.heading - ramp.heading), ramp.id).toBeGreaterThan(0.9);
      expect(Math.abs(relief.height(p.x, p.y) - height), ramp.id).toBeLessThan(0.02);
    }
  });

  it('die Ringkehre führt über alle drei Platten', () => {
    expect(PLATES).toHaveLength(3);
    for (const r of PLATES) {
      const p = line.at(line.project(rampPoint(r, 0.8)).s);
      expect(relief.height(p.x, p.y)).toBeGreaterThan(0.008);
    }
  });

  it('führt links hinauf, im Uhrzeigersinn um das Schlauchende und rechts herunter', () => {
    const wall = corners.find((c) => c.id === 'steepWall')!;
    expect(wall.dir).toBe(-1);
    const apex = line.at(wall.sApex);
    expect(apex.y).toBeGreaterThan(END.y + 0.25);
    expect(line.at(wall.sApex - 2).x).toBeLessThan(END.x);
    expect(line.at(wall.sApex + 2).x).toBeGreaterThan(END.x);
    expect(relief.onBank(apex)).toBe(true);
    expect(relief.height(apex.x, apex.y)).toBeGreaterThan(0.4);
  });

  it('vom Stand aus verdeckt keine Rampe die Ideallinie', () => {
    const eye = HANGAR.stand;
    let clearance = Infinity;
    for (const p of line.points) {
      const z = relief.height(p.x, p.y) + 0.014;
      for (let i = 1; i < 200; i++) {
        const u = i / 200;
        const h = relief.height(eye.x + (p.x - eye.x) * u, eye.y + (p.y - eye.y) * u);
        clearance = Math.min(clearance, eye.height + (z - eye.height) * u - h);
      }
    }
    expect(clearance).toBeGreaterThan(0);
  });

  it.each(cars)('$id fährt fünf gültige Runden ohne Anstoß, Umkippen oder Hilfe', ({ id, circuit }) => {
    const s = new RaceSession(circuit, CARS[id]);
    let highest = 0, flight = 0, resets = 0, impact = 0;
    for (let i = 0; i < 200 / FRAME && s.state !== 'finished'; i++) {
      resets += step(s).filter((e) => e.type === 'reset').length;
      expect(s.crashed || s.car.rolledOver).toBe(false);
      impact = Math.max(impact, s.impact);
      if (relief.onBank(s.car)) highest = Math.max(highest, s.car.z);
      if (s.car.airborne) flight = Math.max(flight, s.car.z - s.car.groundZ);
    }
    expect(resets).toBe(0);
    expect(impact).toBe(0);
    expect(highest).toBeGreaterThan(0.35);
    if (id === 'buggy4wd') expect(flight).toBeGreaterThan(0.1);
    expect(s.laps).toHaveLength(LAPS_PER_STINT);
    expect(s.laps.every((lap) => lap.valid)).toBe(true);
    // Die Wertung der Zielkurve endet erst auf der Geraden hinter dem Zielstrich.
    for (const lap of s.laps.slice(1)) {
      expect(new Set(lap.results.map((r) => r.corner.id))).toEqual(new Set(HANGAR.cornerIds));
      for (const r of lap.results) expect(r.tip, r.corner.id).toBe('clean');
    }
  });

  it.each(cars)('$id bekommt an der Steilwand Anlauf und schafft den Rest der Runde', ({ id, circuit }) => {
    const s = new RaceSession(circuit, CARS[id]);
    for (let i = 0; i < 40 / FRAME && !(relief.onBank(s.car) && s.car.z > 0.15); i++) step(s);
    expect(relief.onBank(s.car)).toBe(true);
    expect(s.car.x).toBeLessThan(END.x);
    expect(s.marshal()).toEqual([{ type: 'reset' }]);
    expect(s.car.y).toBeLessThan(PIPE.from.y - 0.5);
    expect(s.car.z).toBeCloseTo(0);
    for (let i = 0; i < 12 / FRAME && !s.laps.length; i++) {
      expect(step(s).some((e) => e.type === 'reset')).toBe(false);
      expect(s.onTrack).toBe(true);
    }
    expect(s.laps).toHaveLength(1);
    expect(s.laps[0]!.valid).toBe(false);
  });

  it.each(['buggyClassic', 'buggy4wd'] as const)('auf dem Teppich bricht das Heck nie aus, auch nicht beim Gaswegnehmen und Bremsen: %s', (id) => {
    for (const [steer, then] of [[1, 1], [1, 0], [0.7, -0.7]] as const) {
      const car = new Car(CARS[id]);
      car.reset(0, 0, 0, 6);
      let drift = 0;
      for (let t = 0; t < 1.5; t += FRAME) {
        car.update(FRAME, { steer, throttle: t < 0.5 ? 0.5 : then }, HANGAR.surface);
        if (car.speed > 1) drift = Math.max(drift, Math.abs(Math.atan2(car.vy, car.vx)));
      }
      expect(drift * 180 / Math.PI).toBeLessThan(13);
    }
  });

  it('die hohe Außenbande fängt auch einen schrägen Sprung vom Tisch ab', () => {
    const car = new Car(CARS.buggy4wd);
    const ground = (x: number, y: number) => relief.height(x, y);
    car.reset(-6, 17.6, 0.35, 9, ground);
    let hitInAir = false;
    for (let i = 0; i < 1 / FRAME; i++) {
      const impact = barriers!.drive(car, FRAME, { steer: 0, throttle: 0.65 }, HANGAR.surface, ground);
      if (impact > 0 && car.z - car.groundZ > 0.1) hitInAir = true;
      expect(car.y).toBeLessThan(MAT.maxY);
    }
    expect(hitInAir).toBe(true);
  });

  it.each(cars)('$id überfährt die Platten und Markierungsscheiben auch langsam', ({ id }) => {
    const ground = (x: number, y: number) => relief.height(x, y);
    const marks = [...PLATES.map((r) => ({ at: rampPoint(r, 0.85), heading: r.heading + Math.PI / 2 })), { at: RED[4]!, heading: 0 }, { at: LIME[3]!, heading: Math.PI / 2 }];
    for (const { at, heading } of marks) {
      const car = new Car(CARS[id]);
      const [x, y] = [Math.cos(heading), Math.sin(heading)];
      car.reset(at.x - x * 0.5, at.y - y * 0.5, heading, 1, ground);
      for (let i = 0; i < 1 / FRAME; i++) {
        barriers!.drive(car, FRAME, { steer: 0, throttle: 0.2 }, HANGAR.surface, ground);
        if ((car.x - at.x) * x + (car.y - at.y) * y > 0.4) break;
      }
      expect((car.x - at.x) * x + (car.y - at.y) * y).toBeGreaterThan(0.4);
      expect(car.rolledOver).toBe(false);
    }
  });

  it.each(['buggyClassic', 'buggy4wd'] as const)('%s klebt auch schnell und weit oben an der Steilwand', (id) => {
    const ground = (x: number, y: number) => relief.height(x, y);
    const radius = 1.5;
    for (const up of [1, 1.4, 1.8]) {
      // Links hinauf, im Bogen um das Schlauchende und rechts herunter
      const middle = PIPE.from.y + up - radius;
      const arc = Array.from({ length: 41 }, (_, i) => ({ x: END.x - radius * Math.cos((i * Math.PI) / 40), y: middle + radius * Math.sin((i * Math.PI) / 40) }));
      const path = Path.fromPoints([{ x: END.x - radius, y: middle - 2 }, ...arc, { x: END.x + radius, y: middle - 2 }], false, 0.05);
      const car = new Car(CARS[id]);
      car.reset(END.x - radius, middle - 2, Math.PI / 2, 6, ground);
      let [s, beside] = [0, 0];
      for (let t = 0; t < 4 && s < path.length - 1; t += FRAME / 4) {
        const p = path.project(car, s);
        s = p.s;
        beside = Math.max(beside, Math.abs(p.offset));
        car.update(FRAME / 4, { steer: idealSteer(car, path, s, 0.35 + car.speed * 0.09), throttle: holdSpeed(car, 6) }, HANGAR.surface, ground);
        expect(car.airborne, `${up} m weit oben`).toBe(false);
      }
      expect(s).toBeGreaterThanOrEqual(path.length - 1);
      expect(beside, `${up} m weit oben`).toBeLessThan(0.3);
    }
  });
});
