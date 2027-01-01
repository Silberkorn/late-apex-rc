import * as THREE from 'three';
import type { Vec2 } from '../core/math';
import { PIPE, ROOM } from '../courses/sportsHall';
import { t } from '../i18n';
import { toScene } from './ground';
import { bushes, trees, type TreeSpot } from './nature';
import type { Parts } from './sportsHallParts';
import { autumnBackdrop, materials, parkingLot } from './sportsHallTextures';
import { labelTexture, random } from './textures';

const { minX, maxX, minY, maxY, height } = ROOM;
const [W, D] = [maxX - minX, maxY - minY];
const [CX, CY] = [(minX + maxX) / 2, (minY + maxY) / 2];

const GREEN = 0x638f7a;
const PANEL = 0xbcb6a9;
const STEEL = 0xb3b7ba;
const BLUE = 0x3a78c4;
/** Grüner Streifen auf den Stirnwänden */
const STRIPE = { from: 2.95, to: 3.55 };
/** Lisene mit glatten Platten neben der Steilwand */
const PILASTER = { from: PIPE.to + 1.15, to: PIPE.to + 2.35 };
/** Kletterwand, ragt in die Halle */
const CLIMB = { from: PILASTER.to + 0.15, to: maxY - 0.7, base: 3.05, depth: 0.45 };
/** Das Gelände draußen liegt tiefer als der Hallenboden. */
const OUTSIDE = -2.2;

/** Fertiges Bild an einer Wand; `turn` wie in der Simulation, 0 = Blick nach +x */
function poster(map: THREE.Texture, width: number, tall: number, at: Vec2, middle: number, turn: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, tall).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ map, roughness: 0.7 }));
  m.position.copy(toScene(at, middle));
  m.rotation.y = turn;
  m.receiveShadow = true;
  return m;
}

