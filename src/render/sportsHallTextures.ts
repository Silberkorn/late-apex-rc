import * as THREE from 'three';
import { canvas, colorTexture, random } from './textures';

/** Bleibt bei jedem Neustart im Grafikspeicher, siehe `dispose` */
function keep<T extends THREE.Texture | THREE.Material>(thing: T): T {
  thing.userData.shared = true;
  return thing;
}

/** Kachel, deren Texturkoordinaten Meter sind */
function tile(source: HTMLCanvasElement, width: number, height = width): THREE.CanvasTexture {
  const t = keep(colorTexture(source, true));
  t.repeat.set(1 / width, 1 / height);
  return t;
}

type Pen = CanvasRenderingContext2D;

/** Maserung: lange, leicht gewellte Fasern in Richtung x */
function grain(g: Pen, rnd: () => number, area: [number, number, number, number], count: number, alpha: number, wave = 1.5): void {
  const [x0, y0, w, h] = area;
  g.save();
  g.beginPath();
  g.rect(x0, y0, w, h);
  g.clip();
  for (let i = 0; i < count; i++) {
    const [y, phase, long] = [y0 + rnd() * h, rnd() * 6.3, w * (0.3 + rnd() * 0.9)];
    const x = x0 + rnd() * w - long / 2;
    g.strokeStyle = rnd() < 0.62 ? `rgba(120,74,30,${alpha * (0.4 + rnd())})` : `rgba(255,240,210,${alpha * (0.4 + rnd())})`;
    g.lineWidth = 0.7 + rnd() * 2;
    g.beginPath();
    for (let k = 0; k <= 12; k++) g.lineTo(x + (long * k) / 12, y + Math.sin(phase + k * 0.55) * wave * (1 + rnd() * 0.2));
    g.stroke();
  }
  g.restore();
}

function knot(g: Pen, x: number, y: number, r: number): void {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, 'rgba(82,44,16,.85)');
  f.addColorStop(0.55, 'rgba(120,70,28,.55)');
  f.addColorStop(1, 'rgba(150,96,44,0)');
  g.fillStyle = f;
  g.beginPath();
  g.ellipse(x, y, r * 1.5, r, 0, 0, 7);
  g.fill();
}

/** Grauer Nadelfilz mit hellen und dunklen Fasern, 2 m groß */
function felt(): THREE.CanvasTexture {
  const [c, g] = canvas(1024);
  const rnd = random(400);
  g.fillStyle = '#434345';
  g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 60000; i++) {
    const light = rnd() < 0.5;
    g.fillStyle = `rgba(${light ? '152,152,155' : '17,17,18'},${0.12 + rnd() * (light ? 0.3 : 0.45)})`;
    const [w, h] = [1 + rnd() * 5, 1 + rnd() * 3];
    g.fillRect(rnd() * 1024, rnd() * 1024, rnd() < 0.5 ? w : h, rnd() < 0.5 ? w : h);
  }
  return tile(c, 2);
}

/** Gehobeltes Fichtenholz, 2 m lang */
function spruce(): THREE.CanvasTexture {
  const [c, g] = canvas(1024, 256);
  const rnd = random(401);
  g.fillStyle = '#e0c9a4';
  g.fillRect(0, 0, 1024, 256);
  grain(g, rnd, [0, 0, 1024, 256], 260, 0.13);
  for (let i = 0; i < 7; i++) knot(g, 60 + rnd() * 900, 20 + rnd() * 216, 4 + rnd() * 5);
  return tile(c, 2, 0.5);
}

/** Sperrholz mit Schlieren; hell, die Farbe kommt vom Teil */
function plywood(): THREE.CanvasTexture {
  const [c, g] = canvas(1024);
  const rnd = random(402);
  g.fillStyle = '#ece2d2';
  g.fillRect(0, 0, 1024, 1024);
  grain(g, rnd, [0, 0, 1024, 1024], 420, 0.085, 7);
  for (let i = 0; i < 60; i++) {
    const [x, y, r] = [rnd() * 1024, rnd() * 1024, 30 + rnd() * 110];
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    const tone = rnd() < 0.55 ? '88,62,38' : '255,250,238';
    f.addColorStop(0, `rgba(${tone},.13)`);
    f.addColorStop(1, `rgba(${tone},0)`);
    g.fillStyle = f;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // Reifenspuren und Kratzer
  for (let i = 0; i < 46; i++) {
    g.strokeStyle = `rgba(48,40,34,${0.05 + rnd() * 0.12})`;
    g.lineWidth = 1 + rnd() * 6;
    const [x, y] = [rnd() * 1024, rnd() * 1024];
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 60 + rnd() * 220, y + (rnd() - 0.5) * 60);
    g.stroke();
  }
  return tile(c, 1.6);
}

