import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp } from '../core/math';
import type { CarSpec } from '../sim/carSpec';
import { at, BodySurface, cap, glassMaterial, patch, skin, type BodyShape, type Profile } from './bodyShape';
import { canvas, colorTexture } from './textures';

type P2 = [x: number, y: number];
type P3 = [x: number, y: number, z: number];

/** Sammelt unbewegte Teile und fasst sie je Material zusammen: ein Zeichenaufruf statt vieler. */
export class Parts {
  private readonly byMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>();

  add(g: THREE.BufferGeometry, m: THREE.Material, at: P3 = [0, 0, 0], turn: P3 = [0, 0, 0]): void {
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1)));
    this.addMesh(g, m);
  }

  private addMesh(g: THREE.BufferGeometry, m: THREE.Material): void {
    // Zusammenfassen geht nur, wenn alle Teile einen Index haben.
    if (!g.index) g.setIndex([...Array(g.getAttribute('position').count).keys()]);
    this.byMaterial.set(m, [...(this.byMaterial.get(m) ?? []), g]);
  }

  box(size: P3, at: P3, m: THREE.Material, turn?: P3): void {
    this.add(new THREE.BoxGeometry(...size), m, at, turn);
  }

  /** Platte aus einem Umriss in Seitenansicht, mittig um z */
  plate(outline: THREE.Shape, thick: number, z: number, m: THREE.Material, x = 0, y = 0): void {
    this.add(new THREE.ExtrudeGeometry(outline, { depth: thick, bevelEnabled: false, curveSegments: 12 }), m, [x, y, z - thick / 2]);
  }

  /** Dunkle Radhäuser, damit man über dem Reifen nicht unter der Karosserie hindurchsieht */
  wheelWells({ axles, wheel, arch }: BodyShape, m: THREE.Material): void {
    const [from, to] = [0.064, 0.0915];
    for (const x of axles) for (const sign of [-1, 1]) {
      const side = sign > 0 ? 0 : Math.PI;
      this.add(new THREE.CylinderGeometry(arch, arch, to - from, 20, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), m, [x, wheel, (sign * (from + to)) / 2]);
      this.add(new THREE.CircleGeometry(arch, 20, 0, Math.PI), m, [x, wheel, sign * from], [0, side, 0]);
    }
  }

  /** Nimmt ein fertiges Modell auf, z. B. ein Rad. */
  take(model: THREE.Object3D): this {
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if (o instanceof THREE.Mesh) this.addMesh((o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld), o.material as THREE.Material);
    });
    return this;
  }

  build(): THREE.Group {
    const group = new THREE.Group();
    for (const [material, list] of this.byMaterial) {
      const mesh = new THREE.Mesh(mergeGeometries(list), material);
      for (const g of list) g.dispose();
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

/** Werkstoffe, die beide Karosserien brauchen */
export const finish = {
  carbon: () => new THREE.MeshPhysicalMaterial({ color: 0x1b1d20, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1, side: THREE.DoubleSide }),
  dark: () => new THREE.MeshStandardMaterial({ color: 0x0f1113, roughness: 0.75, side: THREE.DoubleSide }),
  lamp: () => new THREE.MeshPhysicalMaterial({ color: 0xf8faff, roughness: 0.08, clearcoat: 1, emissive: 0xfff3d0, emissiveIntensity: 0.45, side: THREE.DoubleSide }),
  paint: (map: THREE.Texture) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.1, side: THREE.DoubleSide }),
  flat: (color: number) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.04, side: THREE.DoubleSide }),
};

/** Tragflächenprofil, Nase vorn bei x = 0 */
export function wingProfile(chord: number, rise: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(-chord * 0.04, chord * 0.12, -chord * 0.4, chord * 0.13, -chord, rise);
  s.bezierCurveTo(-chord * 0.6, rise * 0.15 - chord * 0.02, -chord * 0.25, -chord * 0.06, 0, 0);
  return s;
}

