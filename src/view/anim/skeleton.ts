// Skeleton and pose. At rest all rotations are zero, so a pose is only the difference from rest. Memory allocated once.
import type { Bone } from '../render/model.ts';
import { quat } from './vec.ts';

/** Numbers per bone: quaternion, shift, height stretch. */
export const STEP = 8;
/** Where matrices are written: the renderer's shared bone texture. */
export type BoneSink = { set(row: number, bone: number, m: ArrayLike<number>): void };

export type Skeleton = {
  readonly bones: readonly Bone[]; readonly count: number;
  readonly parent: Int16Array;
  /** Bone position relative to parent and in model. */
  readonly local: Float32Array; readonly rest: Float32Array;
  readonly index: Readonly<Record<string, number>>;
};
export function skeleton(bones: readonly Bone[]): Skeleton {
  const n = bones.length, parent = new Int16Array(n), local = new Float32Array(n * 3), rest = new Float32Array(n * 3);
  bones.forEach((b, i) => {
    if (b.parent >= i) throw new Error(`bone ${b.name} comes before its parent`);
    parent[i] = b.parent;
    for (let k = 0; k < 3; k++) { rest[i * 3 + k] = b.at[k]; local[i * 3 + k] = b.at[k] - (b.parent < 0 ? 0 : bones[b.parent].at[k]); }
  });
  return { bones, count: n, parent, local, rest, index: Object.fromEntries(bones.map((b, i) => [b.name, i])) };
}

export type Pose = Float32Array;
export const pose = (s: Skeleton): Pose => reset(new Float32Array(s.count * STEP));
export function reset(p: Pose): Pose { p.fill(0); for (let i = 3; i < p.length; i += STEP) { p[i] = 1; p[i + 4] = 1; } return p; }
/** Move a pose toward another by share w. */
export function blend(p: Pose, to: Pose, w: number): void {
  if (w <= 0) return;
  for (let o = 0; o < p.length; o += STEP) {
    const s = p[o] * to[o] + p[o + 1] * to[o + 1] + p[o + 2] * to[o + 2] + p[o + 3] * to[o + 3] < 0 ? -w : w, u = 1 - w;
    const x = p[o] * u + to[o] * s, y = p[o + 1] * u + to[o + 1] * s, z = p[o + 2] * u + to[o + 2] * s, q = p[o + 3] * u + to[o + 3] * s, l = 1 / Math.sqrt(x * x + y * y + z * z + q * q);
    p[o] = x * l; p[o + 1] = y * l; p[o + 2] = z * l; p[o + 3] = q * l;
    for (let k = 4; k < 8; k++) p[o + k] = p[o + k] * u + to[o + k] * w;
  }
}

/** World bone matrices (inside model): 12 numbers per bone, 3×4 rows. */
export type World = Float32Array;
export const world = (s: Skeleton): World => new Float32Array(s.count * 12);
/** Compute bones from number from to to: so arms can be solved between torso and hands. */
export function solve(s: Skeleton, p: Pose, out: World, from = 0, to = s.count): void {
  const { parent, local } = s;
  for (let i = from; i < to; i++) {
    const o = i * STEP, x = p[o], y = p[o + 1], z = p[o + 2], w = p[o + 3], k = p[o + 7], t = i * 12, l = i * 3, tx = local[l] + p[o + 4], ty = local[l + 1] + p[o + 5], tz = local[l + 2] + p[o + 6];
    const x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
    const a = 1 - yy - zz, b = (xy - wz) * k, c = xz + wy, d = xy + wz, e = (1 - xx - zz) * k, f = yz - wx, g = xz - wy, h = (yz + wx) * k, j = 1 - xx - yy;
    if (parent[i] < 0) {
      out[t] = a; out[t + 1] = b; out[t + 2] = c; out[t + 3] = tx; out[t + 4] = d; out[t + 5] = e; out[t + 6] = f; out[t + 7] = ty; out[t + 8] = g; out[t + 9] = h; out[t + 10] = j; out[t + 11] = tz;
      continue;
    }
    const q = parent[i] * 12;
    for (let r = 0; r < 12; r += 4) {
      const A = out[q + r], B = out[q + r + 1], C = out[q + r + 2];
      out[t + r] = A * a + B * d + C * g; out[t + r + 1] = A * b + B * e + C * h; out[t + r + 2] = A * c + B * f + C * j; out[t + r + 3] = A * tx + B * ty + C * tz + out[q + r + 3];
    }
  }
}
const M4 = new Float32Array(16); M4[15] = 1;
/** Give bones to the live renderer: world matrix × inverse rest, by columns. */
export function write(s: Skeleton, w: World, sink: BoneSink, row: number): void {
  const R = s.rest, n = s.count;
  for (let i = 0, t = 0, l = 0; i < n; i++, l += 3) {
    const x = R[l], y = R[l + 1], z = R[l + 2];
    for (let r = 0; r < 3; r++, t += 4) { const a = w[t], b = w[t + 1], c = w[t + 2]; M4[r] = a; M4[r + 4] = b; M4[r + 8] = c; M4[r + 12] = w[t + 3] - a * x - b * y - c * z; }
    sink.set(row, i, M4);
  }
}

// ───────────── Angles
type Q = Float32Array | Float64Array;
/** Bone rotation: XYZ angles, as in Three and the model kit. */
export function euler(p: Q, o: number, x: number, y: number, z: number): void {
  const a = Math.cos(x / 2), b = Math.cos(y / 2), c = Math.cos(z / 2), d = Math.sin(x / 2), e = Math.sin(y / 2), f = Math.sin(z / 2);
  p[o] = d * b * c + a * e * f; p[o + 1] = a * e * c - d * b * f; p[o + 2] = a * b * f + d * e * c; p[o + 3] = a * b * c - d * e * f;
}
/** p = q · p: add a rotation on top of what's there. */
export function turn(p: Q, o: number, x: number, y: number, z: number): void {
  const q = T; euler(q, 0, x, y, z); multiply(p, o, q, 0, p, o);
}
const T = quat();
export function multiply(out: Q, o: number, a: Q, i: number, b: Q, j: number): void {
  const ax = a[i], ay = a[i + 1], az = a[i + 2], aw = a[i + 3], bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3];
  out[o] = aw * bx + ax * bw + ay * bz - az * by; out[o + 1] = aw * by - ax * bz + ay * bw + az * bx; out[o + 2] = aw * bz + ax * by - ay * bx + az * bw; out[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
/** Quaternion from a row-major 3×3 matrix. */
export function fromMatrix(out: Q, o: number, m: ArrayLike<number>): void {
  const a = m[0], b = m[1], c = m[2], d = m[3], e = m[4], f = m[5], g = m[6], h = m[7], i = m[8], t = a + e + i;
  let x: number, y: number, z: number, w: number;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; w = s / 4; x = (h - f) / s; y = (c - g) / s; z = (d - b) / s; }
  else if (a > e && a > i) { const s = Math.sqrt(1 + a - e - i) * 2; w = (h - f) / s; x = s / 4; y = (b + d) / s; z = (c + g) / s; }
  else if (e > i) { const s = Math.sqrt(1 + e - a - i) * 2; w = (c - g) / s; x = (b + d) / s; y = s / 4; z = (f + h) / s; }
  else { const s = Math.sqrt(1 + i - a - e) * 2; w = (d - b) / s; x = (c + g) / s; y = (f + h) / s; z = s / 4; }
  out[o] = x; out[o + 1] = y; out[o + 2] = z; out[o + 3] = w;
}