/** Senkrechte Leisten der Hallenwand, 12 cm Teilung */
function battens(): THREE.CanvasTexture {
  const [c, g] = canvas(1024, 512);
  const rnd = random(403);
  const step = 128;
  for (let i = 0; i < 8; i++) {
    const x = i * step;
    g.fillStyle = `hsl(${36 + rnd() * 5},${9 + rnd() * 3}%,${70 + rnd() * 4}%)`;
    g.fillRect(x, 0, step, 512);
    for (let k = 0; k < 30; k++) {
      g.fillStyle = `rgba(${rnd() < 0.5 ? '70,60,46' : '240,232,215'},${0.03 + rnd() * 0.05})`;
      g.fillRect(x + rnd() * step, rnd() * 400 - 100, 1 + rnd() * 3, 200 + rnd() * 400);
    }
    const f = g.createLinearGradient(x, 0, x + step, 0);
    f.addColorStop(0, '#26221c');
    f.addColorStop(0.075, '#2f2a23');
    f.addColorStop(0.1, 'rgba(255,248,232,.4)');
    f.addColorStop(0.15, 'rgba(255,248,232,0)');
    f.addColorStop(0.93, 'rgba(30,24,16,0)');
    f.addColorStop(1, 'rgba(30,24,16,.5)');
    g.fillStyle = f;
    g.fillRect(x, 0, step, 512);
  }
  return tile(c, 0.96, 2);
}

/** Braune Gittermatte auf der Anfahrt: gibt den Reifen Halt */
function mesh(): THREE.CanvasTexture {
  const [c, g] = canvas(256);
  const rnd = random(404);
  g.fillStyle = '#3a2a20';
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) {
    g.fillStyle = `hsl(${20 + rnd() * 6},${24 + rnd() * 8}%,${34 + rnd() * 9}%)`;
    g.fillRect(x * 32 + (y % 2) * 16 - 16 + 3, y * 16 + 3, 25, 10);
    if (x === 0 && y % 2) g.fillRect(256 - 16 + 3, y * 16 + 3, 25, 10);
  }
  return tile(c, 0.26);
}

/** Abgewetztes rotes Gummi mit hellen Stellen */
function wornRed(): THREE.CanvasTexture {
  const [c, g] = canvas(256);
  const rnd = random(405);
  g.fillStyle = '#b9524b';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    g.fillStyle = `rgba(${rnd() < 0.55 ? '226,176,166' : rnd() < 0.5 ? '160,42,38' : '110,50,46'},${0.08 + rnd() * 0.2})`;
    g.beginPath();
    g.ellipse(rnd() * 256, rnd() * 256, 2 + rnd() * 16, 1 + rnd() * 5, rnd() * 3, 0, 7);
    g.fill();
  }
  return keep(colorTexture(c, true));
}

const metres = { vertexColors: true } as const;

function make() {
  const carpet = felt();
  const slats = battens();
  return {
    plain: keep(new THREE.MeshStandardMaterial({ ...metres, roughness: 0.85 })),
    smooth: keep(new THREE.MeshStandardMaterial({ ...metres, roughness: 0.42 })),
    steel: keep(new THREE.MeshStandardMaterial({ ...metres, roughness: 0.42, metalness: 0.35 })),
    timber: keep(new THREE.MeshStandardMaterial({ ...metres, map: spruce(), roughness: 0.72 })),
    ply: keep(new THREE.MeshStandardMaterial({ ...metres, map: plywood(), roughness: 0.7 })),
    /** Bemalte Flächen, die knapp auf anderen liegen; der Versatz verhindert Flackern aus der Ferne. */
    decal: keep(new THREE.MeshStandardMaterial({ ...metres, roughness: 0.75, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })),
    battens: keep(new THREE.MeshStandardMaterial({ ...metres, map: slats, bumpMap: slats, bumpScale: 1.2, roughness: 0.8 })),
    mesh: keep(new THREE.MeshStandardMaterial({ ...metres, map: mesh(), roughness: 0.95 })),
    disc: keep(new THREE.MeshStandardMaterial({ map: wornRed(), roughness: 0.55 })),
    carpet: keep(new THREE.MeshStandardMaterial({ map: carpet, roughness: 0.95 })),
    glow: keep(new THREE.MeshBasicMaterial({ ...metres, toneMapped: false })),
    glass: keep(new THREE.MeshStandardMaterial({ ...metres, roughness: 0.08, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide })),
    frosted: keep(new THREE.MeshStandardMaterial({ ...metres, roughness: 0.3, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide })),
  };
}

