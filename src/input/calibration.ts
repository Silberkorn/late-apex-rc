import { clamp } from '../core/math';
import type { DriverInput } from '../sim/car';

/** Zuordnung der Achsen einer Fernsteuerung, je Gerät gespeichert. */
export interface Calibration {
  steer: { axis: number; left: number; center: number; right: number };
  throttle: { axis: number; brake: number; center: number; full: number };
}

const STEER_DEADZONE = 0.015;
const THROTTLE_DEADZONE = 0.04;

/** Rechnet -1..1 mit eigener Skala je Seite; Richtung ergibt sich aus den Endpunkten. */
function scale(value: number, low: number, center: number, high: number, deadzone: number): number {
  const up = (value - center) / (high - center);
  const down = (value - center) / (low - center);
  const v = up > 0 ? up : -down;
  const size = Math.abs(v);
  return size < deadzone ? 0 : clamp((Math.sign(v) * (size - deadzone)) / (1 - deadzone), -1, 1);
}

export function applyCalibration(axes: readonly number[], c: Calibration): DriverInput {
  return {
    steer: scale(axes[c.steer.axis] ?? c.steer.center, c.steer.left, c.steer.center, c.steer.right, STEER_DEADZONE),
    throttle: scale(axes[c.throttle.axis] ?? c.throttle.center, c.throttle.brake, c.throttle.center, c.throttle.full, THROTTLE_DEADZONE),
  };
}

export type CalibrationStep = 'neutral' | 'left' | 'right' | 'full' | 'brake' | 'done';
const NEXT: Record<CalibrationStep, CalibrationStep> = {
  neutral: 'left', left: 'right', right: 'full', full: 'brake', brake: 'done', done: 'done',
};

/** So weit muss ausgelenkt werden. Die Bremse hat bei manchen Sendern nur wenig Weg. */
const MIN_TRAVEL = { left: 0.25, right: 0.25, full: 0.25, brake: 0.12 };
const HOLD_SECONDS = 0.6;
const STEADY = 0.04;
const SILENT_SECONDS = 5;

/**
 * Erkennt die Achsen selbst: Nutzer bewegt der Reihe nach Lenkrad und Hebel und
 * hält kurz. Es muss nichts angeklickt werden, beide Hände bleiben am Sender.
 */
export class CalibrationWizard {
  step: CalibrationStep = 'neutral';
  /** 0..1, wie lange die aktuelle Stellung schon gehalten wird */
  progress = 0;
  result: Calibration | null = null;

  /** Sekunden im aktuellen Schritt, ohne dass sich die gesuchte Achse weit genug bewegt */
  private waiting = 0;
  private center: number[] = [];
  private reference: number[] = [];
  private held = 0;
  private steer = { axis: -1, left: 0, right: 0 };
  private throttle = { axis: -1, full: 0 };

  /** Der Gashebel kommt nicht an, meist weil im Sender die Gassperre aktiv ist. */
  get throttleSilent(): boolean {
    return this.step === 'full' && this.waiting > SILENT_SECONDS;
  }

  feed(axes: readonly number[], dt: number): void {
    if (this.step === 'done') return;
    const steady = this.reference.length === axes.length && axes.every((v, i) => Math.abs(v - this.reference[i]!) < STEADY);
    const axis = this.candidate(axes);
    this.waiting = axis === null ? this.waiting + dt : 0;
    if (!steady || axis === null) {
      this.reference = [...axes];
      this.held = 0;
    } else {
      this.held += dt;
    }
    this.progress = clamp(this.held / HOLD_SECONDS, 0, 1);
    if (this.held >= HOLD_SECONDS && axis !== null) this.capture(axes, axis);
  }

  /** Achse, die zum aktuellen Schritt passt; null = noch nicht weit genug bewegt. */
  private candidate(axes: readonly number[]): number | null {
    const moved = (i: number) => (axes[i] ?? 0) - this.center[i]!;
    const strongest = (skip: number) => {
      let best = -1;
      for (let i = 0; i < axes.length; i++) if (i !== skip && (best < 0 || Math.abs(moved(i)) > Math.abs(moved(best)))) best = i;
      return best;
    };
    switch (this.step) {
      case 'neutral':
        return 0;
      case 'left': {
        const i = strongest(-1);
        return i >= 0 && Math.abs(moved(i)) > MIN_TRAVEL.left ? i : null;
      }
      case 'right': {
        const i = this.steer.axis;
        const opposite = Math.sign(moved(i)) !== Math.sign(this.steer.left - this.center[i]!);
        return opposite && Math.abs(moved(i)) > MIN_TRAVEL.right ? i : null;
      }
      case 'full': {
        const i = strongest(this.steer.axis);
        return i >= 0 && Math.abs(moved(i)) > MIN_TRAVEL.full ? i : null;
      }
      case 'brake': {
        const i = this.throttle.axis;
        const opposite = Math.sign(moved(i)) !== Math.sign(this.throttle.full - this.center[i]!);
        return opposite && Math.abs(moved(i)) > MIN_TRAVEL.brake ? i : null;
      }
      case 'done':
        return null;
    }
  }

  private capture(axes: readonly number[], axis: number): void {
    const value = axes[axis]!;
    if (this.step === 'neutral') this.center = [...axes];
    if (this.step === 'left') this.steer = { axis, left: value, right: 0 };
    if (this.step === 'right') this.steer.right = value;
    if (this.step === 'full') this.throttle = { axis, full: value };
    if (this.step === 'brake') {
      this.result = {
        steer: { ...this.steer, center: this.center[this.steer.axis]! },
        throttle: { ...this.throttle, brake: value, center: this.center[axis]! },
      };
    }
    this.step = NEXT[this.step];
    this.waiting = 0;
    this.held = 0;
    this.progress = 0;
  }
}
