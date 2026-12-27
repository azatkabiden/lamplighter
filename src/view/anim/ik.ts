// Two-bone arm and leg: from the root, target and knee or elbow direction both bone rotations are found.
import { fromMatrix } from './skeleton.ts';
import { matrix, clamp, cross, dot, len, mad, norm, perp, put, sub, vec, type Vec } from './vec.ts';

/** Joint position. pole: where the joint looks. A too-far target is pulled in, seen by returned stretch > 1. */
export function joint(out: Vec, from: Vec, to: Vec, a: number, b: number, pole: Vec): number {
  sub(D, to, from);
  const d = len(D), r = clamp(d, Math.abs(a - b) + 1e-4, a + b - 1e-4);
  norm(D);
  const q = (a * a - b * b + r * r) / (2 * r), h = Math.sqrt(Math.max(0, a * a - q * q));
  mad(out, from, D, q);
  mad(out, out, perp(N, pole, D), h);
  return d / (a + b);
}
const D = vec(), N = vec();

/** Bone basis: axis along bone and bend normal at rest. Columns: axis, normal, their product. */
export type Basis = readonly [Vec, Vec, Vec];
export const basis = (axis: Vec, normal: Vec): Basis => { const a = norm(vec(), axis), n = perp(vec(), normal, a); return [a, n, cross(vec(), a, n)]; };

const m = matrix(), a = vec(), n = vec(), c = vec();
/** World 3×3 rotation (by rows) mapping the rest basis to axes axis, normal. */
export function aim(out: Vec, rest: Basis, axis: Vec, normal: Vec): Vec {
  norm(a, axis);
  perp(n, normal, a);
  cross(c, a, n);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) out[i * 3 + j] = a[i] * rest[0][j] + n[i] * rest[1][j] + c[i] * rest[2][j];
  return out;
}
/** World rotation rot into bone local quaternion: remove parent rotation (3×4 matrix of bone parent). */
export function toLocal(out: Float32Array, o: number, rot: Vec, world: ArrayLike<number>, parent: number): void {
  const t = parent * 12;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i * 3 + j] = world[t + i] * rot[j] + world[t + 4 + i] * rot[3 + j] + world[t + 8 + i] * rot[6 + j];
  fromMatrix(out, o, m);
}
/** Rotate v around unit axis k. */
export function rotate(out: Vec, v: Vec, k: Vec, angle: number): Vec {
  const s = Math.sin(angle), q = Math.cos(angle), d = dot(k, v) * (1 - q), x = k[1] * v[2] - k[2] * v[1], y = k[2] * v[0] - k[0] * v[2], z = k[0] * v[1] - k[1] * v[0];
  return put(out, v[0] * q + x * s + k[0] * d, v[1] * q + y * s + k[1] * d, v[2] * q + z * s + k[2] * d);
}
