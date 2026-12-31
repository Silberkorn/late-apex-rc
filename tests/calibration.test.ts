import { describe, expect, it } from 'vitest';
import { applyCalibration, CalibrationWizard } from '../src/input/calibration';

function calibrate(poses: number[][]) {
  const wizard = new CalibrationWizard();
  for (const pose of poses) for (let i = 0; i < 60; i++) wizard.feed(pose, 1 / 60);
  return wizard;
}

describe('Kalibrierung', () => {
  it('erkennt die MT12-Belegung (Lenkung Achse 0, Gas Achse 1)', () => {
    const w = calibrate([[0.02, -0.01, 0, 0], [-1, 0, 0, 0], [1, 0, 0, 0], [0, 1, 0, 0], [0, -1, 0, 0]]);
    expect(w.step).toBe('done');
    expect(applyCalibration([1, -1, 0, 0], w.result!)).toEqual({ steer: 1, throttle: -1 });
    expect(applyCalibration([0.02, -0.01, 0, 0], w.result!)).toEqual({ steer: 0, throttle: 0 });
  });

  it('kommt mit umgekehrten, versetzten Achsen und kurzem Bremsweg zurecht', () => {
    const w = calibrate([[0, 0.1, 0, -0.4], [0, 0.1, 0.8, -0.4], [0, 0.1, -0.7, -0.4], [0, 0.1, 0, -1], [0, 0.1, 0, -0.2]]);
    expect(w.result!.steer.axis).toBe(2);
    expect(w.result!.throttle.axis).toBe(3);
    expect(applyCalibration([0, 0.1, 0.8, -1], w.result!)).toEqual({ steer: -1, throttle: 1 });
    expect(applyCalibration([0, 0.1, 0, -0.2], w.result!).throttle).toBe(-1);
  });

  it('kommt mit echten Messwerten einer MT12 zurecht (PitBox-Modell, Bremsrate 50 %)', () => {
    const rest = [0, 0, 0, 0, 0, 0];
    const pad = (steer: number, throttle: number) => [steer, throttle, ...rest];
    const w = calibrate([pad(0.001, -0.001), pad(-1, -0.002), pad(1, 0), pad(0.006, 1), pad(0.004, -0.5)]);
    expect(w.step).toBe('done');
    expect(applyCalibration(pad(-1, 1), w.result!)).toEqual({ steer: -1, throttle: 1 });
    expect(applyCalibration(pad(1, -0.5), w.result!)).toEqual({ steer: 1, throttle: -1 });
    // Ruhelage nach dem Lenken: bis 0,007 daneben gemessen
    expect(applyCalibration(pad(0.007, -0.001), w.result!)).toEqual({ steer: 0, throttle: 0 });
  });

  it('meldet, wenn vom Gashebel nichts ankommt (Gassperre), und macht danach weiter', () => {
    const w = calibrate([[0, 0], [-1, 0], [1, 0]]);
    expect(w.throttleSilent).toBe(false);
    for (let i = 0; i < 360; i++) w.feed([0, 0], 1 / 60);
    expect(w.throttleSilent).toBe(true);
    for (let i = 0; i < 60; i++) w.feed([0, 1], 1 / 60);
    expect(w.step).toBe('brake');
  });

  it('wartet, bis weit genug in die Gegenrichtung gelenkt wird', () => {
    const w = calibrate([[0, 0], [-1, 0], [-0.9, 0], [0.1, 0]]);
    expect(w.step).toBe('right');
  });
});
