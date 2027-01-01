import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, smoothstep } from '../core/math';
import type { Car } from '../sim/car';
import type { CarSpec, Sway } from '../sim/carSpec';
import { at, BodySurface, cap, glassMaterial, patch, skin, type BodyShape } from './bodyShape';
import { softSpot } from './textures';

type V3 = [number, number, number];
const SIDES = [-1, 1] as const;
/** Länge eines Federbeins im Stand */
const STRUT = 0.074;

/** Kurzer Kasten mit Stummelnase; x = 0 liegt unter dem Schwerpunkt, Maße in m */
const shape = (axles: [front: number, rear: number], wheel: number): BodyShape => ({
  nose: 0.18, tail: -0.168, sill: 0.078, wheel, arch: 0.069, axles, crown: 0.005,
  top: [[-0.168, 0.216], [-0.155, 0.221], [0, 0.224], [0.066, 0.221], [0.084, 0.214], [0.128, 0.167], [0.14, 0.16], [0.18, 0.15]],
  shoulder: [[-0.168, 0.156], [0.1, 0.156], [0.14, 0.15], [0.18, 0.14]],
  width: [[-0.168, 0.081], [-0.14, 0.086], [0.12, 0.086], [0.155, 0.083], [0.18, 0.077]],
  roof: [[-0.168, 0.07], [-0.14, 0.074], [0.07, 0.074], [0.12, 0.077], [0.18, 0.071]],
});

const plain = (color: number, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const gloss = (color: number) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide });

/** Monster-Van: Kastenwagen auf Ballonreifen, hinten Starrachse, vorn Pendelachsen */
export class VanModel {
  readonly root = new THREE.Group();
  /** Dreht um den Schwerpunkt wie in der Fahrphysik; `frame` hängt so darunter, dass y = 0 der Boden im Stand ist. */
  private readonly car = new THREE.Group();
  private readonly frame = new THREE.Group();
  private readonly rearAxle = new THREE.Group();
  /** Pendelarme vorn links und rechts, darin die gelenkten Räder */
  private readonly arms: { side: number; arm: THREE.Group; steer: THREE.Group }[] = [];
  private readonly spins: THREE.Object3D[] = [];
  private readonly struts: { mesh: THREE.Object3D; wheel: number; top: THREE.Vector3; foot: THREE.Vector3 }[] = [];
  private readonly shade: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly axles: [front: number, rear: number];
  private readonly sway: Sway;
  private readonly surface: BodySurface;

  private readonly black = plain(0x18191b, 0.7);
  private readonly steel = plain(0xb9bec3, 0.32, 0.85);
  private readonly chrome = plain(0xe8ebee, 0.12, 1);

