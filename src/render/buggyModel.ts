import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lerp } from '../core/math';
import type { Car } from '../sim/car';
import type { CarSpec } from '../sim/carSpec';
import { BodySurface, cap, glassMaterial, patch, skin, type BodyShape } from './bodyShape';
import { softSpot } from './textures';

type V3 = [number, number, number];

/** Was die beiden Buggys unterscheidet; Maße in m, x nach vorn, y nach oben */
interface Style {
  shape: BodyShape;
  /** Mitte des Rades neben der Längsachse */
  track: number;
  tyre: { front: number; rear: number };
  rim: number;
  spring: number;
  wing: { x: number; y: number; width: number; chord: number };
}

/** Radausschnitte gibt es beim Buggy nicht, die Achsen liegen für die Hülle weit weg. */
const open = { sill: 0.016, wheel: 0.04, arch: 0.001, axles: [9, 9] as [number, number], crown: 0.004 };

const STYLES: Record<'buggy' | 'classicBuggy', Style> = {
  // Weit nach vorn gezogene Kabine, flaches Heck
  buggy: {
    shape: {
      ...open, nose: 0.168, tail: -0.142,
      top: [[-0.142, 0.05], [-0.1, 0.066], [-0.05, 0.084], [0, 0.104], [0.035, 0.108], [0.07, 0.094], [0.1, 0.072], [0.14, 0.06], [0.168, 0.046]],
      shoulder: [[-0.142, 0.04], [-0.08, 0.05], [0, 0.06], [0.05, 0.062], [0.1, 0.056], [0.14, 0.048], [0.168, 0.036]],
      width: [[-0.142, 0.034], [-0.09, 0.058], [-0.02, 0.068], [0.04, 0.062], [0.09, 0.044], [0.13, 0.031], [0.168, 0.024]],
      roof: [[-0.142, 0.026], [-0.08, 0.038], [0, 0.036], [0.04, 0.034], [0.08, 0.034], [0.13, 0.025], [0.168, 0.018]],
    },
    track: 0.105, tyre: { front: 0.032, rear: 0.039 }, rim: 0xf4f4f0, spring: 0x1c1d1f,
    wing: { x: -0.168, y: 0.118, width: 0.168, chord: 0.076 },
  },
  // Schmaler Keil mit geschlossener Kabine in der Mitte, hoher Flügel mit großen Seitenplatten
  classicBuggy: {
    shape: {
      ...open, nose: 0.2, tail: -0.122,
      top: [[-0.122, 0.07], [-0.085, 0.083], [-0.045, 0.1], [-0.02, 0.107], [0.004, 0.104], [0.058, 0.074], [0.11, 0.061], [0.16, 0.049], [0.2, 0.034]],
      shoulder: [[-0.122, 0.06], [-0.05, 0.07], [0.02, 0.068], [0.1, 0.053], [0.16, 0.041], [0.2, 0.026]],
      width: [[-0.122, 0.036], [-0.08, 0.053], [-0.03, 0.062], [0.03, 0.057], [0.09, 0.041], [0.15, 0.029], [0.2, 0.023]],
      roof: [[-0.122, 0.022], [-0.06, 0.026], [-0.02, 0.029], [0.01, 0.032], [0.058, 0.037], [0.11, 0.027], [0.2, 0.016]],
    },
    track: 0.1, tyre: { front: 0.027, rear: 0.041 }, rim: 0xf5f5f1, spring: 0x34373b,
    wing: { x: -0.172, y: 0.134, width: 0.166, chord: 0.074 },
  },
};

