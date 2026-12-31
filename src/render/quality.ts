import * as THREE from 'three';

/** Von fein nach grob. `grass` ist der Anteil der gezeichneten Halme. */
const LEVELS = [
  { pixelRatio: 2, grass: 1 },
  { pixelRatio: 1.5, grass: 0.55 },
  { pixelRatio: 1.15, grass: 0.25 },
  { pixelRatio: 1, grass: 0 },
];
const MINIMUM_FPS = 48;
const WINDOW = 90;

/**
 * Flüssig ist beim Üben wichtiger als hübsch: Schafft der Rechner die Bildrate nicht,
 * wird schrittweise vereinfacht. Es geht nur abwärts, damit das Bild nicht pendelt.
 */
export class Quality {
  private level = 0;
  private readonly times: number[] = [];
  private last = 0;

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly scene: THREE.Scene) {
    this.apply();
  }

  apply(): void {
    const { pixelRatio, grass } = LEVELS[this.level]!;
    this.renderer.setPixelRatio(Math.min(pixelRatio, window.devicePixelRatio));
    this.scene.traverse((o) => {
      const full = o.userData.fullCount as number | undefined;
      if (full !== undefined && o instanceof THREE.InstancedMesh) o.count = Math.round(full * grass);
    });
  }

  /** Neue Welt: Das Laden selbst darf nicht als Ruckeln zählen. */
  reset(): void {
    this.times.length = 0;
    this.last = 0;
    this.apply();
  }

  tick(): void {
    const now = performance.now();
    const dt = now - this.last;
    this.last = now;
    // Lange Pausen heißen: Fenster verdeckt oder Neuaufbau, nicht zu langsam.
    if (dt > 150) return void (this.times.length = 0);
    this.times.push(dt);
    if (this.times.length < WINDOW) return;
    const median = this.times.sort((a, b) => a - b)[WINDOW / 2]!;
    this.times.length = 0;
    if (median > 1000 / MINIMUM_FPS && this.level < LEVELS.length - 1) {
      this.level++;
      this.apply();
    }
  }
}
