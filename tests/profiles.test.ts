import { describe, expect, it } from 'vitest';
import { MAX_NAME, MAX_PROFILES, Store } from '../src/core/storage';
import { FULL_EPA } from '../src/input/epa';

const memory = (saved: Record<string, unknown> = {}) => {
  const data = new Map(Object.entries(saved).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
};
const calibration = { any: 1 } as never;
/** Stand, wie ihn Version 0.2.0 schreibt */
const before = { version: 1, calibrations: { A: calibration }, expo: { A: 0.3 }, epa: { A: { gas: 0.6 } }, stars: { 'a/full': 3, 'b/full': 2 }, bestLaps: { 'club/stock': 15 }, settings: { language: 'fr', muted: true } };

describe('Fahrer', () => {
  it('macht aus dem Stand von 0.2.0 den ersten Fahrer, ohne ihn zu verändern', () => {
    const storage = memory({ 'rc-fahrtrainer': before });
    const store = new Store(storage);
    expect(store.profiles).toEqual([{ id: '1', name: '' }]);
    expect(store.data).toMatchObject(before);
    expect(storage.data.size).toBe(1);
  });

  it('trennt Sterne, Bestzeiten und Einstellungen, teilt aber eingerichtete Fernsteuerungen', () => {
    const storage = memory({ 'rc-fahrtrainer': before });
    const store = new Store(storage);
    store.addProfile('es');
    store.renameProfile('  Zweiter  ');
    expect(store.data).toMatchObject({ stars: {}, bestLaps: {}, expo: {}, epa: {}, settings: { language: 'es', muted: false } });
    expect(store.data.calibrations).toEqual({ A: calibration });
    store.recordStars('a', 'full', 1);
    store.update((d) => void (d.calibrations.B = calibration));

    const again = new Store(storage);
    expect(again.profile).toEqual({ id: '2', name: 'Zweiter' });
    expect([again.starsOf('1'), again.starsOf('2')]).toEqual([5, 1]);
    again.selectProfile('1');
    expect(again.data).toMatchObject({ stars: before.stars, bestLaps: before.bestLaps, calibrations: { A: calibration, B: calibration } });
    // Auch eine ältere Version der App findet den ersten Fahrer noch.
    expect(JSON.parse(storage.data.get('rc-fahrtrainer')!)).toMatchObject({ version: 1, stars: before.stars });
  });

  it('löscht einen Fahrer vollständig, den ersten nie', () => {
    const storage = memory({ 'rc-fahrtrainer': before });
    const store = new Store(storage);
    store.removeProfile();
    expect(store.profiles).toHaveLength(1);
    store.addProfile('de');
    store.recordStars('a', 'full', 3);
    store.removeProfile();
    expect(store.current).toBe('1');
    expect(storage.data.has('rc-fahrtrainer/2')).toBe(false);
    store.addProfile('de');
    expect(store.data.stars).toEqual({});
    expect(new Store(storage).data.stars).toEqual({});
  });

  it('begrenzt Anzahl und Länge der Namen', () => {
    const store = new Store(memory());
    for (let i = 0; i < 20; i++) store.addProfile('de');
    expect(store.profiles).toHaveLength(MAX_PROFILES);
    store.renameProfile('x'.repeat(99));
    expect(store.profile.name).toHaveLength(MAX_NAME);
  });

  it.each(['{kaputt', 'null', '{"list":[null,{"id":5}],"current":"9"}', '[]'])('kommt mit einer beschädigten Liste zurecht: %s', (list) => {
    const store = new Store(memory({ 'rc-fahrtrainer': before, 'rc-fahrtrainer/profiles': list }));
    expect(store.current).toBe('1');
    expect(store.data.stars).toEqual(before.stars);
  });
});

describe('Schutz vorhandener Daten', () => {
  it('überschreibt keinen Stand mit unbekanntem Format', () => {
    const newer = { version: 2, neu: true };
    const storage = memory({ 'rc-fahrtrainer': newer });
    const store = new Store(storage);
    store.recordStars('a', 'full', 3);
    store.addProfile('de');
    store.update((d) => void (d.calibrations.A = calibration));
    expect(JSON.parse(storage.getItem('rc-fahrtrainer')!)).toEqual(newer);
    expect(new Store(storage).data.calibrations).toEqual({});
  });

  it('gibt Nummern nicht doppelt aus, wenn die Fahrerliste unlesbar ist', () => {
    const storage = memory({ 'rc-fahrtrainer': before, 'rc-fahrtrainer/profiles': '{kaputt', 'rc-fahrtrainer/2': before });
    const store = new Store(storage);
    store.addProfile('de');
    expect(store.profile.id).toBe('3');
    expect(JSON.parse(storage.getItem('rc-fahrtrainer/2')!)).toEqual(before);
  });
});

describe('Expo und EPA je Auto', () => {
  it('benutzt die bisherigen Werte, bis ein Auto eigene bekommt', () => {
    const storage = memory({ 'rc-fahrtrainer': before });
    const store = new Store(storage);
    const shared = { expo: 0.3, epa: { ...FULL_EPA, gas: 0.6 } };
    expect(store.setup('A', 'stock')).toEqual(shared);
    const own = { expo: 0, epa: { ...FULL_EPA, left: 0.8 } };
    store.saveSetup('A', 'stock', own);

    const again = new Store(storage);
    expect(again.setup('A', 'stock')).toEqual(own);
    expect([again.hasOwnSetup('A', 'stock'), again.hasOwnSetup('A', 'club'), again.hasOwnSetup('B', 'stock')]).toEqual([true, false, false]);
    expect(again.setup('A', 'club')).toEqual(shared);
    expect(again.setup('A', null)).toEqual(shared);
    again.saveSetup('A', null, { expo: 0.5, epa: FULL_EPA });
    expect(again.setup('A', 'stock')).toEqual(own);
    again.clearSetup('A', 'stock');
    expect(again.setup('A', 'stock')).toEqual({ expo: 0.5, epa: FULL_EPA });
  });

  it('gehört zum Fahrer', () => {
    const store = new Store(memory());
    store.saveSetup('A', 'stock', { expo: 0.4, epa: FULL_EPA });
    store.addProfile('de');
    expect(store.setup('A', 'stock').expo).toBe(0);
    store.selectProfile('1');
    expect(store.setup('A', 'stock').expo).toBe(0.4);
  });
});
