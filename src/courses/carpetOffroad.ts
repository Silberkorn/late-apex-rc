import { clamp, type Vec2 } from '../core/math';
import { spline } from '../core/spline';
import { CARPET } from '../sim/car';
import { CELL } from '../sim/relief';
import type { Track } from './track';

/**
 * Offroad-Aufbau in der Halle der Teppichstrecke: Tisch zum Darüber- und Darunterfahren,
 * Podest an der Theke, Teppichhügel und Holzrampe an der rechten Wand.
 *
 * Abgenommen aus einem Foto vom Fahrerstand, dessen Kameralage über Wände und Teppichnähte
 * bestimmt ist. Den Maßstab liefern die 4 m breiten Teppichbahnen; ein Fass im Bild passt dazu.
 * Ursprung = Standort der Kamera, x an der Fahrerstandwand entlang, y von ihr weg, alles in m.
 * Die Ecke rechts vorn verdeckt das Foto, sie ist nach Videobildern geschätzt, ebenso alle Höhen.
 */
export const ROOM = {
  minX: -7.04, maxX: 9.93, minY: 0.8, maxY: 20.75,
  /** Ecke des Fahrerlagers, das in die Halle hineinragt */
  pits: { x: 1.84, y: 9.14 },
  pillar: { x: 2.06, y: 6.53, size: 0.66 },
};

const points = (...xy: [number, number][]): Vec2[] => xy.map(([x, y]) => ({ x, y }));
const curve = (...xy: [number, number][]): Vec2[] => spline(xy, false, 4).map(([x, y]) => ({ x: x!, y: y! }));

/** Flache Platte auf zwei Böcken, schräg im Raum: `from` und `to` liegen auf ihrer Mittellinie. */
export const TABLE = { from: { x: -2, y: 5.03 }, to: { x: -0.19, y: 3.745 }, width: 2.2, height: 0.27, up: 1.9, down: 1.7 };
const length = Math.hypot(TABLE.to.x - TABLE.from.x, TABLE.to.y - TABLE.from.y);
const [ax, ay] = [(TABLE.to.x - TABLE.from.x) / length, (TABLE.to.y - TABLE.from.y) / length];
/** Punkt auf dem Tisch und seinen Rampen: `along` ab Tischanfang in Fahrtrichtung, `side` nach links, m */
export const tablePoint = (along: number, side: number): Vec2 => ({ x: TABLE.from.x + ax * along - ay * side, y: TABLE.from.y + ay * along + ax * side });
const half = TABLE.width / 2;
/** So weit unter der Platte stehen die Böcke; sie halten nur Autos auf, die unter dem Tisch fahren. */
const LEG = 0.22;
export const LEGS = [LEG, length - LEG].map((along) => [tablePoint(along, -half), tablePoint(along, half)]);
/** Kantenbretter an den Rampen des Tisches */
export const SIDES = [[-TABLE.up, 0], [length, length + TABLE.down]].flatMap(([a, b]) => [-half, half].map((side) => [tablePoint(a!, side), tablePoint(b!, side)]));

/**
 * Erhöhte Kehre an der Theke: im oberen Feld eine Rampe hinauf, im unteren drei Stufen herunter.
 * Die Stufen sind versetzt übereinanderliegende Platten, ihre Kanten (x) und Höhen stammen aus Foto und Video.
 * Der Teppich darüber macht aus jeder Kante eine kurze Schräge der Länge `edge`.
 */
export const PODIUM = { minY: 9.2, middle: 11.1, maxY: 13.3, height: 0.3, up: [-0.95, 0.85], steps: [-0.14, 0.2, 0.83], edge: 0.14 } as const;
export const HILL = { x: 5.2, y: 2.9, half: 1.05, reach: 0.55, height: 0.07 };
/** Holzrampe rechts, befahren vom Stand weg; je Stützstelle y und Höhe */
export const WOOD = { x: 7.74, profile: [[2.9, 0], [4.3, 0.22], [5.2, 0.22], [6.9, 0]] as [number, number][] };

