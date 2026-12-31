import { t } from '../i18n';
import * as THREE from 'three';
import type { Vec2 } from '../core/math';
import type { Path } from '../core/path';
import { CarModel } from './carModel';
import { wind } from './nature';
import { plane, toScene } from './ground';
import { canvas, clubTexture, colorTexture, dataTexture, labelTexture, random, softSpot, type ClubStyle } from './textures';

const standard = (color: number, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

function block(w: number, h: number, d: number, p: Vec2, base: number, material: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.copy(toScene(p, base + h / 2));
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function lampPost(p: Vec2, towards: number): THREE.Group {
  const g = new THREE.Group();
  const steel = standard(0x7b838b, 0.45, 0.6);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 5.6, 12), steel);
  pole.position.y = 2.8;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.05, 0.05), steel);
  arm.position.set(0.6, 5.55, 0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 0.22), standard(0x3a3f45, 0.5));
  head.position.set(1.2, 5.52, 0);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.22, 16), standard(0xb4b4ae, 0.95));
  foot.position.y = 0.11;
  g.add(pole, arm, head, foot);
  g.traverse((o) => (o.castShadow = true));
  g.position.copy(toScene(p));
  g.rotation.y = towards;
  return g;
}

/** Marktgebäude mit Vordach, Fensterfront, Eingang und Dachtechnik */
export function shopBuilding(p: Vec2, width: number): THREE.Group {
  const g = new THREE.Group();
  const [c, k] = canvas(1024, 512);
  const rnd = random(4);
  k.fillStyle = '#cfcac0';
  k.fillRect(0, 0, 1024, 512);
  // Trapezblech mit leichten Laufspuren
  for (let x = 0; x < 1024; x += 16) {
    const f = k.createLinearGradient(x, 0, x + 16, 0);
    f.addColorStop(0, 'rgba(0,0,0,.17)');
    f.addColorStop(0.3, 'rgba(255,255,255,.13)');
    f.addColorStop(0.75, 'rgba(0,0,0,.02)');
    f.addColorStop(1, 'rgba(0,0,0,.15)');
    k.fillStyle = f;
    k.fillRect(x, 0, 16, 512);
    k.fillStyle = `rgba(70,62,50,${rnd() * 0.07})`;
    k.fillRect(x, 0, 16, 120 + rnd() * 390);
  }
  const sheet = colorTexture(c, true);
  sheet.repeat.set(width / 5, 1);
  const wall = new THREE.MeshStandardMaterial({ map: sheet, roughness: 0.6, metalness: 0.15 });
  const concrete = standard(0x9b9a94, 0.95);
  const frame = standard(0x2d3338, 0.45, 0.5);
  const put = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };
  put(width, 5, 10, 0, 2.5, 0, wall);
  put(width + 0.1, 0.45, 10.1, 0, 0.22, 0, concrete);
  put(width + 0.3, 0.25, 10.3, 0, 5.08, 0, frame);
  const front = 5;
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x22333c, roughness: 0.05, clearcoat: 1, envMapIntensity: 1.6 });
  const [from, to] = [-width * 0.3, width * 0.36];
  const n = Math.round((to - from) / 1.9);
  const step = (to - from) / n;
  put(to - from, 2.7, 0.06, (from + to) / 2, 1.8, front + 0.02, glass);
  for (let i = 0; i <= n; i++) put(0.08, 2.75, 0.14, from + i * step, 1.8, front + 0.05, frame);
  for (const y of [0.45, 1.05, 3.15]) put(to - from, 0.07, 0.13, (from + to) / 2, y, front + 0.05, frame);
  // Plakate in den Scheiben
  for (let i = 0; i < n; i++) if (i % 3 !== 1) {
    const poster = new THREE.MeshStandardMaterial({ map: labelTexture(t.signs.shop[i % 4]!, ['#c8352b', '#e3a81c', '#2f7d4a', '#1f5fae'][i % 4]!, '#ffffff', 256, 160), roughness: 0.6 });
    put(step * 0.62, 0.72, 0.02, from + (i + 0.5) * step, 1.55 + (i % 2) * 0.25, front + 0.07, poster);
  }
  // Eingang mit Vordach
  const door = from + (to - from) * 0.42;
  put(3.4, 0.25, 2.4, door, 3.45, front + 1.2, frame);
  for (const x of [-1.6, 1.6]) put(0.12, 3.4, 0.12, door + x, 1.7, front + 2.25, frame);
  put(2.6, 0.03, 1.5, door, 0.02, front + 1, standard(0x2a2c2e, 1));
  put(width * 0.6, 0.2, 1.6, width * 0.03, 3.85, front + 0.8, standard(0xe7e5dd, 0.7));
  put(7.4, 1, 0.16, door, 4.42, front + 0.12, new THREE.MeshStandardMaterial({ map: labelTexture(t.signs.market, '#0d56b3', '#ffffff', 1024, 140), roughness: 0.4 }));
  // Dach: Lüftung, Schächte, Fallrohre
  for (const [x, w] of [[-width * 0.32, 2.2], [-width * 0.12, 1.4], [width * 0.2, 2.6]] as const) {
    put(w, 1, 1.7, x, 5.7, -1, standard(0xb7bcbf, 0.5, 0.5));
    for (let i = 0; i < 6; i++) put(w * 0.9, 0.03, 0.03, x, 5.35 + i * 0.14, -0.13, frame);
  }
  for (const x of [-width / 2 + 0.3, width / 2 - 0.3]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 5, 12), standard(0x8f979c, 0.4, 0.6));
    pipe.position.set(x, 2.5, front + 0.1);
    g.add(pipe);
  }
  g.position.copy(toScene(p));
  return g;
}

