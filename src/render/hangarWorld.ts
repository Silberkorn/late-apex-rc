import * as THREE from 'three';
import type { Vec2 } from '../core/math';
import type { HelpLevel } from '../core/storage';
import { MAT, ROOM } from '../courses/hangar';
import { t } from '../i18n';
import { heightOn } from '../session/landscape';
import type { Circuit } from '../session/raceSession';
import { drivingAids, rubber, startLine } from './aids';
import { paint, ribbon, slab, toScene } from './ground';
import { obstacles } from './hangarObstacles';
import { Parts } from './sportsHallParts';
import { person } from './sportsHallPeople';
import { carpetPatina, materials } from './sportsHallTextures';
import { labelTexture, random } from './textures';

const STEEL = 0x92999b;
const PANEL = 0xd4d3cd;
const { minX, maxX, minY, maxY, height } = ROOM;
const [w, d] = [maxX - minX, maxY - minY];
const middle = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };

/** Werkhalle mit durchgehendem Lichtband, Stahlbindern und einer Holzwand hinter dem Stand. */
function hall(root: THREE.Group, shell: Parts): void {
  const { plain, steel, ply, glow } = materials();
  shell.box(plain, w, 0.1, d, middle, -0.115, 0xb69b77);
  shell.box(ply, w, height, 0.12, { x: middle.x, y: minY }, 0, 0xc98d55);
  shell.box(plain, w, height, 0.12, { x: middle.x, y: maxY }, 0, PANEL);
  for (const x of [minX, maxX]) {
    shell.box(plain, 0.12, height, d, { x, y: middle.y }, 0, 0xc0c1bb);
    const inside = x === minX ? 1 : -1;
    shell.box(glow, 0.03, 1.45, d - 0.4, { x: x + inside * 0.08, y: middle.y }, 5.3, 0xe7f5ff);
    for (let y = minY + 0.2; y < maxY; y += 1.4) shell.box(steel, 0.07, 1.5, 0.055, { x: x + inside * 0.11, y }, 5.28, STEEL);
    for (const z of [3.85, 5.24, 6.75]) shell.box(steel, 0.14, 0.08, d, { x: x + inside * 0.13, y: middle.y }, z, STEEL);
  }
  // Schiebetor mit Holzfüllung an der Stirnseite.
  for (const y of [5.9, 8.1]) {
    shell.box(ply, 0.09, 3.55, 2.19, { x: maxX - 0.12, y }, 0, 0xe1b47d);
    for (const z of [0.12, 1.7, 3.4]) shell.box(steel, 0.07, 0.075, 2.2, { x: maxX - 0.19, y }, z, STEEL);
    shell.box(steel, 0.06, 3.55, 0.055, { x: maxX - 0.18, y: y + 1.07 }, 0, STEEL);
  }

  const roof = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xbfc3c4 }));
  roof.position.copy(toScene(middle, height));
  root.add(roof);
  for (let x = minX + 0.25; x < maxX; x += 5.08) {
    for (const y of [minY + 0.2, maxY - 0.2]) {
      shell.box(steel, 0.17, height, 0.19, { x, y }, 0, STEEL);
      const toward = y < 0 ? 1 : -1;
      shell.timber(steel, toScene({ x, y }, 5.1), toScene({ x, y: y + toward * 2.5 }, 6.94), 0.12, 0.15, STEEL);
    }
    shell.box(steel, 0.07, 0.46, d, { x, y: middle.y }, height - 0.5, STEEL);
    for (const z of [height - 0.53, height - 0.06]) shell.box(steel, 0.23, 0.045, d, { x, y: middle.y }, z, 0x757e80);
    if (x + 5.08 > maxX) continue;
    for (let y = 0; y < maxY; y += 4.5) {
      shell.box(steel, 5.08, 0.09, 0.16, { x: x + 2.54, y }, 6.86, STEEL);
      for (const dx of [1.32, 3.76]) shell.box(glow, 2.29, 0.045, 0.085, { x: x + dx, y }, 6.81, 0xfff9e9);
    }
    shell.box(glow, 1.25, 0.02, d - 1, { x: x + 2.54, y: middle.y }, height - 0.04, 0xe4f0fa);
    for (let y = minY + 1; y < maxY; y += 2) shell.box(steel, 1.3, 0.035, 0.05, { x: x + 2.54, y }, height - 0.07, STEEL);
  }

  const posters = [[t.signs.tyres, '#18375b'], [t.signs.calm, '#267357'], [t.signs.order, '#af2525'], [t.signs.battery, '#eab429']] as const;
  posters.forEach(([text, bg], i) => {
    const map = labelTexture(text, bg, i === 3 ? '#18375b' : '#ffffff', 1024, 240);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(4.22, 1), new THREE.MeshStandardMaterial({ map, roughness: 0.8 }));
    banner.position.copy(toScene({ x: minX + 0.25 + 5.08 * (i + 1.5), y: maxY - 0.19 }, 2.84 + (i % 2) * 0.43));
    root.add(banner);
  });
  const skylight = new THREE.DirectionalLight(0xe4efff, 0.65);
  skylight.position.copy(toScene({ x: 10, y: 22 }, 18));
  skylight.target.position.copy(toScene(middle));
  root.add(skylight, skylight.target);
}

