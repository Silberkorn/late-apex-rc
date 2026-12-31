import type { Vec2 } from '../core/math';
import { Path, type Waypoint } from '../core/path';
import type { Surface } from '../sim/car';

/** Rundkurs. Eine weitere Strecke ist ein weiterer Eintrag dieser Form in `TRACKS`. */
export interface Track {
  /** Der Name steht in `src/i18n`. */
  id: string;
  /** Fahrbahnbreite in m; mit Banden die größte Breite, die für die Ideallinie zählt */
  width: number;
  /** Erster Punkt = Start/Ziel, ohne Radius, auf einer Geraden. */
  waypoints: Waypoint[];
  /** In Fahrtrichtung, einer je Kurve; die Namen dazu stehen in `src/i18n`. */
  cornerIds: string[];
  /** Standplatz der Fahrer */
  stand: Vec2 & { height: number };
  /** Fahrbahn und das, was daneben liegt */
  surface: Surface;
  outside: Surface;
  /** Feste Banden als Linienzüge; ohne Angabe ist die Strecke offen. */
  barriers?: Vec2[][];
}

export const buildTrackCenter = (track: Track): Path => Path.fromWaypoints(track.waypoints, true);