/** Unterstand mit ineinandergeschobenen Einkaufswagen */
export function trolleyShelter(p: Vec2, heading: number): THREE.Group {
  const g = new THREE.Group();
  const steel = standard(0x8a9197, 0.35, 0.75);
  const add = (geometry: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };
  for (const x of [-1.9, 0, 1.9]) for (const z of [-0.95, 0.95]) add(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 10), steel, x, 1.1, z);
  const roof = add(new THREE.CylinderGeometry(1.9, 1.9, 4.2, 28, 1, true, -0.56, 1.12), new THREE.MeshPhysicalMaterial({ color: 0xa9c4cf, transparent: true, opacity: 0.55, roughness: 0.12, clearcoat: 1, side: THREE.DoubleSide }), 0, 0.6, 0);
  roof.rotation.set(0, 0, Math.PI / 2);
  roof.rotation.order = 'YXZ';
  roof.rotation.y = Math.PI;
  roof.rotation.x = -Math.PI / 2;
  const wire = wireMaterial(0xbfc5ca, 14);
  const handle = standard(0xd23a2c, 0.5);
  for (let i = 0; i < 9; i++) {
    const x = -1.35 + i * 0.27;
    const basket = add(new THREE.CylinderGeometry(0.42, 0.33, 0.42, 4, 3, true).rotateY(Math.PI / 4), wire, x, 0.72, -0.35);
    basket.scale.set(1.35, 1, 0.95);
    basket.castShadow = i % 3 === 0;
    add(new THREE.CylinderGeometry(0.016, 0.016, 0.56, 8).rotateX(Math.PI / 2), handle, x - 0.42, 0.99, -0.35);
  }
  add(new THREE.BoxGeometry(2.8, 0.04, 0.04), steel, -0.2, 0.18, -0.6);
  add(new THREE.BoxGeometry(2.8, 0.04, 0.04), steel, -0.2, 0.18, -0.1);
  g.position.copy(toScene(p));
  g.rotation.y = heading;
  return g;
}

/** Drahtgitter als ausgestanzte Fläche: Einkaufswagen, Zäune */
function wireMaterial(color: number, cells: number, diagonal = false): THREE.MeshStandardMaterial {
  const [c, k] = canvas(128);
  k.fillStyle = '#000';
  k.fillRect(0, 0, 128, 128);
  k.strokeStyle = '#fff';
  k.lineWidth = 9;
  k.beginPath();
  if (diagonal) for (const o of [-128, 0, 128]) k.moveTo(o, 0), k.lineTo(o + 128, 128), k.moveTo(o + 128, 0), k.lineTo(o, 128);
  else k.rect(0, 0, 128, 128);
  k.stroke();
  const t = dataTexture(c, true);
  t.repeat.set(cells, cells / 3);
  return new THREE.MeshStandardMaterial({ color, alphaMap: t, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.35, metalness: 0.7 });
}