/** Linke Stirnwand mit Leisten, Kletterwand und Holzplatten als Schutz */
export function leftWall(parts: Parts): THREE.Object3D[] {
  const { battens, plain, ply, steel, decal } = materials();
  const rnd = random(601);
  parts.box(battens, 0.1, height, D, { x: minX - 0.05, y: CY }, 0);
  parts.box(plain, 0.024, STRIPE.to - STRIPE.from, PILASTER.from - minY, { x: minX + 0.012, y: (minY + PILASTER.from) / 2 }, STRIPE.from, GREEN);
  // Lisene: glatte Platten mit schmalen Fugen, darin eine offene Klappe
  const third = (PILASTER.to - PILASTER.from) / 3;
  for (let i = 0; i < 3; i++) parts.box(plain, 0.06, height, third - 0.012, { x: minX + 0.03, y: PILASTER.from + third * (i + 0.5) }, 0, PANEL);
  parts.box(plain, 0.012, 0.62, 0.3, { x: minX + 0.062, y: PILASTER.from + third * 1.5 }, 2.25, 0x5b2a22);
  parts.box(plain, 0.014, 0.54, 0.22, { x: minX + 0.063, y: PILASTER.from + third * 1.5 }, 2.29, 0x1c1513);

  // Kletterwand
  const [long, middle] = [CLIMB.to - CLIMB.from, (CLIMB.from + CLIMB.to) / 2];
  parts.box(plain, CLIMB.depth, height - CLIMB.base - 0.2, long, { x: minX + CLIMB.depth / 2, y: middle }, CLIMB.base, 0xc9cbc6);
  parts.box(plain, CLIMB.depth + 0.004, 0.6, 0.012, { x: minX + CLIMB.depth / 2, y: CLIMB.from - 0.006 }, CLIMB.base, GREEN);
  parts.box(plain, CLIMB.depth + 0.004, height - CLIMB.base - 0.8, 0.012, { x: minX + CLIMB.depth / 2, y: CLIMB.from - 0.006 }, CLIMB.base + 0.6, 0xa29a8b);
  const face = minX + CLIMB.depth;
  const colors = [0x7a3a34, 0x2c463a, 0x8a6238, 0x2c3140, 0x6e3a30, 0x2c2f33, 0x9a7a42, 0x3f5866, 0x5c2c33, 0x25282c];
  for (let i = 0; i < 95; i++) {
    const r = 0.03 + rnd() * 0.045;
    const g = new THREE.SphereGeometry(1, 7, 5).scale(r * 0.8, r * (0.7 + rnd() * 0.6), r * (0.9 + rnd() * 0.6)).rotateX(rnd() * 3);
    const p = toScene({ x: face + r * 0.25, y: CLIMB.from + 0.2 + rnd() * (long - 0.4) }, CLIMB.base + 0.15 + rnd() * (height - CLIMB.base - 0.6));
    parts.add(plain, g.translate(p.x, p.y, p.z), colors[Math.floor(rnd() * colors.length)]!);
  }
  for (let y = CLIMB.from + 0.3; y < CLIMB.to; y += 0.55) for (let h = CLIMB.base + 0.3; h < height - 0.4; h += 0.5) parts.box(plain, 0.004, 0.016, 0.016, { x: face, y }, h, 0x55585a);
  // Aufgerollte helle Plane darunter
  parts.timber(plain, toScene({ x: minX + 0.26, y: CLIMB.from }, CLIMB.base - 0.24), toScene({ x: minX + 0.26, y: CLIMB.to }, CLIMB.base - 0.24), 0.3, 0.2, 0xd3d3d2);
  for (let y = CLIMB.from + 0.4; y < CLIMB.to; y += 1.1) parts.box(plain, 0.012, 0.42, 0.07, { x: minX + 0.42, y }, CLIMB.base - 0.32, 0xf0efec);

  // Durchhängende blaue Gurte
  for (const [from, to, h0, h1] of [[CLIMB.from + 0.25, CLIMB.from + 2.7, 1.72, 2.15], [CLIMB.from + 3.1, CLIMB.to - 0.35, 2.2, 2.35]] as const) {
    const points = Array.from({ length: 11 }, (_, i) => {
      const k = i / 10;
      return toScene({ x: minX + 0.025, y: from + (to - from) * k }, h0 + (h1 - h0) * k - 0.17 * 4 * k * (1 - k));
    });
    for (let i = 1; i < points.length; i++) parts.timber(plain, points[i - 1]!, points[i]!, 0.012, 0.06, i % 3 ? BLUE : 0x3a8fe0);
    for (const p of [points[0]!, points[10]!]) parts.rod(steel, p, p.clone().add(new THREE.Vector3(0, 0.05, 0.04)), 0.014, STEEL);
  }

  // Holzplatten schützen die Wand, oben mit schwarzem Klebeband befestigt.
  const browns = [0xb98f70, 0xd0b08c, 0xbb8d70, 0xd8bf9c, 0xc6a280, 0xd8c2a2, 0xb27f67, 0xd0a988, 0xc09a76];
  let at = PIPE.to + 0.05;
  for (let i = 0; at < maxY - 0.2; i++) {
    const width = Math.min(maxY - 0.1 - at, i === 2 ? 0.34 : 0.95 + rnd() * 0.4);
    const tall = 0.94 + rnd() * 0.05;
    const board = i === 2 ? 0xb27f67 : browns[(i * 4) % browns.length]!;
    parts.box(ply, 0.018, tall, width - 0.012, { x: minX + (i > 1 && at < PILASTER.to ? 0.075 : 0.02) + (i % 2) * 0.006, y: at + width / 2 }, 0, board);
    for (let k = 0; k < 3; k++) {
      const y = at + width * (0.12 + 0.38 * k + rnd() * 0.08);
      const tape = new THREE.BoxGeometry(0.008, 0.2 + rnd() * 0.08, 0.045).rotateX((rnd() - 0.5) * 1.1);
      const p = toScene({ x: minX + (at < PILASTER.to + 0.1 ? 0.09 : 0.034), y }, tall + 0.02);
      parts.add(plain, tape.translate(p.x, p.y, p.z), 0x171718);
    }
    at += width;
  }
  // Aushänge
  for (const [y, h] of [[PILASTER.to - 0.2, 1.35], [CLIMB.from + 2.1, 2.42]] as const) {
    parts.box(plain, 0.006, 0.3, 0.21, { x: minX + (y < PILASTER.to ? 0.064 : 0.03), y }, h, 0xeceeee);
    for (let k = 0; k < 6; k++) parts.box(decal, 0.002, 0.007, 0.15 - (k % 3) * 0.03, { x: minX + (y < PILASTER.to ? 0.068 : 0.034), y }, h + 0.06 + k * 0.032, 0xa5a9ac);
  }
  speaker(parts, { x: minX + 0.75, y: maxY - 0.75 });
  return [poster(labelTexture(t.signs.calm, '#2f6b50', '#ffffff', 1024, 160), 3.2, 0.5, { x: minX + 0.03, y: (PIPE.from + PIPE.to) / 2 }, 4.35, 0)];
}

