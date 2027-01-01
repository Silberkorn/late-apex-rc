import type { DriverInput } from '../sim/car';
import { t } from '../i18n';
import { applyCalibration, type Calibration } from './calibration';
import { applySteering, applyTrigger, FULL_EPA, type Epa } from './epa';
import type { InputSource } from './types';

const ACTIVITY = 0.15;

/** Kurzer Name aus der Browser-Kennung, z. B. "Name (Vendor: ...)". */
export const padName = (id: string): string => id.replace(/\s*\(.*\)\s*$/, '').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').trim() || t.radio.name;

/**
 * Fernsteuerungen am USB-Anschluss. Sind mehrere gleichzeitig verbunden,
 * gilt die zuletzt bewegte: So kann man den Fahrer wechseln, ohne umzustellen.
 */
export class GamepadInput implements InputSource {
  private activeIndex: number | null = null;
  private last = new Map<number, number[]>();
  private held: { index: number; buttons: boolean[] } | null = null;

  constructor(
    private readonly calibrationFor: (padId: string) => Calibration | undefined,
    private readonly expoFor: (padId: string) => number,
    private readonly epaFor: (padId: string) => Epa,
  ) {}

  pads(): Gamepad[] {
    return [...navigator.getGamepads()].filter((p): p is Gamepad => !!p && p.connected && p.axes.length >= 2);
  }

  get active(): Gamepad | null {
    const pads = this.pads();
    for (const pad of pads) {
      const before = this.last.get(pad.index);
      if (!before) this.last.set(pad.index, [...pad.axes]);
      else if (pad.axes.some((v, i) => Math.abs(v - (before[i] ?? 0)) > ACTIVITY)) {
        this.last.set(pad.index, [...pad.axes]);
        this.activeIndex = pad.index;
      }
    }
    return pads.find((p) => p.index === this.activeIndex) ?? pads[0] ?? null;
  }

  /**
   * Wurde seit dem letzten Aufruf ein Knopf oder Schalter betätigt? Welcher, hängt von der Fernsteuerung ab.
   * Schalter, die beim Verbinden schon an sind, zählen nicht.
   */
  pressed(): boolean {
    const pad = this.active;
    if (!pad) {
      this.held = null;
      return false;
    }
    const before = this.held?.index === pad.index ? this.held.buttons : null;
    const buttons = pad.buttons.map((b) => b.pressed);
    this.held = { index: pad.index, buttons };
    return before !== null && buttons.some((on, i) => on && before[i] === false);
  }

  get label(): string {
    const pad = this.active;
    return pad ? padName(pad.id) : t.radio.name;
  }

  get needsCalibration(): boolean {
    const pad = this.active;
    return !!pad && !this.calibrationFor(pad.id);
  }

  get ready(): boolean {
    return !!this.active && !this.needsCalibration;
  }

  /** Expo der Fernsteuerung, die gerade benutzt wird */
  get expo(): number {
    const pad = this.active;
    return pad && this.calibrationFor(pad.id) ? this.expoFor(pad.id) : 0;
  }

  /** EPA der Fernsteuerung, die gerade benutzt wird */
  get epa(): Epa {
    const pad = this.active;
    return pad && this.calibrationFor(pad.id) ? this.epaFor(pad.id) : FULL_EPA;
  }

  read(): Required<DriverInput> {
    const pad = this.active;
    const calibration = pad && this.calibrationFor(pad.id);
    if (!pad || !calibration) return { steer: 0, throttle: 0, wheel: 0, trigger: 0 };
    const { steer: wheel, throttle: trigger } = applyCalibration(pad.axes, calibration);
    const epa = this.epaFor(pad.id);
    return { steer: applySteering(wheel, this.expoFor(pad.id), epa), throttle: applyTrigger(trigger, epa), wheel, trigger };
  }
}