/** Maschendrahtzaun mit Pfosten entlang einer Linie */
export function meshFence(a: Vec2, b: Vec2, height: number): THREE.Group {
  const g = new THREE.Group();
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const net = wireMaterial(0x6f7a72, 1, true);
  net.alphaMap!.repeat.set(length / 0.12, height / 0.12);
  net.alphaTest = 0.22;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(length, height), net);
  mesh.position.y = height / 2;
  g.add(mesh);
  const steel = standard(0x55685c, 0.5, 0.4);
  const n = Math.max(1, Math.round(length / 2.5));
  for (let i = 0; i <= n; i++) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, height + 0.08, 8), steel);
    post.position.set(-length / 2 + (i * length) / n, (height + 0.08) / 2, 0);
    post.castShadow = true;
    g.add(post);
  }
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, length, 8).rotateZ(Math.PI / 2), steel);
  rail.position.y = height;
  g.add(rail);
  g.position.copy(toScene({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }));
  g.rotation.y = Math.atan2(b.y - a.y, b.x - a.x);
  return g;
}

/** Blaues Parkplatzschild auf Pfosten */
export function parkingSign(p: Vec2, heading: number): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 12), standard(0x9aa1a7, 0.35, 0.8));
  pole.position.y = 1.3;
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.02), new THREE.MeshStandardMaterial({ map: labelTexture('P', '#1957b4', '#ffffff', 256, 256), roughness: 0.4 }));
  plate.position.set(0, 2.25, 0.04);
  g.add(pole, plate);
  g.traverse((o) => (o.castShadow = true));
  g.position.copy(toScene(p));
  g.rotation.y = heading;
  return g;
}

export function litterBin(p: Vec2): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.18, 0.72, 20), standard(0x3f5a47, 0.55, 0.3));
  body.position.y = 0.42;
  const lid = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 24).rotateX(Math.PI / 2), standard(0x2b3a30, 0.5, 0.3));
  lid.position.y = 0.78;
  g.add(body, lid);
  for (let i = 0; i < 16; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.66, 0.035), standard(0x4c6b55, 0.6));
    const a = (i / 16) * Math.PI * 2;
    slat.position.set(Math.cos(a) * 0.205, 0.42, Math.sin(a) * 0.205);
    slat.rotation.y = -a;
    g.add(slat);
  }
  g.traverse((o) => (o.castShadow = true));
  g.position.copy(toScene(p));
  return g;
}

/** Vergossene Risse: glänzende Bitumenlinien, die über den Asphalt mäandern */
export function tarSeams(lines: { from: Vec2; to: Vec2 }[]): THREE.Group {
  const g = new THREE.Group();
  const rnd = random(23);
  const tar = new THREE.MeshStandardMaterial({ color: 0x141516, roughness: 0.42, side: THREE.DoubleSide, envMapIntensity: 0.8 });
  for (const { from, to } of lines) {
    const n = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 0.16);
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const position: number[] = [];
    const index: number[] = [];
    let drift = 0;
    for (let i = 0; i <= n; i++) {
      drift = drift * 0.94 + (rnd() - 0.5) * 0.09;
      const half = 0.018 + rnd() * 0.014;
      for (const s of [1, -1]) {
        const o = drift + s * half;
        position.push(from.x + ((to.x - from.x) * i) / n - Math.sin(angle) * o, 0.0025, -(from.y + ((to.y - from.y) * i) / n + Math.cos(angle) * o));
      }
      if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, tar);
    mesh.receiveShadow = true;
    g.add(mesh);
  }
  return g;
}

/** Ölflecken und dunkle Stellen auf dem Asphalt */
export function stains(spots: (Vec2 & { size: number; strength: number })[]): THREE.Group {
  const g = new THREE.Group();
  for (const s of spots) {
    const m = plane(s.size, s.size * 0.7, s, 0.003, new THREE.MeshBasicMaterial({ color: 0x0c0d0f, alphaMap: softSpot(), transparent: true, opacity: s.strength, depthWrite: false }));
    m.rotation.z = s.x * 3;
    g.add(m);
  }
  return g;
}

