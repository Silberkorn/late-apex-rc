import { lerp, smoothstep, type Vec2 } from '../core/math';
import { spline } from '../core/spline';
import { CLAY, CLAY_GRASS } from '../sim/car';
import type { Track } from './track';

/**
 * Lehmstrecke nach dem Vorbild einer echten Vereinsstrecke: Zielgerade, Bogenbrücke darüber,
 * vier Tischsprünge.
 *
 * Abgenommen aus einem Drohnenfoto, das über eine Person auf dem Bild in eine Draufsicht
 * umgerechnet ist (45 Bildpunkte je Meter). Breiten und Verlauf stammen von dort, Höhen
 * und Sprünge sind nach Videos von der Strecke geschätzt. `at` dreht den Plan so, dass
 * x am Fahrerstand entlang läuft und y von ihm weg.
 */
const STAND = [434, 313] as const;
const at = (px: number, py: number): Vec2 => {
  const [u, v] = [(px - STAND[0]) / 45, (STAND[1] - py) / 45];
  return { x: -0.88 * u - 0.475 * v, y: 0.475 * u - 0.88 * v };
};
const line = (...points: [number, number][]) => points.map(([x, y]) => at(x, y));

/** Mitte der Fahrbahn in Fahrtrichtung: Bildpunkt x, y, Breite in m, Höhe in m */
const LANE: [number, number, number, number][] = [
  [935, 412, 2.9, 0.24], [885, 505, 2.9, 0.18], [832, 606, 2.9, 0.12], [780, 704, 2.9, 0.08], [728, 802, 3, 0.05], [668, 905, 3.1, 0.02],
  // Zielkurve unten, dann die Welle zwischen den Kurvensteinen
  [600, 980, 2.6, 0], [505, 1008, 2.3, 0], [420, 985, 2.3, 0], [380, 925, 2.4, 0], [398, 865, 2.3, 0.02], [382, 815, 2.1, 0.03], [335, 782, 2.1, 0.05], [335, 738, 2.1, 0.07],
  // Außenbahn am Hang, Kehre, zurück und über die Brücke
  [376, 686, 2, 0.1], [428, 628, 2.2, 0.15], [500, 565, 2.2, 0.22], [580, 512, 2, 0.3], [660, 482, 2, 0.34], [728, 500, 2, 0.34], [712, 556, 1.9, 0.32], [636, 586, 1.9, 0.3], [562, 612, 1.9, 0.3], [548, 662, 1.9, 0.32], [612, 688, 1.8, 0.38],
  [695, 684, 1.7, 0.45], [775, 692, 1.7, 0.45], [850, 712, 1.7, 0.42], [890, 750, 1.9, 0.33], [874, 806, 2, 0.2], [832, 850, 2, 0.1], [842, 902, 1.7, 0.05], [910, 906, 1.5, 0.04], [985, 880, 1.8, 0.05],
  // Bergauf über den Tisch, Kehre, bergab in den Kessel
  [1030, 820, 2.3, 0.07], [1030, 745, 2.4, 0.1], [1035, 670, 2.4, 0.13], [1062, 592, 2.5, 0.16], [1105, 518, 2.3, 0.2], [1170, 478, 2.1, 0.22], [1238, 500, 2.3, 0.22], [1256, 560, 2.4, 0.2], [1222, 628, 2.3, 0.16], [1172, 690, 2.1, 0.12], [1148, 738, 2.2, 0.08], [1192, 764, 1.8, 0.06], [1265, 744, 2, 0.07],
  // Über die Steilwand und zurück zur Geraden
  [1345, 712, 2, 0.13], [1420, 690, 2, 0.18], [1484, 658, 1.5, 0.18], [1526, 622, 0.9, 0.18], [1538, 585, 0.7, 0.18], [1526, 548, 0.9, 0.18], [1484, 512, 1.5, 0.18], [1430, 470, 2.9, 0.2], [1378, 424, 3.4, 0.24], [1310, 370, 3.2, 0.26], [1235, 325, 2.4, 0.28], [1140, 288, 2.4, 0.3], [1050, 282, 2.4, 0.3], [992, 315, 2.7, 0.28],
];

