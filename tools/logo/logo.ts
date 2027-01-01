/**
 * Zeichnet das Logo: ein Rad, links Slick für Asphalt und Teppich, rechts Stollen für Lehm.
 * `erzeugen.cjs` ruft `window.logo` auf und schreibt die Bilddateien.
 */
import '@fontsource/barlow-semi-condensed/500-italic.css';
import '@fontsource/barlow-semi-condensed/700-italic.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildWheel } from '../../src/render/wheel';

const NIGHT = '#101d2e';
const CREAM = '#fbf3df';
const DIRT = ['#f2722b', '#c4511c'] as const;

interface Tyres {
  slick: HTMLCanvasElement;
  studs: HTMLCanvasElement;
  coarse: HTMLCanvasElement;
}

const STYLE = { radius: 1, width: 0.95, rim: 0.6, spokes: 5, double: false, color: 0xf6f0e0, metal: false, slick: true };

/** Reifen mit durchsichtigem Hintergrund. `knobs`: Stollen am Umfang, 0 = Slick */
function tyre(knobs: number): HTMLCanvasElement {
  const size = 2048;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(size, size);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.7;
  const key = new THREE.DirectionalLight(0xfff2dc, 3.4);
  key.position.set(2, 4, 3);
  const rim = new THREE.DirectionalLight(0x9fd0ff, 3.5);
  rim.position.set(-3, 2, 1);
  const wheel = new THREE.Group();
  wheel.add(buildWheel(STYLE));
  const rubber = new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.85 });
  const long = (0.56 * 2 * Math.PI) / (knobs || 1);
  for (let i = 0; i < knobs; i++) for (let row = 0; row < 5; row++) {
    const a = ((i + (row % 2) / 2) / knobs) * 2 * Math.PI;
    const knob = new THREE.Mesh(new THREE.BoxGeometry(0.24, long, 0.14), rubber);
    knob.position.set(Math.cos(a) * 1.05, Math.sin(a) * 1.05, -0.4 + row * 0.2);
    knob.rotation.z = a;
    wheel.add(knob);
  }
  wheel.rotation.set(0.12, 0.5, 0);
  scene.add(key, rim, wheel);
  const camera = new THREE.PerspectiveCamera(25, 1, 0.01, 50);
  camera.position.set(0, 0, 6.2);
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
  const [c, g] = sheet(size, size);
  g.drawImage(renderer.domElement, 0, 0);
  renderer.dispose();
  return c;
}

/** Schneidet leere Ränder ab, damit der Schriftzug genau sitzt. */
function trim(source: HTMLCanvasElement): HTMLCanvasElement {
  const [c, g] = sheet(source.width, source.height);
  g.drawImage(source, 0, 0);
  const { data } = g.getImageData(0, 0, c.width, c.height);
  let [x0, y0, x1, y1] = [c.width, c.height, 0, 0];
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    if (data[(y * c.width + x) * 4 + 3]! < 8) continue;
    [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
  }
  const [out, o] = sheet(x1 - x0 + 1, y1 - y0 + 1);
  o.drawImage(c, -x0, -y0);
  return out;
}

function sheet(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  Object.assign(c, { width, height });
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  return [c, g];
}

/** Das Bild im Quadrat 0…1. `small`: ohne Erdklumpen, mit gröberen Stollen, für 48 Pixel und weniger. */
function picture(g: CanvasRenderingContext2D, { slick, studs, coarse }: Tyres, small: boolean): void {
  const asphalt = g.createLinearGradient(0, 0, 0, 1);
  asphalt.addColorStop(0, '#22bccf');
  asphalt.addColorStop(1, '#0a6f8f');
  /** Eine Hälfte links oder rechts der schrägen Trennlinie */
  const half = (side: 0 | 1, draw: () => void) => {
    g.save();
    g.beginPath();
    g.moveTo(0.6, 0);
    g.lineTo(side, 0);
    g.lineTo(side, 1);
    g.lineTo(0.4, 1);
    g.clip();
    draw();
    g.restore();
  };
  const scale = small ? 1.12 : 1.04;
  const wheel = (image: HTMLCanvasElement) => g.drawImage(image, (1 - scale) / 2, (1 - scale) / 2, scale, scale);
  half(0, () => {
    g.fillStyle = asphalt;
    g.fillRect(0, 0, 1, 1);
    wheel(slick);
  });
  half(1, () => {
    g.fillStyle = DIRT[0];
    g.fillRect(0, 0, 1, 1);
    g.fillStyle = DIRT[1];
    if (!small) for (const [x, y, r] of [[0.55, 1.02, 0.14], [0.75, 1.03, 0.16], [0.97, 0.95, 0.17]] as const) {
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    }
    wheel(small ? coarse : studs);
  });
  g.strokeStyle = CREAM;
  g.lineWidth = small ? 0.045 : 0.022;
  g.beginPath();
  g.moveTo(0.604, -0.02);
  g.lineTo(0.396, 1.02);
  g.stroke();
}

/** App-Icon. `margin`: Luft um die Kachel, wie macOS sie verlangt */
function icon(tyres: Tyres, size: number, margin: number): HTMLCanvasElement {
  const [big, g] = sheet(size * 4, size * 4);
  const inner = big.width * (1 - 2 * margin);
  g.translate(big.width * margin, big.width * margin);
  g.beginPath();
  g.roundRect(0, 0, inner, inner, inner * 0.226);
  g.clip();
  g.scale(inner, inner);
  picture(g, tyres, size <= 48);
  // Schrittweise halbieren, sonst flimmern die feinen Kanten.
  let from = big;
  while (from.width > size) {
    const [half, h] = sheet(from.width / 2, from.width / 2);
    h.drawImage(from, 0, 0, half.width, half.height);
    from = half;
  }
  return from;
}

function wordmark(tyres: Tyres, dark: boolean): HTMLCanvasElement {
  const [c, g] = sheet(1560, 360);
  g.drawImage(icon(tyres, 320, 0), 20, 20);
  g.fillStyle = dark ? CREAM : NIGHT;
  g.textBaseline = 'alphabetic';
  g.font = 'italic 700 232px "Barlow Semi Condensed"';
  g.fillText('LateApex', 392, 258);
  const x = 392 + g.measureText('LateApex').width;
  g.font = 'italic 500 232px "Barlow Semi Condensed"';
  g.fillText('RC', x, 258);
  return trim(c);
}

declare global {
  interface Window {
    logo?: (kind: 'icon' | 'wordmark', a: number, b?: number) => string;
  }
}

await Promise.all([700, 500].map((w) => document.fonts.load(`italic ${w} 232px "Barlow Semi Condensed"`)));
const tyres: Tyres = { slick: tyre(0), studs: tyre(22), coarse: tyre(13) };
window.logo = (kind, a, b = 0) => (kind === 'icon' ? icon(tyres, a, b) : wordmark(tyres, a === 1)).toDataURL('image/png');
