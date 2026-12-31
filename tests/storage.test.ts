import { describe, expect, it } from 'vitest';
import { Store } from '../src/core/storage';

const memory = (saved?: unknown) => {
  const data = new Map(saved ? [['rc-fahrtrainer', JSON.stringify(saved)]] : []);
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

describe('Ton-Einstellungen', () => {
  it('ein Stand aus Version 0.1.1 bekommt alle Geräusche, „stumm“ bleibt erhalten', () => {
    const { settings } = new Store(memory({ version: 1, settings: { muted: true, language: 'de' } })).data;
    expect(settings.muted).toBe(true);
    expect(settings.sounds).toEqual({ voice: true, signals: true, car: true });
  });

  it('merkt sich jeden Schalter einzeln', () => {
    const storage = memory();
    const store = new Store(storage);
    store.update((d) => void (d.settings.sounds = { ...d.settings.sounds, voice: false, signals: false }));
    expect(new Store(storage).data.settings.sounds).toEqual({ voice: false, signals: false, car: true });
    expect(new Store(memory()).data.settings.sounds).toEqual({ voice: true, signals: true, car: true });
  });
});