/** Lackierung: oben im Bild die Draufsicht, darunter rechte und linke Seite. Maße in m. */
export class Livery {
  private static readonly W = 4096;
  private static readonly H = 2048;
  private readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;

  constructor(private readonly tail: number, private readonly nose: number, private readonly halfWidth: number, private readonly high: number, color: string) {
    [this.canvas, this.g] = canvas(Livery.W, Livery.H);
    this.g.fillStyle = color;
    this.g.fillRect(0, 0, Livery.W, Livery.H);
  }

  readonly uvTop = (p: THREE.Vector3): P2 => [(p.x - this.tail) / (this.nose - this.tail), 0.75 - (p.z / this.halfWidth) * 0.25];
  readonly uvSide = (p: THREE.Vector3): P2 => [(p.x - this.tail) / (this.nose - this.tail), (p.z > 0 ? 0.25 : 0) + clamp(p.y / this.high, 0.002, 0.998) * 0.25];

  private x(x: number): number {
    return ((x - this.tail) / (this.nose - this.tail)) * Livery.W;
  }

  private topAt = ([x, z]: P2): P2 => [this.x(x), Livery.H * (0.25 + (z / this.halfWidth) * 0.25)];
  private sideAt = ([x, y]: P2, right: boolean): P2 => [this.x(x), Livery.H * (right ? 0.75 : 1) - (y / this.high) * Livery.H * 0.25];

  private trace(points: P2[]): void {
    this.g.beginPath();
    points.forEach(([x, y], i) => (i ? this.g.lineTo(x, y) : this.g.moveTo(x, y)));
  }

  private fill(color: string, points: P2[]): void {
    this.g.fillStyle = color;
    this.trace(points);
    this.g.closePath();
    this.g.fill();
  }

  private stroke(points: P2[], width: number, color: string): void {
    Object.assign(this.g, { strokeStyle: color, lineWidth: width, lineJoin: 'round' });
    this.trace(points);
    this.g.stroke();
  }

  /** Fläche in der Draufsicht (x, z); `mirror` malt sie auch auf der anderen Seite. */
  top(color: string, points: P2[], mirror = false): void {
    this.fill(color, points.map(this.topAt));
    if (mirror) this.fill(color, points.map(([x, z]) => this.topAt([x, -z])));
  }

  topLine(points: P2[], width = 5, color = 'rgba(0,0,0,.6)'): void {
    for (const s of [1, -1]) this.stroke(points.map(([x, z]) => this.topAt([x, z * s])), width, color);
  }

  /** Fläche auf beiden Seitenwänden (x, y) */
  side(color: string, points: P2[]): void {
    for (const right of [true, false]) this.fill(color, points.map((p) => this.sideAt(p, right)));
  }

  sideLine(points: P2[], width = 5, color = 'rgba(0,0,0,.6)'): void {
    for (const right of [true, false]) this.stroke(points.map((p) => this.sideAt(p, right)), width, color);
  }

  /** Startnummer auf weißem Feld, oben von hinten lesbar; `size` ist die Höhe in m. */
  topNumber(label: string, [x, z]: P2, size: number): void {
    const [cx, cy] = this.topAt([x, z]);
    this.number(label, cx, cy, size, Math.PI / 2, [Livery.H / 4 / this.halfWidth, Livery.W / (this.nose - this.tail)]);
  }

  sideNumber(label: string, p: P2, size: number): void {
    for (const right of [true, false]) {
      const [cx, cy] = this.sideAt(p, right);
      // Die linke Seite wird von hinten betrachtet, deshalb gespiegelt.
      this.number(label, cx, cy, size, 0, [((right ? 1 : -1) * Livery.W) / (this.nose - this.tail), Livery.H / 4 / this.high]);
    }
  }