/** Gullydeckel */
export function manhole(p: Vec2): THREE.Mesh {
  const [c, g] = canvas(256);
  g.fillStyle = '#4a4c4e';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#2a2b2d';
  g.lineWidth = 9;
  for (const r of [118, 84, 50, 18]) {
    g.beginPath();
    g.arc(128, 128, r, 0, 7);
    g.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.beginPath();
    g.moveTo(128 + Math.cos(a) * 50, 128 + Math.sin(a) * 50);
    g.lineTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118);
    g.stroke();
  }
  const m = new THREE.Mesh(new THREE.CircleGeometry(0.32, 40), new THREE.MeshStandardMaterial({ map: colorTexture(c), roughness: 0.55, metalness: 0.5 }));
  m.rotation.x = -Math.PI / 2;
  m.position.copy(toScene(p, 0.004));
  m.receiveShadow = true;
  return m;
}

/** Gelbes Drainagerohr, die übliche weiche Begrenzung auf RC-Strecken */
export function drainPipe(path: Path, offset: number, from: number, to: number, color = 0xf2b90c): THREE.Mesh {
  const points: THREE.Vector3[] = [];
  const n = Math.max(3, Math.ceil((to - from) / 0.5));
  for (let i = 0; i <= n; i++) points.push(toScene(path.offsetPoint(from + ((to - from) * i) / n, offset), 0.035));
  const [c, g] = canvas(32, 8);
  const f = g.createLinearGradient(0, 0, 32, 0);
  f.addColorStop(0, '#b4b4b4');
  f.addColorStop(0.5, '#fff');
  f.addColorStop(1, '#b4b4b4');
  g.fillStyle = f;
  g.fillRect(0, 0, 32, 8);
  const rings = colorTexture(c, true);
  rings.repeat.set((to - from) / 0.035, 1);
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), n * 4, 0.04, 12), new THREE.MeshStandardMaterial({ color, map: rings, roughness: 0.5 }));
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Zeitnahme-Brücke über Start und Ziel; niedrig, damit sie vom Fahrerstand nichts verdeckt. */
export function timingBridge(path: Path, halfWidth: number): THREE.Group {
  const g = new THREE.Group();
  const height = 0.85;
  const [a, b] = [path.offsetPoint(0.2, halfWidth), path.offsetPoint(0.2, -halfWidth)];
  const alu = standard(0xc9ced3, 0.3, 0.85);
  for (const p of [a, b]) {
    g.add(block(0.035, height, 0.035, p, 0, alu), block(0.24, 0.02, 0.24, p, 0, standard(0x2b2e32)));
  }
  const length = halfWidth * 2;
  const heading = path.at(0.2).heading;
  const beam = new THREE.Group();
  for (const y of [0, 0.09]) for (const z of [-0.045, 0.045]) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, length, 8), alu);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(z, y, 0);
    beam.add(bar);
  }
  const banner = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, length * 0.6), new THREE.MeshStandardMaterial({ map: labelTexture(`${t.signs.start}  ${t.signs.finish}`, '#1b1e22', '#ffffff', 768, 64), roughness: 0.6 }));
  banner.position.y = 0.045;
  beam.add(banner);
  beam.traverse((o) => (o.castShadow = true));
  beam.position.copy(toScene({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, height));
  beam.rotation.y = heading;
  g.add(beam);
  return g;
}

