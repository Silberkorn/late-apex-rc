import type { Vec2 } from '../core/math';
import type { Car } from '../sim/car';

export const CONE_RADIUS = 0.1;
const CAR_HALF_LENGTH = 0.21;
const CAR_HALF_WIDTH = 0.1;

export interface Cone extends Vec2 {
  hit: boolean;
  vx: number;
  vy: number;
  /** 0 = steht, 1 = liegt */
  tilt: number;
  fallDirection: number;
}

export const makeCone = (p: Vec2): Cone => ({ x: p.x, y: p.y, hit: false, vx: 0, vy: 0, tilt: 0, fallDirection: 0 });

/** Bewegt umgefahrene Pylonen und liefert die Zahl neuer Treffer. */
export function updateCones(cones: Cone[], car: Car, dt: number): number {
  let hits = 0;
  const cos = Math.cos(car.heading);
  const sin = Math.sin(car.heading);
  for (const c of cones) {
    if (c.hit) {
      const slow = Math.exp(-4 * dt);
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vx *= slow;
      c.vy *= slow;
      c.tilt = Math.min(1, c.tilt + dt * 6);
      continue;
    }
    const dx = c.x - car.x;
    const dy = c.y - car.y;
    const along = Math.abs(dx * cos + dy * sin);
    const across = Math.abs(-dx * sin + dy * cos);
    if (along < CAR_HALF_LENGTH + CONE_RADIUS && across < CAR_HALF_WIDTH + CONE_RADIUS) {
      const away = Math.atan2(dy, dx);
      const push = car.speed * 0.9 + 0.3;
      Object.assign(c, { hit: true, vx: Math.cos(away) * push, vy: Math.sin(away) * push, fallDirection: away });
      car.vx *= 0.93;
      hits++;
    }
  }
  return hits;
}