/** Weiße Banden */
export const RAILS: Vec2[][] = [
  points([-4.53, 11.05], [0.25, 11.1]),
  curve([-2.58, 16.16], [-2.72, 14.9], [-2.66, 14.02], [-2.4, 13.45], [-1.87, 13.1], [-0.99, 13.1], [-0.05, 13.2]),
  points([-0.05, 13.2], [1.84, 13.45]),
  curve([-2.13, 6.48], [-2.3, 6.66], [-2.35, 6.94], [-2.28, 7.26], [-1.77, 7.95], [-0.98, 8.59], [-0.15, 9.2]),
  points([-0.15, 9.2], [1.84, 9.14]),
  points([-1.11, 6.32], [-0.52, 7.16], [0.35, 8.33], [0.55, 8.5], [1.25, 8.82], [2.28, 9.12]),
  points([0.8, 4.89], [1.76, 6.3]),
  points([1.72, 6.2], [1.7, 4.65], [1.64, 4.45], [1.24, 4.13], [0.8, 4.89]),
  points([2.98, 6.84], [7.21, 6.94], [7.54, 6.64], [7.74, 6.3]),
  points([WOOD.x, 6.3], [WOOD.x, 3.6]),
  curve([WOOD.x, 3.6], [7.82, 3.3], [7.6, 3.02], [7.05, 2.98], [6.8, 2.72], [6.42, 2.65]),
  points([-0.56, 2], [-0.35, 1.9], [2.97, 1.78], [3.67, 1.81]),
  points([-0.76, 2.83], [-1.29, 1.96]),
];

/** Weiße Schläuche */
export const HOSES: Vec2[][] = [
  // Großer Bogen vor dem Stand, lange Gerade, hintere Kehre
  curve([-2.66, 4.11], [-3, 3.69], [-3.27, 3.3], [-3.55, 3.0], [-3.85, 2.94], [-4.25, 3.13], [-4.62, 3.42], [-4.76, 3.9], [-4.75, 5.16], [-4.72, 8.03], [-4.65, 12.6], [-4.65, 16], [-4.45, 17.24], [-3.8, 17.75], [-2.74, 18], [-1.35, 17.8], [-0.7, 17.26], [-0.47, 16.5], [-0.42, 15.45]),
  curve([5.65, 4.73], [5.1, 4.55], [4.5, 4.3], [4, 4.1], [3.78, 3.8], [3.72, 3.1], [3.66, 2.45], [3.67, 1.81]),
];

const { minX, maxX, minY, maxY, pits, pillar } = ROOM;
const s = pillar.size / 2;
const walls: Vec2[][] = [
  [{ x: minX, y: minY }, { x: maxX, y: minY }, { x: maxX, y: pits.y }, pits, { x: pits.x, y: maxY }, { x: minX, y: maxY }, { x: minX, y: minY }],
  [[-s, -s], [s, -s], [s, s], [-s, s], [-s, -s]].map(([x, y]) => ({ x: pillar.x + x!, y: pillar.y + y! })),
];

const smooth = (t: number): number => {
  const v = clamp(t, 0, 1);
  return v * v * (3 - 2 * v);
};

export function offroadGround({ x, y }: Vec2): number {
  const [dx, dy] = [x - TABLE.from.x, y - TABLE.from.y];
  const along = dx * ax + dy * ay;
  if (Math.abs(dy * ax - dx * ay) < half + CELL) {
    // Die Rampen reichen ein Stück unter die Platte, sonst fiele das Raster schon vor ihrer Kante ab.
    if (along > -TABLE.up && along < 1.5 * CELL) return TABLE.height * clamp(1 + along / TABLE.up, 0, 1);
    if (along > length - 1.5 * CELL && along < length + TABLE.down) return TABLE.height * clamp(1 - (along - length) / TABLE.down, 0, 1);
  }
  if (x < pits.x + 0.2 && y > PODIUM.minY - 0.05 && y < PODIUM.maxY + 0.1) {
    const [from, to] = PODIUM.up;
    const ramp = smooth((x - from) / (to - from));
    const stairs = PODIUM.steps.reduce((sum, edge) => sum + smooth((x - edge) / PODIUM.edge + 0.5), 0) / PODIUM.steps.length;
    // Neben der Bande gehen Rampe und Stufen ineinander über.
    const side = smooth((y - PODIUM.middle) / 0.4 + 0.5);
    return PODIUM.height * (stairs + (ramp - stairs) * side);
  }
  if (x > WOOD.x - CELL / 2) {
    const next = WOOD.profile.findIndex(([d]) => d >= y);
    if (next > 0) {
      const [[a, h], [b, k]] = [WOOD.profile[next - 1]!, WOOD.profile[next]!];
      return h + (k - h) * smooth((y - a) / (b - a));
    }
  }
  const [u, v] = [Math.abs(x - HILL.x), Math.abs(y - HILL.y)];
  return v < HILL.reach ? HILL.height * smooth((HILL.half - u) / 0.2) * (0.5 + 0.5 * Math.cos((Math.PI * v) / HILL.reach)) : 0;
}

