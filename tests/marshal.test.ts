import { afterEach, describe, expect, it, vi } from 'vitest';
import { GamepadInput } from '../src/input/gamepad';
import { FULL_EPA } from '../src/input/epa';
import { TRACKS } from '../src/courses/tracks';
import { FreeDrive } from '../src/session/freeDrive';
import { buildCircuit, RaceSession } from '../src/session/raceSession';
import { raceDriver } from '../src/sim/autopilot';
import { CARS } from '../src/sim/carSpec';
import { FRAME } from './helpers';

const still = { steer: 0, throttle: 0 };

/** Fährt mit dem Vorführfahrer bis zur Stelle `share` (Anteil der Runde). */
function raceTo(id: 'club' | 'clay', share: number): RaceSession {
  const spec = CARS[TRACKS[id].cars[0]];
  const circuit = buildCircuit(TRACKS[id], spec);
  const session = new RaceSession(circuit, spec);
  session.update(FRAME, { steer: 0, throttle: 1 });
  const there = () => session.s > share * circuit.line.length && session.s < (share + 0.1) * circuit.line.length;
  for (let t = 0; t < 60 && !there(); t += FRAME) session.update(FRAME, raceDriver(session.car, circuit.line, circuit.profile, session.s));
  return session;
}

describe('Streckenposten im Rennen', () => {
  it.each(['club', 'clay'] as const)('stellt das Auto dort hin, wo es abgeflogen ist, nicht wo es liegt: %s', (id) => {
    const session = raceTo(id, 0.3);
    const { line, center } = session.circuit;
    const left = session.s;
    // Abgeflogen und neben einem ganz anderen Teil der Strecke liegen geblieben
    const places = [0.5, 0.6, 0.7, 0.8].flatMap((at) => [3.5, -3.5, 2.5, -2.5].map((d) => center.offsetPoint(at * center.length, d)));
    const beside = places.find((p) => Math.abs(center.project(p).offset) > 2.2 && Math.hypot(p.x - line.at(left).x, p.y - line.at(left).y) > 8)!;
    Object.assign(session.car, { x: beside.x, y: beside.y, vx: 0, vy: 0, rolledOver: true });
    session.update(FRAME, still);
    expect(session.onTrack).toBe(false);
    expect(Math.abs(line.delta(left, session.s))).toBeGreaterThan(1);
    expect(session.marshal()).toEqual([{ type: 'reset' }]);
    expect(Math.abs(line.delta(left, session.s))).toBeLessThan(0.3);
    const p = line.at(session.s);
    expect(Math.hypot(session.car.x - p.x, session.car.y - p.y)).toBeLessThan(0.05);
    expect(session.car.speed).toBe(0);
  });

  it('danach geht das Rennen normal weiter, nur diese Runde zählt nicht', () => {
    const session = raceTo('club', 0.3);
    const { line, profile, corners } = session.circuit;
    session.car.rolledOver = true;
    session.marshal();
    for (let t = 0; t < 70 && session.laps.length < 2; t += FRAME) session.update(FRAME, raceDriver(session.car, line, profile, session.s));
    expect(session.laps.map((l) => l.valid)).toEqual([false, true]);
    expect(session.laps[1]!.results).toHaveLength(corners.length);
  });

  it('hilft nicht, solange das Auto selbst fahren kann, auch nicht von allein', () => {
    const session = raceTo('club', 0.3);
    expect(session.marshal()).toEqual([]);
    const { center } = session.circuit;
    const p = center.offsetPoint(center.project(session.car).s, 3);
    Object.assign(session.car, { x: p.x, y: p.y, vx: 0, vy: 0 });
    // Steht auf der Wiese, ohne dass jemand Gas gibt
    for (let t = 0; t < 4; t += FRAME) expect(session.update(FRAME, still).map((e) => e.type)).not.toContain('reset');
    expect(session.onTrack).toBe(false);
    expect(session.marshal()).toEqual([]);
    const from = { x: session.car.x, y: session.car.y };
    for (let t = 0; t < 1.5; t += FRAME) session.update(FRAME, { steer: 0, throttle: 0.6 });
    expect(Math.hypot(session.car.x - from.x, session.car.y - from.y)).toBeGreaterThan(0.5);
    expect(session.crashed).toBe(false);
  });

  it('hilft an der Bande, wenn das Auto trotz Gas steht', () => {
    const spec = CARS.stock;
    const session = new RaceSession(buildCircuit(TRACKS.hall, spec), spec);
    const events: string[] = [];
    for (let t = 0; t < 12 && !session.crashed; t += FRAME) events.push(...session.update(FRAME, { steer: 0, throttle: 0.5 }).map((e) => e.type));
    expect(session.crashed).toBe(true);
    expect(session.marshal()).toEqual([{ type: 'reset' }]);
    expect(session.crashed).toBe(false);
  });

  it('wirkt vor dem Start nicht', () => {
    const circuit = buildCircuit(TRACKS.club, CARS.stock);
    expect(new RaceSession(circuit, CARS.stock).marshal()).toEqual([]);
  });
});

describe('Streckenposten beim freien Fahren', () => {
  it.each([['vorwärts', 0], ['rückwärts', Math.PI]] as const)('stellt das Auto zur Abflugstelle zurück, auch %s herum', (_, turned) => {
    const spec = CARS.buggyClassic;
    const circuit = buildCircuit(TRACKS.clay, spec);
    const { line, land } = circuit;
    const drive = new FreeDrive(circuit, spec);
    const p = line.at(line.length * 0.1);
    drive.car.reset(p.x, p.y, p.heading + turned, 0, (x, y) => land!.relief.height(x, y));
    for (let t = 0; t < 0.5; t += FRAME) drive.update(FRAME, still);
    Object.assign(drive.car, { x: p.x + 40, y: p.y + 40 });
    for (let i = 0; i < 3; i++) drive.update(FRAME, still);
    expect(drive.onTrack).toBe(false);
    expect(drive.marshal()).toBe(false);
    drive.car.rolledOver = true;
    expect(drive.marshal()).toBe(true);
    expect(Math.hypot(drive.car.x - p.x, drive.car.y - p.y)).toBeLessThan(0.5);
    expect(Math.cos(drive.car.heading - p.heading - turned)).toBeGreaterThan(0.95);
  });
});

describe('Knopf am Sender', () => {
  afterEach(() => void vi.unstubAllGlobals());

  it('meldet jeden Druck einmal und übergeht Schalter, die schon an sind', () => {
    const buttons = [{ pressed: true }, { pressed: false }];
    vi.stubGlobal('navigator', { getGamepads: () => [{ index: 0, id: 'Sender', connected: true, axes: [0, 0], buttons }] });
    const pad = new GamepadInput(() => undefined, () => 0, () => FULL_EPA);
    expect(pad.pressed()).toBe(false);
    buttons[1] = { pressed: true };
    expect(pad.pressed()).toBe(true);
    expect(pad.pressed()).toBe(false);
    buttons[1] = { pressed: false };
    expect(pad.pressed()).toBe(false);
  });
});
