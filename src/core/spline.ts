/**
 * Runder Verlauf durch Stützpunkte (zentripetales Catmull-Rom). Jeder Punkt beginnt mit
 * x und y; weitere Werte wie Breite oder Höhe laufen mit.
 */
export function spline(points: number[][], closed: boolean, parts: number): number[][] {
  const beyond = (a: number[], b: number[]) => a.map((v, k) => 2 * v - b[k]!);
  const all = closed
    ? [points.at(-1)!, ...points, points[0]!, points[1]!]
    : [beyond(points[0]!, points[1]!), ...points, beyond(points.at(-1)!, points.at(-2)!)];
  const knot = (t: number, a: number[], b: number[]) => t + Math.max(1e-4, Math.sqrt(Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!)));
  const mix = (a: number[], b: number[], ta: number, tb: number, t: number) => a.map((v, k) => v + ((b[k]! - v) * (t - ta)) / (tb - ta));
  const out: number[][] = [];
  for (let i = 0; i + 3 < all.length; i++) {
    const [a, b, c, d] = [all[i]!, all[i + 1]!, all[i + 2]!, all[i + 3]!];
    const t1 = knot(0, a, b), t2 = knot(t1, b, c), t3 = knot(t2, c, d);
    for (let k = 0; k < parts; k++) {
      const t = t1 + ((t2 - t1) * k) / parts;
      const [p, q, r] = [mix(a, b, 0, t1, t), mix(b, c, t1, t2, t), mix(c, d, t2, t3, t)];
      out.push(mix(mix(p, q, 0, t2, t), mix(q, r, t1, t3, t), t1, t2, t));
    }
  }
  return closed ? out : [...out, points.at(-1)!];
}
