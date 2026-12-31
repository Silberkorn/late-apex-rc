import * as THREE from 'three';
import { lerp } from '../core/math';
import { BodySurface, cap, glassMaterial, patch, skin, type BodyShape } from './bodyShape';
import { canvas, colorTexture } from './textures';

export const AXLE = 0.1285;
export const WHEEL_RADIUS = 0.032;

/** Tourenwagen 1/10: flache Haube, kurze Überhänge, hohes Heck */
const SHAPE: BodyShape = {
  nose: 0.222, tail: -0.214, sill: 0.0135, wheel: WHEEL_RADIUS, arch: 0.0375, axles: [AXLE, -AXLE], crown: 0.0045,
  top: [[-0.214, 0.064], [-0.2, 0.08], [-0.165, 0.0855], [-0.128, 0.088], [-0.066, 0.1115], [-0.015, 0.118], [0.03, 0.1135], [0.106, 0.0785], [0.16, 0.0705], [0.2, 0.0545], [0.222, 0.0385]],
  shoulder: [[-0.214, 0.056], [-0.19, 0.071], [-0.12, 0.0775], [-0.03, 0.0745], [0.07, 0.0735], [0.128, 0.0745], [0.165, 0.0655], [0.2, 0.0475], [0.222, 0.0325]],
  width: [[-0.214, 0.079], [-0.19, 0.0895], [-0.128, 0.0935], [-0.05, 0.089], [0.05, 0.0885], [0.128, 0.0925], [0.18, 0.0875], [0.208, 0.0745], [0.222, 0.056]],
  roof: [[-0.214, 0.069], [-0.18, 0.08], [-0.128, 0.0775], [-0.066, 0.0605], [-0.015, 0.057], [0.03, 0.0595], [0.106, 0.0775], [0.17, 0.0795], [0.205, 0.066], [0.222, 0.047]],
};

const HALF_Z = 0.1;
const HIGH = 0.125;
const LENGTH = SHAPE.nose - SHAPE.tail;
/** Bildaufteilung: oben die Draufsicht, darunter rechte und linke Seite */
const uvTop = (p: THREE.Vector3): [number, number] => [(p.x - SHAPE.tail) / LENGTH, 0.75 - (p.z / HALF_Z) * 0.25];
const uvSide = (p: THREE.Vector3): [number, number] => [(p.x - SHAPE.tail) / LENGTH, (p.z > 0 ? 0.25 : 0) + (p.y / HIGH) * 0.25];

/** Lexankarosserie mit aufgesetzten Scheiben und Leuchten */
export function buildBody(color: number): THREE.Group {
  const surface = new BodySurface(SHAPE);
  const paint = new THREE.MeshPhysicalMaterial({ map: paintLivery(color), roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.1, side: THREE.DoubleSide });
  const plain = (c: number, roughness = 0.5) => new THREE.MeshPhysicalMaterial({ color: c, roughness, clearcoat: 0.8, side: THREE.DoubleSide });
  const glass = glassMaterial();
  const group = new THREE.Group();
  const add = (g: THREE.BufferGeometry, m: THREE.Material, shadow = false) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  for (const g of skin(surface, uvSide, uvTop, 170)) add(g, paint, true);
  add(cap(surface, SHAPE.nose, 0.006), plain(0xf4f4f1), true);
  add(cap(surface, SHAPE.tail, -0.004), plain(color), true);

  const lid = (x0: number, x1: number, k: number, lift = 0.0005) => patch((u, v) => surface.lid(lerp(x0, x1, u), lerp(-k, k, v)), 14, 14, lift);
  add(lid(0.036, 0.1, 0.93), glass);
  add(lid(-0.119, -0.07, 0.9), glass);
  for (const sign of [-1, 1]) {
    // Fensterflächen: vordere und hintere Kante schräg wie die Säulen
    const window = (low: [number, number], high: [number, number]) =>
      patch((u, v) => surface.band(lerp(lerp(low[0], low[1], u), lerp(high[0], high[1], u), v), lerp(0.13, 0.9, v), sign), 14, 8, 0.0005);
    add(window([-0.009, 0.082], [-0.009, 0.04]), glass);
    add(window([-0.095, -0.016], [-0.064, -0.016]), glass);
    const side = (x0: number, x1: number, t0: number, t1: number) => patch((u, v) => surface.side(lerp(x0, x1, u), lerp(t0, t1, v), sign), 12, 6, 0.0006);
    const lamp = new THREE.MeshPhysicalMaterial({ color: 0xf5f8ff, roughness: 0.08, clearcoat: 1, emissive: 0xfff3d0, emissiveIntensity: 0.35, side: THREE.DoubleSide });
    // Dunkles Gehäuse, darin die Leuchte
    add(side(0.182, 0.2205, 0.5, 0.97), glass);
    add(patch((u, v) => surface.side(lerp(0.188, 0.217, u), lerp(0.6, 0.88, v), sign), 12, 6, 0.0011), lamp);
    // Kühlöffnung und Kotflügelentlüftung
    add(side(0.076, 0.088, 0.35, 0.62), plain(0x101214, 0.8));
  }
  const nose = (w: number, h: number, y: number, c: number, x = SHAPE.nose + 0.0032) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.004, h, w), plain(c, 0.7));
    m.position.set(x, y, 0);
    group.add(m);
  };
  nose(0.074, 0.007, 0.0212, 0x0d0f11);
  return group;
}