function stand(parts: Parts, eye: Vec2 & { height: number }): void {
  const { ply, steel } = materials();
  const floor = eye.height - 1.6;
  // Die Brüstung liegt knapp vor den Augen, unter der Sichtlinie zum vorderen Teppichrand.
  const rail = eye.y + 0.13;
  parts.box(ply, 8, 0.16, 2.34, { x: eye.x, y: rail - 1.17 }, floor - 0.16, 0xb08a5e);
  for (let x = -4; x <= 4; x += 2) {
    for (const y of [rail, rail - 2.3]) parts.box(steel, 0.1, floor, 0.1, { x, y }, 0, STEEL);
    parts.box(steel, 0.045, 1.05, 0.045, { x, y: rail }, floor, PANEL);
  }
  for (const z of [0.12, 0.58, 1.05]) parts.box(steel, 8.05, 0.045, 0.045, { x: eye.x, y: rail }, floor + z, PANEL);
  // Abstand zur Kamera, sonst stehen Beine im Bild.
  for (const x of [-3.7, -2.8, 2.7, 3.6]) person(parts, { x, y: rail - 0.51, heading: Math.PI / 2, base: floor, pose: 'wait', shirt: x < 0 ? 0x3e536d : 0x64313c, trousers: 0x252632, hair: 0x43281f });
}

function paddock(parts: Parts): void {
  const { ply, steel, plain, smooth } = materials();
  const rnd = random(982);
  const x = minX + 0.66;
  for (let y = 1; y < 19; y += 2.45) {
    parts.box(ply, 0.85, 0.06, 2.35, { x, y }, 0.8);
    for (const dx of [-0.36, 0.36]) for (const dy of [-1, 1]) parts.box(steel, 0.055, 0.8, 0.055, { x: x + dx, y: y + dy }, 0, STEEL);
    for (let k = 0; k < 6; k++) {
      const color = [0x273b58, 0x383735, 0x9b4844, 0xc2b286][Math.floor(4 * rnd())]!;
      parts.box(smooth, 0.2 + rnd() * 0.28, 0.08 + rnd() * 0.23, 0.24, { x: x + rnd() * 0.3 - 0.15, y: y - 0.95 + k * 0.37 }, 0.86, color, rnd() * 0.3);
    }
    parts.box(plain, 0.56, 0.45, 0.75, { x, y }, 0, 0x272b35);
    if (rnd() > 0.35) person(parts, { x: x + 0.76, y, heading: Math.PI, pose: 'stand', shirt: 0x4e6378, trousers: 0x22262a, hair: 0x41332d });
  }
  // Alle Helfer stehen hinter einer Bande, auch rechts neben dem Fuß des Viertelrohrs.
  for (const [x, y, heading] of [[-13.98, 4.2, 0], [-14.04, 14.7, -0.42], [12.93, 12.22, Math.PI], [8, 19.46, -Math.PI / 2]] as const) {
    person(parts, { x, y, heading, pose: 'wait', shirt: 0xe4f527, trousers: 0x283444, hair: 0x362b21 });
    for (const z of [1.02, 1.11]) {
      const p = toScene({ x: x + 0.013 * Math.cos(heading), y: y + 0.013 * Math.sin(heading) }, z);
      parts.add(smooth, new THREE.CylinderGeometry(1, 1, 0.042, 16, 1, true).scale(0.127, 1, 0.19).rotateY(heading).translate(p.x, p.y, p.z), 0xc1c4bd);
    }
  }
}

export class HangarWorld {
  readonly root = new THREE.Group();
  readonly light = 'hall';
  readonly shadows = { center: { x: 0, y: (MAT.minY + MAT.maxY) / 2 }, half: 16 };

  constructor(circuit: Circuit, help: HelpLevel) {
    const { root } = this;
    const parts = new Parts(), shell = new Parts(false);
    const carpet = new THREE.MeshStandardMaterial({ map: materials().carpet.map, color: new THREE.Color(3.9, 3.9, 4), roughness: 0.95 });
    const [width, depth] = [MAT.maxX - MAT.minX, MAT.maxY - MAT.minY];
    root.add(slab(width, depth, this.shadows.center, 0, carpet));
    const patina = new THREE.Mesh(new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: carpetPatina(), transparent: true, depthWrite: false }));
    patina.position.copy(toScene(this.shadows.center, 0.0005));
    root.add(patina);
    for (let x = MAT.minX + 4; x < MAT.maxX; x += 4) parts.box(materials().plain, 0.012, 0.002, depth, { x, y: this.shadows.center.y }, -0.001, 0x59595c);
    hall(root, shell);
    stand(parts, circuit.track.stand);
    paddock(parts);
    obstacles(parts, circuit, carpet);
    const traces = rubber(circuit);
    traces.traverse((o) => { if (o instanceof THREE.Mesh) o.material.opacity *= 0.38; });
    // Dunkler Saum für die rote Bremslinie auf dem roten Filz.
    if (help === 'full') {
      const ground = heightOn(circuit, circuit.line);
      root.add(ribbon(circuit.line, 0.16, -0.16, paint(0x17171a, 0.53), { height: (p, s) => ground(p, s) + 0.009 }));
    }
    const aids = drivingAids(circuit, help);
    aids.renderOrder = 1;
    root.add(parts.build(), shell.build(), traces, startLine(circuit), aids);
  }
}