  private number(label: string, x: number, y: number, size: number, turn: number, [sx, sy]: P2): void {
    const { g } = this;
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    // Ab hier in m
    g.scale(sx, sy);
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#15181c';
    g.lineWidth = size * 0.05;
    g.beginPath();
    g.roundRect(-size * 0.82, -size * 0.66, size * 1.64, size * 1.32, size * 0.24);
    g.fill();
    g.stroke();
    // Schriftgrößen unter 1 rundet der Browser, deshalb groß setzen und verkleinern.
    g.scale(size / 100, size / 100);
    g.fillStyle = '#15181c';
    g.font = '700 128px "Barlow Semi Condensed", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, 0, 6);
    g.restore();
  }

  texture(): THREE.Texture {
    return colorTexture(this.canvas);
  }
}

export const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

const HIGH = 0.13;
const HALF_Z = 0.102;
const WHITE = '#f7f7f4';
const INK = '#15181c';
const PLUM = 0x2a0f22;

/** Heckmotor-Coupé: runde Kotflügel über einer tiefen Haube, Dach fällt ohne Stufe bis ins breite Heck */
const shapeFor = (spec: CarSpec): BodyShape => ({
  nose: 0.221, tail: -0.226, sill: 0.0135, wheel: spec.wheelRadius, arch: 0.0365, axles: [spec.wheelbase / 2, -spec.wheelbase / 2], crown: 0.0045,
  top: [[-0.226, 0.068], [-0.214, 0.0785], [-0.19, 0.0845], [-0.155, 0.0945], [-0.115, 0.1055], [-0.07, 0.1145], [-0.02, 0.1207], [0.012, 0.1215], [0.04, 0.115], [0.092, 0.0835], [0.125, 0.0745], [0.17, 0.0645], [0.2, 0.0525], [0.221, 0.036]],
  shoulder: [[-0.226, 0.063], [-0.2, 0.071], [-0.1255, 0.0755], [-0.06, 0.0725], [0, 0.0715], [0.06, 0.0725], [0.1255, 0.0735], [0.165, 0.068], [0.198, 0.0525], [0.221, 0.03]],
  width: [[-0.226, 0.074], [-0.215, 0.0855], [-0.195, 0.0935], [-0.15, 0.0965], [-0.1255, 0.0967], [-0.09, 0.0945], [-0.05, 0.0885], [0.04, 0.087], [0.085, 0.09], [0.1255, 0.0938], [0.165, 0.0905], [0.2, 0.0765], [0.221, 0.055]],
  roof: [[-0.226, 0.064], [-0.21, 0.0645], [-0.165, 0.0545], [-0.12, 0.05], [-0.07, 0.051], [-0.02, 0.0535], [0.012, 0.0545], [0.04, 0.056], [0.092, 0.0625], [0.12, 0.054], [0.17, 0.049], [0.2, 0.047], [0.221, 0.04]],
});

/** Kotflügel wölben sich über die Gürtellinie, vorn schmal und lang, hinten breit. */
const SWELL: Profile = [[-0.226, 0.001], [-0.19, 0.005], [-0.13, 0.0085], [-0.075, 0.004], [-0.03, 0], [0.07, 0], [0.1, 0.0045], [0.135, 0.0095], [0.175, 0.009], [0.2, 0.0065], [0.221, 0.001]];

class CoupeSurface extends BodySurface {
  override band(x: number, t: number, sign: number): THREE.Vector3 {
    const p = super.band(x, t, sign);
    p.y += at(SWELL, x) * Math.sin(Math.PI * t ** 0.75);
    return p;
  }
}