/** Boxenzelt mit Schraubertisch */
export function pitTent(p: Vec2, color: number): THREE.Group {
  const g = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color, roughness: 0.75, side: THREE.DoubleSide });
  const alu = standard(0xc4c9ce, 0.35, 0.8);
  const roof = new THREE.ConeGeometry(2.2, 0.85, 4, 1, true).rotateY(Math.PI / 4);
  const top = new THREE.Mesh(roof, cloth);
  top.position.y = 2.75;
  g.add(top);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.26, 4, 1, true).rotateY(Math.PI / 4), cloth);
  skirt.position.y = 2.2;
  g.add(skirt);
  for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.2, 8), alu);
    leg.position.set(x, 1.1, z);
    g.add(leg);
  }
  const table = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.05, 0.75), standard(0xe4e2da, 0.6));
  table.position.set(0, 0.76, 0.5);
  g.add(table);
  for (const [x, w, h, tone] of [[-0.7, 0.46, 0.3, 0x2f3338], [0.05, 0.34, 0.1, 0xc22d25], [0.65, 0.4, 0.22, 0x1f5fae]] as const) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.3), standard(tone, 0.6));
    box.position.set(x, 0.785 + h / 2, 0.5);
    g.add(box);
  }
  for (const x of [-0.95, 0.95]) for (const z of [0.2, 0.8]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.75, 6), alu);
    leg.position.set(x, 0.375, z);
    g.add(leg);
  }
  g.traverse((o) => (o.castShadow = true));
  g.position.copy(toScene(p));
  return g;
}

/** RC-Auto auf einem Ständer, für die Schraubertische */
export function carOnStand(p: Vec2, height: number, heading: number, color: number): THREE.Group {
  const g = new THREE.Group();
  const car = new CarModel(color).root;
  car.position.y = 0.075;
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.075, 0.08, 20), standard(0x24272b, 0.5));
  stand.position.y = 0.04;
  g.add(car, stand);
  g.position.copy(toScene(p, height));
  g.rotation.y = heading;
  return g;
}

/** Klappstuhl */
export function foldingChair(p: Vec2, heading: number, color: number): THREE.Group {
  const g = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide });
  const alu = standard(0xb9bec3, 0.35, 0.85);
  const bar = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) => {
    const [a, b] = [new THREE.Vector3(x1, y1, z1), new THREE.Vector3(x2, y2, z2)];
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, a.distanceTo(b), 8), alu);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.add(m);
  };
  for (const z of [-0.25, 0.25]) {
    bar(-0.24, 0, z, 0.22, 0.45, z);
    bar(0.24, 0, z, -0.22, 0.45, z);
    bar(-0.2, 0.42, z, -0.33, 0.88, z);
    bar(-0.25, 0.63, z, 0.2, 0.63, z);
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.012, 0.5), cloth);
  seat.position.y = 0.44;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.36, 0.5), cloth);
  back.position.set(-0.285, 0.71, 0);
  back.rotation.z = 0.27;
  g.add(seat, back);
  g.traverse((o) => (o.castShadow = o.receiveShadow = true));
  g.position.copy(toScene(p));
  g.rotation.y = heading;
  return g;
}

