import type { FreePlace } from '../courses/garage';
import type { TrackId } from '../courses/tracks';
import type { Language } from '../i18n';
import type { Calibration } from '../input/calibration';
import { FULL_EPA, type Epa } from '../input/epa';
import type { CarId } from '../sim/carSpec';

/** Früherer Name der App. Nicht ändern, sonst sind alle gespeicherten Daten weg. */
const KEY = 'rc-fahrtrainer';
const VERSION = 1;
/** Liste der Fahrer. Der erste benutzt weiter `KEY`, damit vorhandene Daten ohne Umbau erhalten bleiben. */
const PROFILES_KEY = `${KEY}/profiles`;
const MAIN = '1';
export const MAX_PROFILES = 8;
export const MAX_NAME = 16;

/** Ein Fahrer mit eigenen Sternen, Bestzeiten und Einstellungen */
export interface Profile {
  /** Laufende Nummer */
  id: string;
  /** Leer, solange keiner eingegeben ist */
  name: string;
}

/** Wie ein Modellspeicher im Sender */
export interface Setup {
  expo: number;
  epa: Epa;
}

export type HelpLevel = 'full' | 'some' | 'none';

/** Was zu hören ist, einzeln abschaltbar */
export interface Sounds {
  /** Gesprochene Ansagen */
  voice: boolean;
  /** Hinweistöne zum Lenken und Bremsen, für Sterne und Runden */
  signals: boolean;
  /** Motor, Reifen, umfallende Pylonen */
  car: boolean;
}

export const ALL_SOUNDS: Readonly<Sounds> = { voice: true, signals: true, car: true };

export interface SaveData {
  version: number;
  /** Schlüssel: Gerätekennung aus der Gamepad-Schnittstelle */
  calibrations: Record<string, Calibration>;
  /** Expo der Lenkung 0..0,8 je Gerät */
  expo: Record<string, number>;
  /** Endpunkte 0,3..1 je Gerät für Lenkung, Gas und Bremse; was fehlt, steht auf 100 % */
  epa: Record<string, Partial<Epa>>;
  /** Eigene Werte einzelner Autos, Schlüssel `auto/gerät`; die anderen Autos benutzen `expo` und `epa`. */
  carSetups: Record<string, Setup>;
  /** Sterne je Übung und Hilfestufe, Schlüssel `übung/hilfe` */
  stars: Record<string, number>;
  /** Bestzeit je Strecke und Auto, Schlüssel `strecke/auto` */
  bestLaps: Record<string, number>;
  settings: {
    /** null = noch nicht gewählt, dann gilt die Sprache des Systems */
    language: Language | null;
    camera: 'stand' | 'chase';
    /** Alles stumm (Taste M); `sounds` bleibt dabei erhalten */
    muted: boolean;
    sounds: Sounds;
    parkingHelp: HelpLevel; raceHelp: HelpLevel; raceTrack: TrackId;
    /** Zuletzt gewähltes Auto; gilt auf Strecken, für die noch keins gewählt ist. */
    raceCar: CarId;
    raceCars: Partial<Record<TrackId, CarId>>;
    freePlace: FreePlace;
    freeCars: Partial<Record<FreePlace, CarId>>;
  };
}

const empty = (): SaveData => ({
  version: VERSION,
  calibrations: {},
  expo: {},
  epa: {},
  carSetups: {},
  stars: {},
  bestLaps: {},
  settings: { language: null, camera: 'stand', muted: false, sounds: { ...ALL_SOUNDS }, parkingHelp: 'full', raceHelp: 'full', raceCar: 'stock', raceTrack: 'club', raceCars: {}, freePlace: 'lot', freeCars: {} },
});

type Backend = Pick<Storage, 'getItem' | 'setItem'> & Partial<Pick<Storage, 'removeItem'>>;

const keyOf = (id: string): string => (id === MAIN ? KEY : `${KEY}/${id}`);

export class Store {
  /** Daten des gewählten Fahrers */
  data: SaveData;
  profiles: Profile[] = [{ id: MAIN, name: '' }];
  current = MAIN;
  /** Fahrer, deren Stand ein unbekanntes Format hat */
  private readonly foreign = new Set<string>();
  /** Eingerichtete Fernsteuerungen gehören dem Gerät und gelten für alle Fahrer; sie stehen beim ersten. */
  private main: SaveData;

  constructor(private readonly storage: Backend) {
    this.loadProfiles();
    this.main = this.load(MAIN);
    this.data = this.open(this.current);
  }

  private loadProfiles(): void {
    try {
      const saved = JSON.parse(this.storage.getItem(PROFILES_KEY) ?? 'null') as { current?: unknown; list?: unknown } | null;
      if (!Array.isArray(saved?.list)) return;
      const list = (saved.list as (Partial<Profile> | null)[]).filter((p): p is Profile => typeof p?.id === 'string' && typeof p.name === 'string');
      if (!list.some((p) => p.id === MAIN)) list.unshift({ id: MAIN, name: '' });
      this.profiles = list;
      this.current = list.find((p) => p.id === saved.current)?.id ?? MAIN;
    } catch (error) {
      console.warn('Die Liste der Fahrer ist nicht lesbar.', error);
    }
  }

  private saveProfiles(): void {
    this.storage.setItem(PROFILES_KEY, JSON.stringify({ current: this.current, list: this.profiles }));
  }

