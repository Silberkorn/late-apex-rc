import type { Vec2 } from '../core/math';
import { spline } from '../core/spline';
import { CARPET } from '../sim/car';
import { CELL } from '../sim/relief';
import type { Track } from './track';

/**
 * Buggystrecke in einer Sporthalle: grauer Teppich, Holzbalken als Banden, Rampen und
 * eine Steilwand, auf der man wendet.
 *
 * Abgenommen aus einem Handyvideo von der Empore: Kamerastellungen gemeinsam ausgeglichen
 * und der Boden in eine Draufsicht umgerechnet. Den Maßstab liefern die Teppichbahnen
 * (4 m breit) und die Balken (2 m lang), beide passen auf wenige Zentimeter zusammen.
 * Verlauf und Fahrtrichtung stammen von den fahrenden Autos im Video.
 * x läuft an der Empore entlang, y von ihr weg zur Glasfront; der Fahrer steht bei (0, 0).
 */
export const ROOM = { minX: -8.36, maxX: 29, minY: -1, maxY: 18.75, height: 7 };
/** Verlegter Teppich; daneben liegt türkiser Hallenboden. */
export const CARPET_AREA = { minX: -8.36, maxX: 20.4, minY: 2.55, maxY: 18.75 };

/** Zusätzlich zum Original: Balken an der vorderen Teppichkante, damit man sieht, woran das Auto dort anstößt */
const FRONT_BEAM: [number, number][] = [[-6.3, 2.55], [20.4, 2.55]];

/** Aufgestellte Rampe: hinauf, ebene Fläche, hinunter; `heading` ist die Fahrtrichtung. */
export interface Ramp {
  /** Mitte der ebenen Fläche */
  at: Vec2;
  heading: number;
  width: number;
  up: number;
  flat: number;
  down: number;
  height: number;
  /** Holzplatte, schwarz beklebt oder niedriger Lattentisch */
  kind: 'wood' | 'black' | 'table';
}
/** In Fahrtrichtung ab Start; Grundrisse und Höhen der drei großen Rampen gemessen, Tisch und Platte geschätzt */
export const RAMPS: Ramp[] = [
  { at: { x: -2.62, y: 11.57 }, heading: 2.33, width: 2.05, up: 0.45, flat: 0.2, down: 0.45, height: 0.18, kind: 'table' },
  { at: { x: 9.78, y: 3.95 }, heading: 0, width: 2, up: 1.05, flat: 1.76, down: 1.85, height: 0.44, kind: 'wood' },
  { at: { x: 12.1, y: 8.6 }, heading: 0, width: 1.96, up: 0.95, flat: 1, down: 1, height: 0.41, kind: 'black' },
  { at: { x: 18.4, y: 9.27 }, heading: 1.12, width: 1.85, up: 0.6, flat: 0.3, down: 0.6, height: 0.04, kind: 'wood' },
  { at: { x: 10.35, y: 13.97 }, heading: 0, width: 2.05, up: 1.28, flat: 1.72, down: 2.15, height: 0.38, kind: 'black' },
];

/**
 * Steilwand an der linken Hallenwand, in der Mitte durch einen Balken geteilt. Im Original
 * ist sie ebenso hoch, aber unten nur 1,2 m tief; hier läuft sie flacher aus, damit die
 * Autos auf ihr wenden können.
 */
export const PIPE = { wallX: -8.36, from: 2.95, to: 6.97, radius: 2, height: 1.9, divider: 4.95 };

const at = (...points: [number, number][]): Vec2[] => points.map(([x, y]) => ({ x, y }));

