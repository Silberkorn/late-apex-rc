import * as THREE from 'three';
import type { Car } from '../sim/car';
import { AXLE, buildBody, WHEEL_RADIUS } from './carBody';
import { softSpot } from './textures';
import { buildWheel } from './wheel';

const TRACK = 0.0805;

/**
 * Tourenwagen 1/10. Vorne und hinten sind bewusst verschieden (weiße Haube mit
 * Scheinwerfern, dunkler Heckflügel), damit man von Weitem sieht, wohin er zeigt.
 */
export class CarModel {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly frontWheels: THREE.Group[] = [];
  private readonly spinning: THREE.Group[] = [];
  private readonly brakeLight = new THREE.MeshStandardMaterial({ color: 0x7a100b, emissive: 0xff1e10, emissiveIntensity: 0.3, roughness: 0.25 });

  constructor(color: number) {
    this.body.add(buildBody(color));
    this.addParts();
    this.root.add(this.body);

    const wheel = buildWheel({ radius: WHEEL_RADIUS, width: 0.025, rim: 0.72, spokes: 5, double: true, color: 0xf4f4f0, metal: false, slick: true });
    for (const x of [AXLE, -AXLE]) {
      for (const side of [-1, 1]) {
        const steer = new THREE.Group();
        const spin = new THREE.Group();
        const model = wheel.clone();
        // Die gestaltete Felgenseite zeigt nach außen.
        if (side < 0) model.rotation.y = Math.PI;
        spin.add(model);
        steer.add(spin);
        steer.position.set(x, WHEEL_RADIUS, side * TRACK);
        this.root.add(steer);
        this.spinning.push(spin);
        if (x > 0) this.frontWheels.push(steer);
      }
    }

    const shade = new THREE.Mesh(
      new THREE.PlaneGeometry(0.54, 0.3),
      new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: softSpot(), transparent: true, opacity: 0.62, depthWrite: false }),
    );
    shade.rotation.x = -Math.PI / 2;
    // Das Auto fährt über Hilfslinien, der Kontaktschatten muss darüber liegen.
    shade.position.y = 0.0165;
    shade.renderOrder = 2;
    this.root.add(shade);
  }

  private addParts(): void {
    const dark = new THREE.MeshStandardMaterial({ color: 0x121416, roughness: 0.6 });
    const carbon = new THREE.MeshPhysicalMaterial({ color: 0x1b1d20, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 });
    const alu = new THREE.MeshStandardMaterial({ color: 0xc3c8cd, roughness: 0.3, metalness: 0.9 });
    const { body } = this;
    // Chassisplatte und Frontlippe
    this.box([0.39, 0.0035, 0.118], [0, 0.0105, 0], carbon);
    this.box([0.03, 0.0025, 0.12], [0.213, 0.0125, 0], carbon);
    for (const z of [-1, 1]) {
      this.box([0.165, 0.004, 0.006], [0, 0.0135, z * 0.0845], carbon);
      // Rückleuchten und Bremslicht
      this.box([0.004, 0.0095, 0.03], [-0.217, 0.0595, z * 0.0515], this.brakeLight);
      // Spiegel auf schmalem Fuß
      this.box([0.006, 0.003, 0.012], [0.072, 0.0785, z * 0.0875], dark);
      const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 14, 10), carbon);
      mirror.scale.set(0.75, 0.72, 1);
      mirror.position.set(0.07, 0.0825, z * 0.0965);
      mirror.castShadow = true;
      body.add(mirror);
    }
    // Drittes Bremslicht
    this.box([0.002, 0.003, 0.03], [-0.121, 0.0895, 0], this.brakeLight);
    // Diffusor
    const tray = this.box([0.036, 0.0025, 0.13], [-0.2, 0.0165, 0], carbon);
    tray.rotation.z = -0.22;
    for (const z of [-0.055, -0.033, -0.011, 0.011, 0.033, 0.055]) this.box([0.034, 0.014, 0.0016], [-0.204, 0.0205, z], carbon);
    this.addWing(carbon, dark);
    // Karosseriestifte mit Splinten
    for (const [x, y, z] of [[0.108, 0.0772, 0.05], [0.108, 0.0772, -0.05], [-0.132, 0.0865, 0.05], [-0.132, 0.0865, -0.05]] as const) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.012, 10), dark);
      post.position.set(x, y + 0.005, z);
      const clip = new THREE.Mesh(new THREE.TorusGeometry(0.0034, 0.0006, 6, 16), alu);
      clip.position.set(x - 0.004, y + 0.0055, z);
      clip.rotation.x = Math.PI / 2;
      body.add(post, clip);
    }
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.0008, 0.0011, 0.1, 6), new THREE.MeshStandardMaterial({ color: 0xf2f1ea, roughness: 0.5 }));
    antenna.position.set(-0.06, 0.158, 0.036);
    antenna.rotation.z = 0.12;
    antenna.castShadow = true;
    body.add(antenna);
  }

  /** Heckflügel mit Tragflächenprofil, Endplatten und Stützen */
  private addWing(carbon: THREE.Material, dark: THREE.Material): void {
    const profile = new THREE.Shape();
    profile.moveTo(0.022, 0);
    profile.bezierCurveTo(0.021, 0.0045, 0.004, 0.006, -0.024, 0.0095);
    profile.bezierCurveTo(-0.006, 0.0025, 0.012, -0.0015, 0.022, 0);
    const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(profile, { depth: 0.176, bevelEnabled: false, curveSegments: 14 }), carbon);
    blade.position.set(-0.194, 0.1245, -0.088);
    const plate = new THREE.Shape();
    plate.moveTo(0.032, -0.012).lineTo(0.034, 0.008).quadraticCurveTo(0.03, 0.014, 0.02, 0.0145).lineTo(-0.03, 0.0165).lineTo(-0.032, -0.012);
    for (const z of [-0.0895, 0.0875]) {
      const end = new THREE.Mesh(new THREE.ExtrudeGeometry(plate, { depth: 0.002, bevelEnabled: false }), carbon);
      end.position.set(-0.194, 0.123, z);
      end.castShadow = true;
      this.body.add(end);
    }
    blade.castShadow = true;
    this.body.add(blade);
    for (const z of [-1, 1]) {
      const strut = this.box([0.015, 0.042, 0.0025], [-0.184, 0.1045, z * 0.042], dark);
      strut.rotation.z = 0.2;
    }
  }

  private box(size: [number, number, number], at: [number, number, number], material: THREE.Material): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...at);
    mesh.castShadow = true;
    this.body.add(mesh);
    return mesh;
  }

  update(car: Car): void {
    this.root.position.set(car.x, 0, -car.y);
    this.root.rotation.y = car.heading;
    // Leichtes Wanken nach außen und Nicken beim Bremsen macht die Kräfte sichtbar.
    this.body.rotation.x = THREE.MathUtils.clamp(car.vx * car.yawRate * 0.0035, -0.06, 0.06);
    this.body.rotation.z = THREE.MathUtils.clamp(car.acceleration * 0.0018, -0.022, 0.016);
    this.brakeLight.emissiveIntensity = car.braking ? 3.5 : 0.3;
    for (const w of this.frontWheels) w.rotation.y = car.steerAngle;
    for (const t of this.spinning) t.rotation.z = -car.wheelTravel / WHEEL_RADIUS;
  }
}
