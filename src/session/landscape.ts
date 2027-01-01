import type { Vec2 } from '../core/math';
import type { Path } from '../core/path';
import type { Room } from '../core/racingLine';
import type { Terrain } from '../courses/track';
import { Barriers } from '../sim/barriers';
import { Relief } from '../sim/relief';

export interface Landscape {
  relief: Relief;
  room: Room;
  /** Bretter am Fahrbahnrand */
  boards: Barriers;
  /** Geländer; gelten nur, solange das Auto auf der Brücke ist */
  rails: Barriers;
}

/** Bodenhöhe an einem Punkt neben oder auf `path`, wenn man dort bei `s` ist; 0 auf ebenen Strecken */
export function heightOn(circuit: { land: Landscape | null; line: Path; bridge: { from: number; to: number } | null }, path: Path): (p: Vec2, s: number) => number {
  const { land, bridge } = circuit;
  if (!land) return () => 0;
  const { relief } = land;
  const span = path === circuit.line ? bridge : relief.bridge;
  return (p, s) => relief.height(p.x, p.y, span !== null && s > span.from && s < span.to);
}

const cache = new WeakMap<Terrain, Landscape>();

/** Das Höhenmodell hängt nicht vom Auto ab und wird je Strecke nur einmal berechnet. */
export function landscape(terrain: Terrain, center: Path): Landscape {
  let land = cache.get(terrain);
  if (!land) {
    const widths = center.points.map((p) => terrain.lanes[Math.round((p.s / center.length) * terrain.lanes.length) % terrain.lanes.length]!.width);
    const half = widths.map((w) => w / 2);
    const relief = new Relief(center, terrain, widths);
    land = { relief, room: { left: half, right: half }, boards: new Barriers([...terrain.boards, ...terrain.walls, ...relief.bankBoards()]), rails: new Barriers(relief.rails()) };
    cache.set(terrain, land);
  }
  return land;
}
