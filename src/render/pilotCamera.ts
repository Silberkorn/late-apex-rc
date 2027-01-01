import * as THREE from 'three';
import { clamp, type Vec2 } from '../core/math';
import type { Ear } from '../coach/engineSound';
import type { Path } from '../core/path';
import type { Car } from '../sim/car';
import { toScene } from './ground';

export type CameraMode = 'stand' | 'chase' | 'top';

export interface Stand extends Vec2 {
  /** Augenhöhe über dem Boden */
  height: number;
}

const DEG = 180 / Math.PI;
/** Luft links und rechts von Auto und Ziel, im Bogenmaß */
const GOAL_MARGIN = 0.24;

/**
 * Pilotensicht: Der Fahrer steht fest, nur der Blick folgt dem Auto. Je weiter weg,
 * desto enger der Bildausschnitt, weil sich auch das Auge auf das Auto konzentriert;
 * ohne diesen Zoom wäre ein 1/10-Auto in 20 m Entfernung nur wenige Pixel groß.
 */
export class PilotCamera {
  readonly camera = new THREE.PerspectiveCamera(45, 1, 0.1, 420);
  mode: CameraMode = 'stand';
  private readonly gaze = new THREE.Vector3();
  private chaseHeading = 0;
  private chaseZ = 0;
  private fov = 45;
  private fresh = true;
  private covered = 0;

  /** `view`: sichtbare Höhe in Metern auf Entfernung des Autos */
  constructor(private stand: Stand, private view: number, private topTarget: Path | null = null, private goal: Vec2 | null = null) {}

  /** `goal`: bleibt zusammen mit dem Auto im Bild, damit man darauf zielen kann */
  configure(stand: Stand, view: number, topTarget: Path | null, goal: Vec2 | null): void {
    Object.assign(this, { stand, view, topTarget, goal });
    this.cover(0);
    this.snap();
  }

  /** Links verdeckt ein Menü diesen Anteil der Breite: Das Auto soll mitten im freien Rest fahren. */
  cover(share: number): void {
    if (share === this.covered) return;
    this.covered = share;
    const { camera: c } = this;
    if (share) c.setViewOffset(c.aspect, 1, (-share / 2) * c.aspect, 0, c.aspect, 1);
    else c.clearViewOffset();
  }

  /** Nächstes Bild ohne weiche Überblendung (neuer Start, andere Ansicht). */
  snap(): void {
    this.fresh = true;
  }

  /** Gehört wird von dort, wo man auch hinsieht; Angaben in Koordinaten der Simulation. */
  get ear(): Ear {
    const { position, matrixWorld } = this.camera;
    const [rx, , rz] = matrixWorld.elements;
    return { x: position.x, y: -position.z, height: position.y, right: { x: rx!, y: -rz! } };
  }

  update(car: Car, dt: number): void {
    const c = this.camera;
    if (this.mode === 'top' && this.topTarget) {
      this.lookFromAbove(this.topTarget);
      return;
    }
    const direction = car.heading + (car.speed > 0.5 ? Math.atan2(car.vy, Math.abs(car.vx)) : 0);
    // Man schaut etwas voraus, dorthin, wo das Auto gleich ist.
    const ahead = Math.min(2.2, car.speed * 0.28);
    const target = toScene({ x: car.x + Math.cos(direction) * ahead, y: car.y + Math.sin(direction) * ahead }, car.z + 0.05);
    let span = 0;
    if (this.goal && this.mode === 'stand') {
      const from = toScene(this.stand, this.stand.height);
      const toCar = target.clone().sub(from);
      const toGoal = toScene(this.goal, 0.05).sub(from);
      span = toCar.angleTo(toGoal) + GOAL_MARGIN;
      const distance = Math.min(toCar.length(), toGoal.length());
      target.copy(toCar.normalize().add(toGoal.normalize()).normalize().multiplyScalar(distance).add(from));
    }
    const blend = this.fresh ? 1 : 1 - Math.exp(-7 * dt);
    this.gaze.lerp(target, blend);

    if (this.mode === 'chase') {
      const turn = Math.atan2(Math.sin(car.heading - this.chaseHeading), Math.cos(car.heading - this.chaseHeading));
      this.chaseHeading = this.fresh ? car.heading : this.chaseHeading + turn * (1 - Math.exp(-5 * dt));
      // Sprünge federt die Kamera weich ab, sonst springt das ganze Bild mit.
      this.chaseZ += (car.z - this.chaseZ) * (this.fresh ? 1 : 1 - Math.exp(-6 * dt));
      const back = 1.5;
      c.position.set(car.x - Math.cos(this.chaseHeading) * back, this.chaseZ + 0.75, -(car.y - Math.sin(this.chaseHeading) * back));
      c.lookAt(car.x + Math.cos(this.chaseHeading) * 1.4, this.chaseZ + 0.05, -(car.y + Math.sin(this.chaseHeading) * 1.4));
      this.fov = 58;
    } else {
      c.position.copy(toScene(this.stand, this.stand.height));
      c.lookAt(this.gaze);
      const both = 2 * Math.atan(Math.tan(Math.min(span, 2.4) / 2) / c.aspect);
      const wanted = clamp(Math.max(both, 2 * Math.atan(this.view / 2 / c.position.distanceTo(this.gaze))) * DEG, 13, 56);
      this.fov += (wanted - this.fov) * (this.fresh ? 1 : 1 - Math.exp(-4 * dt));
    }
    c.up.set(0, 1, 0);
    this.fresh = false;
    this.applyFov();
  }

  private lookFromAbove(path: Path): void {
    const c = this.camera;
    const xs = path.points.map((p) => p.x);
    const ys = path.points.map((p) => p.y);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const width = Math.max(...xs) - Math.min(...xs) + 4;
    // Unten im Bild steht die Auswertung, deshalb mehr Platz in der Höhe.
    const height = (Math.max(...ys) - Math.min(...ys) + 3) * 1.55;
    const need = Math.max(height, width / c.aspect);
    this.fov = 40;
    this.applyFov();
    const distance = need / 2 / Math.tan((this.fov / DEG) / 2);
    const shift = height * 0.14;
    c.position.set(cx, distance, -(cy - shift));
    c.up.set(0, 0, -1);
    c.lookAt(cx, 0, -(cy - shift));
    this.fresh = true;
  }

  private applyFov(): void {
    if (Math.abs(this.camera.fov - this.fov) > 0.01) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }
  }
}