const css = (color: number) => `#${color.toString(16).padStart(6, '0')}`;

function paintLivery(color: number): THREE.Texture {
  const W = 4096;
  const H = 2048;
  const [c, g] = canvas(W, H);
  const X = (x: number) => ((x - SHAPE.tail) / LENGTH) * W;
  type P = [number, number];
  const poly = (fill: string, points: P[]) => {
    g.fillStyle = fill;
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  };
  const line = (points: P[], width: number, tone = 'rgba(0,0,0,.6)') => {
    g.strokeStyle = tone;
    g.lineWidth = width;
    g.lineJoin = 'round';
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  /** Schrift; `flip` für Flächen, die von hinten betrachtet werden */
  const text = (label: string, x: number, y: number, size: number, fill: string, turn = 0, flip = false, italic = false, stretch = 1) => {
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    g.scale(flip ? -stretch : stretch, 1);
    g.fillStyle = fill;
    g.font = `${italic ? 'italic ' : ''}700 ${size}px "Barlow Semi Condensed", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, 0, 0);
    g.restore();
  };
  g.fillStyle = css(color);
  g.fillRect(0, 0, W, H);

  // Draufsicht
  const T = (x: number, z: number): P => [X(x), H * (0.25 + (z / HALF_Z) * 0.25)];
  const top = (fill: string, points: P[]) => poly(fill, points.map(([x, z]) => T(x, z)));
  // Weiße Front: zeigt aus der Ferne, wo vorn ist.
  top('#f6f6f3', [[0.118, 0.1], [0.23, 0.1], [0.23, -0.1], [0.118, -0.1], [0.148, 0]]);
  top('#15181c', [[0.111, 0.1], [0.118, 0.1], [0.148, 0], [0.118, -0.1], [0.111, -0.1], [0.141, 0]]);
  for (const z of [0.017, -0.017]) top('#f6f6f3', [[-0.22, z + 0.006], [0.142, z + 0.006], [0.142, z - 0.006], [-0.22, z - 0.006]]);
  for (const z of [0.0262, -0.0262]) top('#f6f6f3', [[-0.22, z + 0.001], [0.14, z + 0.001], [0.14, z - 0.001], [-0.22, z - 0.001]]);
  // Haubenfuge, Hutzen, Heckklappe
  line([T(0.104, 0.074), T(0.15, 0.0745), T(0.198, 0.058), T(0.204, 0), T(0.198, -0.058), T(0.15, -0.0745), T(0.104, -0.074)], 5);
  line([T(-0.124, 0.072), T(-0.196, 0.07), T(-0.196, -0.07), T(-0.124, -0.072)], 5);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) top('#101317', [[0.13 + i * 0.008, s * 0.036], [0.134 + i * 0.008, s * 0.036], [0.131 + i * 0.008, s * 0.058], [0.127 + i * 0.008, s * 0.058]]);
  const disc = (x: number, y: number, rx: number, ry: number) => {
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#15181c';
    g.lineWidth = 9;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, 7);
    g.fill();
    g.stroke();
  };
  disc(...T(-0.012, 0), 215, 225);
  text('7', ...T(-0.012, 0), 350, '#15181c', Math.PI / 2);
  text('RC-CLUB', ...T(0.176, 0), 120, '#15181c', Math.PI / 2, false, true);
  text('LATE APEX', ...T(-0.166, 0), 100, '#15181c', Math.PI / 2, false, true);
  // Karosseriehalter-Bohrungen mit Verstärkung
  for (const [x, z] of [[0.108, 0.05], [0.108, -0.05], [-0.132, 0.05], [-0.132, -0.05]] as const) {
    g.fillStyle = 'rgba(210,212,214,.9)';
    g.beginPath();
    g.arc(...T(x, z), 26, 0, 7);
    g.fill();
  }

  // Beide Seiten; die linke spiegelverkehrt, damit die Schrift außen richtig steht
  for (const [base, flip] of [[H * 0.75, false], [H, true]] as const) {
    const S = (x: number, y: number): P => [X(x), base - (y / HIGH) * H * 0.25];
    const side = (fill: string, points: P[]) => poly(fill, points.map(([x, y]) => S(x, y)));
    side('#f6f6f3', [[0.132, 0], [0.23, 0], [0.23, 0.125], [0.168, 0.125]]);
    side('#15181c', [[0.124, 0], [0.132, 0], [0.168, 0.125], [0.16, 0.125]]);
    side('#15181c', [[-0.22, 0], [0.124, 0], [0.1325, 0.032], [-0.22, 0.032]]);
    side('#f6f6f3', [[-0.22, 0.033], [0.1328, 0.033], [0.1338, 0.0355], [-0.22, 0.0355]]);
    side('rgba(255,255,255,.92)', [[-0.22, 0.05], [-0.15, 0.046], [-0.22, 0.044]]);
    text('LATE APEX RC', ...S(0.012, 0.0262), 40, '#f6f6f3', 0, flip, true, 2.3);
    // Türen, Tankdeckel, Griffe
    line([S(0.066, 0.0675), S(0.069, 0.02), S(-0.008, 0.02), S(-0.0125, 0.073)], 5);
    line([S(-0.0125, 0.073), S(-0.0135, 0.02), S(-0.078, 0.021), S(-0.094, 0.05), S(-0.097, 0.0755)], 5);
    line([S(0.108, 0.064), S(0.104, 0.05)], 5);
    for (const x of [0.001, -0.08]) line([S(x, 0.0615), S(x + 0.012, 0.061)], 11, 'rgba(15,18,22,.85)');
    disc(...S(0.031, 0.0535), 142, 62);
    text('7', ...S(0.031, 0.053), 98, '#15181c', 0, flip, false, 2.3);
    for (const [label, x] of [['AKKU', -0.032], ['MOTOR', -0.0635]] as const) {
      side('#f6f6f3', [[x - 0.0135, 0.0395], [x + 0.0135, 0.0395], [x + 0.0135, 0.0475], [x - 0.0135, 0.0475]]);
      text(label, ...S(x, 0.0433), 30, '#15181c', 0, flip, false, 2.3);
    }
    text('P. PILOT', ...S(-0.045, 0.0555), 22, '#f6f6f3', 0, flip, true, 2.3);
    // Schatten in der Radlaufkante
    for (const x of SHAPE.axles) {
      g.strokeStyle = 'rgba(0,0,0,.55)';
      g.lineWidth = 12;
      g.beginPath();
      g.ellipse(...S(x, WHEEL_RADIUS), (SHAPE.arch / LENGTH) * W, (SHAPE.arch / HIGH) * H * 0.25, 0, Math.PI, 2 * Math.PI);
      g.stroke();
    }
  }
  return colorTexture(c);
}