let known: ReturnType<typeof make> | undefined;
/** Alle Materialien der Halle; erst beim ersten Betreten berechnet */
export const materials = (): ReturnType<typeof make> => (known ??= make());

let pipe: THREE.CanvasTexture | undefined;

/**
 * Lattenfläche der Steilwand. x läuft an der Wand entlang, die Oberkante des Bildes ist oben an
 * der Wand. `divider` ist die Lage der Trennfuge als Anteil der Breite.
 */
export function pipeTexture(width: number, length: number, divider: number): THREE.CanvasTexture {
  if (pipe) return pipe;
  const [w, h] = [2048, Math.round((2048 * length) / width)];
  const [c, g] = canvas(w, h);
  const rnd = random(406);
  const m = w / width;
  const rows = Math.round(length / 0.115);
  const row = h / rows;
  const joint = divider * w;
  for (let i = 0; i < rows; i++) for (const [from, to] of [[0, joint], [joint, w]] as const) {
    const y = i * row;
    g.fillStyle = `hsl(${32 + rnd() * 4},${50 + rnd() * 9}%,${66 + rnd() * 7}%)`;
    g.fillRect(from, y, to - from, row);
    grain(g, rnd, [from, y, to - from, row], 26, 0.13);
    if (rnd() < 0.75) knot(g, from + rnd() * (to - from), y + row * (0.3 + rnd() * 0.4), 4 + rnd() * 5);
    g.fillStyle = 'rgba(58,34,14,.85)';
    g.fillRect(from, y, to - from, 3.5);
    g.fillStyle = 'rgba(255,236,200,.35)';
    g.fillRect(from, y + 3.5, to - from, 2);
    // Verschraubt auf den Spanten darunter
    for (let k = 0; k <= 4; k++) for (const v of [0.28, 0.72]) {
      g.fillStyle = 'rgba(52,42,34,.8)';
      g.beginPath();
      g.arc(from + 14 + ((to - from - 28) * (k + (k % 4 ? ((i % 3) - 1) * 0.3 : 0))) / 4 + (rnd() - 0.5) * 12, y + row * v, 4.2, 0, 7);
      g.fill();
    }
  }
  // Reifenabrieb, unten mehr als oben
  for (let i = 0; i < 260; i++) {
    const y = h * (1 - rnd() * rnd() * 0.85);
    g.strokeStyle = `rgba(70,46,28,${0.03 + rnd() * 0.06})`;
    g.lineWidth = 6 + rnd() * 20;
    const x = rnd() * w;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + (rnd() - 0.5) * 260, y - 60, x + (rnd() - 0.5) * 420, y - rnd() * 190);
    g.stroke();
  }
  // Dunkle Anfahrkante mit abgefahrener Beschichtung
  const kick = 0.5 * m;
  g.fillStyle = '#3b2820';
  g.fillRect(0, h - kick, w, kick);
  for (let i = 0; i < 420; i++) {
    g.strokeStyle = rnd() < 0.3 ? `rgba(176,116,78,${0.1 + rnd() * 0.4})` : `rgba(20,14,12,${0.1 + rnd() * 0.3})`;
    g.lineWidth = 1 + rnd() * 3;
    const [x, y] = [rnd() < 0.5 ? rnd() * w : w * (0.25 + rnd() * 0.5), h - rnd() * kick];
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (rnd() - 0.5) * 30, y - 10 - rnd() * 50);
    g.stroke();
  }
  // Kreide: verwischte Bögen, wie sie beim Einmessen der Wendestelle entstehen
  const chalk = (points: [number, number][]) => {
    for (let k = 0; k < 60; k++) {
      g.strokeStyle = `rgba(250,248,240,${0.02 + rnd() * 0.045})`;
      g.lineWidth = 2 + rnd() * 10;
      const [ox, oy] = [(rnd() - 0.5) * 24, (rnd() - 0.5) * 24];
      const [a, b, d, e] = points.map(([x, y]) => [joint + x * m + ox, h - y * m + oy] as const);
      g.beginPath();
      g.moveTo(...a!);
      g.bezierCurveTo(...b!, ...d!, ...e!);
      g.stroke();
    }
  };
  chalk([[-1.5, 0.55], [-1.5, 1.3], [-1.7, 1.55], [-2.05, 1.62]]);
  chalk([[-2.05, 1.62], [-1.75, 1.85], [-1.3, 1.8], [-1.05, 1.3]]);
  chalk([[-1.05, 1.3], [-0.75, 1.75], [-0.45, 1.8], [-0.12, 1.72]]);
  chalk([[0.1, 1.72], [0.5, 1.95], [1.2, 1.8], [1.5, 1.35]]);
  g.fillStyle = 'rgba(22,12,6,.95)';
  g.fillRect(joint - 5, 0, 10, h);
  return (pipe = keep(colorTexture(c)));
}

