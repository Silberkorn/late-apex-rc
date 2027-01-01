import * as THREE from 'three';
import { clamp, smoothstep, type Vec2 } from '../core/math';
import { Path } from '../core/path';
import type { HelpLevel } from '../core/storage';
import type { Bank, Terrain } from '../courses/track';
import { t } from '../i18n';
import { heightOn } from '../session/landscape';
import { trackBounds, type Circuit } from '../session/raceSession';
import type { Relief } from '../sim/relief';
import { drivingAids, rubber, startLine } from './aids';
import { clay, grass, gravel, slab, softStripe, toScene } from './ground';
import { bushes, horizon, lawn, specks, trees } from './nature';
import { banner, flag, foldingChair, litterBin, meshFence, parkingSign } from './scenery';
import { parkedCar } from './streetCar';
import { canvas, colorTexture, labelTexture, planks, random } from './textures';

const standard = (color: number, roughness = 0.85, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const WHITE = new THREE.Color(0xf1efe8);
const BLUE = new THREE.Color(0x1f63b5);
const WOOD = new THREE.Color(0x8d8274);
const GREEN = new THREE.Color(0x2c6a45);

/** Stand: Holzterrasse mit Dach, daneben die Hütte; Höhe des Bodens dort */
const HUT = { floor: 1.62, x: -7.4, y: -1.7, width: 4.4, depth: 3.8 };

/** Lehmstrecke am Hang mit Tischsprüngen, Bogenbrücke, Holzstand und Hütte */
export class ClayWorld {
  readonly root = new THREE.Group();
  readonly shadows: { center: Vec2; half: number };
  private readonly relief: Relief;
  private readonly terrain: Terrain;
  private readonly bounds: { minX: number; maxX: number; minY: number; maxY: number };

  constructor(private readonly circuit: Circuit, help: HelpLevel) {
    this.relief = circuit.land!.relief;
    this.terrain = circuit.track.terrain!;
    const b = (this.bounds = trackBounds(circuit.center));
    this.shadows = { center: { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 - 1 }, half: 21 };
    this.ground();
    this.root.add(rubber(circuit), startLine(circuit));
    this.ruts();
    this.boards();
    for (const bank of this.terrain.banks ?? []) this.bank(bank);
    this.kerbs();
    this.bridge();
    this.gate();
    this.stand();
    this.hut();
    this.surroundings();
    this.plants();
    this.root.add(drivingAids(circuit, help));
  }

  private readonly heightAt = (p: Vec2): number => {
    const { minX, minY, nx, ny, cell } = this.relief;
    const inside = p.x > minX && p.y > minY && p.x < minX + (nx - 1) * cell && p.y < minY + (ny - 1) * cell;
    return inside ? this.relief.height(p.x, p.y) : this.terrain.ground(p);
  };

  // ---------- Boden ----------

  /** Feines Netz für Strecke und Böschungen, grobes für die Wiese ringsum, Lehm mit weichem Rand darüber */
  private ground(): void {
    const { relief } = this;
    const { nx, ny, cell, minX, minY, edge } = relief;
    // Die Steilwand steht als eigener Aufbau darauf.
    const heights = relief.under;
    const position = new Float32Array(nx * ny * 3);
    const uv = new Float32Array(nx * ny * 2);
    const tone = new Float32Array(nx * ny * 4);
    const rnd = random(17);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      const [x, y] = [minX + i * cell, minY + j * cell];
      position.set([x, heights[k]!, -y], k * 3);
      uv.set([x, y], k * 2);
      const d = edge[k]!;
      // Am Rand liegt loser, hellerer Staub; er franst unregelmäßig ins Gras aus.
      const light = 0.9 + 0.3 * smoothstep(-0.6, -0.02, d) + (rnd() - 0.5) * 0.07;
      const alpha = 1 - smoothstep(-0.04, 0.24, d + (rnd() - 0.5) * 0.12 + 0.07 * Math.sin(x * 2.1 + y * 3.3));
      tone.set([light, light, light, alpha], k * 4);
    }
    const mesh = (keep: (k: number) => boolean, material: THREE.Material, lift: number, order = 0) => {
      const index: number[] = [];
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const k = j * nx + i;
        if (keep(k) || keep(k + 1) || keep(k + nx) || keep(k + nx + 1)) index.push(k, k + 1, k + nx, k + nx, k + 1, k + nx + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(position, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.BufferAttribute(tone, 4));
      g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      g.setIndex(index);
      const m = new THREE.Mesh(g, material);
      m.position.y = lift;
      m.receiveShadow = true;
      m.renderOrder = order;
      this.root.add(m);
      return m;
    };
    const normals = new Float32Array(nx * ny * 3);
    const n = new THREE.Vector3();
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const h = (a: number, b: number) => heights[clamp(b, 0, ny - 1) * nx + clamp(a, 0, nx - 1)]!;
      n.set(h(i - 1, j) - h(i + 1, j), 2 * cell, h(i, j + 1) - h(i, j - 1)).normalize();
      normals.set([n.x, n.y, n.z], (j * nx + i) * 3);
    }
    mesh((k) => edge[k]! > -0.2, grass(), 0).castShadow = true;
    mesh((k) => edge[k]! < 0.4, clay(), 0.003, -1);
    this.root.add(this.meadow());
  }

  /** Wiese außerhalb des feinen Netzes, mit dem Hang vor und hinter dem Stand */
  private meadow(): THREE.Mesh {
    const { minX, minY, nx, ny, cell } = this.relief;
    const [maxX, maxY] = [minX + (nx - 1) * cell, minY + (ny - 1) * cell];
    const lines = (from: number, to: number) => {
      const near = Array.from({ length: Math.round((to - from) / 0.5) + 1 }, (_, i) => from + (i * (to - from)) / Math.round((to - from) / 0.5));
      const far = [1, 2, 3.5, 5.5, 8, 12, 18, 30, 60, 170];
      return [...far.map((d) => from - d).reverse(), ...near, ...far.map((d) => to + d)];
    };
    const [xs, ys] = [lines(minX, maxX), lines(minY, maxY)];
    const position: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    ys.forEach((y, j) => xs.forEach((x, i) => {
      position.push(x, this.terrain.ground({ x, y }) - 0.002, -y);
      uv.push(x, y);
      const inside = x > minX - 0.01 && x < maxX - 0.01 && y > minY - 0.01 && y < maxY - 0.01;
      if (inside || i === xs.length - 1 || j === ys.length - 1) return;
      const k = j * xs.length + i;
      index.push(k, k + 1, k + xs.length, k + xs.length, k + 1, k + xs.length + 1);
    }));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, grass());
    m.receiveShadow = true;
    return m;
  }

  // ---------- Strecke ----------

  /** Reifenspuren: viele schmale Paare, die sich um die Ideallinie schlängeln */
  private ruts(): void {
    const { line } = this.circuit;
    const ground = heightOn(this.circuit, line);
    const rnd = random(61);
    const position: number[] = [];
    const color: number[] = [];
    const index: number[] = [];
    const step = 0.12;
    const n = Math.round(line.length / step);
    for (let run = 0; run < 13; run++) {
      const [base, sway, wave, phase] = [(rnd() - 0.5) * 0.95, 0.08 + rnd() * 0.22, 2 + Math.floor(rnd() * 5), rnd() * 6.3];
      const dark = rnd() < 0.65;
      for (const wheel of [-0.1, 0.1]) for (let i = 0; i <= n; i++) {
        const s = line.wrapS(i * step);
        const turn = (i / n) * 2 * Math.PI;
        const offset = base + wheel + sway * Math.sin(turn * wave + phase) + 0.05 * Math.sin(turn * 23 + phase);
        const strength = (dark ? 0.34 : 0.26) * smoothstep(-0.2, 0.7, Math.sin(turn * 9 + phase * 3));
        for (const side of [-0.018, 0.018]) {
          const p = line.offsetPoint(s, offset + side);
          position.push(p.x, ground(p, s) + 0.007, -p.y);
          color.push(...(dark ? [0.1, 0.052, 0.024] : [0.62, 0.42, 0.24]), strength);
        }
        const k = position.length / 3 - 2;
        if (i < n) index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 4));
    g.setIndex(index);
    this.root.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })));
  }

  private boards(): void {
    const { center, land, room } = this.circuit;
    const height = this.heightAt;
    for (const line of this.terrain.boards) this.root.add(fence(line, height, { rise: 0.075, lean: 0, side: WOOD }));
    for (const line of this.terrain.walls) this.root.add(fence(line, height, { rise: 0.5, lean: 0.22, side: GREEN }));
    // Holzwangen halten die Rampen der Sprünge.
    for (const j of this.terrain.jumps) {
      const middle = center.project(j.at).s;
      for (const side of [1, -1] as const) {
        const line: Vec2[] = [];
        for (let d = -(j.flat / 2 + j.up); d <= j.flat / 2 + j.down; d += 0.1) {
          const s = middle + d;
          const i = center.indexAt(s);
          line.push(center.offsetPoint(s, side * ((side > 0 ? room.left : room.right)[i]! + 0.07)));
        }
        this.root.add(fence(line, (p) => land!.relief.laneHeight(center.project(p).s), { rise: 0.018, lean: 0, side: WOOD, depth: j.height + 0.12 }));
      }
    }
  }

  /** Steilwand: grüner Belag auf einem Holzgerüst, in der Fahrspur staubig; in der Mitte der Balken mit Kappe */
  private bank(bank: Bank): void {
    const { relief } = this;
    const length = Math.hypot(bank.to.x - bank.from.x, bank.to.y - bank.from.y);
    const surface = (along: number, out: number, lift = 0.005) => {
      const p = relief.bankPoint(bank, along, out);
      return toScene(p, this.heightAt(p) + lift);
    };
    const [wide, up] = [70, 30];
    const rnd = random(29);
    const position: number[] = [];
    const color: number[] = [];
    const index: number[] = [];
    const dust = new THREE.Color(0xa88a66);
    for (let i = 0; i <= wide; i++) for (let k = 0; k <= up; k++) {
      const [a, o] = [(length * i) / wide, -0.25 + ((bank.depth + 0.25) * k) / up];
      const p = surface(a, o);
      // Spur der Autos: ein Bogen um den Balken
      const track = Math.abs(Math.hypot((a - length / 2) / 1.55, o / 1.05) - 1);
      const c = GREEN.clone().lerp(dust, Math.max(0.85 * (1 - smoothstep(-0.1, 0.4, o)), 0.4 * (1 - smoothstep(0, 0.5, track))) + rnd() * 0.07);
      position.push(p.x, p.y, p.z);
      color.push(c.r, c.g, c.b);
      const n = i * (up + 1) + k;
      if (i < wide && k < up) index.push(n, n + up + 1, n + 1, n + 1, n + up + 1, n + up + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }));
    m.castShadow = m.receiveShadow = true;
    this.root.add(m);

    this.root.add(fence(relief.bankRim(bank), this.heightAt, { rise: 0.06, lean: 0, side: WOOD, depth: 0.12 }));
    this.root.add(fence(relief.bankDivider(bank), this.heightAt, { rise: 0.07, lean: 0, side: WOOD }));
    // Gerüst: Pfosten, Streben und Latten an der Rückseite
    const timber = standard(0x4b3a2b, 0.9);
    const ground = (along: number, out: number) => {
      const p = relief.bankPoint(bank, along, out);
      return toScene(p, this.terrain.ground(p) - 0.05);
    };
    for (let i = 0; i <= 4; i++) {
      const a = (length * i) / 4;
      this.beam(ground(a, bank.depth), surface(a, bank.depth - 0.03, -0.03), 0.04, timber);
      this.beam(ground(a, bank.depth * 0.45), surface(a, bank.depth * 0.45, -0.05), 0.03, timber);
      this.beam(ground(a, 0.1), surface(a, bank.depth - 0.03, -0.05), 0.03, timber);
    }
    for (const part of [0.25, 0.5, 0.75]) {
      const [a, b] = [0, length].map((x) => ground(x, bank.depth).lerp(surface(x, bank.depth - 0.03, -0.03), part)) as [THREE.Vector3, THREE.Vector3];
      this.beam(a, b, 0.05, timber);
    }

    // Runde Kappe auf dem Ende des Balkens, blau und weiß geteilt
    const cap = new THREE.SphereGeometry(0.15, 24, 6, 0, 2 * Math.PI, 0, Math.PI / 2).toNonIndexed();
    const tint: number[] = [];
    const at = cap.getAttribute('position');
    for (let i = 0; i < at.count; i += 3) {
      const [x, z] = [0, 1, 2].reduce(([a, b], k) => [a! + at.getX(i + k), b! + at.getZ(i + k)], [0, 0]) as [number, number];
      const c = Math.floor(((Math.atan2(z, x) + Math.PI) / (2 * Math.PI)) * 8) % 2 ? BLUE : WHITE;
      for (let k = 0; k < 3; k++) tint.push(c.r, c.g, c.b);
    }
    cap.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
    const knob = new THREE.Mesh(cap, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
    const end = relief.bankDivider(bank).at(-1)!;
    const slope = Math.atan(bank.height / bank.depth);
    const outward = { x: (bank.to.y - bank.from.y) / length, y: -(bank.to.x - bank.from.x) / length };
    knob.position.copy(toScene(end, this.heightAt(end) + 0.03));
    knob.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-outward.x * Math.sin(slope), Math.cos(slope), outward.y * Math.sin(slope)));
    knob.scale.y = 0.6;
    knob.castShadow = knob.receiveShadow = true;
    this.root.add(knob);
  }

  /** Blau-weiße Kurvensteine am Innenrand der offenen Kurven */
  private kerbs(): void {
    const { center, room, corners } = this.circuit;
    const spots: { p: Vec2; heading: number; z: number; color: THREE.Color }[] = [];
    corners.forEach((c, n) => {
      if (![0, 1, 2, 4, 6, 8, 10].includes(n)) return;
      const track = center.project(this.circuit.line.at(c.sApex)).s;
      const inner = c.dir > 0 ? room.left : room.right;
      const reach = n === 0 || n === 10 ? 1.6 : 0.9;
      const at = (s: number) => center.offsetPoint(s, c.dir * (inner[center.indexAt(s)]! + 0.1));
      let last = at(track - reach);
      let i = 0;
      for (let s = track - reach; s < track + reach; s += 0.04) {
        const p = at(s);
        const [dx, dy] = [p.x - last.x, p.y - last.y];
        if (Math.hypot(dx, dy) < 0.26) continue;
        const { heading } = center.at(s);
        const middle = { x: last.x + dx / 2, y: last.y + dy / 2 };
        last = p;
        // In engen Kehren läuft die versetzte Linie rückwärts, dort passt kein Stein hin.
        if (dx * Math.cos(heading) + dy * Math.sin(heading) < 0.1) continue;
        spots.push({ p: middle, heading: Math.atan2(dy, dx), z: this.heightAt(middle), color: i++ % 2 ? BLUE : WHITE });
      }
    });
    // Halbrund, damit ein Rad darüberrollen kann
    const shape = new THREE.CylinderGeometry(0.075, 0.075, 0.24, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);
    const mesh = new THREE.InstancedMesh(shape, new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }), spots.length);
    spots.forEach(({ p, heading, z, color }, i) => {
      mesh.setMatrixAt(i, new THREE.Matrix4().compose(toScene(p, z - 0.012), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading), new THREE.Vector3(1, 0.75, 1)));
      mesh.setColorAt(i, color);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    this.root.add(mesh);
  }

  /** Bogenbrücke: dunkler Gitterbelag zwischen zwei gebogenen Wangen */
  private bridge(): void {
    const { relief } = this;
    const { width } = this.terrain.bridge!;
    const n = 26;
    const strip = (from: (t: number) => THREE.Vector3, to: (t: number) => THREE.Vector3, material: THREE.Material, uvScale = 1) => {
      const position: number[] = [];
      const uv: number[] = [];
      const index: number[] = [];
      for (let i = 0; i <= n; i++) {
        for (const [k, p] of [from(i / n), to(i / n)].entries()) {
          position.push(p.x, p.y, p.z);
          uv.push((i / n) * uvScale, k);
        }
        if (i < n) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, material);
      m.castShadow = m.receiveShadow = true;
      this.root.add(m);
    };
    const at = (side: number, lift: number) => (u: number) => {
      const p = relief.deckPoint(u, side);
      return toScene(p, p.z + lift);
    };
    const deck = new THREE.MeshStandardMaterial({ map: grating(), alphaTest: 0.5, roughness: 0.7, side: THREE.DoubleSide });
    strip(at(width / 2, 0), at(-width / 2, 0), deck, 2);
    const beam = new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.65, side: THREE.DoubleSide });
    for (const side of [1, -1]) {
      const [a, b] = [side * (width / 2 + 0.005), side * (width / 2 + 0.045)];
      strip(at(a, -0.09), at(a, 0.085), beam);
      strip(at(b, -0.09), at(b, 0.085), beam);
      strip(at(a, 0.085), at(b, 0.085), beam);
      strip(at(a, -0.09), at(b, -0.09), beam);
    }
    // Querträger und Auflager
    for (let i = 1; i < 8; i++) this.beam(at(width / 2, -0.03)(i / 8), at(-width / 2, -0.03)(i / 8), 0.018, beam);
    for (const u of [0.03, 0.97]) for (const side of [1, -1]) {
      const top = at((side * width) / 2, -0.05)(u);
      this.beam(top, new THREE.Vector3(top.x, this.heightAt({ x: top.x, y: -top.z }) - 0.05, top.z), 0.03, beam);
    }
  }

  private beam(a: THREE.Vector3, b: THREE.Vector3, radius: number, material: THREE.Material): void {
    const length = a.distanceTo(b);
    if (length < 0.02) return;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 8), material);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    m.castShadow = m.receiveShadow = true;
    this.root.add(m);
  }

  /** Niedriger Bügel der Zeitnahme über Start und Ziel */
  private gate(): void {
    const { center, room } = this.circuit;
    const s = 0.2;
    const [a, b] = [center.offsetPoint(s, room.left[0]! + 0.12), center.offsetPoint(s, -room.right[0]! - 0.12)];
    const base = this.relief.laneHeight(s);
    const height = 0.62;
    const posts = standard(0x8fc3dd, 0.5);
    for (const p of [a, b]) this.beam(toScene(p, base - 0.1), toScene(p, base + height), 0.028, posts);
    const g = new THREE.Group();
    const width = Math.hypot(a.x - b.x, a.y - b.y) + 0.12;
    const face = new THREE.MeshStandardMaterial({ map: labelTexture(`${t.signs.start}  ${t.signs.finish}`, '#f4f3ee', '#1b1e22', 1024, 64), roughness: 0.6 });
    const white = standard(0xf4f3ee, 0.6);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(width, 0.13, 0.05), [white, white, white, white, face, face]);
    bar.castShadow = true;
    g.add(bar);
    g.position.copy(toScene({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, base + height));
    const turn = Math.atan2(b.y - a.y, b.x - a.x);
    // Die Schrift soll vom Fahrerstand aus richtig herum stehen.
    g.rotation.y = Math.cos(turn) < 0 ? turn + Math.PI : turn;
    this.root.add(g);
  }

  // ---------- Stand und Umgebung ----------

  private box(w: number, h: number, d: number, x: number, y: number, base: number, material: THREE.Material | THREE.Material[]): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.copy(toScene({ x, y }, base + h / 2));
    m.castShadow = m.receiveShadow = true;
    this.root.add(m);
    return m;
  }

  /** Überdachte Holzterrasse; die Brüstung am unteren Bildrand verankert den eigenen Standpunkt. */
  private stand(): void {
    const { stand } = this.circuit.track;
    const wood = new THREE.MeshStandardMaterial({ map: planks(), roughness: 0.9 });
    const upright = new THREE.MeshStandardMaterial({ map: boarding(), roughness: 0.9 });
    const dark = standard(0x4a3a2c, 0.85);
    const [width, front, back] = [9.4, 0.85, -2.6];
    const middle = (front + back) / 2;
    this.box(width, 0.12, front - back, stand.x, middle, HUT.floor - 0.12, wood);
    const rail = stand.height - 0.78;
    this.box(width, rail - HUT.floor + 0.5, 0.05, stand.x, front, HUT.floor - 0.5, upright);
    this.box(width + 0.1, 0.05, 0.16, stand.x, front, rail, dark);
    for (const side of [-1, 1]) this.box(0.05, rail - HUT.floor + 0.3, front - back, stand.x + (side * width) / 2, middle, HUT.floor - 0.3, upright);
    // Trockenmauer unter der Terrasse
    const rnd = random(33);
    for (let x = -width / 2; x < width / 2; x += 0.42) for (let k = 0; k < 3; k++) {
      const p = { x: stand.x + x + rnd() * 0.2, y: front + 0.12 + k * 0.2 };
      const r = 0.17 + rnd() * 0.1;
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), standard(new THREE.Color().setHSL(0.08, 0.08, 0.36 + rnd() * 0.16).getHex(), 0.95));
      stone.position.copy(toScene(p, this.heightAt(p) + r * 0.25));
      stone.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      stone.scale.y = 0.75;
      stone.castShadow = stone.receiveShadow = true;
      this.root.add(stone);
    }
    // Dach auf Pfosten; vorn keine Pfosten im Blickfeld
    const eaves = HUT.floor + 2.55;
    for (const x of [-width / 2 + 0.1, width / 2 - 0.1]) for (const y of [front - 0.1, back + 0.1]) this.box(0.13, eaves - HUT.floor, 0.13, stand.x + x, y, HUT.floor, dark);
    this.roof(stand.x, middle, width + 0.7, front - back + 1, eaves, 0.75);
    this.root.add(...[[-2.6, -1.2], [2.4, -1.4], [3.4, -1.1]].map(([x, y], i) => raise(foldingChair({ x: x!, y: y! }, -Math.PI / 2, [0x2c5f8a, 0x7a1f1c, 0x23364f][i]!), HUT.floor)));
  }

  /** Satteldach mit dunklen Ziegeln, First entlang x */
  private roof(x: number, y: number, width: number, depth: number, eaves: number, rise: number): void {
    const map = tiles();
    const run = depth / 2;
    const length = Math.hypot(run, rise);
    const tiled = new THREE.MeshStandardMaterial({ map, roughness: 0.75 });
    for (const side of [1, -1]) {
      const g = new THREE.BoxGeometry(width, 0.07, length + 0.1);
      const uv = g.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * width) / 2, (uv.getY(i) * length) / 2);
      const m = new THREE.Mesh(g, tiled);
      m.position.copy(toScene({ x, y: y + (side * run) / 2 }, eaves + rise / 2));
      m.rotation.x = side * -Math.atan2(rise, run);
      m.castShadow = m.receiveShadow = true;
      this.root.add(m);
    }
  }

  private hut(): void {
    const { floor, x, y, width, depth } = HUT;
    const wall = new THREE.MeshStandardMaterial({ map: boarding(), roughness: 0.9, color: 0xe0b988 });
    const base = Math.min(...[-1, 1].map((s) => this.heightAt({ x: x + (s * width) / 2, y: y + depth / 2 }))) - 0.2;
    this.box(width, floor + 2.4 - base, depth, x, y, base, wall);
    this.roof(x, y, width + 0.8, depth + 0.9, floor + 2.35, 1.05);
    // Giebel
    for (const side of [-1, 1]) {
      const gable = new THREE.Shape();
      gable.moveTo(-depth / 2, 0).lineTo(depth / 2, 0).lineTo(0, 0.98);
      const m = new THREE.Mesh(new THREE.ShapeGeometry(gable).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9a7650, roughness: 0.9, side: THREE.DoubleSide }));
      m.position.copy(toScene({ x: x + (side * width) / 2, y }, floor + 2.4));
      this.root.add(m);
    }
    const [frame, glass] = [standard(0xf2f0e8, 0.6), new THREE.MeshPhysicalMaterial({ color: 0x24303a, roughness: 0.06, clearcoat: 1 })];
    for (const dx of [-0.9, 0.95]) {
      this.box(1.1, 0.95, 0.06, x + dx, y + depth / 2 + 0.02, floor + 0.85, frame);
      for (const k of [-0.26, 0.26]) this.box(0.45, 0.8, 0.03, x + dx + k, y + depth / 2 + 0.05, floor + 0.925, glass);
    }
  }

  private surroundings(): void {
    const { minX, maxX, minY, maxY } = this.bounds;
    const middle = (minX + maxX) / 2;
    // Steinstufen vom Stand zur Strecke
    const stone = standard(0x9b9284, 0.95);
    for (let i = 0; i < 9; i++) {
      const p = { x: -4.1 - i * 0.05, y: 1.15 + i * 0.32 };
      this.box(1.25, 0.16, 0.36, p.x, p.y, this.heightAt(p) - 0.09, stone);
    }
    // Schotterplatz mit Autos, daneben zwei Hütten mit grünem Dach
    const lot = { x: -21, y: -5.5 };
    const level = this.heightAt(lot);
    this.root.add(slab(15, 9, lot, level + 0.012, gravel()));
    this.root.add(...([[-17, 0x8fa3b0, 'sedan'], [-20.2, 0xf0efe9, 'hatch'], [-23.6, 0x39424c, 'estate']] as const).map(([x, color, kind], i) => raise(parkedCar({ x, y: -5.4 }, Math.PI / 2 + 0.04 * i, color, kind, ['RC 110', 'RC 24', 'RC 8'][i]!), level)));
    this.root.add(raise(parkingSign({ x: -13.2, y: -1.6 }, 0), this.heightAt({ x: -13.2, y: -1.6 })));
    const boards = new THREE.MeshStandardMaterial({ map: boarding(), roughness: 0.9, color: 0xc98f58 });
    for (const x of [-20.6, -24]) {
      const p = { x, y: 1.2 };
      const base = this.heightAt(p) - 0.15;
      this.box(2.6, 2.1, 2.2, p.x, p.y, base, boards);
      this.box(0.9, 1.7, 0.05, p.x, p.y + 1.12, base + 0.15, standard(0x7b5534, 0.9));
      for (const side of [1, -1]) {
        const top = this.box(3, 0.06, 1.42, p.x, p.y + side * 0.66, base + 2.3, standard(0x3f6d58, 0.7));
        top.rotation.x = side * -0.36;
      }
    }
    // Feldweg auf der anderen Seite, zwei Spuren
    const road = Path.fromWaypoints([{ x: minX - 45, y: maxY + 9 }, { x: middle, y: maxY + 4.2, r: 60 }, { x: maxX + 45, y: maxY + 7 }], false);
    for (const side of [0.72, -0.72]) this.root.add(softStripe(road, 0.42, (s) => 0.82 + 0.12 * Math.sin(s * 0.9), 0.012, side, [0.33, 0.255, 0.165]));
    // Banden mit Sprüchen am Außenrand, vom Stand aus lesbar
    const slogans: [number, number, string, string, string][] = [
      [minX + 4, maxY + 1.9, t.signs.order, '#f4f3ee', '#5a3f2a'],
      [middle - 1.2, maxY + 1.4, t.signs.calm, '#2e6b46', '#ffffff'],
      [middle + 4.6, maxY + 1.5, t.signs.battery, '#f4f3ee', '#1f5fae'],
      [maxX - 1.6, maxY + 0.4, t.signs.tyres, '#5a3f2a', '#f4f3ee'],
    ];
    for (const [x, y, ...sign] of slogans) this.root.add(banner({ x, y }, 3, ...sign));
    this.root.add(flag({ x: maxX + 2.2, y: maxY - 1 }, 3.2, '#1f5fae', t.signs.start), flag({ x: minX - 2.6, y: maxY - 0.5 }, 3.2, '#2e7d4f', '1:10'));
    this.root.add(meshFence({ x: maxX + 4.6, y: minY - 1 }, { x: maxX + 4.6, y: maxY + 1 }, 1.1));
    this.root.add(raise(litterBin({ x: 5.6, y: 1.4 }), this.heightAt({ x: 5.6, y: 1.4 })));
  }

  private plants(): void {
    const { minX, maxX, minY, maxY } = this.bounds;
    const h = this.heightAt;
    const kinds = ['linden', 'maple', 'linden', 'poplar'] as const;
    const spot = (x: number, y: number, height: number, i: number) => ({ x, y, height, kind: kinds[i % 4]!, base: h({ x, y }) });
    this.root.add(trees([
      spot(minX - 4.4, maxY - 1, 6.4, 0),
      ...Array.from({ length: 11 }, (_, i) => spot(minX - 14 + i * 5.2, maxY + 11 + (i % 3) * 2.2, 5.5 + (i % 4) * 1.1, i)),
      ...Array.from({ length: 13 }, (_, i) => spot(minX - 36 + i * 8.2, maxY + 26 + (i % 3) * 4, 9 + (i % 4) * 1.3, i * 3 + 1)),
      ...Array.from({ length: 9 }, (_, i) => spot(minX - 13 - (i % 3) * 2.6, minY + 2 + i * 2.7, 7 + (i % 4), i + 1)),
      ...Array.from({ length: 8 }, (_, i) => spot(maxX + 10 + (i % 3) * 3, minY - 3 + i * 3.4, 6 + (i % 3) * 1.4, i)),
      ...Array.from({ length: 8 }, (_, i) => spot(minX - 12 + i * 6.6, -14 - (i % 3) * 3, 8.5 + (i % 4), i + 2)),
    ]));
    this.root.add(bushes([
      ...Array.from({ length: 14 }, (_, i) => ({ x: minX - 5 + i * 2.6, y: maxY + 7.6 + (i % 3) * 0.7, size: 0.9 + (i % 4) * 0.3 })),
      ...Array.from({ length: 6 }, (_, i) => ({ x: minX - 7.5 - (i % 2), y: minY + 2 + i * 2.2, size: 1 + (i % 3) * 0.3 })),
    ]));
    // Im Lehm, unter der Brücke und auf Stufen und Schotter wächst nichts.
    const growth = (p: Vec2) => {
      if (this.relief.deckHeight(p.x, p.y) !== null || (p.x > -5.4 && p.x < -3 && p.y < 4 && p.y > 0.9)) return 0;
      return smoothstep(0.12, 0.5, this.relief.edgeAt(p));
    };
    const area = { minX: minX - 4.5, maxX: maxX + 4.5, minY: 1.5, maxY: maxY + 3 };
    this.root.add(lawn(88000, area, growth, 71, h));
    this.root.add(lawn(14000, { minX: minX - 6, maxX: maxX + 6, minY: maxY + 6, maxY: maxY + 11 }, () => 1, 72));
    this.root.add(specks('daisies', 700, area, (p) => growth(p) === 1, h), specks('dandelions', 420, area, (p) => growth(p) === 1, h));
    this.root.add(horizon({ x: (minX + maxX) / 2, y: (minY + maxY) / 2 }));
  }
}