  private load(id: string): SaveData {
    const base = empty();
    try {
      const raw = this.storage.getItem(keyOf(id));
      if (!raw) return base;
      const saved = JSON.parse(raw) as Partial<SaveData>;
      // Künftige Formate hier migrieren. Unbekanntes (die App war schon einmal neuer) bleibt unangetastet.
      if (saved.version !== VERSION) {
        this.foreign.add(id);
        console.warn('Der gespeicherte Stand hat ein unbekanntes Format. Änderungen werden nicht gespeichert.');
        return base;
      }
      // Ältere Speicherstände kennen keine Sprache: Bis dahin war die App immer deutsch.
      return { ...base, ...saved, settings: { ...base.settings, language: 'de', ...saved.settings } };
    } catch (error) {
      console.warn('Gespeicherter Stand ist nicht lesbar, es wird neu begonnen.', error);
      return base;
    }
  }

  private open(id: string): SaveData {
    return id === MAIN ? this.main : { ...this.load(id), calibrations: this.main.calibrations };
  }

  update(change: (d: SaveData) => void): void {
    const before = JSON.stringify(this.main.calibrations);
    change(this.data);
    if (!this.foreign.has(this.current)) this.storage.setItem(keyOf(this.current), JSON.stringify(this.data));
    this.main.calibrations = this.data.calibrations;
    if (this.data !== this.main && JSON.stringify(this.main.calibrations) !== before) this.saveCalibrations();
  }

  /** Ergänzt nur die Fernsteuerungen: Den Stand des ersten Fahrers darf ein anderer nicht ersetzen, auch keinen mit unbekanntem Format. */
  private saveCalibrations(): void {
    if (this.foreign.has(MAIN)) return;
    let stored: object = this.main;
    try {
      stored = (JSON.parse(this.storage.getItem(KEY) ?? 'null') as object | null) ?? this.main;
    } catch {
      // Unlesbar: Da gibt es nichts zu bewahren.
    }
    this.storage.setItem(KEY, JSON.stringify({ ...stored, calibrations: this.main.calibrations }));
  }

  get profile(): Profile {
    return this.profiles.find((p) => p.id === this.current)!;
  }

  /** Der erste Fahrer lässt sich nicht löschen. */
  get removable(): boolean {
    return this.current !== MAIN;
  }

  selectProfile(id: string): void {
    if (!this.profiles.some((p) => p.id === id)) return;
    this.current = id;
    this.data = this.open(id);
    this.saveProfiles();
  }

  /** Legt einen Fahrer an und wählt ihn. Er fängt von vorn an, nur die Sprache bleibt. */
  addProfile(language: Language): void {
    if (this.profiles.length >= MAX_PROFILES) return;
    // Nummern mit Daten überspringen: War die Fahrerliste unlesbar, gehören sie noch jemandem.
    let next = Math.max(...this.profiles.map((p) => Number(p.id) || 0)) + 1;
    while (this.storage.getItem(keyOf(String(next)))) next++;
    const id = String(next);
    this.profiles.push({ id, name: '' });
    // Reste eines früheren Fahrers mit derselben Nummer dürfen nicht wieder auftauchen.
    this.current = id;
    this.data = { ...empty(), calibrations: this.main.calibrations };
    this.update((d) => void (d.settings.language = language));
    this.saveProfiles();
  }

  renameProfile(name: string): void {
    this.profile.name = name.trim().slice(0, MAX_NAME);
    this.saveProfiles();
  }

  /** Löscht den gewählten Fahrer mit allen Daten und wechselt zum ersten. */
  removeProfile(): void {
    if (!this.removable) return;
    const gone = this.current;
    this.profiles = this.profiles.filter((p) => p.id !== gone);
    this.selectProfile(MAIN);
    this.storage.removeItem?.(keyOf(gone));
    this.foreign.delete(gone);
  }

  /** Alle Sterne eines Fahrers, auch wenn er gerade nicht gewählt ist */
  starsOf(id: string): number {
    return Object.values((id === this.current ? this.data : this.load(id)).stars).reduce((a, b) => a + b, 0);
  }

  hasOwnSetup(pad: string, car: CarId): boolean {
    return !!this.data.carSetups[`${car}/${pad}`];
  }

  /** Expo und EPA für ein Auto; ohne eigene Werte oder mit `null` die gemeinsamen */
  setup(pad: string, car: CarId | null): Setup {
    const own = car && this.data.carSetups[`${car}/${pad}`];
    return own ? { expo: own.expo, epa: { ...FULL_EPA, ...own.epa } } : { expo: this.data.expo[pad] ?? 0, epa: { ...FULL_EPA, ...this.data.epa[pad] } };
  }

  saveSetup(pad: string, car: CarId | null, setup: Setup): void {
    this.update((d) => {
      if (car) d.carSetups[`${car}/${pad}`] = setup;
      else {
        d.expo[pad] = setup.expo;
        d.epa[pad] = setup.epa;
      }
    });
  }

  /** Das Auto benutzt wieder die gemeinsamen Werte. */
  clearSetup(pad: string, car: CarId): void {
    this.update((d) => void delete d.carSetups[`${car}/${pad}`]);
  }

  /** Speichert nur Verbesserungen. */
  recordStars(lesson: string, help: HelpLevel, stars: number): void {
    const key = `${lesson}/${help}`;
    if (stars > (this.data.stars[key] ?? 0)) this.update((d) => void (d.stars[key] = stars));
  }

  /** Gibt true zurück, wenn es eine neue Bestzeit ist. */
  recordLap(key: string, seconds: number): boolean {
    const best = this.data.bestLaps[key];
    if (best !== undefined && best <= seconds) return false;
    this.update((d) => void (d.bestLaps[key] = seconds));
    return true;
  }
}
