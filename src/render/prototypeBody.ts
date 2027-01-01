import * as THREE from 'three';
import { lerp, smoothstep } from '../core/math';
import type { CarSpec } from '../sim/carSpec';
import { at, BodySurface, cap, glassMaterial, patch, type BodyShape, type Profile } from './bodyShape';
import { css, finish, Livery, Parts, wingProfile } from './gtBody';
import { canvas, colorTexture } from './textures';

const HIGH = 0.13;
const HALF_Z = 0.102;
const NOSE = 0.226;
const TAIL = -0.216;
const WHITE = '#f7f7f4';
const INK = '#15181c';
const DARK = '#1d2026';

/** Höhe zwischen den Radhäusern und Höhe der Radhäuser selbst */
const DECK: Profile = [[-0.216, 0.05], [-0.15, 0.056], [-0.09, 0.058], [-0.02, 0.055], [0.05, 0.049], [0.11, 0.041], [0.17, 0.0335], [0.205, 0.028], [0.226, 0.0225]];
const FENDER: Profile = [[-0.216, 0.062], [-0.17, 0.0785], [-0.125, 0.0835], [-0.085, 0.077], [-0.04, 0.061], [0.02, 0.0535], [0.06, 0.057], [0.095, 0.075], [0.13, 0.0815], [0.165, 0.0755], [0.195, 0.054], [0.215, 0.034], [0.226, 0.0255]];
const WIDTH: Profile = [[-0.216, 0.0905], [-0.17, 0.0945], [-0.1285, 0.0955], [-0.06, 0.0935], [0.03, 0.0925], [0.1, 0.0945], [0.1285, 0.0955], [0.18, 0.0945], [0.205, 0.0905], [0.219, 0.084], [0.226, 0.076]];
/** Schmale Kanzel, läuft hinten in den Grat der Motorhaube aus */
const ROOF: Profile = [[-0.21, 0.056], [-0.15, 0.076], [-0.09, 0.0955], [-0.04, 0.1045], [0, 0.1055], [0.03, 0.0985], [0.06, 0.079], [0.09, 0.05]];
const CAB: Profile = [[-0.21, 0.009], [-0.15, 0.0185], [-0.09, 0.034], [-0.04, 0.044], [0, 0.0465], [0.035, 0.044], [0.065, 0.036], [0.09, 0.022]];

/** Flacher breiter Körper: Oberseite ist eine Höhenfläche über x und z, die Seiten schließen darunter an. */
class FlatSurface extends BodySurface {
  constructor(spec: CarSpec) {
    const shape: BodyShape = { nose: NOSE, tail: TAIL, sill: 0.012, wheel: spec.wheelRadius, arch: 0.0365, axles: [spec.wheelbase / 2, -spec.wheelbase / 2], crown: 0, top: DECK, shoulder: FENDER, width: WIDTH, roof: WIDTH };
    super(shape);
  }

  override lid(x: number, k: number): THREE.Vector3 {
    const a = Math.abs(k);
    // Radhaus: steigt innen steil an, wölbt sich, fällt außen sanft ab.
    const swell = a < 0.76 ? smoothstep(0.47, 0.76, a) : 1 - 0.1 * ((a - 0.76) / 0.24) ** 2;
    const y = lerp(at(DECK, x), at(FENDER, x), swell) - 0.0045 * a ** 14;
    return new THREE.Vector3(x, y, k * at(WIDTH, x));
  }

  override side(x: number, t: number, sign: number): THREE.Vector3 {
    const { s } = this;
    let low = s.sill;
    for (const axle of s.axles) {
      const d = Math.abs(x - axle);
      if (d < s.arch) low = Math.max(low, s.wheel + Math.sqrt(s.arch ** 2 - d * d));
    }
    const edge = this.lid(x, 1);
    const y = lerp(Math.min(low, edge.y - 0.0008), edge.y, t);
    // Zwischen den Rädern ist die Flanke unten eingezogen.
    const tuck = 0.012 * smoothstep(0.03, 0.016, y) * smoothstep(0.086, 0.06, Math.abs(x));
    return new THREE.Vector3(x, y, sign * (edge.z - tuck));
  }