/** Balken 10 cm hoch, zugleich die festen Banden */
export const BEAMS: Vec2[][] = [
  at(...FRONT_BEAM),
  // Schnecke: von der Steilwand bis zum Lattentisch und dahinter weiter bis zur Glasfrontrampe
  at([-6.6, 6.94], [-5.5, 6.94], [-1.65, 7.25], [-1.02, 8], [-0.5, 9.85], [-0.53, 10.95], [-1.11, 11.86], [-1.78, 12.4]),
  at([-3.6, 11.2], [-3.9, 10.1], [-4.79, 10.41], [-5.41, 11.14], [-5.45, 12.14], [-5.52, 14.2], [-4.86, 14.82], [-4.18, 15.14], [-2.36, 15.36], [1.36, 15.25], [5, 15.08], [13.1, 15.1]),
  // Trennbalken der Steilwand, dann quer durch die Halle bis zum Turnkasten
  at([-7.25, 4.95], [-4.3, 4.97], [-3, 4.87], [-1, 4.8], [0, 4.82], [1.45, 5.72], [1.92, 7.25], [2.08, 9.2], [2.1, 11.1], [2.03, 13.1], [2.05, 14.6]),
  at([4.33, 5.85], [4.25, 2.55]),
  // Mittelbalken bis zur flachen Platte
  at([2.25, 9.9], [4, 9.8], [6.05, 9.47], [8.05, 10.16], [10, 10.2], [12.2, 10.37], [13.6, 10.36], [15.6, 10.16], [17.4, 9.7]),
  at([9.1, 10.12], [11.1, 9.66]),
  at([7.33, 9.77], [7.55, 7.95], [7.4, 6.1], [7.65, 5.25], [9.2, 5.08], [12.75, 5.05]),
  at([10.3, 7.62], [14, 7.42], [14.9, 6.97], [15.26, 6.2], [15.45, 4.33], [15.72, 2.45]),
  at([17.4, 9.7], [17.07, 8.95], [17.3, 7], [17.33, 5]),
  at([17.34, 7.4], [17.97, 5.75], [17.45, 4.92]),
  at([17.3, 6.2], [17.75, 6.05]),
  at([19.33, 8.88], [20.3, 7.5]),
  at([19.65, 9.5], [20.5, 10.7]),
  at([17.4, 9.7], [17.7, 10.7], [17.8, 12.8], [18, 15.7]),
  // Glasfrontrampe
  at([15.7, 18.6], [15.5, 14.5], [15.28, 13.45], [14.4, 12.93], [13.35, 12.73], [11.45, 12.77], [9.45, 12.85], [5.75, 12.1]),
  at([5.5, 12.64], [7.8, 12.87], [9, 12.88]),
  at([6.25, 12.25], [7.1, 12.77]),
];
/** Flache rote Gummikissen an den Kurven: Wer sie trifft, fährt darüber oder hebt ab. */
export const DISCS: Vec2[] = at(
  [-5.62, 10.95], [-5.35, 10.53], [-5, 10.16], [-4.62, 9.88], [-4.22, 9.77], [-3.78, 9.75], [-3.32, 9.79],
  [-5.62, 14.42], [-5.45, 14.75],
  [1.7, 5.68], [1.42, 5.35], [1.06, 5.14], [4.3, 5.9],
  [7.2, 5.67], [7.3, 5.28], [7.6, 5], [12.8, 5.03],
  [10.1, 7.57], [14.26, 7.55], [14.6, 7.36], [14.93, 7.14],
  [17.17, 4.83], [18.05, 15.8],
  [14.55, 12.53], [14.86, 12.75], [15.18, 13.05], [15.36, 13.4], [15.5, 13.8], [15.55, 14.2],
  [5.36, 12.6], [5.3, 12.2], [5.5, 11.86], [13.3, 15],
);
export const DISC = { radius: 0.178, height: 0.05 };
export const CONES: Vec2[] = at([-3.35, 10.65], [-1.52, 12.52], [7.8, 5.48], [10.35, 10.02], [17.2, 10.05], [19.45, 9.1], [5.35, 12.2], [-7.05, 2.4]);
/** Turnkästen aus Holz */
export const BOXES: (Vec2 & { heading: number })[] = [
  { x: 1.77, y: 14.85, heading: 0 },
  { x: -8.1, y: 7.95, heading: Math.PI / 2 },
];

const { minX, maxX, minY, maxY } = CARPET_AREA;
/** Ränder, an denen im Original kein Balken liegt: Teppichkante, Rollen und Bretter hinten, offene Rampenseiten */
export const EDGES: Vec2[][] = [
  at([minX, 2.9], [-6.4, 2.9], [-6.3, minY]),
  at([maxX, minY], [maxX, maxY - 0.15], [minX + 0.12, maxY - 0.15], [minX + 0.12, 7.02], [-6.6, 6.94]),
  at([7.85, 2.9], [12.5, 2.9]),
  at([11.1, 9.66], [13.6, 9.62]),
];

/** Rand der Steilwand, hält auch springende Autos. Oben stoßen sie erst kurz unter der Kante an. */
export const WALL_EDGE: Vec2[] = at([-6.4, 2.9], [minX - 0.02, 2.9], [minX - 0.02, 7.02], [-6.6, 6.94]);

/** Begrenzt auf 0 bis 1, an beiden Knicken ausgerundet: Die Platten biegen sich dort */
function rounded(t: number, e = 0.2): number {
  const over = (v: number) => (Math.abs(v) < e ? (v + e) ** 2 / (4 * e) : Math.max(0, v));
  return over(t) - over(t - 1);
}

