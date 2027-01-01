import { describe, expect, it } from 'vitest';
import { TRACKS } from '../src/courses/tracks';
import { applyTrigger } from '../src/input/epa';
import { FreeDrive } from '../src/session/freeDrive';
import { HelpSpot } from '../src/session/marshal';
import { buildCircuit, RaceSession } from '../src/session/raceSession';
import { raceDriver } from '../src/sim/autopilot';
import { CARS } from '../src/sim/carSpec';
import { FRAME } from './helpers';

const still = { steer: 0, throttle: 0 };
const clay = TRACKS.clay;
const [deckStart, deckEnd] = [clay.terrain!.bridge!.from, clay.terrain!.bridge!.to];
const middle = { x: (deckStart.x + deckEnd.x) / 2, y: (deckStart.y + deckEnd.y) / 2 };
const along = Math.atan2(deckEnd.y - deckStart.y, deckEnd.x - deckStart.x);

// Ganz an den Enden der Brücke liegt eine steile Böschung, dort darf ein schnelles Auto springen.
describe('Brücke', () => {
  it.each(clay.cars)('schleudert beim freien Fahren nichts hoch, egal wo man darunter durchfährt: %s', (id) => {
    const circuit = buildCircuit(clay, CARS[id]);
    const drive = new FreeDrive(circuit, CARS[id]);
    const { relief } = circuit.land!;
    let top = 0;
    for (const side of [1, -1]) for (const at of [-0.4, -0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.4]) for (const speed of [2, 5, 8]) {
      const length = Math.hypot(deckEnd.x - deckStart.x, deckEnd.y - deckStart.y);
      const heading = along + (side * Math.PI) / 2;
      const x = middle.x + Math.cos(along) * at * length - Math.cos(heading) * 2.5;
      const y = middle.y + Math.sin(along) * at * length - Math.sin(heading) * 2.5;
      drive.car.reset(x, y, heading, speed, (px, py) => relief.height(px, py));
      const low = relief.height(x, y);
      for (let t = 0; t < 1.5; t += FRAME) {
        drive.update(FRAME, still);
        top = Math.max(top, drive.car.z - Math.max(low, drive.car.groundZ));
      }
    }
    expect(top).toBeLessThan(0.45);
  });

  it('trägt beim freien Fahren das Auto hinüber und der Streckenposten stellt es wieder darauf', () => {
    const spec = CARS.buggyClassic;
    const circuit = buildCircuit(clay, spec);
    const { line, profile, bridge, land } = circuit;
    const drive = new FreeDrive(circuit, spec);
    const half = (bridge!.from + bridge!.to) / 2;
    const from = line.at(bridge!.from - 3);
    drive.car.reset(from.x, from.y, from.heading, 2, (x, y) => land!.relief.height(x, y));
    let s = from.s;
    for (let t = 0; t < 10 && s < half; t += FRAME) {
      drive.update(FRAME, raceDriver(drive.car, line, profile, s, 0.6));
      s = line.project(drive.car, s).s;
    }
    const deck = land!.relief.deckHeight(drive.car.x, drive.car.y)!;
    expect(drive.car.z).toBeGreaterThan(deck - 0.08);
    Object.assign(drive.car, { rolledOver: true });
    expect(drive.marshal()).toBe(true);
    for (let t = 0; t < 1; t += FRAME) drive.update(FRAME, still);
    expect(drive.car.z).toBeGreaterThan(land!.relief.deckHeight(drive.car.x, drive.car.y)! - 0.08);
  });

  it('bleibt auch im Rennen ruhig, wenn das Auto am Fahrbahnrand darunter durchfährt', () => {
    const spec = CARS.buggy4wd;
    const circuit = buildCircuit(clay, spec);
    const { center } = circuit;
    const under = center.points.filter((p) => !circuit.land!.relief.onBridge(p.s, 1) && Math.hypot(p.x - middle.x, p.y - middle.y) < 1);
    const s = under[Math.floor(under.length / 2)]!.s;
    let top = 0;
    for (const offset of [-1.4, -1.2, -0.8, 0, 0.8, 1.2, 1.4]) for (const turned of [0, Math.PI]) {
      const session = new RaceSession(circuit, spec);
      session.update(FRAME, { steer: 0, throttle: 1 });
      const p = center.offsetPoint(s - 3 * Math.cos(turned), offset);
      session.car.reset(p.x, p.y, center.at(s).heading + turned, 5, (x, y) => circuit.land!.relief.height(x, y));
      session.s = circuit.line.project(p).s;
      const low = circuit.land!.relief.height(p.x, p.y);
      for (let t = 0; t < 1.5; t += FRAME) {
        session.update(FRAME, still);
        top = Math.max(top, session.car.z - Math.max(low, session.car.groundZ));
      }
    }
    expect(top).toBeLessThan(0.45);
  });
});