/** Lautsprecher auf Stativ */
function speaker(parts: Parts, p: Vec2): void {
  const { plain, steel } = materials();
  parts.rod(steel, toScene(p, 0.25), toScene(p, 1.75), 0.018, 0x2a2b2e);
  for (let i = 0; i < 3; i++) {
    const a = 0.5 + (i * Math.PI * 2) / 3;
    parts.rod(steel, toScene(p, 0.55), toScene({ x: p.x + Math.cos(a) * 0.42, y: p.y + Math.sin(a) * 0.42 }, 0.015), 0.012, 0x2a2b2e);
  }
  parts.box(plain, 0.36, 0.62, 0.36, p, 1.72, 0x232427, -0.7);
  for (const [h, r] of [[1.94, 0.13], [2.2, 0.06]] as const) {
    const c = toScene({ x: p.x + Math.cos(-0.7) * 0.182, y: p.y + Math.sin(-0.7) * 0.182 }, h);
    parts.add(plain, new THREE.CylinderGeometry(r, r, 0.006, 20).rotateZ(Math.PI / 2).rotateY(-0.7).translate(c.x, c.y, c.z), 0x101113);
  }
}

/** Glasfront mit Stützen, Riegeln und Lamellen im unteren Teil */
export function glassFront(parts: Parts): void {
  const { steel, glass, frosted, plain } = materials();
  const lower = 2.4;
  const bays = Math.round(W / 3.75);
  const bay = W / bays;
  for (let i = 0; i <= bays; i++) {
    const x = minX + bay * i;
    // Doppel-T-Stütze innen, dazwischen ein schmaler Pfosten
    const inside = Math.min(maxX - 0.11, Math.max(minX + 0.11, x));
    parts.box(steel, 0.2, height, 0.02, { x: inside, y: maxY - 0.28 }, 0, 0xa9acb0);
    parts.box(steel, 0.2, height, 0.02, { x: inside, y: maxY - 0.02 }, 0, 0xa9acb0);
    parts.box(steel, 0.03, height, 0.25, { x: inside, y: maxY - 0.15 }, 0, 0x94979b);
    if (i < bays) parts.box(steel, 0.055, height, 0.1, { x: x + bay / 2, y: maxY }, 0, 0xc9d0cf);
  }
  for (const h of [0, lower, lower + 1.45, lower + 2.9, height - 0.1]) parts.box(steel, W, h === lower ? 0.12 : 0.08, 0.12, { x: CX, y: maxY + 0.02 }, h, 0xccd3d2);
  for (let h = 0.42; h < lower - 0.1; h += 0.285) parts.box(plain, W, 0.13, 0.03, { x: CX, y: maxY + 0.14 }, h, 0xf0f5f2);
  parts.box(glass, W, height, 0.01, { x: CX, y: maxY + 0.05 }, 0, 0xf2fbf8);
  parts.box(frosted, W, 0.26, 0.012, { x: CX, y: maxY - 0.03 }, 0.08, 0xbfe0d3);
}

