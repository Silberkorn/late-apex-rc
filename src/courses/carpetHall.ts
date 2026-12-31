import type { Vec2 } from '../core/math';
import type { Waypoint } from '../core/path';
import { CARPET } from '../sim/car';
import type { Track } from './track';

/**
 * Teppichstrecke in der Halle des MCC Fellbach, Onroad-Aufbau.
 *
 * Abgenommen aus einem Ultraweitwinkelfoto vom Fahrerstand: Bodenebene über zwei
 * Fluchtpunkte entzerrt, die Zahlen unten sind Vielfache der Kamerahöhe. Den Maßstab
 * liefern die Vereinsangaben (über 255 m² Rennfläche, Strecken von 85 bis 95 m).
 * Ursprung = Standort der Kamera in der Ecke, x an der Fahrerstandwand entlang, y von ihr weg.
 */
const M = 1.9;
const at = (...points: [number, number][]): Vec2[] => points.map(([x, y]) => ({ x: x * M, y: y * M }));

/** Ein Schlauch knickt nicht: runder Verlauf durch die abgenommenen Punkte. */
function smooth(points: Vec2[]): Vec2[] {
  if (points.length < 4) return points;
  const out: Vec2[] = [];
  const knot = (t: number, a: Vec2, b: Vec2) => t + Math.max(1e-4, Math.sqrt(Math.hypot(b.x - a.x, b.y - a.y)));
  const mix = (a: Vec2, b: Vec2, ta: number, tb: number, t: number) => ({ x: a.x + ((b.x - a.x) * (t - ta)) / (tb - ta), y: a.y + ((b.y - a.y) * (t - ta)) / (tb - ta) });
  const beyond = (a: Vec2, b: Vec2) => ({ x: 2 * a.x - b.x, y: 2 * a.y - b.y });
  const all = [beyond(points[0]!, points[1]!), ...points, beyond(points.at(-1)!, points.at(-2)!)];
  for (let i = 0; i + 3 < all.length; i++) {
    const [a, b, c, d] = [all[i]!, all[i + 1]!, all[i + 2]!, all[i + 3]!];
    const t1 = knot(0, a, b), t2 = knot(t1, b, c), t3 = knot(t2, c, d);
    for (let k = 0; k < 5; k++) {
      const t = t1 + ((t2 - t1) * k) / 5;
      const [p, q, r] = [mix(a, b, 0, t1, t), mix(b, c, t1, t2, t), mix(c, d, t2, t3, t)];
      out.push(mix(mix(p, q, 0, t2, t), mix(q, r, t1, t3, t), t1, t2, t));
    }
  }
  return [...out, points.at(-1)!];
}

function loop(x: number, y: number, rx: number, ry: number, from = 0, to = 360): [number, number][] {
  const n = Math.max(8, Math.round((to - from) / 20));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
  });
}

/** Viertelbogen vor einer Bandenecke; die Fläche dahinter ist blau. */
function fillet(corner: [number, number], dx: number, dy: number): [number, number][] {
  return loop(corner[0] + dx, corner[1] + dy, Math.abs(dx), Math.abs(dy), 0, 90).map(([x, y]) => [
    corner[0] + dx - Math.sign(dx) * (x - corner[0] - dx),
    corner[1] + dy - Math.sign(dy) * (y - corner[1] - dy),
  ]);
}

export const HALL = {
  minX: -0.47 * M, maxX: 8.9 * M, minY: -0.18 * M, maxY: 11.2 * M,
  /** Ecke des Fahrerlagers, das in die Halle hineinragt */
  pits: { x: 4.32 * M, y: 4.88 * M },
  pillar: { x: 4.32 * M, y: 3.05 * M },
};

/** Weiße Kunststoffbanden */
export const RAILS = [
  at([0.97, 2.25], [0.97, 7.6]),
  at([0.97, 5.6], [2.4, 5.6]),
  at([0.97, 3.28], [6.0, 3.3]),
  at([2.4, 4.61], [5.0, 4.61]),
  at([2.85, 7.35], [4.32, 7.35]),
];

