import * as THREE from 'three';
import { clamp, dist, type Vec2 } from '../core/math';
import type { HelpLevel } from '../core/storage';
import { BEAMS, BOXES, CARPET_AREA, hallGround, PIPE, ROOM } from '../courses/sportsHall';
import type { Circuit } from '../session/raceSession';
import { drivingAids, rubber, startLine } from './aids';
import { slab, toScene } from './ground';
import { beams, cones, discs, quarterPipe, ramps, vaultingBoxes } from './sportsHallObstacles';
import { Parts } from './sportsHallParts';
import { person, type Person } from './sportsHallPeople';
import { basket, ceiling, gallery, glassFront, leftWall, outdoors, rightWall } from './sportsHallRoom';
import { carpetPatina, materials } from './sportsHallTextures';
import type { Light } from './sunlight';
import { random } from './textures';

const SHIRTS = [0x2c3650, 0x3a3d43, 0x6d343e, 0x4a6fa3, 0xd2cfc8, 0x43604f, 0x8a8f96, 0xb0a288, 0x5e4049, 0x2a2e35, 0x9c5248, 0x8ea8ba];
const TROUSERS = [0x2b3a55, 0x23262c, 0x4a4f57, 0x38465e, 0x6d6353, 0x1d1f24];
const CRATES = [0x2f3338, 0x9a4a42, 0x3f6594, 0xcfccc2, 0xc09440, 0x4a5358, 0x4f8362, 0x16181b];
const HAIR = [0x2a1d14, 0x4a3320, 0x7a5a36, 0x17130f, 0x8d8a86, 0xa9854f];

/** Abstand eines Punkts von einer Strecke zwischen a und b */
function toSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

/** Sporthalle mit Teppich, Holzbalken, Rampen und Steilwand */
export class SportsHallWorld {
  readonly root = new THREE.Group();
  readonly light: Light = 'hall';
  /** Nur um die Strecke: Für die ganze Halle wären die Schatten zu unscharf. */
  readonly shadows = {
    center: { x: (CARPET_AREA.minX + CARPET_AREA.maxX) / 2, y: (CARPET_AREA.minY + CARPET_AREA.maxY) / 2 },
    half: (CARPET_AREA.maxX - CARPET_AREA.minX) / 2 + 2.5,
  };
  private readonly parts = new Parts();
  /** Wände, Decke und Glas werfen keinen Schatten, sonst läge die Halle unter dem Deckenlicht im Dunkeln. */
  private readonly shell = new Parts(false);
  private readonly rnd = random(700);

  constructor(private readonly circuit: Circuit, help: HelpLevel) {
    const { parts, shell, root } = this;
    this.floor();
    beams(parts);
    ramps(parts);
    cones(parts);
    vaultingBoxes(parts);
    root.add(quarterPipe(parts), discs(parts));
    glassFront(shell);
    gallery(shell, circuit.track.stand, this.nearest());
    basket(parts, { x: ROOM.maxX - 6.6, y: ROOM.maxY - 1 }, -Math.PI / 2, 0.85);
    basket(parts, { x: CARPET_AREA.maxX + 1.6, y: 1.1 }, Math.PI / 2, 0.8);
    root.add(...leftWall(parts), ...rightWall(parts), ceiling(shell), ...outdoors());
    this.marshals();
    this.audience();
    const traces = this.traces();
    const aids = drivingAids(circuit, help);
    // Sonst entscheidet der Blickwinkel, ob die Reifenspur über oder unter den Hilfslinien liegt.
    aids.renderOrder = 1;
    root.add(parts.build(), shell.build(), this.daylight(), traces, startLine(circuit), aids);
  }

