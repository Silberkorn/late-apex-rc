import { afterEach, describe, expect, it } from 'vitest';
import { Store } from '../src/core/storage';
import { LESSONS } from '../src/courses/parking';
import { TRACK_IDS, TRACKS } from '../src/courses/tracks';
import { LANGUAGE_IDS, LANGUAGES, language, preferredLanguage, setLanguage, t } from '../src/i18n';
import { lapTime, tipText } from '../src/ui/texts';

afterEach(() => setLanguage('de'));

describe.each(LANGUAGE_IDS)('Sprache %s', (id) => {
  const { messages } = LANGUAGES[id];

  it('benennt jede Übung, jede Kurve und jede Strecke', () => {
    for (const { id: lesson } of LESSONS) {
      expect(messages.parking.lessons[lesson], lesson).toBeTruthy();
      expect(messages.spoken.intros[lesson], lesson).toBeTruthy();
    }
    for (const track of TRACK_IDS) {
      for (const corner of TRACKS[track].cornerIds) expect(messages.spoken.corners[corner], corner).toBeTruthy();
      expect(messages.race.tracks[track], track).toBeTruthy();
      expect(messages.race.trackHints[track], track).toBeTruthy();
    }
  });

  it('setzt Namen und Zahlen in die Texte ein', () => {
    expect(messages.home.ready('Pad X')).toContain('Pad X');
    expect(messages.race.lapOf(2, 5)).toMatch(/2.*5/);
    expect(messages.race.tips.brakeLate('1,5')).toContain('1,5');
    expect(messages.spoken.cones(3)).toMatch(/^3 /);
  });
});

/** Alle festen Texte als `Pfad: Text` */
const flat = (value: unknown, path = ''): [string, string][] =>
  typeof value === 'string' ? [[path, value]] : value && typeof value === 'object' ? Object.entries(value).flatMap(([k, v]) => flat(v, `${path}/${k}`)) : [];

it('enthält in den Übersetzungen keine deutschen Sätze', () => {
  const german = new Map(flat(LANGUAGES.de.messages));
  for (const id of LANGUAGE_IDS.filter((l) => l !== 'de')) {
    const same = flat(LANGUAGES[id].messages).filter(([path, text]) => text.includes(' ') && german.get(path) === text);
    expect(same, id).toEqual([]);
  }
});

it('wechselt Texte und Zahlenformat gemeinsam', () => {
  const late = { tip: 'brakeLate', brakeDelta: 1.5, apexMiss: 0 } as const;
  expect(tipText(late)).toBe('1,5 m zu spät gebremst');
  setLanguage('en');
  expect(language).toBe('en');
  expect(t.common.back).toBe('Back');
  expect(tipText(late)).toBe('braked 1.5 m too late');
  expect(lapTime(16.42)).toBe('16.42 s');
});

it('nimmt die erste unterstützte Systemsprache, sonst Englisch', () => {
  expect(preferredLanguage(['it-IT', 'fr-CA', 'de'])).toBe('fr');
  expect(preferredLanguage(['es-MX'])).toBe('es');
  expect(preferredLanguage(['ja'])).toBe('en');
});

describe('gespeicherte Sprache', () => {
  const storage = (saved: string | null) => ({ getItem: () => saved, setItem: () => {} }) as unknown as Storage;

  it('bleibt bei Speicherständen von früher deutsch', () => {
    const before = JSON.stringify({ version: 1, settings: { muted: true } });
    expect(new Store(storage(before)).data.settings).toMatchObject({ language: 'de', muted: true });
  });

  it('ergänzt die Streckenwahl in älteren Speicherständen', () => {
    const before = JSON.stringify({ version: 1, bestLaps: { 'club/stock': 15.97 }, settings: { raceCar: 'club' } });
    expect(new Store(storage(before)).data).toMatchObject({ bestLaps: { 'club/stock': 15.97 }, settings: { raceCar: 'club', raceTrack: 'club' } });
  });

  it('ist bei neuen Nutzern noch offen', () => {
    expect(new Store(storage(null)).data.settings.language).toBeNull();
  });
});