/** Fahne am Mast; das Tuch weht im gemeinsamen Wind. */
export function flag(p: Vec2, height: number, color: string, label: string): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, height, 12), standard(0xdadde0, 0.3, 0.7));
  pole.position.y = height / 2;
  pole.castShadow = true;
  const [w, h] = [0.62, height * 0.55];
  const cloth = new THREE.MeshStandardMaterial({ map: labelTexture(label, color, '#ffffff', 512, 160), roughness: 0.8, side: THREE.DoubleSide });
  cloth.map!.rotation = Math.PI / 2;
  cloth.map!.center.set(0.5, 0.5);
  cloth.onBeforeCompile = (s) => {
    s.uniforms.wind = wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float wind;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float loose = position.x / ${w.toFixed(3)};
      transformed.z += loose * 0.09 * sin( wind * 4.2 - position.x * 9.0 + position.y * 2.2 );`,
    );
  };
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 20, 12).translate(w / 2, 0, 0), cloth);
  sheet.position.y = height - h / 2 - 0.05;
  sheet.castShadow = true;
  g.add(pole, sheet);
  g.position.copy(toScene(p));
  return g;
}

/** Vereinsbanner aus Stoff am Maschendrahtzaun, mit Ösen und Kabelbindern; `heading` 0 = zum Fahrerstand */
export function fenceBanner(p: Vec2, heading: number, width: number, style: ClubStyle): THREE.Group {
  const g = new THREE.Group();
  const height = (width * 320) / 1536;
  const top = 1.42;
  const cloth = new THREE.PlaneGeometry(width, height, 40, 6);
  const at = cloth.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i) / width;
    const below = 0.5 - at.getY(i) / height;
    // Oben straff gespannt, nach unten leicht wellig
    at.setZ(i, 0.05 + Math.sin(x * 19 + p.x) * 0.022 * below + Math.sin(x * 7.3) * 0.012);
  }
  cloth.computeVertexNormals();
  const sheet = new THREE.Mesh(cloth, new THREE.MeshStandardMaterial({ map: clubTexture(style), roughness: 0.75, side: THREE.DoubleSide }));
  sheet.position.y = top - height / 2;
  g.add(sheet);
  const steel = standard(0xb9bec2, 0.35, 0.8);
  for (let i = 0; i <= 4; i++) {
    for (const y of [top - 0.035, top - height + 0.035]) {
      const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.005, 6, 12), steel);
      eyelet.position.set((i / 4 - 0.5) * (width - 0.09), y, 0.085);
      g.add(eyelet);
    }
  }
  g.traverse((o) => (o.castShadow = o.receiveShadow = true));
  g.position.copy(toScene(p));
  g.rotation.y = heading;
  return g;
}

/** Vereinsbande auf Beinen direkt an der Strecke */
export const clubBoard = (p: Vec2, width: number, style: ClubStyle): THREE.Group => board(p, width, clubTexture(style), (width * 320) / 1536);

/** Werbebande mit erfundenen Sprüchen, zum Fahrerstand geneigt */
export const banner = (p: Vec2, width: number, label: string, background: string, color: string): THREE.Group =>
  board(p, width, labelTexture(label, background, color, 1024, Math.round((1024 * 0.42) / width)), 0.42);

function board(p: Vec2, width: number, map: THREE.Texture, height: number): THREE.Group {
  const g = new THREE.Group();
  const front = new THREE.MeshStandardMaterial({ map, roughness: 0.5 });
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, 0.025),
    [0, 1, 2, 3, 4, 5].map((i) => (i === 4 ? front : standard(0xd7d7d2, 0.7))),
  );
  panel.position.y = 0.26 + height / 2;
  panel.rotation.x = -0.14;
  g.add(panel);
  for (const x of [-width / 2 + 0.12, width / 2 - 0.12]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.62, 0.03), standard(0x6e5a44, 0.9));
    leg.position.set(x, 0.3, -0.06);
    leg.rotation.x = -0.14;
    g.add(leg);
  }
  g.traverse((o) => (o.castShadow = o.receiveShadow = true));
  g.position.copy(toScene(p));
  return g;
}

/** Flutlichtmast */
export function floodlight(p: Vec2, height: number, heading: number): THREE.Group {
  const g = new THREE.Group();
  const steel = standard(0x868d94, 0.4, 0.7);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.075, height, 14), steel);
  pole.position.y = height / 2;
  const cross = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.3), steel);
  cross.position.y = height;
  g.add(pole, cross);
  for (const z of [-0.5, 0, 0.5]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.34), standard(0x2c3035, 0.5));
    lamp.position.set(0.08, height + 0.05, z);
    lamp.rotation.z = -0.55;
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.22, 0.3), new THREE.MeshPhysicalMaterial({ color: 0xe9eef2, roughness: 0.1, clearcoat: 1 }));
    face.position.copy(lamp.position).add(new THREE.Vector3(0.048, -0.028, 0));
    face.rotation.z = -0.55;
    g.add(lamp, face);
  }
  g.traverse((o) => (o.castShadow = true));
  g.position.copy(toScene(p));
  g.rotation.y = heading;
  return g;
}

/** Halbrunde Gummi-Begrenzer am Kurveninnenrand, wie auf RC-Strecken üblich */
export function cornerDots(path: Path, offset: number, from: number, to: number): THREE.InstancedMesh {
  const n = Math.max(2, Math.round((to - from) / 0.32));
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.052, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), standard(0xffffff, 0.55), n + 1);
  const tint = new THREE.Color();
  for (let i = 0; i <= n; i++) {
    const p = path.offsetPoint(from + ((to - from) * i) / n, offset);
    mesh.setMatrixAt(i, new THREE.Matrix4().compose(toScene(p), new THREE.Quaternion(), new THREE.Vector3(1, 0.62, 1)));
    mesh.setColorAt(i, tint.set(i % 2 ? 0x2563b8 : 0xf5f4ee));
  }
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
