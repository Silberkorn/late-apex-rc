import { clamp, type Vec2 } from '../core/math';
import { spline } from '../core/spline';
import { GLUE_CARPET } from '../sim/car';
import { CELL } from '../sim/relief';
import type { Bank, Track } from './track';

/**
 * Hangar nach Standbildern. Alle Maße geschätzt mit einem etwa 40 cm langen Buggy.
 * Vom Fahrerstand aus liegt die lange Gerade vorne, der Tisch hinten und das Viertelrohr
 * rechts hinten an der Längswand, es steigt vom Stand weg an. Die Verbindungen im Innenfeld und Start/Ziel sind ergänzt.
 */
export const ROOM = { minX: -16.5, maxX: 14.5, minY: -3, maxY: 20, height: 7.5 };
export const MAT = { minX: -13.5, maxX: 13.5, minY: 2, maxY: 19 };

/** Blick vom Stand: links hinauf, im Uhrzeigersinn um das Schlauchende und rechts hinab.
 * Die Fußlinie ist deshalb entgegen der Fahrt angegeben. */
export const PIPE: Bank = {
  from: { x: 13.5, y: 16.4 }, to: { x: 7.9, y: 16.4 }, base: 0, depth: 2.6, height: 2.2, quarterPipe: true,
  divider: { from: { x: 10.7, y: 14.6 }, up: 1.15 },
};

const points = (...xy: [number, number][]): Vec2[] => xy.map(([x, y]) => ({ x, y }));
const curve = (...xy: [number, number][]): Vec2[] => spline(xy, false, 5).map(([x, y]) => ({ x: x!, y: y! }));

export const BEAM = points([-10.6, 5], [8, 5]);
const STAR = { x: -10.6, y: 10.6 };
export const TYRES = [STAR, ...points([6, 7.9], [-4.9, 10.65], [4.85, 13.4], [-9.7, 16.2], [-10.6, 5], [8, 5])];
export const RADIUS = 0.3;
const tyre = ({ x, y }: Vec2) => Array.from({ length: 17 }, (_, i) => ({
  x: x + (RADIUS - 0.03) * Math.cos(i * Math.PI / 8), y: y + (RADIUS - 0.03) * Math.sin(i * Math.PI / 8),
}));

export const END = { x: PIPE.divider.from.x, y: PIPE.from.y + PIPE.divider.up };
export const HOSES = [
  points([-10.6, 5], [-10.6, 10.6]),
  curve([8, 5], [8.6, 7.3], [8.25, 9.6], [7.6, 11.6], [8.6, 12.9], [10, 13.5], [10.7, 14.6]),
  curve([-9.7, 16.2], [-5, 16.1], [1, 16.2], [4.2, 16], [5.6, 15.1], [7, 13.7], [8.6, 12.9]),
  [PIPE.divider.from, END],
  curve([6, 7.9], [1.5, 7.9], [-3, 7.85], [-6.6, 8.15], [-7.65, 9.65], [-7.9, 11.7], [-8.7, 12.8], [-10.8, 13.35], [-13.5, 13.4]),
  curve([-7.9, 11.7], [-5.8, 13.15], [-2.7, 13.65], [1.1, 13.42], [4.85, 13.4]),
  curve([-4.9, 10.65], [-1, 10.9], [3.8, 10.65], [6.9, 10.8], [7.6, 11.6]),
  // Vom Fuß der Steilwand zur Längswand
  curve([PIPE.to.x, PIPE.to.y], [7.1, 16.9], [6.6, 17.8], [6.4, 19]),
];
const { minX, maxX, minY, maxY } = MAT;
const front = points([minX, minY], [maxX, minY]);
const walls = points([maxX, minY], [maxX, maxY], [minX, maxY], [minX, minY]);
const highBarriers = [walls, [PIPE.to, { x: PIPE.to.x, y: maxY }]];

/** Längsprofile der roten Teppichbahnen, je Stützstelle Weg und Höhe in m. */
export interface Ramp {
  id: 'wall' | 'double' | 'single' | 'table' | 'plate';
  start: Vec2;
  heading: number;
  width: number;
  profile: [number, number][];
}

export const RAMPS: Ramp[] = [
  { id: 'wall', start: { x: -12.05, y: 6 }, heading: Math.PI / 2, width: 2.88, profile: [[0, 0], [1.45, 0.28], [1.9, 0.28], [3.15, 0]] },
  { id: 'double', start: { x: -0.5, y: 6.45 }, heading: 0, width: 2.84, profile: [[0, 0], [1.27, 0.23], [2.28, 0.07], [3.55, 0.32], [5.1, 0]] },
  { id: 'single', start: { x: 4.7, y: 9.27 }, heading: Math.PI, width: 2.66, profile: [[0, 0], [1.52, 0.29], [3.04, 0]] },
  { id: 'table', start: { x: -7, y: 17.6 }, heading: 0, width: 2.76, profile: [[0, 0], [1.7, 0.4], [4.4, 0.4], [6.4, 0]] },
];

