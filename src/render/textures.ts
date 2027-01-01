import * as THREE from 'three';

/** Fester Zufall: Parkplatz und Strecke sehen bei jedem Start gleich aus. */
export function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvas(width: number, height = width): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return [c, c.getContext('2d')!];
}

export function colorTexture(source: HTMLCanvasElement, tiled = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(source);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  if (tiled) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Für Höhen und Transparenz: Werte, keine Farben. */
export function dataTexture(source: HTMLCanvasElement, tiled = false): THREE.CanvasTexture {
  const t = colorTexture(source, tiled);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** Teure Texturen nur einmal berechnen, auch wenn die Welt neu aufgebaut wird. */
function once<T>(make: () => T): () => T {
  let value: T | undefined;
  return () => (value ??= make());
}

function blob(g: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, alpha: number): void {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, `rgba(${rgb},${alpha})`);
  f.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = f;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
}

/** Weicher runder Fleck: Schatten unter dem Auto, Ölflecken. */
export const softSpot = once(() => {
  const [c, g] = canvas(128);
  g.fillStyle = '#000';
  g.fillRect(0, 0, 128, 128);
  blob(g, 64, 64, 64, '255,255,255', 1);
  return dataTexture(c);
});

/** Abgefahrene Farbe: Transparenz für Markierungen auf Asphalt. */
export const wornPaint = once(() => {
  const px = 512;
  const rnd = random(5);
  const [c, g] = canvas(px);
  g.fillStyle = '#f4f4f4';
  g.fillRect(0, 0, px, px);
  for (let i = 0; i < 5200; i++) {
    const v = Math.floor(rnd() * 150);
    g.fillStyle = `rgba(${v},${v},${v},${0.25 + rnd() * 0.5})`;
    const r = 0.6 + rnd() * rnd() * 4;
    g.beginPath();
    g.ellipse(rnd() * px, rnd() * px, r, r * (0.4 + rnd() * 0.6), rnd() * 3, 0, 7);
    g.fill();
  }
  return dataTexture(c, true);
});

interface Cutout {
  map: THREE.Texture;
  alpha: THREE.Texture;
}

/** Zweig mit einzelnen, gemaserten Blättern. Farbe und Umriss getrennt: So entstehen keine dunklen Ränder. */
export const leafCluster = once((): Cutout => {
  const px = 512;
  const rnd = random(33);
  const [c, g] = canvas(px);
  const [a, k] = canvas(px);
  g.fillStyle = '#4c6a2a';
  g.fillRect(0, 0, px, px);
  k.fillStyle = '#000';
  k.fillRect(0, 0, px, px);
  const leaf = (x: number, y: number, turn: number, size: number) => {
    const hue = 76 + rnd() * 26;
    const light = 24 + rnd() * 20;
    for (const l of [g, k]) {
      l.save();
      l.translate(x, y);
      l.rotate(turn);
      l.beginPath();
      l.moveTo(-size, 0);
      l.bezierCurveTo(-size * 0.5, -size * 0.72, size * 0.45, -size * 0.55, size, 0);
      l.bezierCurveTo(size * 0.45, size * 0.55, -size * 0.5, size * 0.72, -size, 0);
      if (l === k) l.fillStyle = '#fff';
      else {
        const f = l.createLinearGradient(0, -size * 0.5, 0, size * 0.5);
        f.addColorStop(0, `hsl(${hue},44%,${light + 9}%)`);
        f.addColorStop(0.49, `hsl(${hue},46%,${light + 2}%)`);
        f.addColorStop(0.51, `hsl(${hue},48%,${light - 6}%)`);
        f.addColorStop(1, `hsl(${hue},46%,${light - 2}%)`);
        l.fillStyle = f;
      }
      l.fill();
      if (l === g) {
        l.strokeStyle = `hsla(${hue - 8},38%,${light + 20}%,.65)`;
        l.lineWidth = 1.4;
        l.beginPath();
        l.moveTo(-size, 0);
        l.lineTo(size * 0.9, 0);
        for (let i = -2; i < 3; i++) for (const s of [-1, 1]) {
          l.moveTo(i * size * 0.28, 0);
          l.lineTo((i * 0.28 + 0.26) * size, s * size * 0.32);
        }
        l.stroke();
      }
      l.restore();
    }
  };
  for (let i = 0; i < 125; i++) {
    const angle = rnd() * Math.PI * 2;
    const reach = Math.sqrt(rnd()) * 212;
    leaf(256 + Math.cos(angle) * reach, 256 + Math.sin(angle) * reach, angle + (rnd() - 0.5) * 1.6, 20 + rnd() * 17);
  }
  return { map: colorTexture(c), alpha: dataTexture(a) };
});

/** Tannenzweig: Mittelast mit Nadelreihen */
export const needleBranch = once((): Cutout => {
  const [w, h] = [512, 320];
  const rnd = random(34);
  const [c, g] = canvas(w, h);
  const [a, k] = canvas(w, h);
  g.fillStyle = '#2c4426';
  g.fillRect(0, 0, w, h);
  k.fillStyle = '#000';
  k.fillRect(0, 0, w, h);
  const twig = (x: number, y: number, turn: number, long: number) => {
    for (let i = 0; i < long; i += 2.2) {
      for (const s of [-1, 1]) {
        const px = x + Math.cos(turn) * i;
        const py = y + Math.sin(turn) * i;
        const n = turn + s * (0.75 + rnd() * 0.35);
        const size = 13 + rnd() * 8;
        g.strokeStyle = `hsl(${104 + rnd() * 26},${26 + rnd() * 14}%,${17 + rnd() * 19}%)`;
        k.strokeStyle = '#fff';
        for (const l of [g, k]) {
          l.lineWidth = 3;
          l.beginPath();
          l.moveTo(px, py);
          l.lineTo(px + Math.cos(n) * size, py + Math.sin(n) * size);
          l.stroke();
        }
      }
    }
  };
  twig(4, h / 2, 0, 480);
  for (let x = 40; x < 430; x += 30) for (const s of [-1, 1]) twig(x, h / 2, s * (0.75 + rnd() * 0.15), (1 - x / 520) * 175);
  return { map: colorTexture(c), alpha: dataTexture(a) };
});

/** Verwitterte Bretter für den Fahrerstand */
export const planks = once(() => {
  const px = 1024;
  const rnd = random(8);
  const [c, g] = canvas(px, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    g.fillStyle = `hsl(${27 + rnd() * 6},${24 + rnd() * 10}%,${40 + rnd() * 12}%)`;
    g.fillRect(0, y, px, 32);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(${rnd() > 0.5 ? '30,18,8' : '225,200,165'},${0.05 + rnd() * 0.12})`;
      g.fillRect(rnd() * px - 200, y + 2 + rnd() * 27, 150 + rnd() * 500, 1 + rnd() * 1.5);
    }
    g.fillStyle = 'rgba(12,8,4,.85)';
    g.fillRect(0, y, px, 2.5);
    const joint = rnd() * px;
    g.fillRect(joint, y, 3, 32);
    g.fillStyle = 'rgba(40,40,42,.9)';
    for (const dx of [-12, 14]) for (const dy of [9, 24]) {
      g.beginPath();
      g.arc(joint + dx, y + dy, 2, 0, 7);
      g.fill();
    }
  }
  return colorTexture(c, true);
});

export function labelTexture(text: string, background: string, color: string, width = 128, height = 128): THREE.CanvasTexture {
  const [c, g] = canvas(width, height);
  g.fillStyle = background;
  g.fillRect(0, 0, width, height);
  g.fillStyle = color;
  g.font = `700 ${height * 0.72}px "Barlow Semi Condensed", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // Lange Wörter schmaler setzen statt abzuschneiden
  const fit = Math.min(1, (width * 0.9) / g.measureText(text).width);
  g.translate(width / 2, height * 0.55);
  g.scale(fit, fit);
  g.fillText(text, 0, 0);
  return colorTexture(c);
}

/** Nadelfilz: fast schwarz, mit hellen Fasern und leicht fleckig. Eine Kachel ist 2 m groß. */
export const carpetTexture = once(() => {
  const size = 1024;
  const [c, g] = canvas(size);
  g.fillStyle = '#2b2b2c';
  g.fillRect(0, 0, size, size);
  const rnd = random(91);
  // Flecken über den Rand hinweg, damit die Kachel nahtlos bleibt
  for (let i = 0; i < 90; i++) {
    const [x, y, r] = [rnd() * size, rnd() * size, 40 + rnd() * 150];
    const [tone, alpha] = [rnd() < 0.5 ? '12,12,13' : '92,90,88', 0.05 + rnd() * 0.07];
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) blob(g, x + dx, y + dy, r, tone, alpha);
  }
  const image = g.getImageData(0, 0, size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const grain = (rnd() - 0.5) * 30 + (rnd() < 0.02 ? 34 : 0);
    for (let k = 0; k < 3; k++) image.data[i + k] = Math.max(0, image.data[i + k]! + grain);
  }
  g.putImageData(image, 0, 0);
  const t = colorTexture(c, true);
  t.userData.shared = true;
  return t;
});

/** Gestrichene Betondecke; `lamps` in Anteilen der Fläche, `size` in m */
/** Festgefahrener Lehm: warmes Ockerbraun mit Klümpchen und losem Staub. Eine Kachel ist 3 m groß. */
export const clayTexture = once(() => {
  const size = 1024;
  const [c, g] = canvas(size);
  g.fillStyle = '#a8794a';
  g.fillRect(0, 0, size, size);
  const rnd = random(23);
  const wrapped = (draw: (dx: number, dy: number) => void) => {
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) draw(dx, dy);
  };
  for (let i = 0; i < 130; i++) {
    const [x, y, r] = [rnd() * size, rnd() * size, 30 + rnd() * 170];
    const [tone, alpha] = [rnd() < 0.5 ? '112,72,38' : '206,164,112', 0.08 + rnd() * 0.14];
    wrapped((dx, dy) => blob(g, x + dx, y + dy, r, tone, alpha));
  }
  // Kratzer von Reifen und Unterboden
  for (let i = 0; i < 150; i++) {
    const [x, y, a, l] = [rnd() * size, rnd() * size, rnd() * 6.3, 20 + rnd() * 110];
    g.strokeStyle = `rgba(${rnd() < 0.5 ? '92,58,30' : '214,176,126'},${0.06 + rnd() * 0.12})`;
    g.lineWidth = 1 + rnd() * 2.5;
    wrapped((dx, dy) => {
      g.beginPath();
      g.moveTo(x + dx, y + dy);
      g.lineTo(x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l);
      g.stroke();
    });
  }
  // Erdklümpchen: oben hell, darunter ein kleiner Schatten
  for (let i = 0; i < 5200; i++) {
    const [x, y, r] = [rnd() * size, rnd() * size, 0.7 + rnd() ** 3 * 4.2];
    g.fillStyle = `rgba(62,36,16,${0.25 + rnd() * 0.35})`;
    g.beginPath();
    g.ellipse(x + r * 0.5, y + r * 0.6, r, r * 0.8, rnd() * 3, 0, 7);
    g.fill();
    g.fillStyle = `hsla(${26 + rnd() * 8},${36 + rnd() * 16}%,${42 + rnd() * 20}%,.85)`;
    g.beginPath();
    g.ellipse(x, y, r, r * 0.75, rnd() * 3, 0, 7);
    g.fill();
  }
  const image = g.getImageData(0, 0, size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const grain = (rnd() - 0.5) * 30;
    for (let k = 0; k < 3; k++) image.data[i + k] = image.data[i + k]! + grain;
  }
  g.putImageData(image, 0, 0);
  const t = colorTexture(c, true);
  t.userData.shared = true;
  return t;
});

export function ceilingTexture(lamps: { x: number; y: number }[], size: { x: number; y: number }): THREE.CanvasTexture {
  const [w, h] = [1024, Math.round((1024 * size.y) / size.x)];
  const [c, g] = canvas(w, h);
  g.fillStyle = '#96948f';
  g.fillRect(0, 0, w, h);
  const rnd = random(57);
  for (let i = 0; i < 160; i++) blob(g, rnd() * w, rnd() * h, 14 + rnd() * 70, rnd() < 0.6 ? '86,84,80' : '196,194,188', 0.05 + rnd() * 0.1);
  const m = w / size.x;
  for (const p of lamps) {
    g.save();
    g.translate(p.x * w, p.y * h);
    g.scale(1.7, 1);
    blob(g, 0, 0, 1.15 * m, '255,254,248', 0.62);
    g.restore();
  }
  return colorTexture(c);
}

/** Schräge Warnstreifen, gelb und schwarz; einmal quer = 0,4 m */
export const hazardTexture = once(() => {
  const [c, g] = canvas(256, 64);
  g.fillStyle = '#f0bd14';
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#17181a';
  for (let x = -128; x < 256; x += 128) {
    g.beginPath();
    g.moveTo(x, 64);
    g.lineTo(x + 64, 64);
    g.lineTo(x + 128, 0);
    g.lineTo(x + 64, 0);
    g.fill();
  }
  const t = colorTexture(c, true);
  t.userData.shared = true;
  return t;
});

export type ClubStyle = 'white' | 'red' | 'black';

const clubTextures = new Map<ClubStyle, THREE.CanvasTexture>();

/** Vereinsbanner in den Farben von mcc-fellbach.de, nur als Schriftzug */
export function clubTexture(style: ClubStyle): THREE.CanvasTexture {
  const known = clubTextures.get(style);
  if (known) return known;
  const [red, ink, paper] = ['#cf0302', '#111111', '#ffffff'];
  const look = { white: [paper, red, ink, red], red: [red, paper, paper, paper], black: [ink, '#f0312c', paper, red] } as const;
  const [ground, first, second, stripe] = look[style];
  const [width, height] = [1536, 320];
  const [c, g] = canvas(width, height);
  g.fillStyle = ground;
  g.fillRect(0, 0, width, height);
  g.fillStyle = stripe;
  g.fillRect(0, 22, width, 12);
  g.fillRect(0, height - 34, width, 12);
  g.textBaseline = 'middle';
  g.font = '700 196px "Barlow Semi Condensed", sans-serif';
  const gap = 46;
  const [a, b] = [g.measureText('MCC').width, g.measureText('FELLBACH').width];
  const left = (width - a - gap - b) / 2;
  g.fillStyle = first;
  g.fillText('MCC', left, 136);
  g.fillStyle = second;
  g.fillText('FELLBACH', left + a + gap, 136);
  g.textAlign = 'center';
  g.font = '600 52px "Barlow Semi Condensed", sans-serif';
  g.fillText('RC-CAR-VEREIN SEIT 2001', width / 2, 252);
  const texture = colorTexture(c);
  clubTextures.set(style, texture);
  return texture;
}
