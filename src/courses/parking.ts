import { Path, type Waypoint } from '../core/path';
import { dist, type Vec2 } from '../core/math';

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

/** Freie Fläche zwischen den Stellplätzen, m */
export const LOT_SPACE = { minX: -11.8, maxX: 11.8, minY: -1.6, maxY: 16.6 };

/** Rundkurs ohne Ende; der erste Punkt liegt auf der Geraden vor dem Fahrer, gezeichnet ist er links herum. */
export interface Loop {
  waypoints: Waypoint[];
  /** Abstände der Pylonenreihen vom Weg, positiv = innen; und wie weit die Pylonen in einer Reihe auseinanderstehen, m */
  rows: number[];
  spacing: number;
}

export const LOOPS = {
  oval: {
    waypoints: [{ x: 0, y: 4.2 }, { x: 6.8, y: 4.2, r: 2.8 }, { x: 6.8, y: 9.8, r: 2.8 }, { x: -6.8, y: 9.8, r: 2.8 }, { x: -6.8, y: 4.2, r: 2.8 }],
    rows: [0.95],
    spacing: 1.4,
  },
  /** Ungleichmäßig wie eine kleine Rennstrecke: weite und enge Kurven, eine davon rechts herum */
  rundkurs: {
    waypoints: [
      { x: 0, y: 2.2 },
      { x: 9.6, y: 2.2, r: 2.4 },
      { x: 9.6, y: 7.6, r: 1.7 },
      { x: 4, y: 7.6, r: 1.6 },
      { x: 4, y: 13.8, r: 2.2 },
      { x: -9.4, y: 13.8, r: 2.6 },
      { x: -5.2, y: 7.6, r: 1.7 },
      { x: -9.6, y: 2.2, r: 1.6 },
    ],
    rows: [1.05, -1.05],
    spacing: 1.5,
  },
} satisfies Record<string, Loop>;
export type LoopId = keyof typeof LOOPS;
export const LOOP_IDS = Object.keys(LOOPS) as LoopId[];

export const loopPath = (loop: Loop, dir: 1 | -1 = 1): Path =>
  Path.fromWaypoints(dir === 1 ? loop.waypoints : [loop.waypoints[0]!, ...loop.waypoints.slice(1).reverse()], true);

export function loopCones(loop: Loop): Vec2[] {
  const path = loopPath(loop);
  const cones: Vec2[] = [];
  for (const row of loop.rows) {
    const inRow: Vec2[] = [];
    const count = Math.round(path.length / 0.1);
    for (let i = 0; i < count; i++) {
      const p = path.offsetPoint((i * path.length) / count, row);
      // In engen Kurven drängen sich die inneren Punkte; keine Pylone darf in die Fahrbahn ragen.
      if (Math.abs(path.project(p).offset) < Math.abs(row) - 0.08) continue;
      if (inRow.every((q) => dist(p, q) >= loop.spacing)) inRow.push(p);
    }
    cones.push(...inRow);
  }
  return cones;
}

/** Übungen mit eigenem Ablauf. Titel und Ansage stehen wie bei LESSONS in `src/i18n`. */
export const EXTRA_LESSONS = ['oval', 'rundkurs', 'bremsen'] as const;

/** Gerade zum Bremsen, von links nach rechts quer über den Platz */
export const BRAKE_LANE = { y: 6, start: -11.2, longestRunUp: 13, lastBox: 9.6, end: 11.8, boxHalf: 0.6, halfWidth: 0.55 };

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
