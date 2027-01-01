import { clamp, lerp, wrapAngle } from '../core/math';
import type { Path } from '../core/path';
import type { SpeedProfile } from '../core/racingLine';
import type { Car, DriverInput } from './car';
import { liftForce } from './carSpec';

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

/**
 * Höchstes Gas, bei dem ein steigfreudiges Auto noch lenkbar bleibt. Geradeaus dürfen die
 * Vorderräder kurz abheben, beim Einlenken brauchen sie Last.
 */
function steerableGas(car: Car, steer: number): number {
  const { spec, pitch } = car;
  const share = 1.05 - 0.6 * Math.min(1, Math.abs(steer) * 2) - 2 * Math.max(0, pitch - 0.08);
  const pull = (Math.max(0, share) * liftForce(spec)) / spec.driveForce;
  // Je schneller das Auto rollt, desto weniger zieht der Motor bei gleichem Hebel.
  return clamp(Math.max(pull, (pull / 2 + car.vx / spec.topSpeed) / 1.04), 0, 1);
}

export function raceDriver(car: Car, line: Path, profile: SpeedProfile, s: number, pace = 0.95): DriverInput {
  // In der Luft hält das Gas die Nase: kurz bremsen senkt sie, Gas hebt sie.
  // Hohe Autos landen mit fast geraden Rädern, sonst haken sie ein und kippen.
  if (car.airborne) return { steer: idealSteer(car, line, s) * (car.spec.sway ? 0.4 : 1), throttle: clamp((-0.05 - car.pitch) * 1.5, -0.1, 0.5) };
  const target = profile.target[line.indexAt(s + car.speed * 0.05)]! * pace;
  const { sway } = car.spec;
  // Weiche Reifen reagieren träge: weiter vorausschauen, sonst pendelt das Auto.
  const steer = idealSteer(car, line, s, 0.35 + car.speed * (sway ? 0.12 : 0.09));
  if (!sway) return { steer, throttle: holdSpeed(car, target) };
  // Heben die inneren Räder ab: Lenkung aufmachen und Gas weg, bis er wieder auf allen vieren steht.
  const tipping = clamp((Math.abs(car.roll - car.groundRoll) - 0.2) / 0.12, 0, 1);
  if (tipping > 0) return { steer: lerp(steer, Math.sign(car.roll) * 0.5, tipping), throttle: 0 };
  // Gebremst wird nur hinten: Wer dabei stark einlenkt, dreht sich.
  const brake = -0.6 * (1 - Math.min(0.8, Math.abs(steer) * 1.6));
  return { steer, throttle: clamp(holdSpeed(car, target), brake, steerableGas(car, steer)) };
}
