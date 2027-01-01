import * as THREE from 'three';
import { dist, lerp, type Vec2 } from '../core/math';
import { BEAM, DISC, END, HOSES, LIME, MAT, PIPE, PLATES, RADIUS, RAMPS, RED, TYRES, rampPoint } from '../courses/hangar';
import { heightOn } from '../session/landscape';
import type { Circuit } from '../session/raceSession';
import { toScene } from './ground';
import type { Parts } from './sportsHallParts';
import { materials } from './sportsHallTextures';

const EDGE = 0xb01d23;
const WHITE = 0xf6f2e7;
const DARK = 0x26272c;
type Height = (p: Vec2) => number;
type Point = (along: number, across: number) => Vec2;

/** Biegt die Teppichbahn und beide Wangen über dasselbe Höhenraster, auf dem die Räder laufen.
 * Das Profil in der Mitte gilt bis zur Schnittkante, auch wo das Raster seitlich abfällt. */
function sheet(parts: Parts, at: Point, height: Height, length: number, width: number, top: THREE.Material, flank: THREE.Material, color: number, wood = 0): void {
  const count = Math.ceil(length / 0.045);
  const surface = new THREE.PlaneGeometry(length, width, count);
  const vertices = surface.getAttribute('position');
  const uv = surface.getAttribute('uv');
  for (let i = 0; i < vertices.count; i++) {
    const d = vertices.getX(i) + length / 2;
    const side = vertices.getY(i);
    const p = toScene(at(d, side), height(at(d, 0)) + 0.0015);
    vertices.setXYZ(i, p.x, p.y, p.z);
    uv.setXY(i, d, side);
  }
  surface.computeVertexNormals();
  parts.add(top, surface);
  for (const sign of [-1, 1]) {
    const g = new THREE.PlaneGeometry(length, 1, count);
    const edges = g.getAttribute('position');
    const tex = g.getAttribute('uv');
    for (let i = 0; i < edges.count; i++) {
      const d = length / 2 - sign * edges.getX(i);
      const h = edges.getY(i) > 0 ? height(at(d, 0)) + 0.0015 : 0;
      const p = toScene(at(d, sign * width / 2), h);
      edges.setXYZ(i, p.x, p.y, p.z);
      tex.setXY(i, d, h);
    }
    g.computeVertexNormals();
    if (wood) {
      // Unter dem roten Belag bleibt an der Auffahrt die Sperrholzkeilseite sichtbar.
      const tone = new THREE.Color();
      const colors = [];
      for (let i = 0; i < edges.count; i++) colors.push(...tone.set(tex.getX(i) < wood ? 0xf1c481 : color).toArray());
      g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    }
    parts.add(flank, g, color);
  }
}

function jumps(parts: Parts, height: Height, felt: THREE.Material): void {
  const { plain, ply, decal } = materials();
  for (const r of [...RAMPS, ...PLATES]) {
    const at = (d: number, side: number) => rampPoint(r, d, side);
    const plate = r.id === 'plate';
    const table = r.id === 'table';
    const length = r.profile.at(-1)![0];
    sheet(parts, at, height, length, r.width, plate ? plain : felt, table ? ply : plain, plate ? 0xbcbab2 : DARK, table ? r.profile[1]![0] : 0);
    if (r.id === 'double' || r.id === 'wall') {
      const d = 0.32;
      const a = at(d - 0.045, 0), b = at(d + 0.045, 0);
      const p = toScene(at(d, 0), height(at(d, 0)) + 0.004);
      const tape = new THREE.PlaneGeometry(0.09, r.width * 0.64).rotateX(-Math.PI / 2).rotateZ(Math.atan2(height(b) - height(a), 0.09));
      parts.add(decal, tape.rotateY(r.heading).translate(p.x, p.y, p.z), 0xff7623);
    }
  }
}