  override outline(x: number): THREE.Vector3[] {
    const steps = [0, 0.33, 0.66, 1];
    return [...steps.map((t) => this.side(x, t, -1)), ...Array.from({ length: 23 }, (_, i) => this.lid(x, (i - 11) / 12)), ...steps.map((t) => this.side(x, 1 - t, 1))];
  }

  /** Kanzel; w läuft von 0 (rechts unten) über das Dach bis 1 (links unten) */
  cabin(x: number, w: number): THREE.Vector3 {
    const a = w * Math.PI;
    const base = at(DECK, x) - 0.004;
    const round = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
    return new THREE.Vector3(x, base + Math.max(0, at(ROOF, x) - base) * round(Math.sin(a), 0.72), at(CAB, x) * round(Math.cos(a), 0.62));
  }
}

/** Karosserie eines Langstrecken-Prototyps, Mitte zwischen den Achsen bei x = 0 */
export function buildPrototypeBody(spec: CarSpec, brakeLight: THREE.Material): THREE.Group {
  const surface = new FlatSurface(spec);
  const parts = new Parts();
  const livery = paintLivery(spec.bodyColor);
  const paint = finish.paint(livery.texture());
  const [glass, carbon, dark, lamp, white, accent] = [glassMaterial(), finish.carbon(), finish.dark(), finish.lamp(), finish.flat(0xf7f7f4), finish.flat(spec.bodyColor)];
  const x = (u: number) => lerp(TAIL, NOSE, u);

  parts.add(patch((u, v) => surface.lid(x(u), v * 2 - 1), 130, 44, 0, livery.uvTop), paint);
  for (const sign of [-1, 1]) parts.add(patch((u, v) => surface.side(x(u), v, sign), 170, 7, 0, livery.uvSide), paint);
  parts.add(cap(surface, NOSE, 0.005), white);
  parts.add(cap(surface, TAIL, -0.001), dark);

  parts.wheelWells(surface.s, dark);

  // Kanzel mit umlaufender Scheibe
  const cabin = (x0: number, x1: number, w0: number, w1: number, m: THREE.Material, lift: number, nu = 20, nv = 20) =>
    parts.add(patch((u, v) => surface.cabin(lerp(x0, x1, u), lerp(w0, w1, v)), nu, nv, lift, livery.uvTop), m);
  cabin(-0.208, 0.09, 0, 1, paint, 0, 60, 26);
  cabin(0.024, 0.088, 0.02, 0.98, glass, 0.0005, 16, 26);
  for (const [a, b] of [[0.07, 0.3], [0.93, 0.7]] as const) {
    cabin(-0.022, 0.0215, a, b, glass, 0.0005, 10, 8);
    cabin(-0.062, -0.026, a, lerp(a, b, 0.86), glass, 0.0005, 8, 8);
  }
  // Lufthutze auf dem Dach
  const scoop = new THREE.Shape();
  scoop.moveTo(-0.006, 0.1).lineTo(-0.004, 0.1165).quadraticCurveTo(-0.03, 0.1185, -0.075, 0.096).lineTo(-0.07, 0.09);
  parts.plate(scoop, 0.026, 0, accent);
  parts.box([0.002, 0.0085, 0.021], [-0.0038, 0.1105, 0], dark);

  for (const sign of [-1, 1]) {
    const top = (x0: number, x1: number, k0: number, k1: number, m: THREE.Material, lift = 0.0007, nu = 8, nv = 5) =>
      parts.add(patch((u, v) => surface.lid(lerp(x0, x1, u), sign * lerp(k0, k1, v)), nu, nv, lift), m);
    const side = (x0: number, x1: number, t0: number, t1: number, m: THREE.Material, lift = 0.0009) =>
      parts.add(patch((u, v) => surface.side(lerp(x0, x1, u), lerp(t0, t1, v), sign), 14, 9, lift), m);
    // Schmale Leuchte vorn am Radhaus: ein liegender Strich mit Haken nach oben
    top(0.189, 0.2035, 0.6, 0.97, dark, 0.0006, 6, 10);
    top(0.1975, 0.2015, 0.62, 0.95, lamp, 0.0013, 2, 10);
    top(0.1905, 0.2015, 0.9, 0.95, lamp, 0.0013, 5, 2);
    // Entlüftungen über den Rädern
    for (let i = 0; i < 4; i++) for (const axle of [0.118, -0.118]) top(axle + i * 0.0085 * Math.sign(axle), axle + (i * 0.0085 + 0.0045) * Math.sign(axle), 0.72, 0.92, dark, 0.0006, 2, 4);
    // Einlass des Seitenkastens und dunkler Tunnel hinter dem Vorderrad
    top(0.036, 0.056, 0.56, 0.86, dark);
    side(0.066, 0.0895, 0.05, 0.86, dark);
    side(-0.0895, -0.064, 0.1, 0.7, dark);
    // Rückleuchten als senkrechte Striche außen, dazu ein kurzer Strich nach innen
    parts.box([0.004, 0.026, 0.0052], [TAIL - 0.0022, 0.0465, sign * 0.0865], brakeLight);
    parts.box([0.004, 0.0045, 0.03], [TAIL - 0.0022, 0.0572, sign * 0.0725], brakeLight);
    // Schweller, Spiegel auf dem Radhaus
    parts.box([0.165, 0.0035, 0.018], [0, 0.0115, sign * 0.0835], carbon);
    parts.box([0.004, 0.013, 0.0022], [0.088, 0.0785, sign * 0.071], dark, [0, 0, 0.35]);
    parts.box([0.008, 0.0068, 0.0165], [0.0855, 0.0868, sign * 0.0745], accent);
  }

  // Breite Frontlippe unter hohem Bug
  parts.box([0.03, 0.0025, 0.168], [0.2155, 0.01, 0], carbon);
  parts.box([0.006, 0.0045, 0.12], [NOSE + 0.0025, 0.0158, 0], dark);
  parts.box([0.4, 0.0035, 0.12], [0, 0.0095, 0], carbon);
  // Diffusor: steigt weit an, mit Leitblechen
  parts.box([0.058, 0.0025, 0.168], [-0.2, 0.0205, 0], carbon, [0, 0, -0.36]);
  const fence = new THREE.Shape();
  fence.moveTo(0.02, 0.011).lineTo(-0.03, 0.012).lineTo(-0.032, 0.033).lineTo(-0.024, 0.031);
  for (const z of [-0.082, -0.054, -0.027, 0.027, 0.054, 0.082]) parts.plate(fence, 0.0018, z, carbon, -0.2);

  addFinAndWing(parts, carbon, accent, white);
  for (const [px, pz] of [[0.15, 0.03], [0.15, -0.03], [-0.165, 0.036], [-0.165, -0.036]] as const) parts.add(new THREE.CylinderGeometry(0.0022, 0.0022, 0.011, 8), dark, [px, at(DECK, px) + 0.003, pz]);
  parts.add(new THREE.CylinderGeometry(0.0008, 0.0011, 0.07, 6), white, [-0.045, 0.135, 0.022], [0, 0, 0.12]);
  return parts.build();
}