describe('Streckenposten, Sonderfälle', () => {
  it.each(['club', 'hall', 'clay', 'arena'] as const)('wer mit gezogener Bremse steht, ist nicht verunfallt: %s', (id) => {
    const spec = CARS[TRACKS[id].cars[0]];
    const session = new RaceSession(buildCircuit(TRACKS[id], spec), spec);
    session.update(FRAME, { steer: 0, throttle: 1 });
    for (let t = 0; t < 0.6; t += FRAME) session.update(FRAME, { steer: 0, throttle: 0.5 });
    for (let t = 0; t < 6; t += FRAME) expect(session.update(FRAME, { steer: 0, throttle: -0.8 }).map((e) => e.type)).not.toContain('reset');
    expect(session.crashed).toBe(false);
  });

  it.each(['clay', 'arena'] as const)('bringt auch ein Auto mit sehr wenig Gas um die Runde: %s', (id) => {
    const spec = CARS.buggyClassic;
    const pedals = { gas: 0.3, brake: 1 };
    const circuit = buildCircuit(TRACKS[id], spec, pedals);
    const session = new RaceSession(circuit, spec);
    session.update(FRAME, { steer: 0, throttle: 1 });
    let helps = 0;
    for (let t = 0; t < 240 && !session.laps.length; t += FRAME) {
      const d = raceDriver(session.car, circuit.line, circuit.profile, session.s);
      helps += session.update(FRAME, { ...d, throttle: applyTrigger(d.throttle, { ...pedals }) }).filter((e) => e.type === 'reset').length;
    }
    expect(session.laps).toHaveLength(1);
    expect(helps).toBeLessThan(25);
  });

  it.each(['clay', 'arena'] as const)('lässt sich auch mit sehr wenig Gas jede Kurve üben und frei herumfahren: %s', (id) => {
    const spec = CARS.buggyClassic;
    const pedals = { gas: 0.3, brake: 1 };
    const circuit = buildCircuit(TRACKS[id], spec, pedals);
    const { line, profile, corners } = circuit;
    const weak = (car: FreeDrive['car'], s: number) => {
      const d = raceDriver(car, line, profile, s);
      return { ...d, throttle: applyTrigger(d.throttle, { ...pedals }) };
    };
    corners.forEach((c, corner) => {
      const drill = new RaceSession(circuit, spec, { corner });
      for (let t = 0; t < 60 && !drill.results.length; t += FRAME) drill.update(FRAME, drill.state === 'ready' ? { steer: 0, throttle: 1 } : weak(drill.car, drill.s));
      expect(drill.results.length, c.id).toBe(1);
    });
    const free = new FreeDrive(circuit, spec);
    let [s, far] = [line.project(free.car).s, 0];
    for (let t = 0; t < 240 && far < line.length; t += FRAME) {
      free.update(FRAME, weak(free.car, s));
      free.marshal();
      const now = line.project(free.car, s).s;
      far += line.delta(s, now);
      s = now;
    }
    expect(far).toBeGreaterThanOrEqual(line.length);
  });

  it('merkt sich eine Unfallstelle nicht über die Runde hinaus', () => {
    const { line } = buildCircuit(TRACKS.club, CARS.stock);
    const spot = new HelpSpot(line);
    for (let lap = 0; lap < 4; lap++) {
      expect(spot.next(30)).toBeCloseTo(30);
      spot.update(50);
    }
    expect([spot.next(30), spot.next(30), spot.next(30)].map((v) => Math.round(v * 10) / 10)).toEqual([30, 30, 31.5]);
  });

  it('holt ein Auto zurück, das in der Sporthalle über den Rand geflogen ist', () => {
    const spec = CARS.monsterVan;
    const drive = new FreeDrive(buildCircuit(TRACKS.arena, spec), spec);
    for (let t = 0; t < 0.5; t += FRAME) drive.update(FRAME, still);
    expect(drive.crashed).toBe(false);
    drive.car.reset(8, 1.5, 0, 0, () => 0);
    drive.update(FRAME, still);
    expect(drive.crashed).toBe(true);
    expect(drive.marshal()).toBe(true);
    drive.update(FRAME, still);
    expect(drive.crashed).toBe(false);
  });
});