const plain = (color: number, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

/** Geländebuggy 1/10. Flache helle Nase, hoher Heckflügel: Die Richtung ist von Weitem zu erkennen. */
export class BuggyModel {
  readonly root = new THREE.Group();
  /** Alles außer dem Schatten am Boden; springt, nickt und wankt mit dem Auto */
  private readonly car = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly wheels: { hub: THREE.Group; spin: THREE.Group; front: boolean }[] = [];
  private readonly shade: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly style: Style;
  private readonly axles: [front: number, rear: number];
  private readonly classic: boolean;

  constructor(private readonly spec: CarSpec) {
    this.classic = spec.body === 'classicBuggy';
    this.style = STYLES[this.classic ? 'classicBuggy' : 'buggy'];
    this.axles = [spec.cgToFront, spec.cgToFront - spec.wheelbase];
    this.car.rotation.order = 'YZX';
    this.car.add(this.body);
    this.root.add(this.car);
    this.addShell();
    this.addChassis();
    this.addWing();
    if (this.classic) this.addMotor();
    this.addCab();
    this.addWheels();

    this.shade = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.36).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: softSpot(), transparent: true, opacity: 0.5, depthWrite: false }),
    );
    this.shade.rotation.order = 'YZX';
    this.shade.renderOrder = 2;
    this.root.add(this.shade);
  }

  private add(g: THREE.BufferGeometry, m: THREE.Material, at: V3 = [0, 0, 0]): THREE.Mesh {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(...at);
    mesh.castShadow = mesh.receiveShadow = true;
    this.body.add(mesh);
    return mesh;
  }

  private box = (size: V3, at: V3, m: THREE.Material): THREE.Mesh => this.add(new THREE.BoxGeometry(...size), m, at);

  private rod(a: V3, b: V3, radius: number, m: THREE.Material): THREE.Mesh {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const mesh = this.add(new THREE.CylinderGeometry(radius, radius, p.distanceTo(q), 10), m);
    mesh.position.copy(p).add(q).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize());
    return mesh;
  }

  /** Lexanhaut mit hellem Bug; der klassische ist oben weiß und an den Flanken farbig, der andere hat zwei Zierstreifen. */
  private addShell(): void {
    const { shape } = this.style;
    const surface = new BodySurface(shape);
    const gloss = (color: number) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide });
    const [paint, white, black] = [gloss(this.spec.bodyColor), gloss(0xf4f4f1), gloss(0x15171a)];
    const flat = (): [number, number] => [0, 0];
    for (const g of skin(surface, flat, flat, 80)) this.add(g, this.classic ? white : paint);
    this.add(cap(surface, shape.nose, 0.006), white);
    this.add(cap(surface, shape.tail, -0.004), black);
    const x = (from: number, to: number) => (u: number) => lerp(from, to, u);
    if (this.classic) {
      // Die Farbe steigt nach hinten an, darüber läuft eine dunkle Linie.
      const flank = x(shape.tail + 0.002, 0.172);
      const edge = (u: number) => lerp(1, 0.55, u);
      for (const sign of [-1, 1]) {
        this.add(patch((u, v) => surface.side(flank(u), v * edge(u), sign), 40, 8, 0.0006), paint);
        this.add(patch((u, v) => surface.side(flank(u), edge(u) - 0.09 * v, sign), 40, 2, 0.0009), black);
      }
      // Keil auf der Nase
      this.add(patch((u, v) => surface.lid(lerp(0.082, 0.15, u), lerp(-0.62, 0.62, v) * (1 - u)), 12, 8, 0.0007), paint);
      return;
    }
    const bow = x(shape.nose - 0.052, shape.nose);
    this.add(patch((u, v) => surface.lid(bow(u), v * 2 - 1), 12, 10, 0.0006), white);
    for (const sign of [-1, 1]) {
      this.add(patch((u, v) => surface.side(bow(u), v, sign), 12, 6, 0.0006), white);
      this.add(patch((u, v) => surface.band(bow(u), v, sign), 12, 6, 0.0006), white);
      const flank = x(shape.tail + 0.01, 0.07);
      this.add(patch((u, v) => surface.side(flank(u), lerp(0.05, 0.3 + 0.12 * (1 - u), v), sign), 24, 5, 0.0007), black);
      this.add(patch((u, v) => surface.side(flank(u), lerp(0.34 + 0.12 * (1 - u), 0.46 + 0.12 * (1 - u), v), sign), 24, 3, 0.0007), white);
    }
  }

  /** Dunkle Scheiben der Kabine */
  private addCab(): void {
    const surface = new BodySurface(this.style.shape);
    const glass = glassMaterial();
    const [front, side]: [number, number][] = this.classic ? [[0.008, 0.054], [-0.062, 0.03]] : [[0.05, 0.098], [-0.03, 0.062]];
    this.add(patch((u, v) => surface.lid(lerp(front![0], front![1], u), lerp(-0.92, 0.92, v)), 10, 12, 0.0008), glass);
    // Das Seitenfenster des klassischen läuft nach hinten spitz zu.
    const low = (u: number) => (this.classic ? lerp(0.5, 0.1, u) : 0.14);
    for (const sign of [-1, 1]) this.add(patch((u, v) => surface.band(lerp(side![0], side![1] - 0.02 * v, u), lerp(low(u), 0.88, v), sign), 14, 7, 0.0008), glass);
  }

  /** Motor hinter der Hinterachse, Getriebe davor */
  private addMotor(): void {
    const x = this.axles[1];
    const turned = new THREE.CylinderGeometry(0.018, 0.018, 0.05, 22).rotateX(Math.PI / 2);
    this.add(turned, plain(0xb9bec3, 0.35, 0.85), [x - 0.04, 0.045, 0.012]);
    const dark = plain(0x17191b, 0.75);
    this.add(new THREE.CylinderGeometry(0.0205, 0.0205, 0.012, 22).rotateX(Math.PI / 2), dark, [x - 0.04, 0.045, -0.019]);
    this.box([0.07, 0.036, 0.034], [x - 0.008, 0.046, 0], dark);
  }

  private addChassis(): void {
    const { axles, style } = this;
    const carbon = plain(0x1a1c1f, 0.45);
    const plastic = plain(0x17191b, 0.75);
    const alu = plain(0xc3c8cd, 0.3, 0.9);
    const spring = plain(style.spring, 0.45, 0.2);
    this.box([this.spec.wheelbase - 0.02, 0.005, 0.1], [(axles[0] + axles[1]) / 2, 0.018, 0], carbon);
    if (this.classic) {
      // Tiefe Wanne, breiter als die Haut: Von der Seite bleibt unten ein dunkler Streifen.
      const outline = new THREE.Shape();
      const half: [number, number][] = [[-0.105, 0.034], [-0.07, 0.064], [0.03, 0.066], [0.09, 0.046], [0.15, 0.028]];
      for (const [k, [x, z]] of [...half, ...half.map(([x, z]): [number, number] => [x, -z]).reverse()].entries()) if (k) outline.lineTo(x, z); else outline.moveTo(x, z);
      const tub = new THREE.ExtrudeGeometry(outline, { depth: 0.007, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2 }).rotateX(-Math.PI / 2);
      this.add(tub, plastic, [0, 0.017, 0]);
    }
    // Rammer vorn, leicht hochgezogen
    const bumper = this.box([0.045, 0.006, 0.07], [axles[0] + 0.045, 0.028, 0], plastic);
    bumper.rotation.z = 0.3;
    const reach = style.track - 0.02;
    axles.forEach((x, i) => {
      const inward = i ? 1 : -1;
      this.box([0.05, 0.028, 0.04], [x, 0.036, 0], plastic);
      // Dämpferbrücke
      const top = i ? 0.096 : 0.084;
      if (this.classic && !i) {
        // Vorn nur zwei schräge Streben, damit die Nase frei bleibt
        for (const z of [-1, 1]) this.rod([x + 0.018, 0.036, z * 0.016], [x + 0.022, top, z * 0.04], 0.0042, plastic);
        this.rod([x + 0.021, 0.064, -0.03], [x + 0.021, 0.064, 0.03], 0.0034, plastic);
      } else {
        this.box([0.004, top - 0.045, 0.05], [x + inward * -0.02, (top + 0.045) / 2, 0], carbon);
        this.box([0.004, 0.016, 0.086], [x + inward * -0.02, top - 0.006, 0], carbon);
      }
      for (const z of [-1, 1]) {
        for (const d of [-0.017, 0.017]) this.rod([x + d, 0.024, z * 0.024], [x + d * 0.5, 0.034, z * reach], 0.0042, plastic);
        this.rod([x - inward * 0.01, 0.052, z * 0.022], [x - inward * 0.006, 0.052, z * reach], 0.002, alu);
        this.rod([x, 0.04, z * 0.02], [x, 0.042, z * reach], 0.003, alu);
        const [upper, lower]: [V3, V3] = [[x - inward * 0.025, top - 0.005, z * 0.038], [x - inward * 0.019, 0.034, z * (reach - 0.016)]];
        const mid = upper.map((v, k) => lerp(v, lower[k]!, 0.5)) as V3;
        this.rod(upper, mid, 0.0062, this.classic ? plastic : alu);
        this.rod(mid, lower, 0.0022, alu);
        this.coil(upper, lower, spring);
      }
    });
    const antenna = this.rod([-0.05, 0.08, 0.03], [-0.062, 0.185, 0.03], 0.0009, plain(0xf2f1ea));
    antenna.receiveShadow = false;
  }

  private coil(a: V3, b: V3, m: THREE.Material): void {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const axis = q.clone().sub(p);
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
    const points = Array.from({ length: 73 }, (_, i) => {
      const w = (i / 72) * 2 * Math.PI * 6;
      return new THREE.Vector3(Math.cos(w) * 0.0082, 0, Math.sin(w) * 0.0082).applyQuaternion(turn).add(p).addScaledVector(axis, 0.2 + (i / 72) * 0.68);
    });
    this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 110, 0.0012, 5), m);
  }

  private addWing(): void {
    const { x, y, width, chord } = this.style.wing;
    const dark = new THREE.MeshPhysicalMaterial({ color: 0x17191c, roughness: 0.35, clearcoat: 0.8 });
    const profile = new THREE.Shape();
    profile.moveTo(chord / 2, 0).bezierCurveTo(chord * 0.3, 0.006, -chord * 0.2, 0.004, -chord / 2, 0.017).lineTo(-chord / 2 + 0.001, 0.0145).bezierCurveTo(-chord * 0.2, 0.001, chord * 0.3, 0.003, chord / 2, 0);
    const blade = new THREE.ExtrudeGeometry(profile, { depth: width, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -width / 2);
    const white = new THREE.MeshPhysicalMaterial({ color: 0xf4f4f1, roughness: 0.34, clearcoat: 1, side: THREE.DoubleSide });
    this.add(blade, this.classic ? white : dark, [x, y, 0]);
    const side = new THREE.MeshPhysicalMaterial({ color: this.spec.bodyColor, roughness: 0.35, clearcoat: 1 });
    for (const z of [-1, 1]) {
      if (this.classic) {
        const plate = (points: [number, number][], depth: number, m: THREE.Material) =>
          this.add(new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b))), { depth, bevelEnabled: false }).translate(0, 0, -depth / 2), m, [x, y, (z * width) / 2]);
        plate([[0.044, -0.012], [0.03, 0.014], [-0.044, 0.036], [-0.052, 0.03], [-0.046, -0.022], [0.02, -0.022]], 0.002, white);
        plate([[0.03, -0.016], [-0.04, 0.026], [-0.042, -0.018]], 0.0032, side);
      } else this.box([chord + 0.006, 0.036, 0.002], [x, y + 0.002, (z * width) / 2], side);
      this.rod([this.axles[1] - 0.02, 0.07, z * 0.018], [x + 0.008, y + 0.003, z * 0.022], 0.003, dark);
    }
  }

  private addWheels(): void {
    const { track, tyre, rim } = this.style;
    this.axles.forEach((x, i) => {
      const model = offroadWheel(this.spec.wheelRadius, i ? tyre.rear : tyre.front, rim, i === 0, this.classic);
      for (const side of [-1, 1]) {
        const [hub, spin, wheel] = [new THREE.Group(), new THREE.Group(), model.clone()];
        if (side < 0) wheel.rotation.y = Math.PI;
        spin.add(wheel);
        hub.add(spin);
        hub.position.set(x, this.spec.wheelRadius, side * track);
        this.car.add(hub);
        this.wheels.push({ hub, spin, front: i === 0 });
      }
    });
  }

  update(car: Car): void {
    const { car: model, shade } = this;
    this.root.position.set(car.x, 0, -car.y);
    model.position.y = car.z;
    model.rotation.set(car.roll, car.heading, car.pitch);
    const grip = car.airborne ? 0 : 1;
    this.body.rotation.x = THREE.MathUtils.clamp(car.vx * car.yawRate * 0.005, -0.09, 0.09) * grip;
    this.body.rotation.z = THREE.MathUtils.clamp(car.acceleration * 0.004, -0.05, 0.04) * grip;
    for (const { hub, spin, front } of this.wheels) {
      hub.position.y = this.spec.wheelRadius + car.travel[front ? 0 : 1];
      if (front) hub.rotation.y = car.steerAngle;
      spin.rotation.z = -car.wheelTravel / this.spec.wheelRadius;
    }
    shade.position.y = car.groundZ + 0.018;
    if (!car.airborne) shade.rotation.set(car.roll, car.heading, car.pitch);
    shade.material.opacity = 0.5 * Math.max(0, 1 - (car.z - car.groundZ) * 4);
  }
}