/** Längsfinne von der Kanzel bis zum Heck; der breite, tiefe Flügel hängt daran und an den Endplatten. */
function addFinAndWing(parts: Parts, carbon: THREE.Material, accent: THREE.Material, white: THREE.Material): void {
  const fin = new THREE.Shape();
  fin.moveTo(-0.05, 0.098);
  fin.bezierCurveTo(-0.075, 0.112, -0.095, 0.1235, -0.125, 0.125);
  fin.lineTo(-0.236, 0.127).lineTo(-0.232, 0.1).quadraticCurveTo(-0.224, 0.078, -0.204, 0.052).lineTo(-0.15, 0.06);
  parts.plate(fin, 0.0026, 0, accent);
  // Startnummer beidseits auf der Finne
  const number = new THREE.MeshStandardMaterial({ map: finNumber(), roughness: 0.4 });
  for (const s of [-1, 1]) parts.add(new THREE.PlaneGeometry(0.0375, 0.0248), number, [-0.139, 0.1065, s * 0.0016], [0, s > 0 ? 0 : Math.PI, 0]);

  const [x, y] = [-0.192, 0.108];
  parts.plate(wingProfile(0.036, 0.004), 0.182, 0, carbon, x, y);
  parts.plate(wingProfile(0.017, 0.007), 0.182, 0, carbon, x - 0.034, y + 0.0065);
  const end = new THREE.Shape();
  end.moveTo(0.004, 0.006).lineTo(-0.05, 0.0165).quadraticCurveTo(-0.054, 0, -0.046, -0.02).lineTo(-0.03, -0.054).lineTo(0.012, -0.036).quadraticCurveTo(0.002, -0.02, 0.004, 0.006);
  for (const z of [-0.0915, 0.0915]) parts.plate(end, 0.0024, z, white, x, y);
}