/** Rechte Stirnwand mit Tor, blauen Matten und Sprüchen */
export function rightWall(parts: Parts): THREE.Object3D[] {
  const { battens, plain, smooth } = materials();
  parts.box(battens, 0.1, height, D, { x: maxX + 0.05, y: CY }, 0);
  // Graues Tor zum Geräteraum neben der Glasfront
  const gate = { from: maxY - 4.6, to: maxY - 1.9 };
  const leaves = 8;
  for (let i = 0; i < leaves; i++) parts.box(plain, 0.05, height, (gate.to - gate.from) / leaves - 0.02, { x: maxX - 0.025 - (i % 2) * 0.012, y: gate.from + ((gate.to - gate.from) * (i + 0.5)) / leaves }, 0, i % 2 ? 0x85878a : 0x7d7f83);
  const post = { from: CY - 1.4, to: CY - 0.3 };
  /** Mitte der beiden Mattenstapel, darüber hängen die Sprüche */
  const mats = [CY + 2.4, CY - 3.4] as const;
  parts.box(plain, 0.06, height, post.to - post.from, { x: maxX - 0.03, y: (post.from + post.to) / 2 }, 0, PANEL);
  for (const [a, b] of [[minY, post.from], [post.to, gate.from], [gate.to, maxY]] as const) parts.box(plain, 0.024, STRIPE.to - STRIPE.from, b - a, { x: maxX - 0.012, y: (a + b) / 2 }, STRIPE.from + 0.35, GREEN);
  // Weichbodenmatten lehnen hochkant an der Wand.
  for (const [y, wide] of [[mats[0], 3], [mats[1], 3.1]] as const) {
    for (const [layer, color] of [[0, 0x2f69ae], [1, BLUE]] as const) parts.box(smooth, 0.24, 1.75 - layer * 0.05, wide - layer * 0.08, { x: maxX - 0.18 - layer * 0.25, y: y + layer * 0.05 }, 0, color);
    for (const k of [-0.3, 0.3]) parts.box(plain, 0.006, 0.05, 0.22, { x: maxX - 0.557, y: y + k * wide }, 1.2, 0x174f91);
  }
  return [
    poster(labelTexture(t.signs.battery, '#e0a21a', '#15181c', 1024, 192), 2.4, 0.45, { x: maxX - 0.03, y: mats[0] }, 2.45, Math.PI),
    poster(labelTexture(t.signs.tyres, '#1b1e22', '#f0ede2', 1024, 192), 2.4, 0.45, { x: maxX - 0.03, y: mats[1] }, 2.45, Math.PI),
  ];
}

/** Decke mit Leimbindern und Leuchtbändern; nur von unten sichtbar, damit der Blick von oben frei bleibt */
export function ceiling(parts: Parts): THREE.Object3D {
  const { timber, glow } = materials();
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xb9b8b2 }));
  roof.position.copy(toScene({ x: CX, y: CY }, height));
  for (let x = minX + 3.75; x < maxX - 1; x += 3.75) parts.box(timber, 0.18, 0.5, D, { x, y: CY }, height - 0.5, 0xd9c4a0);
  for (let x = minX + 1.875; x < maxX; x += 3.75) for (let y = minY + 2; y < maxY - 1; y += 3) parts.box(glow, 0.16, 0.05, 1.9, { x, y }, height - 0.12, 0xffffff);
  return roof;
}

/**
 * Empore mit Geländer. Es bleibt unter der Sichtlinie vom Fahrerstand zum nächsten Punkt der
 * Strecke (`near` = kleinster Abstand in y), sonst verdeckte es das Auto direkt davor.
 */
