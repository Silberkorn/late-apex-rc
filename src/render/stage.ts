import * as THREE from 'three';
import type { Vec2 } from '../core/math';
import type { Path } from '../core/path';
import type { Car } from '../sim/car';
import { dispose } from './ground';
import { modelOf, type Model } from './models';
import { wind } from './nature';
import { PilotCamera, type Stand } from './pilotCamera';
import { photo, skyLightTexture } from './photos';
import { Quality } from './quality';
import { neonRoom } from './neonRoom';
import { updateVeils, veiled } from './veil';
import { MOVING, SKY_ROTATION, STILL, Sunlight, type Light } from './sunlight';

export interface World {
  readonly root: THREE.Object3D;
  /** Teil von `root`, der sich bewegt und deshalb laufend neue Schatten braucht */
  readonly moving?: THREE.Object3D;
  /** Quadrat, in dem ruhende Schatten sichtbar sind; kleiner heißt schärfer */
  readonly shadows: { center: Vec2; half: number };
  /** Ohne Angabe Sonne und Himmel */
  readonly light?: Light;
  update?(): void;
}

/** Bühne: hält genau eine Welt und ein Auto und zeichnet sie. */
export class Stage {
  readonly pilot = new PilotCamera({ x: 0, y: -3, height: 2 }, 6);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly sunlight = new Sunlight();
  private readonly quality: Quality;
  private readonly air: Record<Light, { background: THREE.Texture | THREE.Color; environment: THREE.Texture; environmentIntensity: number; fog: THREE.Fog | null }>;
  private world: World | null = null;
  private car: Car | null = null;
  private model: Model | null = null;
  private signs: ReturnType<typeof veiled> = [];

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    const sky = photo('sky');
    sky.mapping = THREE.EquirectangularReflectionMapping;
    this.scene.backgroundRotation.y = this.scene.environmentRotation.y = SKY_ROTATION;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.air = {
      sun: { background: sky, environment: pmrem.fromEquirectangular(skyLightTexture()).texture, environmentIntensity: 0.9, fog: new THREE.Fog(0xb4bfd0, 45, 330) },
      hall: { background: new THREE.Color(0xdfe6ea), environment: pmrem.fromScene(neonRoom(), 0.02).texture, environmentIntensity: 1.25, fog: null },
    };
    pmrem.dispose();
    this.scene.add(this.sunlight.root);
    this.quality = new Quality(this.renderer, this.scene);
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      this.renderer.setSize(w, h, false);
      this.pilot.camera.aspect = w / h;
      this.pilot.camera.updateProjectionMatrix();
    };
    new ResizeObserver(resize).observe(canvas);
    resize();
  }

  show(world: World, car: Car, stand: Stand, view: number, topTarget: Path | null = null, goal: Vec2 | null = null): void {
    if (this.world) {
      this.scene.remove(this.world.root);
      dispose(this.world.root);
    }
    if (this.model) {
      this.scene.remove(this.model.root);
      dispose(this.model.root);
    }
    this.world = world;
    this.car = car;
    this.model = modelOf(car.spec);
    this.scene.add(world.root, this.model.root);
    this.signs = veiled(world.root);
    world.root.traverse((o) => o.layers.enable(STILL));
    for (const part of [world.moving, this.model.root]) {
      part?.traverse((o) => {
        o.layers.disable(STILL);
        o.layers.enable(MOVING);
      });
    }
    const light = world.light ?? 'sun';
    Object.assign(this.scene, this.air[light]);
    this.sunlight.show(world.shadows.center, world.shadows.half, light);
    this.quality.reset();
    this.pilot.configure(stand, view, topTarget, goal);
  }

  /** Gezeichnete Dreiecke im letzten Bild, für die Prüfansicht */
  info(): number {
    return this.renderer.info.render.triangles;
  }

  render(dt: number): void {
    if (!this.car || !this.model) return;
    this.world?.update?.();
    this.model.update(this.car);
    this.sunlight.follow(this.car);
    wind.value += dt;
    this.pilot.update(this.car, dt);
    updateVeils(this.signs, this.pilot.camera.position, this.model.root.position);
    this.renderer.render(this.scene, this.pilot.camera);
    this.quality.tick();
  }
}