function quarterPipe(parts: Parts, height: Height, carpet: THREE.Material): void {
  const { from, to, depth } = PIPE;
  const { plain, smooth } = materials();
  const width = from.x - to.x;
  const at = (d: number, side: number) => ({ x: (from.x + to.x) / 2 - side, y: from.y + d });
  sheet(parts, at, height, depth, width, carpet, plain, 0xb2b1ab);
  const back = at(depth, 0);
  const top = height(back);
  parts.box(plain, width, top, 0.06, { x: back.x, y: back.y + 0.03 }, 0, DARK);
  parts.box(smooth, width + 0.08, 0.21, 0.08, back, top - 0.03, EDGE);
  for (const x of [from.x, to.x]) {
    const edge = (d: number) => toScene({ x, y: from.y + d }, height(at(d, 0)) - 0.005);
    for (let i = 0; i < 48; i++) parts.timber(smooth, edge(depth * i / 48), edge(depth * (i + 1) / 48), 0.055, 0.1, EDGE);
  }
  // Helle Manschette mit rot-weißer Polsterung um das Ende des Trennschlauchs.
  const tip = (d: number, above: number) => {
    const p = { x: END.x, y: END.y + d };
    return toScene(p, height(p) + above);
  };
  for (let i = 0; i < 6; i++) {
    const d = -0.36 + i * 0.06;
    parts.timber(plain, tip(d, 0.002), tip(d + 0.06, 0.002), 0.26, 0.012, WHITE);
    parts.rod(smooth, tip(d, 0.076), tip(d + 0.06, 0.076), 0.073, i % 2 ? EDGE : WHITE);
  }
}

function barriers(parts: Parts, height: Height): void {
  const { plain, smooth, timber } = materials();
  const { minX, maxX, minY, maxY } = MAT;
  const w = maxX - minX;
  parts.box(plain, 0.09, 0.91, maxY - minY, { x: minX - 0.045, y: (minY + maxY) / 2 }, 0, DARK);
  parts.box(plain, 0.09, 0.64, PIPE.from.y - minY, { x: maxX + 0.045, y: (minY + PIPE.from.y) / 2 }, 0, 0xbfc0bc);
  parts.box(plain, w, 0.96, 0.08, { x: 0, y: maxY + 0.04 }, 0, 0xcacbc8);
  parts.box(timber, w, 0.1, 0.08, { x: 0, y: minY }, 0);
  for (let i = 0; i < 108; i++) parts.box(smooth, w / 108, 0.01, 0.083, { x: minX + w * (i + 0.5) / 108, y: minY }, 0.1, i % 2 ? WHITE : EDGE);
  const [a, b] = [BEAM[0]!, BEAM[1]!];
  for (let i = 0; i < 9; i++) {
    const end = (k: number) => toScene({ x: lerp(a.x, b.x, k / 9), y: a.y });
    parts.timber(timber, end(i), end(i + 1), 0.085, 0.1, i % 3 ? WHITE : 0xe9ceb0, i);
  }

  for (const line of HOSES) for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!, b = line[i]!;
    const up = b === END;
    const steps = Math.ceil(dist(a, b) / (up ? 0.08 : 0.75));
    const joint = (t: number) => {
      const p = { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
      return toScene(p, 0.044 + (up ? height(p) : 0));
    };
    for (let j = 0; j < steps; j++) {
      parts.rod(plain, joint(j / steps), joint((j + 1) / steps), 0.046, 0xd7d1bc);
      if (!up && (i + j) % 4 === 1) parts.rod(smooth, joint(j / steps), joint((j + 0.09) / steps), 0.048, i % 3 ? 0x999381 : EDGE);
    }
  }

  // Liegende Motorradreifen mit umlaufenden Profilrillen.
  for (const tyre of TYRES) {
    const p = toScene(tyre, 0.076);
    for (const [dy, r, tube] of [[0, RADIUS - 0.074, 0.074], [-0.027, RADIUS - 0.024, 0.022], [0.027, RADIUS - 0.024, 0.022]] as const) {
      parts.add(plain, new THREE.TorusGeometry(r, tube, 10, 36).rotateX(Math.PI / 2).translate(p.x, p.y + dy, p.z), 0x1c1c1e);
    }
  }
}

export function obstacles(parts: Parts, circuit: Circuit, carpet: THREE.Material): void {
  const ground = heightOn(circuit, circuit.line);
  const height = (p: Vec2) => ground(p, 0);
  const red = new THREE.MeshStandardMaterial({ map: materials().carpet.map, color: new THREE.Color(0xad1320).multiplyScalar(15), roughness: 0.96 });
  jumps(parts, height, red);
  quarterPipe(parts, height, carpet);
  barriers(parts, height);
  for (const p of [...RED, ...LIME]) {
    const profile = Array.from({ length: 7 }, (_, i) => {
      const radius = DISC.radius * (1 - i / 6);
      return new THREE.Vector2(radius, height({ x: p.x + radius, y: p.y }) + 0.001);
    });
    const center = toScene(p);
    parts.add(materials().smooth, new THREE.LatheGeometry(profile, 20).translate(center.x, center.y, center.z), RED.includes(p) ? 0xf4372d : 0xc6f21e);
  }
}