function raise<T extends THREE.Object3D>(o: T, base: number): T {
  o.position.y += base;
  return o;
}

interface FenceStyle {
  /** Oberkante über dem Boden, m */
  rise: number;
  /** So weit neigt sich die Oberkante nach rechts, m */
  lean: number;
  side: THREE.Color;
  /** So tief reicht es unter die Bodenhöhe */
  depth?: number;
}

const fenceMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
fenceMaterial.userData.shared = true;

/** Stehendes Brett entlang eines Linienzugs, folgt dem Boden und hat eine weiße Oberkante. */
function fence(line: Vec2[], ground: (p: Vec2) => number, o: FenceStyle): THREE.Mesh {
  const HALF = 0.018;
  const points: (Vec2 & { nx: number; ny: number })[] = [];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const [nx, ny] = [-(b.y - a.y) / length, (b.x - a.x) / length];
    const n = Math.max(1, Math.round(length / 0.1));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) points.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n, nx, ny });
  }
  const position: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const quad = (at: (i: number) => [THREE.Vector3, THREE.Vector3], c: THREE.Color) => {
    points.forEach((_, i) => {
      const base = position.length / 3;
      for (const p of at(i)) {
        position.push(p.x, p.y, p.z);
        color.push(c.r, c.g, c.b);
      }
      if (i < points.length - 1) index.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    });
  };
  const top = points.map((p) => Math.max(...[-0.08, 0, 0.08].map((d) => ground({ x: p.x + p.nx * d, y: p.y + p.ny * d }))) + o.rise);
  const corner = (i: number, side: number, upper: number) => {
    const p = points[i]!;
    const out = side * HALF - o.lean * upper;
    const low = top[i]! - o.rise - (o.depth ?? 0.14);
    return toScene({ x: p.x + p.nx * out, y: p.y + p.ny * out }, low + (top[i]! - low) * upper);
  };
  for (const side of [1, -1]) quad((i) => [corner(i, side, 0), corner(i, side, 1)], o.side);
  quad((i) => [corner(i, 1.5, 1.001), corner(i, -1.5, 1.001)], WHITE);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, fenceMaterial);
  m.castShadow = m.receiveShadow = true;
  return m;
}