function finNumber(): THREE.Texture {
  const [c, g] = canvas(512, 338);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 512, 338);
  g.strokeStyle = INK;
  g.lineWidth = 16;
  g.strokeRect(8, 8, 496, 322);
  g.fillStyle = INK;
  g.font = '700 330px "Barlow Semi Condensed", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('62', 256, 186);
  return colorTexture(c);
}

function paintLivery(color: number): Livery {
  const p = new Livery(TAIL, NOSE, HALF_Z, HIGH, css(color));
  // Weiße Front, dunkles Heck
  p.top(WHITE, [[0.085, 0.11], [0.24, 0.11], [0.24, -0.11], [0.085, -0.11], [0.13, 0]]);
  p.top(INK, [[0.077, 0.11], [0.085, 0.11], [0.13, 0], [0.085, -0.11], [0.077, -0.11], [0.122, 0]]);
  p.top(DARK, [[-0.24, 0.11], [-0.15, 0.11], [-0.19, 0], [-0.15, -0.11], [-0.24, -0.11]]);
  p.top(WHITE, [[-0.15, 0.11], [-0.143, 0.11], [-0.183, 0], [-0.143, -0.11], [-0.15, -0.11], [-0.19, 0]]);
  // Mittelstreifen auf Bug und Kanzel
  p.top(css(color), [[0.135, 0.017], [0.24, 0.017], [0.24, -0.017], [0.135, -0.017]]);
  p.topNumber('62', [0.176, 0], 0.036);
  p.top(WHITE, [[-0.05, 0.03], [0.03, 0.03], [0.03, 0.022], [-0.05, 0.022]], true);
  p.topLine([[0.06, 0.05], [0.1, 0.045], [0.2, 0.045]]);
  p.topLine([[-0.07, 0], [-0.07, 0.05], [-0.2, 0.05]]);

  p.side(WHITE, [[0.09, 0], [0.24, 0], [0.24, HIGH], [0.08, HIGH]]);
  p.side(DARK, [[-0.24, 0], [-0.165, 0], [-0.14, HIGH], [-0.24, HIGH]]);
  p.side(WHITE, [[-0.165, 0], [-0.158, 0], [-0.133, HIGH], [-0.14, HIGH]]);
  p.side(INK, [[-0.09, 0], [0.09, 0], [0.09, 0.02], [-0.09, 0.02]]);
  p.side(WHITE, [[-0.09, 0.022], [0.066, 0.022], [0.066, 0.0255], [-0.09, 0.0255]]);
  p.sideNumber('62', [0.012, 0.0385], 0.019);
  return p;
}