/** Höhe des Bodens samt Rampen und Steilwand */
export function hallGround(p: Vec2): number {
  let h = 0;
  for (const r of RAMPS) {
    const [dx, dy] = [p.x - r.at.x, p.y - r.at.y];
    const along = dx * Math.cos(r.heading) + dy * Math.sin(r.heading);
    const across = dy * Math.cos(r.heading) - dx * Math.sin(r.heading);
    // Eine Rasterweite mehr: Sonst fällt das Raster schon vor der gezeichneten Kante ab.
    if (Math.abs(across) > r.width / 2 + CELL) continue;
    const ramp = along < 0 ? 1 - (-along - r.flat / 2) / r.up : 1 - (along - r.flat / 2) / r.down;
    h = Math.max(h, r.height * rounded(ramp));
  }
  const d = p.x - PIPE.wallX;
  // Seitlich bis hinter den Rand: Sonst kippt ein Auto dort mit zwei Rädern ins Leere.
  if (p.y > PIPE.from - 0.3 && p.y < PIPE.to + CELL && d < PIPE.radius) h = Math.max(h, Math.min(PIPE.height, PIPE.radius - Math.sqrt(Math.max(0, PIPE.radius ** 2 - (PIPE.radius - Math.max(0, d)) ** 2))));
  return h;
}

/** Mitte der Fahrgasse in Fahrtrichtung */
const LANE: [number, number][] = [
  // an der Glasfront nach links, um die Schnecke, über den Lattentisch
  [7, 16.95], [3, 17], [-1, 17.05], [-4.2, 16.9], [-6.2, 16], [-6.92, 14.6], [-7, 13.5], [-7, 12.3], [-6.92, 11.1], [-6.5, 9.7], [-5.5, 8.7], [-4.1, 8.4], [-2.85, 9.1], [-2.45, 10.5], [-2.55, 12],
  [-2.2, 13.3], [-1.1, 13.8], [0.1, 13.1], [0.75, 11.6], [0.8, 9.9], [0.55, 8.2], [-0.4, 6.8], [-2, 6.05], [-4, 5.95],
  // Steilwand, unten zurück und zwischen den Kissen hindurch auf die Holzrampe
  [-6.1, 5.97], [-7.3, 5.72], [-7.72, 4.95], [-7.3, 4.18], [-6.1, 3.92], [-4, 3.85], [-1.5, 3.75], [0.8, 3.8], [2.3, 4.5], [3, 5.9], [4, 6.9], [5.2, 6.4], [6.1, 5.1], [7.2, 4.15], [8.8, 3.95], [11.5, 3.95],
  // Kehre, schwarze Rampe, um den rechten Balken und über die flache Platte
  [13.1, 4], [14, 4.9], [13.6, 6], [12.2, 6.3], [10.6, 6.3], [9.3, 6.7], [8.8, 7.6], [9.3, 8.4], [10.4, 8.62], [11.9, 8.72], [13.5, 8.85],
  [15, 8.95], [15.9, 8.7], [16.35, 7.9], [16.4, 6.8], [16.35, 5.6], [16.5, 4.3], [17.3, 3.7], [18.15, 4.2], [18.42, 5.5], [18.58, 7.4], [18.74, 9.3], [18.9, 11.2], [19.06, 13.2], [19.1, 15.3], [18.6, 16.9], [17.6, 17.1], [16.8, 16.2], [16.6, 14.5], [16, 12.8], [14.6, 11.7],
  // zurück nach links, Kehre um die Pylone, Rampe an der Glasfront
  [12, 11.5], [9, 11.3], [6.5, 10.9], [4.8, 10.9], [3.85, 11.8], [3.9, 13], [5, 13.8], [6.8, 13.97], [11, 13.97], [13.3, 13.9], [14.4, 14.6], [14.4, 15.9], [13.2, 16.8], [10.5, 16.95],
];

export const SPORTS_HALL: Track = {
  id: 'arena',
  width: 3.2,
  waypoints: spline(LANE, true, 6).map(([x, y]) => ({ x: x!, y: y! })),
  cornerIds: ['windows', 'snail', 'ring', 'steepWall', 'kink', 'chicaneRight', 'chicaneLeft', 'hairpin', 'infield', 'bend', 'island', 'top', 'sweep', 'drop', 'final'],
  stand: { x: 0, y: 0, height: 4.8 },
  cars: ['buggyClassic', 'buggy4wd', 'monsterVan'],
  surface: CARPET,
  outside: CARPET,
  barriers: [...BEAMS, ...EDGES, WALL_EDGE],
  highBarriers: [WALL_EDGE],
  terrain: { lanes: [{ width: 3, height: 0 }], jumps: [], ground: hallGround, exact: true, bumps: DISCS.map((p) => ({ at: p, ...DISC })), boards: [], walls: [] },
};