/** Karosserie eines Markenpokal-Coupés, Mitte zwischen den Achsen bei x = 0 */
export function buildGtBody(spec: CarSpec, brakeLight: THREE.Material): THREE.Group {
  const shape = shapeFor(spec);
  const surface = new CoupeSurface(shape);
  const parts = new Parts();
  const livery = paintLivery(shape, spec.bodyColor);
  const paint = finish.paint(livery.texture());
  const [glass, carbon, dark, lamp, white, plain] = [glassMaterial(), finish.carbon(), finish.dark(), finish.lamp(), finish.flat(0xf7f7f4), finish.flat(spec.bodyColor)];
  const rearPaint = finish.flat(PLUM);
  const net = new THREE.MeshStandardMaterial({ color: 0xd9dcde, roughness: 0.8, side: THREE.DoubleSide });

  for (const g of skin(surface, livery.uvSide, livery.uvTop, 150)) parts.add(g, paint);
  parts.add(cap(surface, shape.nose, 0.006), white);
  parts.add(cap(surface, shape.tail, -0.006), rearPaint);

  parts.wheelWells(shape, dark);

  // Front- und Heckscheibe
  const lid = (x0: number, x1: number, k0: number, k1: number, m: THREE.Material, lift = 0.0005) =>
    parts.add(patch((u, v) => { const k = lerp(k0, k1, u); return surface.lid(lerp(x0, x1, u), lerp(-k, k, v)); }, 12, 14, lift), m);
  lid(0.034, 0.09, 0.93, 0.96, glass);
  lid(-0.146, -0.052, 0.7, 0.92, glass);
  // Lüftungslamellen auf dem Motordeckel
  for (let i = 0; i < 5; i++) parts.box([0.0032, 0.0022, 0.068 + i * 0.003], [-0.157 - i * 0.0075, at(shape.top, -0.157 - i * 0.0075) + 0.0006, 0], dark, [0, 0, 0.28]);
  // Zwei Abluftöffnungen in der Haube
  for (const z of [-1, 1]) parts.add(patch((u, v) => surface.lid(lerp(0.128, 0.152, u), z * lerp(0.18, 0.78 - 0.12 * u, v)), 5, 6, 0.0006), dark);

  for (const sign of [-1, 1]) {
    const side = (x0: number, x1: number, t0: number, t1: number, m: THREE.Material, lift = 0.0006) =>
      parts.add(patch((u, v) => surface.side(lerp(x0, x1, u), lerp(t0, t1, v), sign), 8, 5, lift), m);
    const band = (corners: [P2, P2], t0: number, t1: number, m: THREE.Material, lift = 0.0005, nu = 14, nv = 7) =>
      parts.add(patch((u, v) => surface.band(lerp(lerp(...corners[0], u), lerp(...corners[1], u), v), lerp(t0, t1, v), sign), nu, nv, lift), m);
    // Türfenster und spitz auslaufendes hinteres Seitenfenster
    band([[-0.022, 0.078], [-0.022, 0.034]], 0.16, 0.9, glass);
    band([[-0.108, -0.028], [-0.074, -0.028]], 0.34, 0.9, glass);
    // Schutznetz im Türfenster
    for (const t of [0.3, 0.45, 0.6, 0.75]) band([[-0.014, 0.022], [-0.014, 0.022]], t, t + 0.022, net, 0.0009, 4, 1);
    for (let i = 0; i < 5; i++) band([[-0.014 + i * 0.0088, -0.0128 + i * 0.0088], [-0.014 + i * 0.0088, -0.0128 + i * 0.0088]], 0.3, 0.77, net, 0.0009, 1, 4);

    // Runde Scheinwerfer oben auf dem Kotflügel: dunkler Ring, gewölbtes Glas
    const round = (r: number, lift: number, dome: number, m: THREE.Material) => {
      const g = patch((u, v) => {
        const a = v * 2 * Math.PI;
        const p = surface.band(0.1885 + Math.cos(a) * r * u * 0.8, clamp(0.36 + Math.sin(a) * r * u * 26, 0, 1), sign);
        const up = lift + dome * (1 - u * u);
        return p.add(new THREE.Vector3(up * 0.62, up * 0.66, up * 0.42 * sign));
      }, 6, 28);
      parts.add(g, m);
    };
    round(0.0158, 0.0006, 0, dark);
    round(0.0132, 0.0013, 0.005, lamp);

    // Seitlicher Lufteinlass vor dem Hinterrad, Entlüftung hinter dem Vorderrad
    side(-0.083, -0.062, 0.5, 0.93, dark);
    side(0.079, 0.0865, 0.3, 0.8, dark);
    // Kühlluftöffnungen außen im Bug, Tagfahrlicht darüber
    side(0.196, 0.2195, 0.12, 0.58, dark);
    side(0.199, 0.2185, 0.7, 0.8, lamp, 0.001);
    // Luftauslass hinter dem Hinterrad, Leuchtenband läuft um die Ecke
    side(-0.2225, -0.196, 0.18, 0.5, dark);
    side(-0.2255, -0.192, 0.76, 0.87, brakeLight, 0.0011);

    parts.box([0.17, 0.004, 0.006], [0.002, 0.0135, sign * 0.0865], carbon);
    // Spiegel auf der Tür
    parts.box([0.005, 0.003, 0.016], [0.062, 0.0805, sign * 0.087], dark);
    parts.add(new THREE.SphereGeometry(0.0085, 12, 8).scale(0.75, 0.7, 1.15), plain, [0.061, 0.0845, sign * 0.0975]);
  }

  // Bug: große mittlere Öffnung mit Gitter, Frontlippe
  parts.box([0.004, 0.0125, 0.072], [shape.nose + 0.0042, 0.0218, 0], dark);
  for (const y of [0.0185, 0.0225]) parts.box([0.0046, 0.0009, 0.07], [shape.nose + 0.0043, y, 0], net);
  parts.box([0.028, 0.0025, 0.148], [0.2115, 0.0115, 0], carbon);
  // Heck: dunkler Stoßfänger, durchgehendes Leuchtenband, zwei Endrohre in der Mitte
  const rear = (t0: number, t1: number, out: number, m: THREE.Material) =>
    parts.add(patch((u, v) => {
      const k = u * 2 - 1;
      const edge = surface.side(shape.tail, lerp(t0, t1, v), 1);
      return new THREE.Vector3(shape.tail - out - 0.009 * (1 - Math.abs(k) ** 3), edge.y, k * edge.z);
    }, 20, 3), m);
  rear(0.44, 1, 0, rearPaint);
  rear(0, 0.44, 0, dark);
  rear(0.76, 0.87, 0.0014, brakeLight);
  const steel = new THREE.MeshStandardMaterial({ color: 0xb9bec3, roughness: 0.3, metalness: 0.9, side: THREE.DoubleSide });
  for (const z of [-0.0085, 0.0085]) parts.add(new THREE.CylinderGeometry(0.0062, 0.0062, 0.012, 16, 1, true).rotateZ(Math.PI / 2), steel, [shape.tail - 0.011, 0.029, z]);
  for (const z of [-0.056, -0.036, -0.016, 0.016, 0.036, 0.056]) parts.box([0.03, 0.013, 0.0016], [-0.215, 0.019, z], carbon);
  parts.box([0.036, 0.0025, 0.13], [-0.211, 0.0155, 0], carbon, [0, 0, -0.2]);
  parts.box([0.4, 0.0035, 0.12], [0, 0.0105, 0], carbon);

  addWing(parts, carbon, plain);
  // Karosseriestifte und Antenne
  for (const [x, z] of [[0.166, 0.036], [0.166, -0.036], [-0.19, 0.05], [-0.19, -0.05]] as const) parts.add(new THREE.CylinderGeometry(0.0022, 0.0022, 0.011, 8), dark, [x, surface.lid(x, z / at(shape.roof, x)).y + 0.003, z]);
  parts.add(new THREE.CylinderGeometry(0.0008, 0.0011, 0.085, 6), white, [-0.03, 0.16, 0.034], [0, 0, 0.12]);
  return parts.build();
}

