import * as THREE from 'three';
import type { RaceCorner } from '../coach/braking';
import { dist, type Vec2 } from '../core/math';
import type { HelpLevel } from '../core/storage';
import { heightOn } from '../session/landscape';
import type { Circuit } from '../session/raceSession';
import type { Path } from '../core/path';
import { paint, paintByVertex, ribbon, roadPaint, softStripe, toScene, type Height } from './ground';
import { veil } from './veil';
import { labelTexture } from './textures';

export const PEDAL_COLORS = { gas: 0x35c46a, hold: 0xf6c21c, brake: 0xe5352b };

/** Höhe knapp über dem Boden; im Gelände folgt sie ihm. */
function above(circuit: Circuit, path: Path, lift: number): Height {
  if (!circuit.land) return lift;
  const ground = heightOn(circuit, path);
  return (p, s) => ground(p, s) + lift + 0.004;
}

/** Fahrhilfen auf der Strecke, für alle Rennstrecken gleich */
export function drivingAids(circuit: Circuit, help: HelpLevel): THREE.Group {
  const g = new THREE.Group();
  if (help === 'full') g.add(guideLine(circuit));
  if (help !== 'none') for (const c of circuit.corners) g.add(cornerMarks(circuit, c));
  return g;
}

/** Farbige Ideallinie: grün = Gas, gelb = rollen und lenken, rot = bremsen. */
function guideLine(circuit: Circuit): THREE.Mesh {
  const { line, profile } = circuit;
  const v = profile.target;
  const n = v.length;
  const gas = new THREE.Color(PEDAL_COLORS.gas);
  const hold = new THREE.Color(PEDAL_COLORS.hold);
  const brake = new THREE.Color(PEDAL_COLORS.brake);
  const colorAt = (s: number) => {
    const i = line.indexAt(s);
    const change = v[(i + 4) % n]! - v[(i - 4 + n) % n]!;
    if (change < -0.12) return brake;
    // Am Kurvenlimit rollen; auf Geraden liegt das Solltempo immer unter dem Limit.
    return v[i]! > profile.brakeLimit[i]! * 0.985 ? hold : gas;
  };
  return ribbon(line, 0.12, -0.12, paintByVertex(0.75), { height: above(circuit, line, 0.01), color: colorAt });
}

function cornerMarks(circuit: Circuit, c: RaceCorner): THREE.Group {
  const { line, center, track, room } = circuit;
  const g = new THREE.Group();
  const ground = heightOn(circuit, center);
  const narrow = Boolean(track.barriers ?? track.terrain);
  if (c.needsBrake) {
    const s = center.project(line.at(c.sBrake)).s;
    const i = center.indexAt(s);
    const [left, right] = [room.left[i]!, -room.right[i]!];
    // In engen Gassen liegen viele Bremspunkte dicht beieinander: Dort reicht ein Balken um die Linie.
    const at = center.project(line.at(c.sBrake)).offset;
    const [from, to] = narrow ? [Math.min(left, at + 0.45), Math.max(right, at - 0.45)] : [left, right];
    g.add(ribbon(center, from, to, paint(PEDAL_COLORS.brake, 0.85), { height: above(circuit, center, 0.012), from: s, to: s + 0.16 }));
    // Nur auf der vom Fahrerstand abgewandten Seite, damit die Tafel nie das Auto verdeckt.
    const { stand } = track;
    const [gap, size] = track.barriers ? [0.05, 0.2] : track.terrain ? [0.3, 0.3] : [0.45, 0.5];
    const sides = [center.offsetPoint(s, left + gap), center.offsetPoint(s, right - gap)];
    const p = sides.sort((a, b) => dist(b, stand) - dist(a, stand))[0]!;
    g.add(brakeBoard(p, ground(p, s), stand, size));
  }
  // Scheitelpunkt: blauer Punkt am Innenrand, dorthin zielen.
  const dot = new THREE.Mesh(new THREE.CircleGeometry(narrow ? 0.14 : 0.2, 24), paint(0x2f7fe0));
  dot.rotation.x = -Math.PI / 2;
  const apex = line.at(c.sApex);
  dot.position.copy(toScene(apex, heightOn(circuit, line)(apex, c.sApex) + (circuit.land ? 0.022 : 0.014)));
  g.add(dot);
  return g;
}

/** Bremstafel, zum Fahrerstand gedreht, weil von dort geschaut wird. */
function brakeBoard(p: Vec2, ground: number, stand: Vec2, size: number): THREE.Mesh {
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({ map: labelTexture('B', '#e5352b', '#ffffff'), toneMapped: false, side: THREE.DoubleSide }),
  );
  // Hinter der Tafel kann ein anderes Stück der Strecke liegen.
  veil(board, size);
  board.position.copy(toScene(p, ground + (size > 0.3 ? 0.17 : 0.06) + size / 2));
  board.rotation.y = Math.atan2(stand.x - p.x, p.y - stand.y);
  return board;
}

/** Gummiabrieb auf der Ideallinie, am dunkelsten beim Bremsen und in Kurven */
export function rubber(circuit: Circuit): THREE.Group {
  const { line, profile } = circuit;
  const g = new THREE.Group();
  const v = profile.target;
  const n = v.length;
  const load = (s: number) => {
    const i = line.indexAt(s);
    const braking = Math.max(0, v[(i - 6 + n) % n]! - v[(i + 6) % n]!);
    return Math.min(0.62, 0.24 + Math.abs(line.points[i]!.curvature) * 0.5 + braking * 0.16);
  };
  // Auf Lehm glänzt die Spur nur etwas dunkler, statt schwarz zu werden.
  const clay = circuit.land !== null && !circuit.barriers;
  g.add(softStripe(line, clay ? 0.42 : 0.62, (s) => load(s) * (clay ? 0.55 : 1), above(circuit, line, 0.002), 0, clay ? [0.13, 0.085, 0.05] : undefined));
  for (const offset of [0.09, -0.09]) g.add(ribbon(line, offset + 0.022, offset - 0.022, new THREE.MeshBasicMaterial({ color: 0x0b0b0c, transparent: true, opacity: clay ? 0.1 : 0.2, depthWrite: false, side: THREE.DoubleSide }), { height: above(circuit, line, 0.003) }));
  return g;
}

/** Schachbrett quer über die Fahrbahn */
export function startLine(circuit: Circuit): THREE.Group {
  const { center, room } = circuit;
  const g = new THREE.Group();
  const [left, right] = [room.left[0]!, room.right[0]!];
  const cells = 14;
  const w = (left + right) / cells;
  const black = new THREE.Color(0x16181b);
  const white = new THREE.Color(0xffffff);
  for (let i = 0; i < cells; i++) {
    const edge = left - i * w;
    const color = (s: number) => ((Math.floor(s / 0.2) + i) % 2 ? black : white);
    g.add(ribbon(center, edge, edge - w, roadPaint(null, false), { height: above(circuit, center, 0.008), from: 0, to: 0.4, step: 0.05, color }));
  }
  return g;
}
