import { describe, expect, it } from 'vitest';
import { Store } from '../src/core/storage';
import { applySteering, applyTrigger, FULL_EPA, MIN_EPA, stepEpa, undoSteering } from '../src/input/epa';
import { applyExpo } from '../src/input/expo';
import { buildLesson, LESSONS } from '../src/courses/parking';
import { TRACKS } from '../src/courses/tracks';
import { ParkingSession } from '../src/session/parkingSession';
import { buildCircuit, RaceSession } from '../src/session/raceSession';
import { raceDriver } from '../src/sim/autopilot';
import { CARS } from '../src/sim/carSpec';

describe('EPA von Gas und Bremse', () => {
  const pedals = { gas: 0.7, brake: 0.4 };

  it('begrenzt Gas und Bremse getrennt', () => {
    expect(applyTrigger(1, pedals)).toBeCloseTo(0.7);
    expect(applyTrigger(-1, pedals)).toBeCloseTo(-0.4);
    expect(applyTrigger(0.5, FULL_EPA)).toBe(0.5);
  });

  it('startet auch bei wenig Gas, sobald der Hebel gezogen ist', () => {
    const input = { steer: 0, throttle: 0.2, trigger: 1 };
    const race = new RaceSession(buildCircuit(TRACKS.club, CARS.stock), CARS.stock);
    expect(race.update(1 / 60, input)).toContainEqual({ type: 'start' });
    expect(new ParkingSession(buildLesson(LESSONS[0]!), 'full').update(1 / 60, input)).toContainEqual({ type: 'start' });
  });

  it.each(['club', 'hall'] as const)('%s: mit wenig Bremse liegt der Bremspunkt früher und die Runde gelingt', (id) => {
    const full = buildCircuit(TRACKS[id], CARS.club);
    const weak = buildCircuit(TRACKS[id], CARS.club, pedals);
    expect(weak.profile.lapTime).toBeGreaterThan(full.profile.lapTime);
    const same = buildCircuit(TRACKS[id], CARS.club, { gas: 1, brake: pedals.brake });
    const lead = (c: typeof full) => Math.max(...c.corners.filter((k) => k.needsBrake).map((k) => c.line.delta(k.sBrake, k.sApex)));
    expect(lead(same)).toBeGreaterThan(lead(full));

    const session = new RaceSession(weak, CARS.club);
    for (let i = 0; i < 60 * 150 && session.state !== 'finished'; i++) {
      const wish = raceDriver(session.car, weak.line, weak.profile, session.s);
      const throttle = Math.min(pedals.gas, Math.max(-pedals.brake, wish.throttle));
      session.update(1 / 60, session.state === 'ready' ? { steer: 0, throttle: pedals.gas, trigger: 1 } : { steer: wish.steer, throttle });
    }
    expect(session.laps.map((l) => l.valid)).toEqual([true, true, true, true, true]);
  });
});

describe('EPA der Lenkung', () => {
  const epa = { left: 0.6, right: 0.8 };

  it('begrenzt den vollen Einschlag je Seite, die Mitte bleibt', () => {
    expect(applySteering(-1, 0, epa)).toBeCloseTo(-0.6);
    expect(applySteering(1, 0, epa)).toBeCloseTo(0.8);
    expect(applySteering(0, 0.4, epa)).toBeCloseTo(0);
  });

  it('ändert bei 100 % nichts am Expo', () => {
    for (let w = -1; w <= 1; w += 0.1) expect(applySteering(w, 0.3, FULL_EPA)).toBeCloseTo(applyExpo(w, 0.3));
  });

  it('die Umkehrung trifft das Lenkrad, auch zusammen mit Expo', () => {
    for (const expo of [0, 0.3, 0.8]) for (let w = -1; w <= 1; w += 0.1) expect(undoSteering(applySteering(w, expo, epa), expo, epa)).toBeCloseTo(w, 3);
  });

  it('zeigt den Anschlag, wenn mehr Einschlag nötig wäre, als EPA zulässt', () => {
    expect(undoSteering(-0.9, 0, epa)).toBeCloseTo(-1);
    expect(undoSteering(0.9, 0.3, epa)).toBeCloseTo(1);
  });

  it('bleibt beim Verstellen auf dem Raster und in den Grenzen', () => {
    let v = 1;
    expect(stepEpa(v, 1)).toBe(1);
    v = stepEpa(v, -1);
    expect(v).toBe(0.95);
    for (let i = 0; i < 30; i++) v = stepEpa(v, -1);
    expect(v).toBe(MIN_EPA);
  });

  it('wird je Sender gespeichert, ein alter Speicherstand bleibt erhalten', () => {
    const memory = new Map([['rc-fahrtrainer', JSON.stringify({ version: 1, expo: { A: 0.3 }, stars: { 'a/full': 3 } })]]);
    const storage = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) };
    const store = new Store(storage);
    expect(store.data.epa).toEqual({});
    store.update((d) => void (d.epa.A = epa));
    // Stand aus Version 0.1.0: nur links und rechts, Gas und Bremse ergänzt die App mit 100 %
    expect(new Store(storage).data).toMatchObject({ epa: { A: epa }, expo: { A: 0.3 }, stars: { 'a/full': 3 } });
  });
});
