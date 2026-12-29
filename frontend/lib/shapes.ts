import { even, type Shape, type V3 } from "./solid";
import { weave } from "./surface";

/** The few shapes every 3D model is made of. Each takes three evenly spread numbers and returns a grain on the shape. */
const TAU = Math.PI * 2;
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const clamp = (v: number, low: number, high: number) => Math.round(Math.max(low, Math.min(high, v)));
const wob = (d: V3, f: number, s = 0) => Math.sin(d[0] * f + s) * Math.sin(d[1] * f * 1.1 + s * 2) + Math.sin(d[2] * f * 0.9 + s * 3) * Math.sin(d[0] * f * 1.3 - s);

type Ball = { bump?: number; rough?: number; seed?: number; tilt?: number; taper?: number; when?: (p: V3) => boolean };
/** A ball or an egg. bump: how uneven it is. tilt: leaning in radians. taper: how much it narrows downward. */
export const ball = (c: V3, r: number | V3, o: Ball = {}): Shape => {
  const R = typeof r === "number" ? ([r, r, r] as V3) : r, ct = Math.cos(o.tilt ?? 0), st = Math.sin(o.tilt ?? 0);
  const fine = clamp(Math.max(...R) * 84, o.bump ? 26 : 9, 48);
  return weave((u, v) => {
    const y = 1 - 2 * u, s = Math.sqrt(Math.max(0, 1 - y * y)), d: V3 = [Math.cos(v * TAU) * s, y, Math.sin(v * TAU) * s];
    const k = 1 + (o.bump ?? 0) * wob(d, o.rough ?? 4, o.seed), t = 1 + (o.taper ?? 0) * (y - 1) * 0.5;
    const p: V3 = [d[0] * R[0] * k * t, d[1] * R[1] * k, d[2] * R[2] * k * t], m = unit([d[0] / R[0], d[1] / R[1], d[2] / R[2]]);
    if (o.when && !o.when(p)) return null;
    return [c[0] + p[0] * ct - p[1] * st, c[1] + p[0] * st + p[1] * ct, c[2] + p[2], m[0] * ct - m[1] * st, m[0] * st + m[1] * ct, m[2], u];
  }, { grid: [fine, fine * 2] });
};
/** The solid between two radii, for a model that is cut open: its grains face the cut. */
export const filling = (r0: number, r1: number, face: V3, flat = 1): Shape => weave((u, v, w) => {
  const r = Math.cbrt(r0 ** 3 + (r1 ** 3 - r0 ** 3) * w), y = 1 - 2 * u, s = Math.sqrt(1 - y * y);
  return [Math.cos(v * TAU) * s * r, y * r * flat, Math.sin(v * TAU) * s * r, ...face, u];
}, { loose: true });
/** A pipe along a path; `r` may change on the way. The third number grains carry is how far along they are. */
export const tube = (path: (t: number) => V3, r: number | ((t: number) => number)): Shape => {
  const long = Array.from({ length: 24 }, (_, i) => Math.hypot(...add(path((i + 1) / 24), path(i / 24), -1))).reduce((a, b) => a + b, 0), wide = typeof r === "number" ? r : Math.max(r(0), r(0.5), r(1));
  return weave((u, v) => {
  const p = path(u), q = path(u + 0.004), d = unit(add(q, p, -1)), ref: V3 = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const a = unit(cross(d, ref)), b = cross(d, a), R = typeof r === "number" ? r : r(u), c = Math.cos(v * TAU), s = Math.sin(v * TAU);
  const m: V3 = [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s];
  return [...add(p, m, R), ...m, u];
  }, { grid: [clamp(long * 56, typeof r === "number" ? 8 : 24, 200), clamp(wide * 200, 6, 32)] });
};
/** A smooth path through points (Catmull-Rom). */
export const through = (pts: V3[]) => (t: number): V3 => {
  const n = pts.length - 1, x = Math.max(0, Math.min(0.99999, t)) * n, i = Math.floor(x), f = x - i;
  const P = (k: number) => pts[Math.max(0, Math.min(n, k))], [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
  return [0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f ** 3)) as V3;
};
export const rod = (a: V3, b: V3, r: number): Shape => weave(tube((t) => add(a, add(b, a, -1), t), r), { grid: [1, clamp(r * 200, 6, 28)] });
/** A turned shape, like a pot on a wheel: height and radius along the outline. */
export const lathe = (line: (t: number) => [r: number, y: number], bump = 0): Shape => weave((u, v) => {
  const [r, y] = line(u), [r2, y2] = line(u + 0.01), c = Math.cos(v * TAU), s = Math.sin(v * TAU), l = Math.hypot(r2 - r, y2 - y) || 1;
  const k = 1 + bump * (Math.sin(v * TAU * 9 + y * 5) * 0.5 + Math.sin(v * TAU * 17 - y * 9) * 0.3), up = -(r2 - r) / l, side = (y2 - y) / l, f = side < 0 ? -1 : 1;
  return [r * c * k, y, r * s * k, side * c * f, up * f, side * s * f, u];
}, { grid: [56, 120] });
/** The flat face that shows when a ball is cut through the middle. */
export const section = (r0: number, r1: number, face: V3): Shape => { const a = unit(cross([0, 1, 0], face)), b = cross(face, a); return weave((u, v) => { const r = Math.sqrt(r0 * r0 + (r1 * r1 - r0 * r0) * u), c = Math.cos(v * TAU) * r, s = Math.sin(v * TAU) * r; return [...add(add(add([0, 0, 0], a, c), b, s), face, -0.012), ...face, u]; }, { grid: [1, 96] }); };
/** Several shapes as one part. Weights say how many grains each gets. */
export const join = (shapes: Shape[], weights: number[] = shapes.map(() => 1)): Shape => {
  const bag = shapes.flatMap((shape, i) => Array.from({ length: weights[i] }, (_, copy) => ({ shape, copy, of: weights[i] }))), n = bag.length;
  // each shape walks its own even sequence, so none of them comes out streaky
  return weave((_, __, ___, i) => { const b = bag[i % n], j = Math.floor(i / n) * b.of + b.copy; return b.shape(...even(j), j); }, { of: shapes });
};
/** A stable random number, for scattering things the same way every time. */
export const luck = (i: number) => { const v = Math.sin(i * 91.7 + 47.3) * 24634.6345; return v - Math.floor(v); };
export const spread = (i: number, n: number): V3 => { const y = 1 - (2 * (i + 0.5)) / n, s = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * s, y, Math.sin(a) * s]; };