let patina: THREE.CanvasTexture | undefined;

/** Staub und Laufspuren auf dem Teppich: große, weiche Flecken gegen das Kachelmuster */
export function carpetPatina(): THREE.CanvasTexture {
  if (patina) return patina;
  const [c, g] = canvas(1024, 640);
  const rnd = random(407);
  for (let i = 0; i < 190; i++) {
    const [x, y, r] = [rnd() * 1024, rnd() * 640, 25 + rnd() * 130];
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    const tone = rnd() < 0.5 ? '14,14,17' : '176,174,170';
    f.addColorStop(0, `rgba(${tone},${0.02 + rnd() * 0.03})`);
    f.addColorStop(1, `rgba(${tone},0)`);
    g.fillStyle = f;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  return (patina = keep(colorTexture(c)));
}

let backdrop: THREE.CanvasTexture | undefined;

/**
 * Aussicht hinter den echten Bäumen: heller Himmel, Herbstwald, Häuser und der Bauzaun am
 * Parkplatz. Bildhöhe entspricht `height` Metern, der Boden liegt an der Unterkante.
 */
export function autumnBackdrop(length: number, height: number): THREE.CanvasTexture {
  if (backdrop) return backdrop;
  const w = 4096;
  const m = w / length;
  const h = Math.round(height * m);
  const [c, g] = canvas(w, h);
  const rnd = random(408);
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#dfe6ea');
  sky.addColorStop(1, '#f1f4f4');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const y = (metre: number) => h - metre * m;

  const tree = (x: number, tall: number, wide: number, [hue, sat, light]: [number, number, number], slim = false) => {
    g.fillStyle = 'rgba(70,56,46,.8)';
    g.fillRect(x - 0.12 * m, y(tall * 0.6), 0.24 * m, tall * 0.6 * m);
    for (let k = 0; k < 900; k++) {
      const [a, reach] = [rnd() * 6.3, Math.sqrt(rnd())];
      const up = Math.sin(a) * reach;
      const px = x + Math.cos(a) * reach * wide * m * (slim ? 1 - (up + 1) * 0.32 : 1);
      g.fillStyle = `hsla(${hue + (rnd() - 0.5) * 16},${sat + (rnd() - 0.5) * 16}%,${light + up * 8 + (rnd() - 0.5) * 16}%,.85)`;
      g.beginPath();
      g.ellipse(px, y(tall * 0.6 + up * tall * 0.42), 1.5 + rnd() * 4, 1.5 + rnd() * 3, rnd() * 3, 0, 7);
      g.fill();
    }
  };
  // Drei Reihen, nach hinten blasser
  const tones: [number, number, number][] = [[44, 78, 55], [52, 72, 56], [72, 40, 45], [88, 32, 40], [30, 66, 52], [100, 26, 38]];
  for (let i = 0; i < 90; i++) tree(rnd() * w, 9 + rnd() * 5, 2 + rnd() * 1.8, [70 + rnd() * 50, 16, 66]);
  // Häuser mit hellen Wänden zwischen den Bäumen
  for (const [at, width, tall, roof] of [[0.36, 11, 5.4, '#6b6676'], [0.47, 15, 7, '#8d8f96'], [0.68, 10, 5, '#7d5a4c']] as const) {
    const [x, half] = [at * w, (width / 2) * m];
    g.fillStyle = '#eceae4';
    g.fillRect(x - half, y(tall), 2 * half, tall * m);
    g.fillStyle = roof;
    g.beginPath();
    g.moveTo(x - half - 6, y(tall));
    g.lineTo(x - half * 0.72, y(tall + 2.4));
    g.lineTo(x + half * 0.72, y(tall + 2.4));
    g.lineTo(x + half + 6, y(tall));
    g.fill();
    g.fillStyle = '#6f7a84';
    for (let floor = 1.1; floor + 1.4 < tall; floor += 2.4) for (let k = -2; k <= 2; k++) g.fillRect(x + (k * half) / 2.7 - 0.45 * m, y(floor + 1.3), 0.9 * m, 1.3 * m);
  }
  for (let i = 0; i < 74; i++) tree(rnd() * w, 6 + rnd() * 5, 1.4 + rnd() * 1.6, tones[Math.floor(rnd() * tones.length)]!, rnd() < 0.3);
  // Rechts steht der Wald dicht, dort blickt man in Büsche statt auf den Parkplatz.
  for (let i = 0; i < 60; i++) tree(w * (0.58 + rnd() * 0.42), 5 + rnd() * 6, 1.6 + rnd() * 1.6, tones[Math.floor(rnd() * tones.length)]!, rnd() < 0.3);
  // Mauer und rot-weiße Absperrung am Ende des Parkplatzes
  g.fillStyle = '#b9b6ae';
  g.fillRect(0, y(0.9), w * 0.6, 0.9 * m);
  for (let x = 0; x < w * 0.6; x += 0.5 * m) {
    g.fillStyle = Math.round(x / (0.5 * m)) % 2 ? '#d8453c' : '#f7f5f1';
    g.fillRect(x, y(1.9), 0.5 * m, 0.55 * m);
  }
  g.fillStyle = '#6d7a3c';
  g.fillRect(w * 0.6, y(0.5), w * 0.4, 0.5 * m);
  return (backdrop = keep(colorTexture(c)));
}

let lot: THREE.CanvasTexture | undefined;

/** Nasser heller Parkplatz mit Laub; rechts Wiese. Ränder laufen in die Kulisse. */
export function parkingLot(width: number, depth: number): THREE.CanvasTexture {
  if (lot) return lot;
  const w = 2048;
  const m = w / width;
  const h = Math.round(depth * m);
  const [c, g] = canvas(w, h);
  const rnd = random(409);
  g.fillStyle = '#c6c9c8';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#7f8a45';
  g.fillRect(w * 0.58, 0, w * 0.42, h);
  g.fillRect(0, h - 5 * m, w, 5 * m);
  g.fillStyle = '#f5f6f4';
  for (let x = 4 * m; x < w * 0.56; x += 2.6 * m) for (const y of [h - 14 * m, h - 25 * m]) g.fillRect(x, y, 0.14 * m, 5 * m);
  for (let i = 0; i < 9000; i++) {
    const near = rnd() < 0.7;
    const [x, y] = [rnd() * w, near ? h - rnd() * 7 * m : rnd() * h];
    g.fillStyle = near || x > w * 0.56 ? `hsla(${34 + rnd() * 44},${55 + rnd() * 25}%,${42 + rnd() * 20}%,.7)` : `rgba(${rnd() < 0.5 ? '120,122,124' : '225,228,230'},.12)`;
    g.beginPath();
    g.ellipse(x, y, near ? 2 + rnd() * 4 : 5 + rnd() * 26, near ? 1 + rnd() * 3 : 2 + rnd() * 8, rnd() * 3, 0, 7);
    g.fill();
  }
  return (lot = keep(colorTexture(c)));
}
