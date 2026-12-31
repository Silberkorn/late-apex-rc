import { describe, expect, it } from 'vitest';
import { Store } from '../src/core/storage';
import { applyExpo, MAX_EXPO, stepExpo, undoExpo } from '../src/input/expo';

describe('Expo der Lenkung', () => {
  it('ist um die Mitte feiner und lässt Mitte und Vollausschlag unverändert', () => {
    for (const expo of [0, 0.3, MAX_EXPO]) for (const end of [-1, 0, 1]) expect(applyExpo(end, expo)).toBeCloseTo(end);
    expect(applyExpo(0.5, 0)).toBe(0.5);
    expect(applyExpo(0.5, 0.4)).toBeCloseTo(0.35);
    expect(applyExpo(-0.5, 0.4)).toBeCloseTo(-0.35);
  });

  it('steigt bei jedem Wert durchgehend an, und die Umkehrung trifft das Lenkrad', () => {
    for (const expo of [0, 0.25, 0.5, MAX_EXPO]) {
      for (let w = -1; w < 1; w += 0.05) {
        expect(applyExpo(w + 0.05, expo)).toBeGreaterThan(applyExpo(w, expo));
        expect(undoExpo(applyExpo(w, expo), expo)).toBeCloseTo(w, 4);
      }
    }
  });

  it('bleibt beim Verstellen auf dem Raster und in den Grenzen', () => {
    let expo = 0;
    expect(stepExpo(expo, -1)).toBe(0);
    for (let i = 0; i < 30; i++) expo = stepExpo(expo, 1);
    expect(expo).toBe(MAX_EXPO);
    for (let i = 0; i < 7; i++) expo = stepExpo(expo, -1);
    expect(expo).toBe(0.45);
  });

  it('wird je Sender gespeichert, ein alter Speicherstand bleibt erhalten', () => {
    const memory = new Map([['rc-fahrtrainer', JSON.stringify({ version: 1, stars: { 'a/full': 3 } })]]);
    const storage = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) };
    const store = new Store(storage);
    expect(store.data.expo).toEqual({});
    store.update((d) => void (d.expo.MT12 = 0.3));
    const again = new Store(storage).data;
    expect(again.expo).toEqual({ MT12: 0.3 });
    expect(again.stars).toEqual({ 'a/full': 3 });
  });

  it('ändert nichts am Schnappen-Hinweis: gleiche Handbewegung, ähnliche Dauer', () => {
    // Die Bewertung misst die Zeit von 80 % des gehaltenen Einschlags bis fast zur Mitte.
    const travel = (expo: number) => undoExpo(0.8, expo) - undoExpo(0.12, expo);
    for (const expo of [0.2, 0.4, 0.6]) expect(Math.abs(travel(expo) / travel(0) - 1)).toBeLessThan(0.12);
  });
});
