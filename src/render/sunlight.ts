import * as THREE from 'three';
import type { Vec2 } from '../core/math';
import { toScene } from './ground';

/** Schattenebenen: Ruhendes wird einmal je Welt berechnet, Bewegtes bei jedem Bild. */
export const STILL = 1;
export const MOVING = 2;

/** Die Sonne steht im Himmelsbild bei 34,1° (gemessen von +x nach +z) und 47,9° Höhe. */
const SKY_AZIMUTH = 34.1;
const ELEVATION = 47.9;
/** Von links, etwas hinter dem Fahrer: Schatten fallen seitlich und zeigen die Formen. */
const AZIMUTH = 158;
const rad = THREE.MathUtils.degToRad;

export const SKY_ROTATION = rad(SKY_AZIMUTH - AZIMUTH);
const SUN_DIRECTION = new THREE.Vector3(
  Math.cos(rad(ELEVATION)) * Math.cos(rad(AZIMUTH)),
  Math.sin(rad(ELEVATION)),
  Math.cos(rad(ELEVATION)) * Math.sin(rad(AZIMUTH)),
);

// Das erste Richtungslicht ist die Sonne, das zweite trägt nur den Schatten der bewegten Teile bei.
const single = 'vDirectionalShadowCoord[ i ] ) : 1.0;';
const chunk = THREE.ShaderChunk.lights_fragment_begin;
if (!chunk.includes(single)) throw new Error('three.js hat den Schatten-Shader geändert, sunlight.ts anpassen');
THREE.ShaderChunk.lights_fragment_begin = chunk.replace(
  single,
  `${single}
		#if UNROLLED_LOOP_INDEX == 0 && NUM_DIR_LIGHT_SHADOWS > 1
		directLight.color *= receiveShadow ? getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowIntensity, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ) : 1.0;
		#endif`,
);

export type Light = 'sun' | 'hall';

/** In der Halle leuchten Röhren von oben: fast senkrecht, weiß, schwächer. */
const LIGHTS: Record<Light, { direction: THREE.Vector3; color: number; intensity: number; blur: number }> = {
  sun: { direction: SUN_DIRECTION, color: 0xfff0d8, intensity: 3.6, blur: 1.6 },
  hall: { direction: new THREE.Vector3(-0.16, 1, 0.12).normalize(), color: 0xf4f7ff, intensity: 1.5, blur: 5 },
};

export class Sunlight {
  readonly root = new THREE.Group();
  private light = LIGHTS.sun;
  private readonly sun = new THREE.DirectionalLight();
  private readonly near = new THREE.DirectionalLight(0x000000, 0);

  constructor() {
    for (const [light, size, layer] of [[this.sun, 4096, STILL], [this.near, 2048, MOVING]] as const) {
      light.castShadow = true;
      light.shadow.mapSize.set(size, size);
      light.shadow.camera.layers.set(layer);
      this.root.add(light, light.target);
    }
    this.sun.shadow.autoUpdate = false;
    this.sun.shadow.bias = -0.0003;
    this.sun.shadow.normalBias = 0.02;
    this.near.shadow.bias = -0.0004;
    this.near.shadow.normalBias = 0.003;
    this.frame(this.near, 5);
  }

  private frame(light: THREE.DirectionalLight, half: number): void {
    Object.assign(light.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 130 });
    light.shadow.camera.updateProjectionMatrix();
  }

  private aim(light: THREE.DirectionalLight, p: THREE.Vector3): void {
    light.target.position.copy(p);
    light.position.copy(p).addScaledVector(this.light.direction, 60);
  }

  /** Schatten der ganzen Welt neu berechnen */
  show(center: Vec2, half: number, light: Light): void {
    this.light = LIGHTS[light];
    this.sun.color.set(this.light.color);
    this.sun.intensity = this.light.intensity;
    this.sun.shadow.radius = this.light.blur;
    this.near.shadow.radius = this.light.blur * 1.4;
    this.frame(this.sun, half);
    this.aim(this.sun, toScene(center));
    this.sun.shadow.needsUpdate = true;
  }

  follow(p: Vec2): void {
    this.aim(this.near, toScene(p));
  }
}