/** Geländereifen auf geschlossener Scheibenfelge; die Außenseite zeigt nach +z. Der klassische rollt vorn auf Rillen statt Noppen. */
function offroadWheel(radius: number, width: number, rimColor: number, ribbed: boolean, classic: boolean): THREE.Group {
  const wheel = new THREE.Group();
  const rubber = plain(0x17181a, 0.92);
  const add = (g: THREE.BufferGeometry, m: THREE.Material) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = mesh.receiveShadow = true;
    wheel.add(mesh);
  };
  const lathe = (points: [number, number][], m: THREE.Material) => add(new THREE.LatheGeometry(points.map(([r, z]) => new THREE.Vector2(r, z)), 36).rotateX(Math.PI / 2), m);
  const [R, h, F] = [radius - 0.0035, width / 2, radius * 0.66];
  lathe([[F, -h * 0.9], [F * 1.12, -h * 1.04], [R * 0.93, -h], [R, -h * 0.7], [R, h * 0.7], [R * 0.93, h], [F * 1.12, h * 1.04], [F, h * 0.9]], rubber);
  const rim = plain(rimColor, 0.35);
  rim.side = THREE.DoubleSide;
  lathe([[F * 1.02, h * 0.92], [F * 0.97, h * 0.96], [F * 0.9, h * 0.6], [F * 0.5, h * 0.42], [F * 0.3, h * 0.62], [0.0001, h * 0.64]], rim);
  lathe([[F * 1.01, -h * 0.9], [F * 0.92, -h * 0.5], [0.0001, -h * 0.4]], rim);
  add(new THREE.CylinderGeometry(0.0042, 0.0042, 0.004, 6).rotateX(Math.PI / 2).translate(0, 0, h * 0.72), plain(0x9fa4a9, 0.3, 0.9));
  if (classic) {
    // Dreieckige Löcher rundum in der Scheibe, der Fläche zwischen 0,5 und 0,9 F nachgeführt
    const holes: number[] = [];
    const point = (r: number, a: number) => holes.push(Math.cos(a) * r * F, Math.sin(a) * r * F, h * (0.42 + ((r - 0.5) / 0.4) * 0.18) + 0.0007);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 2 * Math.PI;
      point(0.64, a);
      point(0.86, a + 0.13);
      point(0.86, a - 0.13);
    }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(holes, 3));
    g.computeVertexNormals();
    const dark = plain(0x141517, 0.9);
    dark.side = THREE.DoubleSide;
    add(g, dark);
    if (ribbed) {
      for (const z of [-0.72, -0.25, 0.25, 0.72]) add(new THREE.TorusGeometry(R + 0.0004, 0.0022, 8, 48).translate(0, 0, z * h), rubber);
      return wheel;
    }
  }
  const pins: THREE.BufferGeometry[] = [];
  const rows = ribbed ? 4 : 5;
  const around = 24;
  for (let r = 0; r < rows; r++) for (let i = 0; i < around; i++) {
    const z = (r / (rows - 1) - 0.5) * width * 0.86;
    const pin = new THREE.BoxGeometry(0.0055, 0.0045, ribbed ? 0.0034 : 0.0048).translate(0, R + 0.0012, z);
    pins.push(pin.rotateZ(((i + (r % 2) / 2) / around) * 2 * Math.PI));
  }
  add(mergeGeometries(pins), rubber);
  return wheel;
}