/** Großer Heckflügel; die Stützen greifen von oben an, deshalb der gebogene Schwanenhals. */
function addWing(parts: Parts, carbon: THREE.Material, plain: THREE.Material): void {
  const [x, y] = [-0.205, 0.143];
  parts.plate(wingProfile(0.05, 0.011), 0.186, 0, carbon, x, y);
  const end = new THREE.Shape();
  end.moveTo(0.006, -0.016).lineTo(0.008, 0.008).quadraticCurveTo(0.004, 0.015, -0.008, 0.016).lineTo(-0.057, 0.02).lineTo(-0.058, -0.006).quadraticCurveTo(-0.035, -0.018, 0.006, -0.016);
  for (const z of [-0.094, 0.094]) parts.plate(end, 0.0022, z, plain, x, y);
  const neck = new THREE.Shape();
  neck.moveTo(0.052, -0.066);
  neck.bezierCurveTo(0.044, -0.03, 0.03, 0.017, 0.0, 0.0185);
  neck.bezierCurveTo(-0.012, 0.019, -0.02, 0.012, -0.022, 0.005);
  neck.lineTo(-0.007, 0.004);
  neck.bezierCurveTo(0.004, 0.011, 0.018, -0.004, 0.024, -0.03);
  neck.lineTo(0.026, -0.066);
  for (const z of [-0.043, 0.043]) parts.plate(neck, 0.0032, z, carbon, x, y);
}

