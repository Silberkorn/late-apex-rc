import { clamp } from '../core/math';
import { applyExpo, undoExpo } from './expo';

/** Größter Einschlag je Seite als Anteil dessen, was das Auto kann (1 = alles). */
export interface Epa {
  left: number;
  right: number;
}

export const FULL_EPA: Readonly<Epa> = { left: 1, right: 1 };
/** Darunter lässt sich kein Auto mehr sinnvoll lenken. */
export const MIN_EPA = 0.3;
export const EPA_STEP = 0.05;

/** Lenkung +1 = rechts */
const limit = (steer: number, epa: Epa): number => (steer < 0 ? epa.left : epa.right);

/** Vom Lenkrad zum Einschlag, wie im Sender: erst Expo, dann der Endpunkt der jeweiligen Seite. */
export function applySteering(wheel: number, expo: number, epa: Epa): number {
  return applyExpo(wheel, expo) * limit(wheel, epa);
}

/** Lenkradstellung zu einem gewünschten Einschlag. Lässt EPA ihn nicht zu, ist es der Anschlag. */
export function undoSteering(steer: number, expo: number, epa: Epa): number {
  return undoExpo(clamp(steer / limit(steer, epa), -1, 1), expo);
}

export const stepEpa = (value: number, direction: 1 | -1): number =>
  clamp(Math.round((value + direction * EPA_STEP) * 100) / 100, MIN_EPA, 1);
