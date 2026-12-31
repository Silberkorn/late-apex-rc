import { describe, expect, it } from 'vitest';
import { Store } from '../src/core/storage';
import { applySteering, FULL_EPA, MIN_EPA, stepEpa, undoSteering } from '../src/input/epa';
import { applyExpo } from '../src/input/expo';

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
    expect(new Store(storage).data).toMatchObject({ epa: { A: epa }, expo: { A: 0.3 }, stars: { 'a/full': 3 } });
  });
});
