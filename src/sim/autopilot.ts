import { clamp, wrapAngle } from '../core/math';
import type { Path } from '../core/path';
import type { SpeedProfile } from '../core/racingLine';
import type { Car, DriverInput } from './car';

/**
 * Lenkeinschlag, der das Auto auf den Weg bringt (Zielpunkt-Verfolgung).
 * Dient als Sollmarke am Lenkrad, für die Vorführfahrt und für Tests.
 */
export function idealSteer(car: Car, path: Path, s: number, lookahead = 0.35 + car.speed * 0.16): number {
  const p = path.at(s + lookahead);
  // Auf offenen Wegen hinter dem Ende geradeaus weiterzielen.
  const beyond = path.closed ? 0 : Math.max(0, s + lookahead - path.length);
  const tx = p.x + Math.cos(p.heading) * beyond;
  const ty = p.y + Math.sin(p.heading) * beyond;
  const angle = wrapAngle(Math.atan2(ty - car.y, tx - car.x) - car.heading);
  const reach = Math.max(0.2, Math.hypot(tx - car.x, ty - car.y));
  const curvature = (2 * Math.sin(angle)) / reach;
  // Untersteuern: bei schneller Kurvenfahrt braucht es etwas mehr Einschlag.
  const wheel = Math.atan(curvature * car.spec.wheelbase) + curvature * car.speed * car.speed * 0.0016;
  return clamp(-wheel / car.spec.maxSteer, -1, 1);
}

/** Gas/Bremse, um eine Geschwindigkeit zu halten. */
export function holdSpeed(car: Car, target: number): number {
  const error = target - car.vx;
  if (error < -0.25) return clamp(error * 0.6, -1, 0);
  return clamp(target / car.spec.topSpeed + error * 0.9, 0, 1);
}

export function raceDriver(car: Car, line: Path, profile: SpeedProfile, s: number, pace = 0.95): DriverInput {
  const target = profile.target[line.indexAt(s + car.speed * 0.05)]! * pace;
  return { steer: idealSteer(car, line, s, 0.35 + car.speed * 0.09), throttle: holdSpeed(car, target) };
}
