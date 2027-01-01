import * as THREE from 'three';
import type { Car } from '../sim/car';
import type { CarSpec } from '../sim/carSpec';
import { buildGtBody, Parts } from './gtBody';
import { buildPrototypeBody } from './prototypeBody';
import { softSpot } from './textures';
import { buildWheel, type WheelStyle } from './wheel';

/** Radmitte neben der Längsachse: außen bündig mit den Kotflügeln, Spur unter 200 mm */
const TRACK = 0.0808;
const TYRE_WIDTH = 0.026;

const WHEELS: Record<'gt' | 'prototype', Omit<WheelStyle, 'radius' | 'width' | 'slick'>> = {
  gt: { rim: 0.74, spokes: 5, double: true, color: 0xf4f4f0, metal: false },
  prototype: { rim: 0.72, spokes: 7, double: false, color: 0xd8dbde, metal: false },
};

/** Rennwagen für Asphalt und Teppich: Coupé oder Prototyp, je nach `spec.body` */
export class OnroadModel {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly frontWheels: THREE.Group[] = [];
  private readonly spinning: THREE.Group[] = [];
  private readonly brakeLight = new THREE.MeshStandardMaterial({ color: 0x7a100b, emissive: 0xff1e10, emissiveIntensity: 0.3, roughness: 0.25, side: THREE.DoubleSide });

  constructor(private readonly spec: CarSpec) {
    const kind = spec.body === 'prototype' ? 'prototype' : 'gt';
    const shell = (kind === 'prototype' ? buildPrototypeBody : buildGtBody)(spec, this.brakeLight);
    // Das Auto dreht sich um den Schwerpunkt, die Karosserie ist auf die Mitte zwischen den Achsen bezogen.
    const middle = spec.cgToFront - spec.wheelbase / 2;
    shell.position.x = middle;
    this.body.add(shell);
    this.root.add(this.body);

    const wheel = new Parts().take(buildWheel({ ...WHEELS[kind], radius: spec.wheelRadius, width: TYRE_WIDTH, slick: true })).build();
    for (const x of [spec.cgToFront, spec.cgToFront - spec.wheelbase]) {
      for (const side of [-1, 1]) {
        const steer = new THREE.Group();
        const spin = new THREE.Group();
        const model = wheel.clone();
        // Die gestaltete Felgenseite zeigt nach außen.
        if (side < 0) model.rotation.y = Math.PI;
        spin.add(model);
        steer.add(spin);
        steer.position.set(x, spec.wheelRadius, side * TRACK);
        this.root.add(steer);
        this.spinning.push(spin);
        if (x > 0) this.frontWheels.push(steer);
      }
    }

    const shade = new THREE.Mesh(
      new THREE.PlaneGeometry(0.55, 0.3),
      new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: softSpot(), transparent: true, opacity: 0.62, depthWrite: false }),
    );
    shade.rotation.x = -Math.PI / 2;
    // Das Auto fährt über Hilfslinien, der Kontaktschatten muss darüber liegen.
    shade.position.set(middle, 0.0165, 0);
    shade.renderOrder = 2;
    this.root.add(shade);
  }

  update(car: Car): void {
    this.root.position.set(car.x, 0, -car.y);
    this.root.rotation.y = car.heading;
    // Leichtes Wanken nach außen und Nicken beim Bremsen macht die Kräfte sichtbar.
    this.body.rotation.x = THREE.MathUtils.clamp(car.vx * car.yawRate * 0.0035, -0.06, 0.06);
    this.body.rotation.z = THREE.MathUtils.clamp(car.acceleration * 0.0018, -0.022, 0.016);
    this.brakeLight.emissiveIntensity = car.braking ? 3.5 : 0.3;
    for (const w of this.frontWheels) w.rotation.y = car.steerAngle;
    for (const t of this.spinning) t.rotation.z = -car.wheelTravel / this.spec.wheelRadius;
  }
}
