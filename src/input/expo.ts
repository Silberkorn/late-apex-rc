import { clamp } from '../core/math';

/** Darüber reagiert die Lenkung um die Mitte kaum noch und am Ende sprunghaft. */
export const MAX_EXPO = 0.8;
export const EXPO_STEP = 0.05;

/**
 * Expo wie im Sender: um die Mitte feiner, der volle Einschlag bleibt.
 * `expo` 0 = gerade Kennlinie.
 */
export const applyExpo = (wheel: number, expo: number): number => (1 - expo) * wheel + expo * wheel ** 3;

/** Lenkradstellung, die zu einem gewünschten Einschlag gehört. */
export function undoExpo(steer: number, expo: number): number {
  if (expo === 0) return steer;
  const target = clamp(Math.abs(steer), 0, 1);
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (applyExpo(mid, expo) < target) lo = mid;
    else hi = mid;
  }
  return Math.sign(steer) * hi;
}

/** Nächster Wert auf dem Raster; hält krumme Kommazahlen aus dem Speicher heraus. */
export const stepExpo = (expo: number, direction: 1 | -1): number =>
  clamp(Math.round((expo + direction * EXPO_STEP) * 100) / 100, 0, MAX_EXPO);