const LANE: [number, number][] = [
  // Lange Gerade an den Bannern, hintere Kehre
  [-5.9, 8], [-5.9, 12], [-5.88, 15.8], [-5.65, 18], [-4.6, 19.2], [-2.9, 19.4], [-1, 19.2], [0.3, 18.5], [0.75, 17.2], [0.7, 15.6], [0.2, 14.55], [-0.75, 14.25], [-1.45, 14.85],
  [-1.6, 15.9], [-2.05, 16.75], [-2.75, 16.95], [-3.4, 16.6], [-3.68, 15.7], [-3.68, 13.8], [-3.5, 12.75], [-2.7, 12.15], [-1.5, 12.08],
  // Hinauf auf das Podest, um das Bandenende und hinunter ins mittlere Feld
  [-0.2, 12.1], [0.8, 12], [1.3, 11.35], [1.12, 10.55], [0.4, 10.18], [-1, 10.1], [-2.3, 9.95], [-3.2, 9.5], [-3.65, 8.5], [-3.95, 7.5], [-3.85, 6.65], [-3.3, 5.95],
  // Über den Tisch, rechts an der Säule vorbei
  [-2, 5.03], [-1.1, 4.39], [-0.19, 3.745], [0.7, 3.12], [1.5, 2.72], [2.3, 2.85], [2.72, 3.6], [2.9, 4.6], [3.5, 5.4], [4.6, 5.72], [5.7, 5.7], [6.45, 5.2], [6.5, 4.45], [5.85, 3.8],
  // Hügel, Holzrampe, an der Warnkante zurück
  [5.35, 3.1], [5.35, 2.2], [6, 1.72], [7.2, 1.66], [8.3, 1.85], [8.85, 2.7], [8.87, 4], [8.87, 5.5], [8.75, 6.9], [8, 7.85], [6.7, 8.05], [4.8, 8.02], [3, 7.95], [1.75, 7.8],
  // Hinter der Säule unter dem Tisch hindurch zum Stand
  [0.85, 7.1], [0.06, 6.02], [-0.52, 5.2], [-1.1, 4.39], [-1.75, 3.47], [-2.55, 2.45], [-3.6, 1.9], [-4.8, 2.05], [-5.6, 2.9], [-5.88, 4.3],
];

export const CARPET_OFFROAD: Track = {
  id: 'carpetOffroad',
  width: 2.5,
  waypoints: spline(LANE, true, 6).map(([x, y]) => ({ x: x!, y: y! })),
  cornerIds: ['top', 'island', 'infield', 'kink', 'bridge', 'bridgeExit', 'hairpin', 'snail', 'windows', 'fastLeft', 'final'],
  stand: { x: 0, y: 0, height: 2.47 },
  cars: ['buggyClassic', 'buggy4wd', 'monsterVan'],
  surface: CARPET,
  outside: CARPET,
  barriers: [...RAILS, ...HOSES, ...SIDES, ...LEGS, ...walls],
  highBarriers: walls,
  terrain: {
    lanes: [{ width: 2.1, height: 0 }], jumps: [], ground: offroadGround, exact: true, boards: [], walls: [],
    bridge: { from: TABLE.from, to: TABLE.to, width: TABLE.width, arch: 0 },
  },
};