export function gallery(parts: Parts, stand: Vec2 & { height: number }, near: number): void {
  const { battens, plain, steel, carpet } = materials();
  parts.box(battens, W, height, 0.1, { x: CX, y: minY - 0.05 }, 0);
  const edge = stand.y + 0.3;
  const floor = stand.height - 1.6;
  const depth = edge - minY;
  parts.box(plain, W, 0.22, depth, { x: CX, y: minY + depth / 2 }, floor - 0.24, 0x8f9290);
  parts.box(carpet, W, 0.01, depth, { x: CX, y: minY + depth / 2 }, floor - 0.02);
  parts.box(plain, W, 0.26, 0.05, { x: CX, y: edge }, floor - 0.24, GREEN);
  const sight = (y: number) => stand.height * (1 - (y - stand.y) / (near - stand.y));
  const rail = Math.min(floor + 1.05, sight(edge + 0.03) - 0.14);
  for (const [h, r] of [[rail, 0.019], [floor + (rail - floor) * 0.62, 0.012], [floor + (rail - floor) * 0.3, 0.012]] as const) parts.rod(steel, toScene({ x: minX, y: edge }, h), toScene({ x: maxX, y: edge }, h), r, h === rail ? 0x3f6f5a : STEEL);
  for (let x = minX + 0.75; x < maxX; x += 1.5) parts.rod(steel, toScene({ x, y: edge }, floor), toScene({ x, y: edge }, rail), 0.014, 0x3f6f5a);
  for (let x = minX + 3; x < maxX; x += 6) parts.box(plain, 0.22, floor - 0.24, 0.22, { x, y: edge - 0.2 }, 0, PANEL);
}

/** Basketballkorb: Brett bei `at`, der Ring ragt in Richtung `heading`, der Arm reicht nach hinten. */
export function basket(parts: Parts, at: Vec2, heading: number, arm: number): void {
  const { frosted, plain, smooth, steel } = materials();
  const place = (forward: number, side: number, h: number) => toScene({ x: at.x + Math.cos(heading) * forward - Math.sin(heading) * side, y: at.y + Math.sin(heading) * forward + Math.cos(heading) * side }, h);
  const [low, wide, tall] = [2.9, 1.2, 0.85];
  const pane = new THREE.BoxGeometry(0.014, tall, wide).rotateY(heading);
  const c = place(0, 0, low + tall / 2);
  parts.add(frosted, pane.translate(c.x, c.y, c.z), 0xe6f0ee);
  const frame = (w: number, h: number, base: number, front: number) => {
    for (const s of [1, -1]) parts.timber(plain, place(front, (s * w) / 2, base), place(front, (s * w) / 2, base + h), 0.035, 0.012, 0xf1f1ec);
    for (const y of [base, base + h]) parts.timber(plain, place(front, -w / 2, y), place(front, w / 2, y), 0.012, 0.035, 0xf1f1ec);
  };
  frame(wide, tall, low, 0.004);
  frame(0.5, 0.38, low + 0.18, 0.01);
  const ring = 0.225;
  const rim = place(0.1 + ring, 0, low + 0.12);
  parts.add(smooth, new THREE.TorusGeometry(ring, 0.011, 8, 28).rotateX(Math.PI / 2).translate(rim.x, rim.y, rim.z), 0xe2912a);
  parts.rod(smooth, place(0, 0, low + 0.12), place(0.11, 0, low + 0.12), 0.03, 0xe2912a);
  // Netz: gegenläufige Schnüre
  const cord = (a: number, k: number) => {
    const r = ring * (1 - k * 0.38);
    return new THREE.Vector3(rim.x + Math.cos(a) * r, rim.y - k * 0.4, rim.z + Math.sin(a) * r);
  };
  for (let i = 0; i < 12; i++) for (const s of [1, -1]) for (let k = 0; k < 3; k++) {
    const a = (i / 12) * Math.PI * 2;
    parts.rod(plain, cord(a + (s * k * Math.PI) / 12, k / 3), cord(a + (s * (k + 1) * Math.PI) / 12, (k + 1) / 3), 0.004, 0xeeeeea, 0.004, 4);
  }
  for (const s of [0.3, -0.3]) for (const h of [low + 0.15, low + 0.7]) parts.rod(steel, place(-0.02, s, h), place(-arm, s, h), 0.024, 0x2f8f72);
  for (const s of [0.3, -0.3]) parts.rod(steel, place(-0.06, s, low + 0.7), place(-arm, s, low + 0.15), 0.016, 0x2f8f72);
}