  constructor(private readonly spec: CarSpec) {
    this.sway = spec.sway!;
    this.axles = [spec.cgToFront, spec.cgToFront - spec.wheelbase];
    this.surface = new BodySurface(shape(this.axles, spec.wheelRadius));
    this.car.rotation.order = 'YZX';
    this.frame.position.y = -spec.cgHeight;
    this.car.add(this.frame);
    this.root.add(this.car);
    this.addShell();
    this.addGlass();
    this.addStripes();
    this.addFront();
    this.addRear();
    this.addChassis();
    this.addWheels();

    this.shade = new THREE.Mesh(
      new THREE.PlaneGeometry(0.52, 0.42).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: softSpot(), transparent: true, opacity: 0.5, depthWrite: false }),
    );
    this.shade.rotation.order = 'YZX';
    this.shade.renderOrder = 2;
    this.root.add(this.shade);
  }

  private add(g: THREE.BufferGeometry, m: THREE.Material, at: V3 = [0, 0, 0], to: THREE.Object3D = this.frame): THREE.Mesh {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(...at);
    mesh.castShadow = mesh.receiveShadow = true;
    to.add(mesh);
    return mesh;
  }

  private box = (size: V3, at: V3, m: THREE.Material, round = 0.003, to?: THREE.Object3D): THREE.Mesh => this.add(new RoundedBoxGeometry(...size, 3, round), m, at, to);

  private rod(a: V3, b: V3, radius: number, m: THREE.Material, to?: THREE.Object3D): THREE.Mesh {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const mesh = this.add(new THREE.CylinderGeometry(radius, radius, p.distanceTo(q), 12), m, [0, 0, 0], to);
    mesh.position.copy(p).add(q).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize());
    return mesh;
  }

  /** Punkt auf der Seitenwand in der Höhe `y`, über der Gürtellinie auf dem Fensterband */
  private wall(x: number, y: number, sign: number): THREE.Vector3 {
    const { surface } = this;
    const belt = at(surface.s.shoulder, x);
    if (y <= belt) {
      const low = surface.side(x, 0, sign).y;
      return surface.side(x, clamp((y - low) / (belt - low), 0, 1), sign);
    }
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      if (surface.band(x, mid, sign).y < y) lo = mid;
      else hi = mid;
    }
    return surface.band(x, lo, sign);
  }

  private addShell(): void {
    const { surface } = this;
    const { nose, tail } = surface.s;
    const paint = gloss(this.spec.bodyColor);
    const flat = (): [number, number] => [0, 0];
    for (const g of skin(surface, flat, flat, 110)) this.add(g, paint);
    this.add(cap(surface, nose, 0.005), paint);
    this.add(cap(surface, tail, -0.004), paint);
    // Fugen: Fahrertür und Haube
    const gap = plain(0x4a3a08, 0.8);
    const seam = (points: THREE.Vector3[]) => this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, 0.0007, 4), gap);
    for (const sign of SIDES) {
      for (const x of [0.035]) seam(Array.from({ length: 9 }, (_, i) => this.wall(x, lerp(0.082, 0.212, i / 8), sign)));
      const handle = this.wall(0.046, 0.146, sign);
      this.box([0.014, 0.0035, 0.004], [handle.x, handle.y, handle.z + sign * 0.001], this.chrome, 0.0015);
      // Spiegel
      const mirror = this.wall(0.108, 0.166, sign);
      this.rod([mirror.x, mirror.y, mirror.z - sign * 0.002], [mirror.x + 0.004, mirror.y + 0.006, mirror.z + sign * 0.014], 0.0014, this.chrome);
      this.box([0.005, 0.018, 0.012], [mirror.x + 0.004, mirror.y + 0.012, mirror.z + sign * 0.017], this.chrome, 0.002);
      // Schwellerrohr zwischen den Rädern
      this.rod([0.044, 0.072, sign * 0.08], [-0.012, 0.072, sign * 0.08], 0.0045, this.chrome);
    }
    seam(Array.from({ length: 9 }, (_, i) => surface.lid(0.138, lerp(-0.96, 0.96, i / 8))));
  }

  /** Frontscheibe, Türfenster, Bullauge im Laderaum und Heckfenster */
  private addGlass(): void {
    const { surface } = this;
    const glass = glassMaterial();
    const rubber = plain(0x111214, 0.8);
    const front = (inset: number, lift: number) => patch((u, v) => surface.lid(lerp(0.0835 + inset * 0.004, 0.127 - inset * 0.004, u), lerp(-0.95, 0.95, v) * (1 - inset * 0.05)), 14, 14, lift);
    this.add(front(0, 0.0005), rubber);
    this.add(front(1, 0.0011), glass);
    // Wischer
    for (const z of [-0.03, 0.012]) this.rod([0.128, 0.1695, z], [0.106, 0.1935, z + 0.022], 0.0009, rubber);
    for (const sign of SIDES) {
      const pane = (edge: number, lift: number) => patch((u, v) => {
        const y = lerp(0.162 + edge, 0.207 - edge, v);
        // Vorderkante folgt der schrägen Scheibe.
        const ahead = lerp(0.114, 0.076, v) - edge * 1.2;
        return this.wall(lerp(0.041 + edge, ahead, u), y, sign);
      }, 12, 8, lift);
      this.add(pane(0, 0.0006), rubber);
      this.add(pane(0.003, 0.0012), glass);
      const disc = (r: number, lift: number) => patch((u, v) => this.wall(-0.103 + Math.cos(u * 2 * Math.PI) * r * v, 0.183 + Math.sin(u * 2 * Math.PI) * r * v, sign), 32, 4, lift);
      this.add(disc(0.0225, 0.0008), this.chrome);
      this.add(disc(0.019, 0.0016), glass);
    }
  }

  /** Drei Bänder, die von der Nase flach nach hinten laufen und dort nach oben schwingen */
  private addStripes(): void {
    const colors = [0xb3201b, 0xe2541a, 0xf39a1f];
    colors.forEach((color, i) => {
      const paint = gloss(color);
      const width = 0.0092;
      const y = (u: number) => 0.1335 + (i - 1) * -width * 1.08 + 0.05 * smoothstep(0.36, 1, u);
      for (const sign of SIDES) {
        this.add(patch((u, v) => {
          const x = lerp(0.177, -0.166, u);
          return this.wall(x, y(u) + (v - 0.5) * width, sign);
        }, 70, 3, 0.0007), paint);
      }
    });
  }

  private addFront(): void {
    const { nose } = this.surface.s;
    const { chrome, black } = this;
    const x = nose + 0.004;
    this.box([0.006, 0.037, 0.082], [x, 0.119, 0], chrome, 0.003);
    this.box([0.006, 0.031, 0.076], [x + 0.0012, 0.119, 0], black, 0.002);
    for (let i = 0; i < 5; i++) this.box([0.004, 0.0022, 0.074], [x + 0.0035, 0.1075 + i * 0.0058, 0], chrome, 0.001);
    const lens = new THREE.MeshPhysicalMaterial({ color: 0xfdf7e2, roughness: 0.08, clearcoat: 1, emissive: 0xfff2c8, emissiveIntensity: 0.35 });
    const amber = new THREE.MeshPhysicalMaterial({ color: 0xf28a18, roughness: 0.2, clearcoat: 1 });
    for (const sign of SIDES) {
      this.add(new THREE.CylinderGeometry(0.0155, 0.0155, 0.01, 32).rotateZ(Math.PI / 2), chrome, [x - 0.001, 0.12, sign * 0.0565]);
      this.add(new THREE.SphereGeometry(0.013, 28, 16).scale(0.4, 1, 1), lens, [x + 0.0035, 0.12, sign * 0.0565]);
      this.box([0.004, 0.0065, 0.02], [x, 0.0965, sign * 0.054], amber, 0.0015);
    }
    this.bumper(nose + 0.018, 0.083, 0.172, 1);
    // Rammbügel
    for (const z of [-0.03, 0.03]) this.rod([nose + 0.02, 0.074, z], [nose + 0.02, 0.107, z], 0.0036, chrome);
    this.rod([nose + 0.02, 0.107, -0.0335], [nose + 0.02, 0.107, 0.0335], 0.0036, chrome);
  }

  private bumper(x: number, y: number, width: number, ahead: number): void {
    this.box([0.009, 0.017, width], [x, y, 0], this.chrome, 0.004);
    for (const sign of SIDES) {
      const corner = this.box([0.026, 0.017, 0.007], [x - ahead * 0.0105, y, sign * (width / 2 - 0.002)], this.chrome, 0.003);
      corner.rotation.y = sign * ahead * 0.32;
      this.rod([x, y, sign * 0.035], [x - ahead * 0.045, y - 0.008, sign * 0.03], 0.004, this.black);
    }
  }

  private addRear(): void {
    const { tail } = this.surface.s;
    const x = tail - 0.0045;
    const glass = glassMaterial();
    const red = new THREE.MeshPhysicalMaterial({ color: 0xc01616, roughness: 0.18, clearcoat: 1, emissive: 0x500404 });
    this.box([0.002, 0.118, 0.0014], [x, 0.147, 0], plain(0x3d3108, 0.8), 0.0006);
    for (const sign of SIDES) {
      this.box([0.003, 0.036, 0.052], [x, 0.184, sign * 0.031], plain(0x111214, 0.8), 0.0014);
      this.box([0.003, 0.03, 0.046], [x - 0.0008, 0.184, sign * 0.031], glass, 0.0014);
      this.box([0.006, 0.03, 0.013], [x, 0.129, sign * 0.0655], this.chrome, 0.002);
      this.box([0.006, 0.027, 0.0105], [x - 0.0012, 0.129, sign * 0.0655], red, 0.002);
      this.box([0.005, 0.003, 0.012], [x - 0.001, 0.146, sign * 0.012], this.chrome, 0.0014);
    }
    this.box([0.002, 0.014, 0.034], [x - 0.0005, 0.112, 0], plain(0xf2f1ea, 0.5), 0.0008);
    this.bumper(tail - 0.016, 0.086, 0.166, -1);
  }

  /** Kastenrahmen, Getriebe mit Motor hinter der Starrachse, Stützrollen, Federbeine */
  private addChassis(): void {
    const { axles: [front, rear], black, steel, spec, sway } = this;
    const dark = plain(0x222427, 0.6);
    this.box([0.2, 0.028, 0.062], [(front + rear) / 2 + 0.004, 0.068, 0], black, 0.006);
    this.box([0.12, 0.016, 0.05], [0.02, 0.05, 0], dark, 0.004);
    this.box([0.05, 0.03, 0.05], [front, 0.066, 0], black, 0.006);
    // Boden der Karosserie, damit man von unten nicht hindurchsieht
    this.box([0.32, 0.004, 0.15], [0.006, 0.132, 0], dark, 0.0015);
    this.box([0.3, 0.052, 0.068], [0.006, 0.106, 0], black, 0.006);

    const axle = this.rearAxle;
    axle.position.set(rear, spec.wheelRadius, 0);
    this.frame.add(axle);
    this.add(new THREE.SphereGeometry(0.03, 24, 16).scale(1.05, 1, 0.85), dark, [0, 0.002, 0], axle);
    this.box([0.062, 0.034, 0.036], [-0.02, 0.006, 0.004], dark, 0.008, axle);
    this.rod([0, 0, -0.085], [0, 0, 0.085], 0.0075, black, axle);
    this.add(new THREE.CylinderGeometry(0.0178, 0.0178, 0.05, 28).rotateX(Math.PI / 2), steel, [-0.046, 0.014, -0.018], axle);
    this.add(new THREE.CylinderGeometry(0.0182, 0.0182, 0.012, 28).rotateX(Math.PI / 2), plain(0xb01e1e, 0.5), [-0.046, 0.014, -0.036], axle);
    this.add(new THREE.CylinderGeometry(0.004, 0.004, 0.006, 12).rotateX(Math.PI / 2), black, [-0.046, 0.014, -0.045], axle);
    // Schubstreben zum Rahmen
    for (const sign of SIDES) this.rod([0.004, -0.004, sign * 0.045], [0.085, 0.004, sign * 0.024], 0.004, black, axle);

    const roller = 0.011;
    const end: V3 = [rear - sway.bar.behind, sway.bar.height + roller, 0];
    for (const sign of SIDES) {
      const z = sign * 0.024;
      this.rod([rear + 0.02, 0.075, z], [rear - 0.075, 0.063, z], 0.0036, steel);
      this.rod([rear - 0.075, 0.063, z], [end[0], end[1], z], 0.0036, steel);
      this.add(new THREE.CylinderGeometry(roller, roller, 0.009, 20).rotateX(Math.PI / 2), black, [end[0], end[1], sign * 0.031]);
    }
    this.rod([end[0], end[1], -0.036], [end[0], end[1], 0.036], 0.0026, steel);

    // Federbeine stehen außen am Rahmen und folgen ihrem Rad.
    const spring = plain(0xd3261f, 0.4, 0.1);
    for (const [i, x] of [front, front, rear, rear].entries()) {
      const sign = i % 2 ? 1 : -1;
      const inward = i < 2 ? -0.022 : 0.03;
      this.struts.push({
        mesh: this.strut(spring), wheel: i,
        top: new THREE.Vector3(x + inward, 0.127, sign * 0.044),
        foot: new THREE.Vector3(x + inward * 0.4, 0.056, sign * 0.056),
      });
    }
  }

  /** Dämpfer mit Feder in Einbaulänge; `update` staucht und streckt ihn. */
  private strut(spring: THREE.Material): THREE.Object3D {
    const group = new THREE.Group();
    const half = STRUT / 2;
    this.add(new THREE.CylinderGeometry(0.0055, 0.0055, half, 14), plain(0xf0c81e, 0.45), [0, half / 2, 0], group);
    this.add(new THREE.CylinderGeometry(0.0022, 0.0022, half, 10), this.steel, [0, -half / 2, 0], group);
    const coil = Array.from({ length: 73 }, (_, i) => {
      const w = (i / 72) * 2 * Math.PI * 6;
      return new THREE.Vector3(Math.cos(w) * 0.0088, lerp(-0.8, 0.8, i / 72) * half, Math.sin(w) * 0.0088);
    });
    this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 110, 0.0013, 6), spring, [0, 0, 0], group);
    this.frame.add(group);
    return group;
  }

  private addWheels(): void {
    const { track, tyreWidth } = this.sway;
    const model = balloonWheel(this.spec.wheelRadius, tyreWidth);
    const place = (side: number, to: THREE.Object3D, z: number) => {
      const [spin, wheel] = [new THREE.Group(), model.clone()];
      if (side < 0) wheel.rotation.y = Math.PI;
      spin.add(wheel);
      spin.position.z = z;
      to.add(spin);
      this.spins.push(spin);
    };
    for (const side of SIDES) place(side, this.rearAxle, (side * track) / 2);
    const pivot = 0.018;
    for (const side of SIDES) {
      const [arm, steer] = [new THREE.Group(), new THREE.Group()];
      arm.position.set(this.axles[0], this.spec.wheelRadius, side * pivot);
      steer.position.z = side * (track / 2 - pivot - 0.034);
      for (const d of [-0.016, 0.016]) this.rod([d, 0.002, 0], [d * 0.4, 0, steer.position.z], 0.004, this.black, arm);
      this.box([0.016, 0.026, 0.012], [0, 0, 0], this.black, 0.003, steer);
      place(side, steer, side * 0.034);
      arm.add(steer);
      this.frame.add(arm);
      this.arms.push({ side, arm, steer });
    }
  }

  update(car: Car): void {
    const { spec, sway, shade } = this;
    const travels = car.wheelTravels;
    this.root.position.set(car.x, 0, -car.y);
    this.car.position.y = car.z + spec.cgHeight;
    this.car.rotation.set(car.roll, car.heading, car.pitch);

    const [left, right] = [travels[2]!, travels[3]!];
    this.rearAxle.position.y = spec.wheelRadius + (left + right) / 2;
    this.rearAxle.rotation.x = Math.atan((left - right) / sway.track);
    for (const { side, arm, steer } of this.arms) {
      const up = travels[side < 0 ? 0 : 1]!;
      arm.rotation.x = -side * Math.atan(up / (sway.track / 2 - 0.018));
      steer.rotation.y = car.steerAngle;
    }
    for (const spin of this.spins) spin.rotation.z = -car.wheelTravel / spec.wheelRadius;
    for (const { mesh, wheel, top, foot } of this.struts) {
      const [dx, dy, dz] = [top.x - foot.x, top.y - foot.y - travels[wheel]! * 0.6, top.z - foot.z];
      const length = Math.hypot(dx, dy, dz);
      mesh.position.set(top.x - dx / 2, top.y - dy / 2, top.z - dz / 2);
      mesh.scale.y = length / STRUT;
      mesh.quaternion.setFromUnitVectors(UP, lean.set(dx / length, dy / length, dz / length));
    }

    const height = car.z - car.groundZ;
    shade.position.y = car.groundZ + 0.018;
    // Der Fleck liegt auf dem Boden. Dessen Neigung verraten die Räder, solange alle vier aufstehen.
    const standing = travels.every((t) => t > -0.95 * travelRange(sway));
    if (standing) {
      shade.rotation.z = car.pitch + (car.travel[0] - car.travel[1]) / spec.wheelbase;
      shade.rotation.x = car.roll + (left - right) / sway.track;
    }
    shade.rotation.y = car.heading;
    shade.material.opacity = 0.5 * clamp(1 - Math.max(0, height - 0.05) * 4, 0, 1);
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const lean = new THREE.Vector3();
/** So weit hängen die Räder frei herunter. */
const travelRange = ({ spring }: Sway): number => 9.81 / spring ** 2;

/** Ballonreifen mit groben, schräg gestellten Stollen auf kleiner heller Felge; die Außenseite zeigt nach +z. */
function balloonWheel(radius: number, width: number): THREE.Group {
  const wheel = new THREE.Group();
  const rubber = plain(0x1a1b1d, 0.93);
  const add = (g: THREE.BufferGeometry, m: THREE.Material) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = mesh.receiveShadow = true;
    wheel.add(mesh);
  };
  const lathe = (points: [number, number][], m: THREE.Material, segments = 44) =>
    add(new THREE.LatheGeometry(points.map(([r, z]) => new THREE.Vector2(r, z)), segments).rotateX(Math.PI / 2), m);
  const h = width / 2;
  const lug = 0.0042;
  const R = radius - lug;
  const F = radius * 0.54;
  // Rundlicher Querschnitt: Lauffläche leicht gewölbt, weiche Schultern, bauchige Flanken
  const half: [number, number][] = [[R, 0], [R * 0.997, h * 0.3], [R * 0.982, h * 0.56], [R * 0.945, h * 0.78], [R * 0.88, h * 0.93], [R * 0.79, h], [R * 0.69, h * 0.97], [F * 1.06, h * 0.84], [F, h * 0.72]];
  lathe([...half.slice(1).reverse().map(([r, z]): [number, number] => [r, -z]), ...half], rubber);

  const rim = plain(0xf1f0ea, 0.32);
  rim.side = THREE.DoubleSide;
  const dark = plain(0x101113, 0.9);
  dark.side = THREE.DoubleSide;
  // Der helle Felgenring zeigt sonst Streifen aus seinem eigenen Schatten.
  lathe([[F * 1.05, h * 0.8], [F * 1.03, h * 0.88], [F * 0.95, h * 0.87], [F * 0.9, h * 0.5], [F * 0.84, h * 0.36]], rim);
  wheel.children.at(-1)!.receiveShadow = false;
  lathe([[F * 1.02, -h * 0.76], [F * 0.94, -h * 0.4], [0.0001, -h * 0.35]], dark, 24);
  lathe([[F * 0.88, h * 0.2], [0.0001, h * 0.2]], dark, 24);
  // Felgenscheibe mit acht Löchern
  const disc = new THREE.Shape().absarc(0, 0, F * 0.88, 0, Math.PI * 2, false);
  for (let i = 0; i < 8; i++) {
    const w = (i / 8) * 2 * Math.PI;
    disc.holes.push(new THREE.Path().absarc(Math.cos(w) * F * 0.62, Math.sin(w) * F * 0.62, F * 0.135, 0, Math.PI * 2, true));
  }
  add(new THREE.ExtrudeGeometry(disc, { depth: h * 0.08, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, h * 0.32), rim);
  lathe([[F * 0.36, h * 0.38], [F * 0.33, h * 0.66], [F * 0.27, h * 0.72], [0.0001, h * 0.72]], rim, 24);
  add(new THREE.CylinderGeometry(0.0042, 0.0042, 0.005, 6).rotateX(Math.PI / 2).translate(0, 0, h * 0.78), plain(0x9fa4a9, 0.3, 0.9));

  const lugs: THREE.BufferGeometry[] = [];
  const around = 17;
  for (let i = 0; i < around; i++) for (const side of SIDES) {
    const turn = ((i + (side > 0 ? 0.5 : 0)) / around) * 2 * Math.PI;
    // Langer Stollen von der Mitte zur Schulter, davor ein kurzer Block auf der Flanke
    const long = new THREE.BoxGeometry(0.0075, lug * 2, h * 0.66).rotateY(side * 0.5).rotateX(side * 0.12).translate(0, R - 0.0002, side * h * 0.36);
    const shoulder = new THREE.BoxGeometry(0.0088, lug * 1.7, h * 0.34).rotateX(side * 0.85).translate(-0.006, R * 0.94, side * h * 0.8);
    lugs.push(long.rotateZ(turn), shoulder.rotateZ(turn));
  }
  add(mergeGeometries(lugs), rubber);
  return wheel;
}
