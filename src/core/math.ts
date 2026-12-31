export interface Vec2 {
  x: number;
  y: number;
}

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const dist = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Winkel auf -PI..PI bringen. */
export const wrapAngle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export const smoothstep = (lo: number, hi: number, v: number): number => {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Bewegt `from` höchstens um `maxStep` auf `to` zu. */
export const approach = (from: number, to: number, maxStep: number): number =>
  from + clamp(to - from, -maxStep, maxStep);