/** Blick nach draußen: Parkplatz, Herbstbäume, Büsche und die gemalte Kulisse dahinter */
export function outdoors(): THREE.Object3D[] {
  const radius = 46;
  const [start, sweep] = [Math.PI * 0.42, Math.PI * 1.16];
  const tall = 24;
  const view = new THREE.CylinderGeometry(radius, radius, tall, 48, 1, true, start, sweep);
  const uv = view.getAttribute('uv');
  // Von innen gesehen liefe das Bild sonst rückwärts.
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  const backdrop = new THREE.Mesh(view, new THREE.MeshBasicMaterial({ map: autumnBackdrop(radius * sweep, tall), side: THREE.BackSide, toneMapped: false }));
  backdrop.position.copy(toScene({ x: CX, y: maxY }, OUTSIDE + tall / 2));
  const [width, depth] = [radius * 2.1, radius + 1];
  const lot = new THREE.Mesh(new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: parkingLot(width, depth), toneMapped: false }));
  lot.position.copy(toScene({ x: CX, y: maxY + depth / 2 - 0.5 }, OUTSIDE));

  const spots: TreeSpot[] = [
    { x: minX + 1.4, y: maxY + 6.5, height: 8.6, kind: 'maple' }, { x: minX + 5.6, y: maxY + 5, height: 7.4, kind: 'linden' }, { x: minX - 3.5, y: maxY + 9, height: 9.5, kind: 'maple' },
    { x: minX + 13.6, y: maxY + 4.6, height: 8.4, kind: 'poplar' }, { x: minX + 15, y: maxY + 5.2, height: 7.6, kind: 'poplar' }, { x: minX + 18.6, y: maxY + 11, height: 8.5, kind: 'linden' },
    { x: CX - 1, y: maxY + 4.8, height: 8.2, kind: 'poplar' }, { x: CX + 3, y: maxY + 9, height: 8.8, kind: 'maple' }, { x: CX + 6.5, y: maxY + 5.5, height: 8.4, kind: 'linden' }, { x: CX + 9, y: maxY + 12, height: 9.6, kind: 'maple' },
    { x: maxX - 7.5, y: maxY + 5, height: 9, kind: 'poplar' }, { x: maxX - 4.6, y: maxY + 7, height: 8.5, kind: 'maple' }, { x: maxX - 2, y: maxY + 4.6, height: 8.8, kind: 'poplar' },
    { x: maxX + 1.5, y: maxY + 8, height: 10, kind: 'maple' }, { x: maxX + 5, y: maxY + 5, height: 9, kind: 'linden' }, { x: maxX + 9, y: maxY + 9, height: 10.5, kind: 'maple' }, { x: maxX + 13, y: maxY + 5, height: 9.5, kind: 'linden' },
    { x: maxX + 3, y: maxY + 14, height: 10, kind: 'linden' }, { x: maxX - 6, y: maxY + 14, height: 10, kind: 'maple' }, { x: maxX + 18, y: maxY + 10, height: 11, kind: 'maple' },
  ].map((s) => ({ ...s, base: OUTSIDE }) as TreeSpot);
  const wood = trees(spots);
  const rnd = random(610);
  const shrubs = bushes(Array.from({ length: 64 }, (_, i) => ({ x: CX + 4 + rnd() * (maxX - CX + 14), y: maxY + 1.6 + rnd() * (i < 36 ? 2.2 : 8), size: 1.5 + rnd() * 1.6 })));
  shrubs.position.y = OUTSIDE;

  // Herbst: Die Blätter der Bausteine sind grün, kräftige Töne über 1 machen daraus Gelb und Orange.
  const matrix = new THREE.Matrix4();
  const tone = new THREE.Color();
  const autumn = (mesh: THREE.InstancedMesh, golden: number) => {
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      const left = matrix.elements[12]! < CX - 6;
      const gold = left || rnd() < golden;
      const light = 0.85 + rnd() * 0.35;
      mesh.setColorAt(i, gold ? tone.setRGB(5.6 * light, (left ? 1.9 : 2.8) * light, 0.5) : tone.setRGB((2 + rnd() * 1.4) * light, 1.9 * light, 1.1));
    }
  };
  wood.traverse((o) => {
    if (o instanceof THREE.InstancedMesh && o.instanceColor) autumn(o, 0.6);
  });
  autumn(shrubs, 0.22);
  for (const o of [wood, shrubs]) o.traverse((m) => (m.castShadow = false));
  return [backdrop, lot, wood, shrubs];
}
