import { describe, expect, it } from 'vitest';
import { CARPET_OFFROAD, HILL, PODIUM, ROOM, TABLE, tablePoint, WOOD } from '../src/courses/carpetOffroad';
import { LANGUAGE_IDS, setLanguage, t } from '../src/i18n';
import { FreeDrive } from '../src/session/freeDrive';
import { buildCircuit, LAPS_PER_STINT, RaceSession } from '../src/session/raceSession';
import { raceDriver } from '../src/sim/autopilot';
import { CARS } from '../src/sim/carSpec';
import { FRAME } from './helpers';

const cars = CARPET_OFFROAD.cars.map((id) => ({ id, circuit: buildCircuit(CARPET_OFFROAD, CARS[id]) }));
const { center, line, corners, land, barriers } = cars[0]!.circuit;
const { relief } = land!;

describe('Teppich-Offroad', () => {
  it('hat die Länge aus dem Menü und für jede Kurve einen Namen in allen vier Sprachen', () => {
    expect(Math.round(center.length)).toBe(93);
    expect(corners.map((c) => c.id)).toEqual(CARPET_OFFROAD.cornerIds);
    for (const language of LANGUAGE_IDS) {
      setLanguage(language);
      expect(t.race.trackHints.carpetOffroad).toContain('93 m');
      for (const c of corners) expect(t.spoken.corners[c.id], language + ' ' + c.id).toBeTruthy();
    }
    setLanguage('de');
  });

  it('führt über den Tisch, unter ihm hindurch und über alle Rampen', () => {
    const near = line.points.filter((p) => relief.deckHeight(p.x, p.y) !== null).map((p) => p.s);
    expect(Math.max(...near) - Math.min(...near)).toBeGreaterThan(20);
    const highest = (x0: number, x1: number, y0: number, y1: number) => Math.max(...line.points.filter((p) => p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1).map((p) => relief.height(p.x, p.y)));
    expect(highest(0.3, ROOM.pits.x, PODIUM.minY, PODIUM.maxY)).toBeCloseTo(PODIUM.height, 2);
    expect(highest(HILL.x - 1, HILL.x + 1, HILL.y - 0.4, HILL.y + 0.4)).toBeGreaterThan(HILL.height * 0.9);
    expect(highest(WOOD.x, ROOM.maxX, 3, 7)).toBeCloseTo(0.22, 2);
  });

  it.each(cars)('$id fährt fünf gültige Runden ohne Anstoß, Umkippen oder Hilfe, oben und unten am Tisch richtig', ({ id, circuit }) => {
    const s = new RaceSession(circuit, CARS[id]);
    const heights: number[] = [];
    for (let i = 0; i < 200 / FRAME && s.state !== 'finished'; i++) {
      const events = s.update(FRAME, s.state === 'ready' ? { steer: 0, throttle: 1 } : raceDriver(s.car, circuit.line, circuit.profile, s.s));
      expect(events.some((e) => e.type === 'reset')).toBe(false);
      expect(s.crashed || s.car.rolledOver).toBe(false);
      expect(s.impact).toBe(0);
      if (relief.alongDeck(s.car.x, s.car.y) && Math.abs(relief.alongDeck(s.car.x, s.car.y)!.along - 1.1) < 0.4) heights.push(s.car.groundZ);
    }
    expect(Math.max(...heights)).toBeCloseTo(TABLE.height, 2);
    expect(Math.min(...heights)).toBeCloseTo(0, 2);
    expect(s.laps).toHaveLength(LAPS_PER_STINT);
    expect(s.laps.every((lap) => lap.valid)).toBe(true);
  });

  it('geht am Podest über eine Rampe hinauf und über drei Stufen hinunter', () => {
    const y = PODIUM.minY + 1;
    const level = [-0.35, 0.03, 0.5, 1.2].map((x) => relief.height(x, y));
    [0, 0.1, 0.2, 0.3].forEach((height, i) => expect(level[i]).toBeCloseTo(height, 2));
    const down = line.points.filter((p) => p.x > -0.3 && p.x < 1.2 && p.y > PODIUM.minY && p.y < PODIUM.middle - 0.3).map((p) => relief.height(p.x, p.y));
    for (const height of [0.1, 0.2, 0.3]) expect(down.some((h) => Math.abs(h - height) < 0.02)).toBe(true);
  });

  it('unter dem Tisch halten die Böcke, oben das Geländer', () => {
    const { car } = new FreeDrive(cars[0]!.circuit, CARS.buggyClassic);
    const low = new FreeDrive(cars[0]!.circuit, CARS.buggyClassic);
    const start = tablePoint(1.1, 0);
    const heading = Math.atan2(TABLE.to.y - TABLE.from.y, TABLE.to.x - TABLE.from.x);
    low.car.reset(start.x, start.y, heading, 2);
    for (let i = 0; i < 1 / FRAME; i++) low.update(FRAME, { steer: 0, throttle: 0.4 });
    expect(low.car.groundZ).toBeCloseTo(0, 2);
    expect(Math.hypot(low.car.x - start.x, low.car.y - start.y)).toBeLessThan(1);
    expect(car.z).toBe(0);
  });

  it('die Strecke passt in die Halle', () => {
    for (const p of center.points) {
      expect(p.x).toBeGreaterThan(ROOM.minX + 0.5);
      expect(p.y).toBeGreaterThan(ROOM.minY + 0.5);
      expect(barriers!.open(p, line.at(line.project(p).s)) || relief.onBridge(p.s)).toBe(true);
    }
  });
});