/** Rot-weiß beklebte Schläuche */
export const HOSES = [
  // Bogen am Ende der Geraden
  at([0.95, 7.55], [0.93, 8.3], [1.0, 8.7], [1.25, 9.03], [1.65, 9.22], [2.1, 9.25], [2.6, 9.1], [3.05, 8.75]),
  at(...loop(2.38, 7.3, 0.48, 0.52)),
  at([2.4, 5.6], [2.6, 5.76], [2.95, 5.8], [3.1, 5.66], [3.05, 5.5], [2.8, 5.45], [2.45, 5.55]),
  at([2.6, 4.45], [2.25, 4.36], [2.05, 4.45], [2.05, 4.6], [2.18, 4.68], [2.42, 4.63]),
  at([6.0, 3.3], [6.45, 3.36], [6.68, 3.25], [6.85, 3.0], [7.0, 2.4], [7.2, 1.75], [7.28, 1.5], [7.18, 1.37], [6.9, 1.33], [5.35, 1.33], [5.15, 1.42], [3.65, 3.02]),
  at([3.1, 2.0], [3.0, 2.13], [2.55, 2.15], [2.42, 2.0], [2.55, 1.84], [3.0, 1.84], [3.1, 2.0], [4.27, 0.6]),
  at([3.1, 0.9], [3.75, 0.05]),
  // Schnecke vor dem Fahrerstand
  at([0.95, 2.32], [0.82, 2.25], [0.79, 1.95], [0.82, 1.6], [0.92, 1.3], [1.12, 1.07], [1.4, 0.93], [1.68, 0.9], [1.86, 0.98], [1.87, 1.12], [1.75, 1.2], [1.53, 1.15]),
  at([6.75, 4.45], [8.1, 3.38]),
].map(smooth);

/** Sechseckige Scheiben an den Enden der Schläuche */
export const DISCS = at([2.38, 7.3], [1.6, 1.06], [2.9, 5.62], [2.2, 4.53], [2.75, 2.0], [0.86, 2.12]);

/** Bögen mit blauer Fläche: Ecke und Bogenlinie */
export const FILLETS = ([
  [[0.97, 5.6], 0.85, 0.85],
  [[0.97, 5.6], 0.85, -0.88],
  [[0.97, 3.28], 0.9, 0.82],
  [[0.97, 3.28], 0.92, -0.95],
] as [[number, number], number, number][]).map(([corner, dx, dy]) => ({ corner: at(corner)[0]!, arc: at(...fillet(corner, dx, dy)) }));

const { minX, maxX, minY, maxY, pits, pillar } = HALL;
/** Außenwände und die Säule */
const walls: Vec2[][] = [
  [{ x: minX, y: minY }, { x: maxX, y: minY }, { x: maxX, y: pits.y }, pits, { x: pits.x, y: maxY }, { x: minX, y: maxY }, { x: minX, y: minY }],
  [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([x, y]) => ({ x: pillar.x + x! * 0.22, y: pillar.y + y! * 0.22 })),
];

const way = (x: number, y: number, r?: number): Waypoint => ({ x: x * M, y: y * M, ...(r && { r: r * M }) });

export const CARPET_HALL: Track = {
  id: 'hall',
  width: 3.2,
  waypoints: [
    way(0.24, 3),
    way(0.2, 10.2, 1.3),
    way(3.68, 10.2, 1),
    way(3.68, 8.1, 0.62),
    way(1.4, 8.1, 0.75),
    way(1.4, 6.4, 0.75),
    way(3.7, 6.4, 0.6),
    way(3.7, 5.03, 0.6),
    way(1.48, 5.03, 0.55),
    way(1.48, 3.84, 0.55),
    way(8.02, 3.84, 1.5),
    way(8.02, 0.6, 1),
    way(5.1, 0.6, 1),
    way(3.1, 2.75, 0.9),
    way(1.75, 2.75, 0.6),
    way(1.75, 1.75, 0.6),
    way(2.4, 1.1, 0.4),
    way(2.4, 0.33, 0.42),
    way(0.2, 0.33, 0.7),
  ],
  cornerIds: ['sweep', 'pits', 'ring', 'drop', 'blue', 'windows', 'wall', 'bend', 'island', 'snail', 'final'],
  stand: { x: 2.3 * M, y: minY - 0.5, height: 2.25 },
  surface: CARPET,
  outside: CARPET,
  barriers: [...RAILS, ...HOSES, ...FILLETS.map((f) => f.arc), ...walls],
};
