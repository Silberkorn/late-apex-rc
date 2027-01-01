import * as THREE from 'three';
import type { Vec2 } from '../core/math';
import type { Path } from '../core/path';
import type { HelpLevel } from '../core/storage';
import { t } from '../i18n';
import { trackBounds, type Circuit } from '../session/raceSession';
import { drivingAids, rubber, startLine } from './aids';
import { grass, lotAsphalt, ribbon, roadPaint, slab, softStripe, toScene, trackAsphalt } from './ground';
import { bushes, horizon, lawn, specks, trees } from './nature';
import { banner, carOnStand, clubBoard, cornerDots, drainPipe, fenceBanner, flag, floodlight, foldingChair, litterBin, meshFence, pitTent, timingBridge } from './scenery';
import { planks, type ClubStyle } from './textures';

/** Clubstrecke mit Fahrerstand. Hilfen auf der Fahrbahn je nach Stufe. */
export class TrackWorld {
  readonly root = new THREE.Group();
  readonly shadows: { center: Vec2; half: number };

  constructor(private readonly circuit: Circuit, help: HelpLevel) {
    const { center, track } = circuit;
    const b = trackBounds(center);
    const mid = { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
    this.shadows = { center: { x: mid.x, y: mid.y + 2 }, half: 27 };
    this.root.add(slab(360, 360, mid, -0.03, grass()));
    const half = track.width / 2;
    this.root.add(ribbon(center, half, -half, trackAsphalt(), { height: 0 }));
    // Sandiger Übergang zwischen Fahrbahn und Wiese
    for (const side of [1, -1]) this.root.add(softStripe(center, 0.34, (s) => 0.62 + 0.25 * Math.sin(s * 1.3 + side) * Math.sin(s * 0.47), -0.018, side * (half + 0.1), [0.17, 0.125, 0.075]));
    this.root.add(rubber(circuit));
    for (const side of [1, -1]) this.root.add(ribbon(center, side * half, side * (half - 0.07), roadPaint(0xf2f1ea), { height: 0.004 }));
    this.addKerbs();
    this.root.add(startLine(circuit));
    this.addFence(b);
    this.addStand();
    this.root.add(drivingAids(circuit, help));
  }

  private addKerbs(): void {
    const { center, track } = this.circuit;
    const red = new THREE.Color(0xd8322a);
    const white = new THREE.Color(0xf4f3ee);
    const color = (s: number) => (Math.floor(s / 0.4) % 2 ? red : white);
    for (const c of center.corners()) {
      const inner = (c.dir * track.width) / 2;
      this.root.add(kerb(center, inner, c.dir, c.sEntry - 0.4, c.sExit + 0.4, color));
      this.root.add(kerb(center, -inner, -c.dir, c.sExit - 0.6, c.sExit + 2.2, color));
      const middle = (c.sEntry + c.sExit) / 2;
      this.root.add(cornerDots(center, inner + c.dir * 0.36, middle - 0.8, middle + 0.8));
    }
  }

  private addFence(b: { minX: number; maxX: number; minY: number; maxY: number }): void {
    const material = new THREE.MeshStandardMaterial({ color: 0xe8e6dd, roughness: 0.9 });
    const bar = (w: number, d: number, x: number, y: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, d), material);
      m.position.copy(toScene({ x, y }, 0.09));
      m.castShadow = true;
      this.root.add(m);
    };
    const w = b.maxX - b.minX;
    const d = b.maxY - b.minY;
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    bar(w + 0.6, 0.12, cx, b.maxY + 0.3);
    bar(w + 0.6, 0.12, cx, b.minY - 0.3);
    bar(0.12, d + 0.6, b.minX - 0.3, cy);
    bar(0.12, d + 0.6, b.maxX + 0.3, cy);
    for (let x = b.minX; x <= b.maxX; x += 2.5) bar(0.09, 0.2, x, b.maxY + 0.3);
    const { center, track } = this.circuit;
    this.addPits(cx, b.maxY);
    const back = b.maxY + 10.5;
    this.root.add(meshFence({ x: b.minX - 8, y: back }, { x: b.maxX + 8, y: back }, 1.5));
    this.root.add(meshFence({ x: b.minX - 8, y: b.minY - 2 }, { x: b.minX - 8, y: back }, 1.5), meshFence({ x: b.maxX + 8, y: b.minY - 2 }, { x: b.maxX + 8, y: back }, 1.5));
    // Zwischen den Zelten, damit man sie vom Fahrerstand sieht, und an beiden Seitenzäunen
    const styles = ['white', 'orange', 'dark'] as const;
    for (let i = 0; i < 6; i++) this.root.add(fenceBanner({ x: cx - 17 + i * 6.8, y: back }, 0, 4.2, styles[i % 3]!));
    for (let i = 0; i < 3; i++) {
      const y = b.minY + (d * (i + 0.5)) / 3;
      this.root.add(fenceBanner({ x: b.minX - 8, y }, Math.PI / 2, 4.6, styles[(i + 1) % 3]!), fenceBanner({ x: b.maxX + 8, y }, -Math.PI / 2, 4.6, styles[i % 3]!));
    }
    const kinds = ['linden', 'maple', 'fir', 'poplar'] as const;
    this.root.add(
      trees([
        ...Array.from({ length: 13 }, (_, i) => ({ x: b.minX - 8 + i * 4.9, y: back + 2.5 + (i % 3) * 1.8, height: 5.4 + (i % 4) * 0.9, kind: kinds[(i * 5) % 4]! })),
        ...Array.from({ length: 22 }, (_, i) => ({ x: b.minX - 40 + i * 5.9, y: back + 22 + (i % 3) * 4, height: 9 + (i % 4) * 1.2, kind: kinds[(i * 3 + 1) % 4]! })),
        ...Array.from({ length: 6 }, (_, i) => ({ x: b.minX - 11 - (i % 2) * 2, y: b.minY + i * 5, height: 5.4 + (i % 3), kind: kinds[i % 3]! })),
        ...Array.from({ length: 6 }, (_, i) => ({ x: b.maxX + 11 + (i % 2) * 2, y: b.minY + i * 5, height: 5.4 + ((i + 1) % 3), kind: kinds[(i + 1) % 3]! })),
      ]),
    );
    this.root.add(bushes(Array.from({ length: 16 }, (_, i) => ({ x: b.minX - 6 + i * 3.7, y: back + 0.9 + (i % 2) * 0.5, size: 0.8 + (i % 4) * 0.2 }))));
    // Am dichtesten neben der Fahrbahn, dort schaut man hin.
    const edge = track.width / 2;
    const away = (p: Vec2) => Math.abs(center.project(p).offset) - edge;
    const kerbs = this.circuit.corners.map((c) => [c.sEntry - 0.6, c.sExit + 2.4] as const);
    const growth = (p: Vec2) => {
      const { s, offset } = center.project(p);
      const beside = Math.abs(offset) - edge;
      const d = kerbs.some(([from, to]) => s > from && s < to) ? beside - 0.3 : beside;
      return d < 0.1 ? 0 : d < 0.45 ? (d - 0.1) * 2.6 : 1;
    };
    this.root.add(lawn(150000, { minX: b.minX - 0.2, maxX: b.maxX + 0.2, minY: b.minY - 0.2, maxY: b.maxY + 0.2 }, growth));
    this.root.add(lawn(26000, { minX: b.minX - 7, maxX: b.maxX + 7, minY: b.maxY + 0.5, maxY: back }, (p) => (p.y > b.maxY + 1.5 && p.y < b.maxY + 7.1 && Math.abs(p.x - cx) < 17.5 ? 0 : 1), 72));
    this.root.add(lawn(16000, { minX: b.minX - 7, maxX: b.maxX + 7, minY: b.minY - 4, maxY: b.minY - 0.4 }, () => 1, 73));
    const meadow = (p: Vec2) => away(p) > 0.5;
    this.root.add(specks('daisies', 900, b, meadow), specks('dandelions', 260, b, meadow));
    this.root.add(horizon({ x: cx, y: cy }));
    this.root.add(timingBridge(center, track.width / 2 + 0.35));
    // Rohre am Kurvenausgang außen, hinter dem Randstein
    for (const c of center.corners()) {
      const outside = -c.dir * (track.width / 2 + 0.75);
      this.root.add(drainPipe(center, outside, c.sExit - 1.2, Math.min(c.sExit + 2.4, center.length)));
    }
  }

  /** Fahrerlager hinter der Strecke: Zelte, Tische mit Autos, Stühle, Banden, Fahnen, Flutlicht */
  private addPits(cx: number, back: number): void {
    this.root.add(slab(35, 5.6, { x: cx, y: back + 4.3 }, -0.012, lotAsphalt()));
    const tents = [0x1f5fae, 0xc9302a, 0xe9e7df, 0x2e7d4f, 0xe0a21a];
    tents.forEach((color, i) => {
      const x = cx - 13.6 + i * 6.8;
      const y = back + 4.6;
      this.root.add(pitTent({ x, y }, color));
      // Schraubertisch steht 0,5 m vor der Zeltmitte, Platte auf 0,785 m.
      this.root.add(carOnStand({ x: x + 0.32, y: y - 0.5 }, 0.785, 0.5 + i, tents[(i + 2) % 5]!));
      this.root.add(foldingChair({ x: x - 0.5, y: y + 0.45 }, -Math.PI / 2 + 0.3, 0x23364f), foldingChair({ x: x + 0.7, y: y + 0.5 }, -Math.PI / 2 - 0.35, 0x7a1f1c));
    });
    this.root.add(litterBin({ x: cx - 10.2, y: back + 2.6 }), litterBin({ x: cx + 10.4, y: back + 2.6 }));
    // Vereinsbanden im Wechsel mit Sprüchen
    const slogans: ([string, string, string] | ClubStyle)[] = [
      'orange',
      [t.signs.order, '#c9302a', '#ffffff'],
      'white',
      [t.signs.battery, '#e0a21a', '#15181c'],
      [t.signs.calm, '#2e7d4f', '#ffffff'],
      [t.signs.tyres, '#1b1e22', '#f0ede2'],
      'orange',
    ];
    slogans.forEach((s, i) => {
      const p = { x: cx - 18 + i * 6, y: back + 0.62 };
      this.root.add(typeof s === 'string' ? clubBoard(p, 3.4, s) : banner(p, 3.4, ...s));
    });
    [['#1f5fae', t.signs.start], ['#e8641b', 'RC'], ['#e0a21a', t.signs.finish], ['#2e7d4f', '1:10']].forEach(([color, label], i) =>
      this.root.add(flag({ x: cx - 16.8 + i * 11.2, y: back + 1.4 }, 3.4, color!, label!)));
    for (const x of [cx - 20.5, cx + 20.5]) this.root.add(floodlight({ x, y: back + 1.6 }, 6.2, Math.PI / 2 + Math.sign(cx - x) * -0.5 + Math.PI));
  }

  /** Geländer des Fahrerstands am unteren Bildrand: verankert den eigenen Standpunkt. */
  private addStand(): void {
    const { stand } = this.circuit.track;
    const wood = new THREE.MeshStandardMaterial({ map: planks(), roughness: 0.9 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x2f5f9e, roughness: 0.38, metalness: 0.25 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(9, 0.12, 1.6), wood);
    floor.position.copy(toScene(stand, stand.height - 1.65));
    this.root.add(floor);
    // Handlauf und Kniestange aus Rohr
    for (const [below, radius] of [[0.75, 0.026], [1.2, 0.017]] as const) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 9, 16), steel);
      rail.rotation.z = Math.PI / 2;
      rail.position.copy(toScene({ x: stand.x, y: stand.y + 0.8 }, stand.height - below));
      rail.castShadow = true;
      this.root.add(rail);
    }
    for (let x = -4.5; x <= 4.5; x += 1.5) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, stand.height - 0.75, 14), steel);
      post.position.copy(toScene({ x: stand.x + x, y: stand.y + 0.8 }, (stand.height - 0.75) / 2));
      this.root.add(post);
    }
  }
}

/** Deckend: abgenutzte Markierungsfarbe ließe auf der Erde Braun durchscheinen. */
const kerbPaint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide });
kerbPaint.userData.shared = true;

/** Randstein: steigt nach außen an und ist quer gerippt */
function kerb(path: Path, edge: number, outward: number, from: number, to: number, color: (s: number) => THREE.Color): THREE.Mesh {
  const mesh = ribbon(path, edge, edge + outward * 0.28, kerbPaint, { height: 0.005, from, to, color, step: 0.05 });
  const p = mesh.geometry.getAttribute('position');
  // Reihenfolge je Teilstück: innen, außen, innen, außen
  for (let i = 0; i < p.count; i++) if (i % 2) p.setY(i, 0.013 + (Math.floor(i / 4) % 2 ? 0.005 : 0));
  mesh.geometry.computeVertexNormals();
  mesh.castShadow = true;
  return mesh;
}