/**
 * Verteilt die Punkte gleichmäßig über die Runde. Breite und Höhe werden nach Weg zugeordnet,
 * bei ungleichen Abständen säßen sie sonst meterweit neben ihrer Stelle.
 */
function evenly(points: number[][], count: number): number[][] {
  const ring = [...points, points[0]!];
  const way = [0];
  for (let i = 1; i < ring.length; i++) way.push(way[i - 1]! + Math.hypot(ring[i]![0]! - ring[i - 1]![0]!, ring[i]![1]! - ring[i - 1]![1]!));
  let k = 0;
  return Array.from({ length: count }, (_, n) => {
    const s = (n / count) * way.at(-1)!;
    while (way[k + 1]! <= s) k++;
    const f = (s - way[k]!) / (way[k + 1]! - way[k]!);
    return ring[k]!.map((v, c) => lerp(v, ring[k + 1]![c]!, f));
  });
}

const lanes = evenly(spline(LANE.map(([x, y, w, h]) => [at(x, y).x, at(x, y).y, w, h]), true, 16), 480);

/** Hang vor dem Fahrerstand, sonst ebene Wiese */
const ground = ({ x, y }: Vec2) => 1.5 * smoothstep(3.6, 0.9, y) * (0.4 + 0.6 * smoothstep(12, 6, Math.abs(x)));

export const CLAY_TRACK: Track = {
  id: 'clay',
  // Seit die Runde über die Steilwand führt, dauert sie länger.
  layout: 2,
  width: 3,
  waypoints: lanes.map(([x, y]) => ({ x: x!, y: y! })),
  cornerIds: ['sweep', 'chicaneLeft', 'chicaneRight', 'slope', 'bridge', 'bridgeExit', 'fence', 'island', 'bowl', 'steepWall', 'final'],
  stand: { ...at(...STAND), height: 3.3 },
  cars: ['buggyClassic', 'buggy4wd', 'monsterVan'],
  surface: CLAY,
  outside: CLAY_GRASS,
  terrain: {
    lanes: lanes.map(([, , width, height]) => ({ width: width!, height: height! })),
    jumps: [
      { at: at(478, 584), up: 1.1, flat: 0.9, down: 1.1, height: 0.22 },
      { at: at(1068, 578), up: 1.3, flat: 1.2, down: 1.3, height: 0.3 },
      { at: at(1212, 640), up: 0.9, flat: 0.5, down: 0.8, height: 0.12 },
      { at: at(1318, 376), up: 1.3, flat: 1.5, down: 1.3, height: 0.3 },
    ],
    bridge: { from: at(692, 684), to: at(852, 713), width: 1.7, arch: 0.2 },
    ground,
    boards: [
      line([870, 932], [930, 935], [1010, 908], [1092, 868]),
      line([1122, 628], [1086, 695], [1086, 738], [1122, 782], [1200, 800], [1290, 784], [1383, 742]),
      line([1400, 742], [1484, 708]),
      line([1010, 600], [1046, 492]),
      line([1125, 610], [1160, 540], [1188, 532]),
      line([1212, 728], [1280, 686]),
      line([430, 708], [468, 632], [520, 592], [600, 550], [655, 540]),
      line([1225, 390], [1298, 420], [1340, 480]),
    ],
    // Steilwand nach Videos: Ein Balken versperrt die Bahn, man fährt rechts hinauf, oben herum und links herunter.
    banks: [{ from: at(1490, 695), to: at(1490, 462), base: 0.18, depth: 1.5, height: 1.25, divider: { from: at(1408, 585), up: 0.62 } }],
    walls: [],
  },
};