  /** Reifenspur: Auf Teppich bleibt weniger Gummi liegen als auf Asphalt. */
  private traces(): THREE.Group {
    const root = rubber(this.circuit);
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.material.opacity *= 0.45;
      const [position, color] = [o.geometry.getAttribute('position'), o.geometry.getAttribute('color')];
      if (color?.itemSize !== 4) return;
      // Das breite Band ist zu grob für die gewölbten Rampen und schnitte sichtbar durch die Platten.
      for (let i = 0; i < color.count; i++) {
        const p = { x: position.getX(i), y: -position.getZ(i) };
        if (p.x > PIPE.wallX + PIPE.radius && hallGround(p) > 0.005) color.setW(i, 0);
      }
    });
    return root;
  }

  /** Weiches Tageslicht durch die Glasfront; ohne Schatten, denn die rechnet schon das Deckenlicht. */
  private daylight(): THREE.Group {
    const sky = new THREE.DirectionalLight(0xf3f7ff, 0.75);
    sky.position.copy(toScene({ x: 2, y: 30 }, 16));
    sky.target.position.copy(toScene({ x: 0, y: 6 }));
    return new THREE.Group().add(sky, sky.target);
  }

  /** Kleinster Abstand der Fahrbahn vom Fahrer in y */
  private nearest(): number {
    const { center, room } = this.circuit;
    return Math.min(...center.points.map((p, i) => p.y - Math.max(room.left[i]!, room.right[i]!)), ...BEAMS.flat().map((p) => p.y));
  }

  private floor(): void {
    const { parts, root, rnd } = this;
    const { carpet, plain, smooth, decal } = materials();
    const { minX, maxX, minY, maxY } = CARPET_AREA;
    const [w, d] = [maxX - minX, maxY - minY];
    const middle = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
    root.add(slab(w, d, middle, 0, carpet));
    parts.box(smooth, ROOM.maxX - ROOM.minX, 0.1, ROOM.maxY - ROOM.minY, { x: (ROOM.minX + ROOM.maxX) / 2, y: (ROOM.minY + ROOM.maxY) / 2 }, -0.108, 0x5d9293);
    const dust = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: carpetPatina(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    dust.position.copy(toScene(middle, 0.0006));
    root.add(dust);

    const mark = (width: number, depth: number, at: Vec2, height: number, color: number, turn = 0) => {
      const p = toScene(at, height);
      parts.add(decal, new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2).rotateY(turn).translate(p.x, p.y, p.z), color);
    };
    // Bahnen des Teppichs laufen quer durch die Halle und sind mit grauem Band verklebt.
    for (let y = minY + 3.35; y < maxY - 1; y += 4) {
      const change = minX + w * (0.2 + rnd() * 0.25);
      for (let x = minX; x < maxX; x += 1.3) {
        const long = Math.min(1.3, maxX - x);
        const tone = x < change ? 0x222224 : [0x6f7075, 0x77787d, 0x6a6b70][Math.floor(rnd() * 3)]!;
        mark(long, 0.065, { x: x + long / 2, y: y + (rnd() - 0.5) * 0.008 }, 0.0011, tone);
      }
      const cross = minX + 3 + rnd() * (w - 6);
      mark(0.02, Math.min(3.95, maxY - y), { x: cross, y: Math.min(y + 2, (y + maxY) / 2) }, 0.0009, 0x18181a);
    }
    for (let i = 0; i < 34; i++) mark(0.05 + rnd() * 0.16, 0.022 + rnd() * 0.02, { x: minX + 1 + rnd() * (w - 2), y: minY + 0.5 + rnd() * (d - 1) }, 0.0013, 0xb9bbbd, rnd() * 3);

    // Stoffbahn neben der vorderen Rampe
    parts.box(plain, maxX - minX - 18, 0.008, 1.3, { x: (minX + 18 + maxX) / 2, y: minY - 0.68 }, -0.006, 0x4b4846);

    // Rand des Teppichs und Linien auf dem Hallenboden
    mark(w, 0.05, { x: middle.x, y: minY - 0.02 }, 0.001, 0x1a1a1b);
    mark(0.05, d, { x: maxX + 0.02, y: middle.y }, 0.001, 0x1a1a1b);
    const RED = 0xd8452f;
    mark(ROOM.maxX - ROOM.minX, 0.05, { x: (ROOM.minX + ROOM.maxX) / 2, y: minY - 0.75 }, -0.0065, RED);
    for (const x of [minX + 1.7, minX + 9, maxX + 1.2]) mark(0.05, minY - ROOM.minY, { x, y: (minY + ROOM.minY) / 2 }, -0.0065, RED);
    mark(0.05, d, { x: maxX + 2.4, y: middle.y }, -0.0065, RED);
    mark(0.04, d, { x: maxX + 0.9, y: middle.y }, -0.0065, 0xe9e7e0);
  }

  /** Steht jemand der Größe `tall` bei `p`, ohne auf der Bahn zu sein oder dem Fahrer den Blick zu nehmen? */
  private free(p: Vec2, tall: number, reach = 0.35): boolean {
    const { center, line, track: { stand } } = this.circuit;
    if (hallGround(p) > 0 || p.x < ROOM.minX + 0.4 || p.y > ROOM.maxY - 0.5) return false;
    if (BEAMS.some((b) => b.some((q, i) => i > 0 && toSegment(p, b[i - 1]!, q) < reach + 0.05))) return false;
    for (const path of [center, line]) for (const q of path.points) {
      if (dist(p, q) < reach + 0.75) return false;
      // Gegen das Auto auf dieser Stelle gesehen: Wie hoch läuft der Blick über `p` hinweg?
      const along = ((p.x - stand.x) * (q.x - stand.x) + (p.y - stand.y) * (q.y - stand.y)) / ((q.x - stand.x) ** 2 + (q.y - stand.y) ** 2);
      if (along > 0 && along < 1 && stand.height * (1 - along) < tall + 0.1 && toSegment(p, stand, q) < reach + 0.45) return false;
    }
    return true;
  }

  /** Nächste freie Stelle zum Wunschplatz, höchstens 6 m entfernt */
  private spot(wish: Vec2, tall: number): Vec2 | null {
    for (let r = 0; r <= 6; r += 0.25) for (let k = 0; k < (r ? 16 : 1); k++) {
      const p = { x: wish.x + Math.cos((k * Math.PI) / 8) * r, y: wish.y + Math.sin((k * Math.PI) / 8) * r };
      if (this.free(p, tall)) return p;
    }
    return null;
  }

  private look(i: number): Pick<Person, 'shirt' | 'trousers' | 'hair'> {
    return { shirt: SHIRTS[(i * 5) % SHIRTS.length]!, trousers: TROUSERS[(i * 7) % TROUSERS.length]!, hair: HAIR[(i * 5 + 1) % HAIR.length]! };
  }

  /** Streckenposten: auf den Kästen, kniend an der Teppichkante und stehend an der Glasfront */
  private marshals(): void {
    const { minX, maxX, minY, maxY } = CARPET_AREA;
    const middle = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
    const towards = (p: Vec2, q: Vec2) => Math.atan2(q.y - p.y, q.x - p.x);
    BOXES.forEach((b, i) => {
      if (this.hides(b, 1.4)) return;
      // Beine hängen über die Seite des Kastens, die zur Strecke zeigt.
      const across = b.heading + Math.PI / 2;
      const heading = Math.cos(towards(b, middle) - across) < 0 ? across + Math.PI : across;
      person(this.parts, { x: b.x + Math.cos(heading) * 0.06, y: b.y + Math.sin(heading) * 0.06, heading, pose: 'sit', ...this.look(i * 2 + 9), cap: i % 2 === 1 });
    });
    const posts: [Vec2, Person['pose'], number][] = [[{ x: maxX - 0.7, y: minY + 1.5 }, 'kneel', 1.3], [{ x: maxX - 1.5, y: minY + 0.8 }, 'kneel', 1.3], [{ x: maxX - 2.6, y: maxY - 0.8 }, 'stand', 1.8], [{ x: maxX + 0.6, y: maxY - 0.9 }, 'wait', 1.8], [{ x: maxX + 0.7, y: middle.y - 2 }, 'wait', 1.8]];
    const taken: Vec2[] = [];
    posts.forEach(([wish, pose, tall], i) => {
      const p = this.spot(wish, tall);
      if (!p || taken.some((q) => dist(p, q) < 0.7)) return;
      taken.push(p);
      person(this.parts, { ...p, heading: towards(p, middle) + (i % 2) * 0.3, pose, ...this.look(i + 1), cap: i === 0 });
    });
  }

  /** Verdeckt ein Gegenstand der Höhe `tall` bei `p` die Ideallinie? */
  private hides(p: Vec2, tall: number): boolean {
    const { line, track: { stand } } = this.circuit;
    return line.points.some((q) => {
      const along = ((p.x - stand.x) * (q.x - stand.x) + (p.y - stand.y) * (q.y - stand.y)) / ((q.x - stand.x) ** 2 + (q.y - stand.y) ** 2);
      return along > 0 && along < 1 && stand.height * (1 - along) < tall && toSegment(p, stand, q) < 0.35;
    });
  }

  /** Rechts neben dem Teppich: Teppichrolle, Stuhlreihe, Zuschauer, Tische mit Kisten */
  private audience(): void {
    const { parts, rnd } = this;
    const { timber, plain } = materials();
    const x0 = CARPET_AREA.maxX;
    const [from, to] = [CARPET_AREA.minY + 0.9, ROOM.maxY - 1.2];
    // Bretter und die Teppichrolle halten Autos von den Füßen fern.
    for (let y = from - 0.8, i = 0; y < to; y += 2.4, i++) parts.timber(timber, toScene({ x: x0 + 0.14 + (i % 2) * 0.03, y }, 0), toScene({ x: x0 + 0.14 + (i % 2) * 0.03, y: Math.min(to, y + 2.38) }, 0), 0.05, 0.2, 0xe6cfa0, i);
    const roll = toScene({ x: x0 + 0.36, y: (from + to) / 2 }, 0.13);
    parts.add(plain, new THREE.CylinderGeometry(0.14, 0.14, to - from - 1, 14, 6).rotateX(Math.PI / 2).translate(roll.x, roll.y, roll.z), 0x343437);

    let n = 0;
    for (let y = from; y < to - 1.2; y += 0.62) {
      n++;
      const x = x0 + 1.15 + (rnd() - 0.5) * 0.08;
      if (n % 7 === 0) continue;
      this.chair({ x, y });
      const child = n % 5 === 2;
      if (rnd() < 0.86) person(parts, { x: x + (child ? -0.08 : 0), y, heading: Math.PI + (rnd() - 0.5) * 0.5, pose: 'sit', size: child ? 0.74 : 0.95 + rnd() * 0.08, base: child ? 0.12 : 0, ...this.look(n + 3) });
    }
    for (const [i, y] of [1.2, 2.3, 4.9, 5.6, 6.5, 7.2, 9, 10.2].map((d) => from + d).entries()) person(parts, { x: x0 + 1.95 + rnd() * 0.3, y, heading: Math.PI + (rnd() - 0.5) * 0.7, pose: i % 3 === 1 ? 'wait' : 'stand', size: i % 4 === 3 ? 0.72 : 0.96 + rnd() * 0.09, ...this.look(i * 3 + 2), cap: i === 2 });

    // Schraubertische: eine Reihe hinter den Zuschauern, eine an der Wand
    for (const [row, x] of [x0 + 3.7, ROOM.maxX - 1.25].entries()) {
      for (let y = from - 0.2 + row * 0.5; y < ROOM.maxY - 2; y += 1.85) this.workbench({ x, y });
      for (const [i, d] of [0.4, 2.9, 4.6, 7.6, 9.4, 12].entries()) person(parts, { x: x + (i % 2 && !row ? 0.75 : -0.75), y: from + d + row * 0.6, heading: (i % 2 && !row ? Math.PI : 0) + (rnd() - 0.5) * 0.5, pose: i % 3 === 2 ? 'wait' : 'stand', size: 0.95 + rnd() * 0.1, ...this.look(i * 2 + 6 + row * 5) });
    }
  }

  /** Tisch mit Kisten und Kleinkram, darunter ein Koffer */
  private workbench({ x, y }: Vec2): void {
    const { parts, rnd } = this;
    const { plain, smooth, steel, ply } = materials();
    const color = () => CRATES[Math.floor(rnd() * CRATES.length)]!;
    parts.box(ply, 0.75, 0.035, 1.7, { x, y }, 0.72, 0xd9b98a);
    for (const dy of [-0.75, 0.75]) for (const dx of [-0.3, 0.3]) parts.box(steel, 0.035, 0.72, 0.035, { x: x + dx, y: y + dy }, 0, 0x8c9195);
    for (let k = 0; k < 11; k++) {
      const [w, h, d] = [0.12 + rnd() * 0.22, 0.05 + rnd() * rnd() * 0.3, 0.14 + rnd() * 0.26];
      parts.box(k % 3 ? smooth : plain, w, h, d, { x: x + (rnd() - 0.5) * 0.45, y: y + (rnd() - 0.5) * 1.35 }, 0.755 + k * 0.0004, color(), rnd() * 0.6 - 0.3);
    }
    parts.box(plain, 0.42, 0.34, 0.6, { x, y: y + 0.3 }, 0, color());
  }

  private chair(p: Vec2): void {
    const { timber, steel } = materials();
    this.parts.box(timber, 0.42, 0.025, 0.42, p, 0.42, 0xd8a765);
    this.parts.box(timber, 0.02, 0.26, 0.42, { x: p.x + 0.22, y: p.y }, 0.62, 0xd8a765);
    for (const dy of [-0.19, 0.19]) for (const [dx, h] of [[-0.18, 0.42], [0.21, 0.86]] as const) this.parts.box(steel, 0.02, h, 0.02, { x: p.x + dx, y: p.y + dy }, 0, 0x6f7478);
  }
}