function paintLivery(shape: BodyShape, color: number): Livery {
  const { tail, nose } = shape;
  const p = new Livery(tail, nose, HALF_Z, HIGH, css(color));
  const D = css(PLUM);
  // Weißer Bug, dunkles Heck: Aus der Ferne ist klar, wohin das Auto zeigt.
  p.top(WHITE, [[0.1, 0.11], [0.23, 0.11], [0.23, -0.11], [0.1, -0.11], [0.14, 0]]);
  p.top(INK, [[0.093, 0.11], [0.1, 0.11], [0.14, 0], [0.1, -0.11], [0.093, -0.11], [0.133, 0]]);
  p.top(D, [[-0.23, 0.11], [-0.176, 0.11], [-0.2, 0], [-0.176, -0.11], [-0.23, -0.11]]);
  // Zwei breite Streifen über Dach und Haube
  for (const z of [0.021, -0.021]) p.top(WHITE, [[-0.23, z + 0.008], [0.135, z + 0.008], [0.135, z - 0.008], [-0.23, z - 0.008]]);
  for (const z of [0.021, -0.021]) p.top(css(color), [[0.143, z + 0.008], [0.23, z + 0.008], [0.23, z - 0.008], [0.14, z - 0.008]]);
  p.topNumber('18', [-0.012, 0], 0.052);
  p.topLine([[0.1, 0.057], [0.15, 0.05], [0.205, 0.043], [0.208, 0]]);
  p.topLine([[-0.15, 0], [-0.15, 0.048], [-0.206, 0.057], [-0.208, 0]]);

  p.side(WHITE, [[0.106, 0], [0.23, 0], [0.23, HIGH], [0.093, HIGH]]);
  p.side(INK, [[0.099, 0], [0.106, 0], [0.1, 0.06], [0.093, HIGH], [0.086, HIGH], [0.093, 0.06]]);
  p.side(D, [[-0.23, 0], [-0.19, 0], [-0.165, HIGH], [-0.23, HIGH]]);
  p.side(INK, [[-0.19, 0], [0.1, 0], [0.098, 0.022], [-0.186, 0.022]]);
  p.side(WHITE, [[-0.186, 0.024], [0.098, 0.024], [0.096, 0.03], [-0.184, 0.03]]);
  p.sideNumber('18', [0.018, 0.0515], 0.026);
  // Türfugen
  p.sideLine([[0.07, 0.073], [0.072, 0.022], [-0.026, 0.022], [-0.034, 0.05], [-0.029, 0.073]]);
  p.sideLine([[-0.014, 0.064], [-0.024, 0.0645]], 12, 'rgba(15,18,22,.85)');
  return p;
}
