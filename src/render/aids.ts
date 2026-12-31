import * as THREE from 'three';
import type { RaceCorner } from '../coach/braking';
import { dist, type Vec2 } from '../core/math';
import type { HelpLevel } from '../core/storage';
import type { Circuit } from '../session/raceSession';
import { paint, paintByVertex, ribbon, roadPaint, softStripe, toScene } from './ground';
import { labelTexture } from './textures';

export const PEDAL_COLORS = { gas: 0x35c46a, hold: 0xf6c21c, brake: 0xe5352b };

/** Fahrhilfen auf der Strecke, für alle Rennstrecken gleich */
export function drivingAids(circuit: Circuit, help: HelpLevel): THREE.Group {
  const g = new THREE.Group();
  if (help === 'full') g.add(guideLine(circuit));
  if (help !== 'none') for (const c of circuit.corners) g.add(cornerMarks(circuit, c));
  return g;
}

/** Farbige Ideallinie: grün = Gas, gelb = rollen und lenken, rot = bremsen. */
function guideLine({ line, profile }: Circuit): THREE.Mesh {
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
  return ribbon(line, 0.12, -0.12, paintByVertex(0.75), { height: 0.01, color: colorAt });
}

function cornerMarks(circuit: Circuit, c: RaceCorner): THREE.Group {
  const { line, center, track, room } = circuit;
  const g = new THREE.Group();
  if (c.needsBrake) {
    const s = center.project(line.at(c.sBrake)).s;
    const i = center.indexAt(s);
    const [left, right] = [room.left[i]!, -room.right[i]!];
    // In engen Gassen liegen viele Bremspunkte dicht beieinander: Dort reicht ein Balken um die Linie.
    const at = center.project(line.at(c.sBrake)).offset;
    const [from, to] = track.barriers ? [Math.min(left, at + 0.45), Math.max(right, at - 0.45)] : [left, right];
    g.add(ribbon(center, from, to, paint(PEDAL_COLORS.brake, 0.85), { height: 0.012, from: s, to: s + 0.16 }));
    // Nur auf der vom Fahrerstand abgewandten Seite, damit die Tafel nie das Auto verdeckt.
    const { stand } = track;
    const [gap, size] = track.barriers ? [0.05, 0.2] : [0.45, 0.5];
    const sides = [center.offsetPoint(s, left + gap), center.offsetPoint(s, right - gap)];
    g.add(brakeBoard(sides.sort((a, b) => dist(b, stand) - dist(a, stand))[0]!, stand, size));
  }
  // Scheitelpunkt: blauer Punkt am Innenrand, dorthin zielen.
  const dot = new THREE.Mesh(new THREE.CircleGeometry(track.barriers ? 0.14 : 0.2, 24), paint(0x2f7fe0));
  dot.rotation.x = -Math.PI / 2;
  dot.position.copy(toScene(line.at(c.sApex), 0.014));
  g.add(dot);
  return g;
}

/** Bremstafel, zum Fahrerstand gedreht, weil von dort geschaut wird. */
function brakeBoard(p: Vec2, stand: Vec2, size: number): THREE.Mesh {
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({ map: labelTexture('B', '#e5352b', '#ffffff'), toneMapped: false, side: THREE.DoubleSide }),
  );
  board.position.copy(toScene(p, (size > 0.3 ? 0.17 : 0.06) + size / 2));
  board.rotation.y = Math.atan2(stand.x - p.x, p.y - stand.y);
  return board;
}

/** Gummiabrieb auf der Ideallinie, am dunkelsten beim Bremsen und in Kurven */
export function rubber({ line, profile }: Circuit): THREE.Group {
  const g = new THREE.Group();
  const v = profile.target;
  const n = v.length;
  const load = (s: number) => {
    const i = line.indexAt(s);
    const braking = Math.max(0, v[(i - 6 + n) % n]! - v[(i + 6) % n]!);
    return Math.min(0.62, 0.24 + Math.abs(line.points[i]!.curvature) * 0.5 + braking * 0.16);
  };
  g.add(softStripe(line, 0.62, load, 0.002));
  for (const offset of [0.09, -0.09]) g.add(ribbon(line, offset + 0.022, offset - 0.022, new THREE.MeshBasicMaterial({ color: 0x0b0b0c, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }), { height: 0.003 }));
  return g;
}

/** Schachbrett quer über die Fahrbahn */
export function startLine({ center, room }: Circuit): THREE.Group {
  const g = new THREE.Group();
  const [left, right] = [room.left[0]!, room.right[0]!];
  const cells = 14;
  const w = (left + right) / cells;
  const black = new THREE.Color(0x16181b);
  const white = new THREE.Color(0xffffff);
  for (let i = 0; i < cells; i++) {
    const edge = left - i * w;
    const color = (s: number) => ((Math.floor(s / 0.2) + i) % 2 ? black : white);
    g.add(ribbon(center, edge, edge - w, roadPaint(null, false), { height: 0.008, from: 0, to: 0.4, step: 0.05, color }));
  }
  return g;
}