export const PLATES: Ramp[] = [0.28, Math.PI / 2, Math.PI - 0.28].map((heading) => ({
  id: 'plate', start: { x: STAR.x + RADIUS * Math.cos(heading), y: STAR.y + RADIUS * Math.sin(heading) },
  heading, width: 0.48, profile: [[0, 0], [0.2, 0.012], [1.35, 0.012], [1.55, 0]],
}));

/** Beide Kuppen und die Mulde dazwischen haben waagerechte Tangenten. */
function profileHeight(profile: Ramp['profile'], d: number): number {
  for (let i = 1; i < profile.length; i++) {
    const [s, h] = profile[i - 1]!;
    const [end, next] = profile[i]!;
    if (d > end) continue;
    const t = clamp((d - s) / (end - s), 0, 1);
    return h + (next - h) * t * t * (3 - 2 * t);
  }
  return 0;
}

export function rampPoint(r: Ramp, along: number, across = 0): Vec2 {
  const [cos, sin] = [Math.cos(r.heading), Math.sin(r.heading)];
  return { x: r.start.x + along * cos - across * sin, y: r.start.y + along * sin + across * cos };
}

const surfaces = [...RAMPS, ...PLATES];
function ground(p: Vec2): number {
  for (const { start, heading, width, profile } of surfaces) {
    const [dx, dy] = [p.x - start.x, p.y - start.y];
    const [cos, sin] = [Math.cos(heading), Math.sin(heading)];
    // Eine Rasterweite mehr wie bei den Steilwänden: Sonst fällt das Raster schon vor der gezeichneten Kante ab.
    if (Math.abs(dy * cos - dx * sin) > width / 2 + CELL) continue;
    const h = profileHeight(profile, dx * cos + dy * sin);
    if (h > 0) return h;
  }
  return 0;
}

const row = (n: number, x: number, y: number, dx: number, dy: number) => Array.from({ length: n }, (_, i) => ({ x: x + dx * i, y: y + dy * i }));
export const DISC = { radius: 0.11, height: 0.018 };
export const RED = [...row(24, -10, 2.23, 0.9, 0), ...row(6, 8.6, 13.5, 0.34, 0.2)];
export const LIME = [...row(7, 4.86, 8.22, 0, 0.35), ...row(7, -13.15, 5.85, 0.36, 0), ...row(6, -7.34, 9.4, -0.06, 0.39)];

const LANE: [number, number][] = [
  // Gerade, Wandrampe und die drei weißen Platten um den Reifen
  [1, 3.5], [-4, 3.5], [-8.8, 3.5], [-11, 4], [-12, 5.65], [-12.05, 7.8], [-12, 10.3], [-11.6, 11.5], [-10.6, 12], [-9.6, 11.55], [-9.15, 10.35],
  // Doppelwelle, links herum zum einzelnen Hügel
  [-9, 8.35], [-8.35, 7.05], [-6.6, 6.55], [-3, 6.45], [1, 6.45], [4.5, 6.45], [6.1, 6.55], [7.05, 7.05], [7.35, 7.9], [7, 8.8], [6, 9.2], [4, 9.27], [1, 9.27],
  // Zwei weitere Reifenkehren und der weite Bogen zur hinteren Wand
  [-2.5, 9.32], [-4.9, 9.48], [-6, 9.95], [-6.3, 10.8], [-5.9, 11.65], [-4.65, 12.1], [-2.55, 12.25], [1, 12.03], [4.65, 12], [5.75, 12.35], [6.18, 13.38], [5.73, 14.36], [4.5, 14.78],
  [1, 14.82], [-3, 14.9], [-7, 14.75], [-9.6, 14.85], [-10.65, 15.25], [-11, 16.21], [-10.55, 17.15], [-9.3, 17.54],
  // Tisch, Steilwand und zurück zum Fahrerstand
  [-6, 17.6], [-2, 17.6], [2.6, 17.6], [4.2, 17.5], [5.5, 16.8], [6.6, 15.7], [7.8, 15], [8.9, 15.25], [9.4, 16.3], [9.65, 17.5], [10.7, 18.25], [11.75, 17.5],
  [12.05, 16.1], [12, 13.8], [11.75, 11], [11.5, 8.5], [11.35, 6.4], [10.7, 4.6], [9.2, 3.65], [7.25, 3.5], [4.5, 3.5],
];

export const HANGAR: Track = {
  // Seit die Steilwand an der Längswand steht, ist die Runde eine andere.
  id: 'hangar', layout: 2, width: 3.2,
  waypoints: spline(LANE, true, 6).map(([x, y]) => ({ x: x!, y: y! })),
  cornerIds: ['sweep', 'ring', 'kink', 'hairpin', 'infield', 'island', 'top', 'chicaneRight', 'chicaneLeft', 'steepWall', 'final'],
  stand: { x: 0, y: 0, height: 5.4 },
  cars: ['buggyClassic', 'buggy4wd', 'monsterVan'],
  surface: GLUE_CARPET, outside: GLUE_CARPET,
  barriers: [front, ...highBarriers, BEAM, ...HOSES, ...TYRES.map(tyre)], highBarriers,
  terrain: {
    lanes: [{ width: 2.8, height: 0 }], jumps: [], ground, exact: true, banks: [PIPE],
    bumps: [...RED, ...LIME].map((at) => ({ at, ...DISC })), boards: [], walls: [],
  },
};
