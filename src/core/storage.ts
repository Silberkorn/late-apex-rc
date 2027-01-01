import type { FreePlace } from '../courses/garage';
import type { TrackId } from '../courses/tracks';
import type { Language } from '../i18n';
import type { Calibration } from '../input/calibration';
import type { Epa } from '../input/epa';
import type { CarId } from '../sim/carSpec';

/** Früherer Name der App. Nicht ändern, sonst sind alle gespeicherten Daten weg. */
const KEY = 'rc-fahrtrainer';
const VERSION = 1;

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
  stars: {},
  bestLaps: {},
  settings: { language: null, camera: 'stand', muted: false, sounds: { ...ALL_SOUNDS }, parkingHelp: 'full', raceHelp: 'full', raceCar: 'stock', raceTrack: 'club', raceCars: {}, freePlace: 'lot', freeCars: {} },
});

export class Store {
  data: SaveData;

  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'>) {
    this.data = this.load();
  }

  private load(): SaveData {
    const base = empty();
    try {
      const raw = this.storage.getItem(KEY);
      if (!raw) return base;
      const saved = JSON.parse(raw) as Partial<SaveData>;
      // Künftige Formate hier migrieren; Unbekanntes nicht überschreiben, sondern neu beginnen.
      if (saved.version !== VERSION) return base;
      // Ältere Speicherstände kennen keine Sprache: Bis dahin war die App immer deutsch.
      return { ...base, ...saved, settings: { ...base.settings, language: 'de', ...saved.settings } };
    } catch (error) {
      console.warn('Gespeicherter Stand ist nicht lesbar, es wird neu begonnen.', error);
      return base;
    }
  }

  update(change: (d: SaveData) => void): void {
    change(this.data);
    this.storage.setItem(KEY, JSON.stringify(this.data));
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
