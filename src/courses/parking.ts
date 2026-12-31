import { Path, type Waypoint } from '../core/path';
import type { Vec2 } from '../core/math';

/**
 * Pylonen-Übungen auf dem Parkplatz. Ursprung = Füße des Fahrers, y zeigt von
 * ihm weg. Neue Übung = neuer Eintrag in LESSONS.
 */
export interface Lesson {
  /** Titel und Ansage stehen unter diesem Namen in `src/i18n`. */
  id: string;
  waypoints: Waypoint[];
  /** Wegpositionen (m) für Pylonen-Tore; Ziel-Tor kommt automatisch dazu. */
  gates: number[];
  /** Einzelne Pylonen, z. B. für den Slalom */
  cones?: Vec2[];
  /** Automatik-Gas in m/s: Man kümmert sich nur ums Lenken. */
  autoSpeed?: number;
}

export const GATE_WIDTH = 1.7;

export const LESSONS: Lesson[] = [
  {
    id: 'rechts',
    waypoints: [{ x: -4, y: 2 }, { x: -4, y: 8, r: 2.2 }, { x: 5, y: 8 }],
    gates: [2.4],
    autoSpeed: 1.7,
  },
  {
    id: 'links',
    waypoints: [{ x: 4, y: 2 }, { x: 4, y: 8, r: 2.2 }, { x: -5, y: 8 }],
    gates: [2.4],
    autoSpeed: 1.7,
  },
  {
    id: 'zickzack',
    waypoints: [{ x: -5, y: 1.5 }, { x: -5, y: 6, r: 1.9 }, { x: 2.5, y: 6, r: 1.9 }, { x: 2.5, y: 12.5 }],
    gates: [2, 8],
    autoSpeed: 1.7,
  },
  {
    id: 'kehre',
    waypoints: [{ x: -2.4, y: 1.5 }, { x: -2.4, y: 9.5, r: 2.3 }, { x: 2.4, y: 9.5, r: 2.3 }, { x: 2.4, y: 1.5 }],
    gates: [3.5],
    autoSpeed: 1.7,
  },
  {
    id: 'slalom',
    waypoints: [
      { x: -9, y: 6 },
      { x: -7, y: 6, r: 2 },
      { x: -4.8, y: 7.5, r: 2.4 },
      { x: -1.6, y: 4.9, r: 2.4 },
      { x: 1.6, y: 7.5, r: 2.4 },
      { x: 4.8, y: 4.9, r: 2.4 },
      { x: 7, y: 6.2, r: 2 },
      { x: 9.5, y: 6.2 },
    ],
    gates: [],
    cones: [{ x: -4.8, y: 6.2 }, { x: -1.6, y: 6.2 }, { x: 1.6, y: 6.2 }, { x: 4.8, y: 6.2 }],
  },
  {
    id: 'acht',
    waypoints: [
      { x: -4, y: 4.3 },
      { x: 5, y: 10.5, r: 1.8 },
      { x: 8, y: 7, r: 1.8 },
      { x: 5, y: 3.5, r: 1.8 },
      { x: -5, y: 10.5, r: 1.8 },
      { x: -8, y: 7, r: 1.8 },
      { x: -5, y: 3.5, r: 1.8 },
      { x: 3, y: 9 },
    ],
    gates: [2],
  },
];

export interface BuiltLesson {
  lesson: Lesson;
  path: Path;
  cones: Vec2[];
  finish: [Vec2, Vec2];
}

export function buildLesson(lesson: Lesson): BuiltLesson {
  const path = Path.fromWaypoints(lesson.waypoints, false);
  const cones: Vec2[] = [...(lesson.cones ?? [])];
  for (const s of lesson.gates) cones.push(path.offsetPoint(s, GATE_WIDTH / 2), path.offsetPoint(s, -GATE_WIDTH / 2));
  const end = path.length - 0.3;
  const finish: [Vec2, Vec2] = [path.offsetPoint(end, GATE_WIDTH / 2), path.offsetPoint(end, -GATE_WIDTH / 2)];
  cones.push(...finish);
  // Enge Kurven bekommen eine Pylone am Innenrand, damit man sieht, worum es herumgeht.
  if (!lesson.cones) {
    for (const c of path.corners()) {
      const turn = Math.abs(c.exitHeading - c.entryHeading);
      const mid = path.at((c.sEntry + c.sExit) / 2);
      const radius = (c.sExit - c.sEntry) / turn;
      const inset = Math.min(1.1, radius * 0.6);
      cones.push(path.offsetPoint(mid.s, c.dir * inset));
    }
  }
  return { lesson, path, cones, finish };
}
