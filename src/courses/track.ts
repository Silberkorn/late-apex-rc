import type { Vec2 } from '../core/math';
import { Path, type Waypoint } from '../core/path';
import type { Surface } from '../sim/car';
import type { CarId } from '../sim/carSpec';

/** Rundkurs. Eine weitere Strecke ist ein weiterer Eintrag dieser Form in `TRACKS`. */
export interface Track {
  /** Der Name steht in `src/i18n`. */
  id: string;
  /** Erhöhen, wenn sich die Streckenführung ändert: Alte Bestzeiten gelten dann nicht mehr, bleiben aber gespeichert. */
  layout?: number;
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
  /** Autos, die hier fahren; das erste ist das zahmste und die Vorgabe. */
  cars: readonly [CarId, ...CarId[]];
  /** Feste Banden als Linienzüge; ohne Angabe ist die Strecke offen. */
  barriers?: Vec2[][];
  /** Teilmenge der Banden, die auch ein springendes Auto aufhalten (Hallenwände). */
  highBarriers?: Vec2[][];
  /** Nur im Gelände: Höhen, Sprünge, Brücke */
  terrain?: Terrain;
}

/** Tischsprung: Rampe, ebene Fläche, Abfahrt. Alle Maße in m. */
export interface Tabletop {
  /** Mitte der ebenen Fläche */
  at: Vec2;
  up: number;
  flat: number;
  down: number;
  height: number;
}

/**
 * Gerade Steilwand, über die die Strecke führt. Ihr Fuß verläuft von `from` nach `to`
 * auf der Höhe `base`, sie steigt rechts davon an. `depth` ist die Breite im Grundriss.
 */
export interface Bank {
  from: Vec2;
  to: Vec2;
  base: number;
  depth: number;
  height: number;
  /** Viertelrohr statt der unten ausgerundeten Platte */
  quarterPipe?: boolean;
  /** Balken quer über die Bahn bis auf die Wand: von wo er kommt und wie weit er hinaufreicht, m */
  divider: { from: Vec2; up: number };
}

export interface Terrain {
  /** Fahrbahnbreite und Höhe je Wegpunkt */
  lanes: { width: number; height: number }[];
  jumps: Tabletop[];
  /** Bogenbrücke zwischen zwei Punkten der Fahrbahn; darunter führt die Strecke hindurch. */
  bridge?: { from: Vec2; to: Vec2; width: number; arch: number };
  /** Befahrbare Steilwände */
  banks?: Bank[];
  /** Gelände abseits der Bahn */
  ground(p: Vec2): number;
  /** `true`: `ground` beschreibt auch die Fahrbahn vollständig (aufgestellte Rampen); `jumps` und Höhen je Wegpunkt gelten dann nicht. */
  exact?: boolean;
  /** Flache runde Kissen, über die das Auto fährt oder springt; die Ideallinie führt daran vorbei. */
  bumps?: { at: Vec2; radius: number; height: number }[];
  /** Niedrige Bretter am Fahrbahnrand, an denen das Auto anstößt */
  boards: Vec2[][];
  /** Schräge grüne Wände außen an schnellen Kurven, ebenfalls feste Hindernisse */
  walls: Vec2[][];
}

export const buildTrackCenter = (track: Track): Path => Path.fromWaypoints(track.waypoints, true);