function shared(make: () => THREE.CanvasTexture): () => THREE.CanvasTexture {
  let value: THREE.CanvasTexture | undefined;
  return () => {
    value ??= make();
    value.userData.shared = true;
    return value;
  };
}

/** Senkrechte Bretter mit Fugen */
const boarding = shared(() => {
  const rnd = random(51);
  const [c, g] = canvas(1024, 256);
  for (let i = 0; i < 32; i++) {
    g.fillStyle = `hsl(${28 + rnd() * 6},${26 + rnd() * 12}%,${40 + rnd() * 13}%)`;
    g.fillRect(i * 32, 0, 32, 256);
    for (let k = 0; k < 9; k++) {
      g.fillStyle = `rgba(${rnd() > 0.5 ? '35,20,8' : '230,200,160'},${0.05 + rnd() * 0.12})`;
      g.fillRect(i * 32 + rnd() * 30, 0, 1 + rnd() * 1.6, 256);
    }
    g.fillStyle = 'rgba(15,9,4,.8)';
    g.fillRect(i * 32, 0, 2, 256);
  }
  return colorTexture(c);
});

/** Dunkle Dachziegel in Reihen; eine Kachel deckt 2 m ab */
const tiles = shared(() => {
  const rnd = random(52);
  const [c, g] = canvas(512);
  for (let row = 0; row < 8; row++) for (let i = 0; i < 10; i++) {
    g.fillStyle = `hsl(${14 + rnd() * 10},${8 + rnd() * 8}%,${17 + rnd() * 8}%)`;
    g.fillRect(i * 51.2, row * 64, 51.2, 64);
    g.fillStyle = 'rgba(255,240,225,.1)';
    g.fillRect(i * 51.2 + 14, row * 64, 12, 58);
    g.fillStyle = 'rgba(0,0,0,.55)';
    g.fillRect(i * 51.2, row * 64, 3, 64);
    g.fillRect(i * 51.2, row * 64 + 57, 51.2, 7);
  }
  return colorTexture(c, true);
});

/** Gitterbelag der Brücke mit durchsichtigen Lücken */
const grating = shared(() => {
  const [c, g] = canvas(512);
  g.strokeStyle = '#2f2c29';
  g.lineWidth = 21;
  for (let i = 0; i <= 16; i++) {
    g.beginPath();
    g.moveTo(i * 32, 0);
    g.lineTo(i * 32, 512);
    g.stroke();
  }
  g.lineWidth = 9;
  for (let i = 0; i <= 12; i++) {
    g.beginPath();
    g.moveTo(0, i * 42.7);
    g.lineTo(512, i * 42.7);
    g.stroke();
  }
  return colorTexture(c, true);
});
