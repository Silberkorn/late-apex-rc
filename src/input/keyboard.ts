import { approach } from '../core/math';
import type { DriverInput } from '../sim/car';
import type { InputSource } from './types';

/** Pfeiltasten als Ersatz ohne Fernsteuerung, mit Rampe statt hartem An/Aus. */
export class KeyboardInput implements InputSource {
  readonly label = 'keyboard';
  private readonly down = new Set<string>();
  private steer = 0;
  private throttle = 0;

  constructor(target: Window) {
    target.addEventListener('keydown', (e) => this.down.add(e.code));
    target.addEventListener('keyup', (e) => this.down.delete(e.code));
    target.addEventListener('blur', () => this.down.clear());
  }

  read(dt: number): DriverInput {
    const axis = (neg: string[], pos: string[]) => Number(pos.some((k) => this.down.has(k))) - Number(neg.some((k) => this.down.has(k)));
    this.steer = approach(this.steer, axis(['ArrowLeft', 'KeyA'], ['ArrowRight', 'KeyD']), 2.6 * dt);
    this.throttle = approach(this.throttle, axis(['ArrowDown', 'KeyS'], ['ArrowUp', 'KeyW']), 6 * dt);
    return { steer: this.steer, throttle: this.throttle };
  }
}
