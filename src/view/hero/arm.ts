// Arm as a set of joint angles: shoulder, elbow, forearm twist, wrist deviation and flexion. The item follows the palm, so the grip lies in the palm
// in any pose, and angles are clamped to the docs/GRIP.md limits. All in chest axes.
import { quat, clamp, cross, dot, put, vec, type Vec } from '../anim/vec.ts';
import { fromMatrix } from '../anim/skeleton.ts';
import { spin } from './avoid.ts';
import { ARM } from './rig.ts';

/** Limits in degrees. The pose must stay inside them. */
export const LIMITS = { rest: [60, 120], hit: [45, 135], flex: 50, radial: 20, ulnar: 35, twist: 80, elbow: [35, 170] } as const;
export type Angles = {
  /** Between forearm and grip. */ grip: number;
  /** Wrist flexion. */ flex: number;
  /** Wrist deviation: above zero toward the little finger, below toward the thumb. */ side: number;
  /** Forearm twist. */ twist: number;
  /** Between upper arm and forearm. */ elbow: number;
};
/** Angles inside limits. */
export const inside = (A: Angles, hit: boolean, margin = 0): boolean => {
  const lim = hit ? LIMITS.hit : LIMITS.rest, m = margin;
  return A.grip >= lim[0] + m && A.grip <= lim[1] - m && Math.abs(A.flex) <= LIMITS.flex - m && A.side <= LIMITS.ulnar - m && -A.side <= LIMITS.radial - Math.min(m, 0) && A.twist <= LIMITS.twist - m && A.elbow >= LIMITS.elbow[0] + m && A.elbow <= LIMITS.elbow[1] - Math.min(m, 0);
};
const DEG = 180 / Math.PI;
/** Indices in joints: elbow bend (0 straight arm), twist, deviation, wrist flexion. Rad. */
export const J = { bend: 0, twist: 1, side: 2, flex: 3 } as const;
/** Angle clamp: GRIP limits with half a degree of margin. Deviation also keeps the 60…120° hold outside strikes. */
const LOW = [10.5, -79.5, -19.5, -49.5].map((v) => v / DEG), HIGH = [144.5, 79.5, 29.5, 49.5].map((v) => v / DEG);
export type Arm = {
  readonly side: 1 | -1;
  readonly shoulder: Vec;
  /** Upper arm bone: where it points and the elbow axis. */
  readonly turn: Vec; readonly joints: Float64Array;
  /** How much thinner the item is than the fist: it lies closer to the palm. */
  readonly thin: Float64Array;
  readonly elbow: Vec; readonly wrist: Vec;
  /** Grip center in the fist. */
  readonly palm: Vec;
  /** Hand axes: to the fingers, along the grip to the thumb, out of the palm. */
  readonly x: Vec; readonly y: Vec; readonly z: Vec;
  /** Forearm to hand and elbow axis. */
  readonly f: Vec; readonly hinge: Vec;
};
export const arm = (side: 1 | -1): Arm => ({ side, shoulder: vec(), turn: quat(), joints: new Float64Array(4), thin: new Float64Array(1), elbow: vec(), wrist: vec(), palm: vec(), x: vec(), y: vec(), z: vec(), f: vec(), hinge: vec() });
export const anglesOf = (o: Arm): Angles => { const j = o.joints; return { grip: 90 - j[2] * DEG, flex: j[3] * DEG, side: j[2] * DEG, twist: Math.abs(j[1]) * DEG, elbow: 180 - j[0] * DEG }; };

export function clampJoints(o: Arm): void { const j = o.joints; for (let k = 0; k < 4; k++) j[k] = clamp(j[k], LOW[k], HIGH[k]); }
/** Pose the arm from angles. */
export function pose(o: Arm): void {
  const q = o.turn, j = o.joints, x = q[0], y = q[1], z = q[2], w = q[3];
  const ux = 1 - 2 * (y * y + z * z), uy = 2 * (x * y + w * z), uz = 2 * (x * z - w * y), vx = 2 * (x * y - w * z), vy = 1 - 2 * (x * x + z * z), vz = 2 * (y * z + w * x), mx = 2 * (x * z + w * y), my = 2 * (y * z - w * x), mz = 1 - 2 * (x * x + y * y);
  const cb = Math.cos(j[0]), sb = Math.sin(j[0]), fx = ux * cb + vx * sb, fy = uy * cb + vy * sb, fz = uz * cb + vz * sb, px = vx * cb - ux * sb, py = vy * cb - uy * sb, pz = vz * cb - uz * sb;
  // grip across the forearm: from the elbow plane around the forearm, then tilt toward it
  const ct = Math.cos(j[1]), st = Math.sin(j[1]), cs = Math.cos(j[2]), ss = Math.sin(j[2]), hx = px * ct + mx * st, hy = py * ct + my * st, hz = pz * ct + mz * st;
  const Y = o.y, X = o.x, Z = o.z; put(Y, hx * cs + fx * ss, hy * cs + fy * ss, hz * cs + fz * ss);
  const ax = fx * cs - hx * ss, ay = fy * cs - hy * ss, az = fz * cs - hz * ss, s = o.side, bx = s * (ay * Y[2] - az * Y[1]), by = s * (az * Y[0] - ax * Y[2]), bz = s * (ax * Y[1] - ay * Y[0]), cf = Math.cos(j[3]), sf = Math.sin(j[3]);
  put(X, ax * cf - bx * sf, ay * cf - by * sf, az * cf - bz * sf); put(Z, ax * sf + bx * cf, ay * sf + by * cf, az * sf + bz * cf);
  const S = o.shoulder, E = o.elbow, W = o.wrist, t = ARM.back - o.thin[0];
  put(E, S[0] + ux * ARM.upper, S[1] + uy * ARM.upper, S[2] + uz * ARM.upper); put(W, E[0] + fx * ARM.fore, E[1] + fy * ARM.fore, E[2] + fz * ARM.fore);
  put(o.palm, W[0] + X[0] * ARM.palm + Z[0] * t, W[1] + X[1] * ARM.palm + Z[1] * t, W[2] + X[2] * ARM.palm + Z[2] * t);
  put(o.f, fx, fy, fz); put(o.hinge, mx, my, mz);
}
/** Angles from ready points: elbow, wrist and hand axes are already in place. */
export function measure(o: Arm): void {
  const { shoulder: S, elbow: E, wrist: W, x: X, y: Y, z: Z } = o, j = o.joints;
  const u = unit(vec(E[0] - S[0], E[1] - S[1], E[2] - S[2])), f = unit(vec(W[0] - E[0], W[1] - E[1], W[2] - E[2])), m = unit(cross(vec(), u, f)), v = cross(vec(), m, u), p = cross(vec(), m, f);
  fromMatrix(o.turn, 0, Float64Array.of(u[0], v[0], m[0], u[1], v[1], m[1], u[2], v[2], m[2]));
  j[0] = Math.acos(clamp(dot(u, f), -1, 1)); j[1] = Math.atan2(dot(Y, m), dot(Y, p)); j[2] = Math.asin(clamp(dot(f, Y), -1, 1)); j[3] = Math.atan2(dot(f, Z), dot(f, X));
}
const unit = (a: Vec): Vec => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return put(a, a[0] / l, a[1] / l, a[2] / l); };

// ───────────── Small corrections: which smallest joint motion moves a point along a direction
/** Which part of the arm carries the point. */
export const ON = { nothing: 0, upper: 1, fore: 2, hand: 3 } as const;
/** Joint mobility: shoulder and elbow move more readily than the wrist. */
const EASY = [1, 1, 1, 1, 0.6, 0.25, 0.25];
export type Pull = Float64Array;
/** How fast point p on part part moves along n when each joint turns. dir: p is a direction, not a point. */
export function pull(out: Pull, o: Arm, part: number, p: Vec, n: Vec, sign: number, dir = false): void {
  const nx = n[0] * sign, ny = n[1] * sign, nz = n[2] * sign;
  for (let k = 0; k < 7; k++) out[k] = 0;
  if (part === 0) return;
  let c = o.shoulder, x = p[0] - (dir ? 0 : c[0]), y = p[1] - (dir ? 0 : c[1]), z = p[2] - (dir ? 0 : c[2]);
  out[0] = y * nz - z * ny; out[1] = z * nx - x * nz; out[2] = x * ny - y * nx;
  if (part < 2) return;
  c = o.elbow; if (!dir) { x = p[0] - c[0]; y = p[1] - c[1]; z = p[2] - c[2]; }
  const m = o.hinge; out[3] = m[0] * (y * nz - z * ny) + m[1] * (z * nx - x * nz) + m[2] * (x * ny - y * nx);
  if (part < 3) return;
  c = o.wrist; if (!dir) { x = p[0] - c[0]; y = p[1] - c[1]; z = p[2] - c[2]; }
  const a = y * nz - z * ny, b = z * nx - x * nz, d = x * ny - y * nx, f = o.f, Y = o.y; let kx = Y[1] * f[2] - Y[2] * f[1], ky = Y[2] * f[0] - Y[0] * f[2], kz = Y[0] * f[1] - Y[1] * f[0]; const l = Math.sqrt(kx * kx + ky * ky + kz * kz) || 1;
  kx /= l; ky /= l; kz /= l;
  out[4] = f[0] * a + f[1] * b + f[2] * d; out[5] = kx * a + ky * b + kz * d; out[6] = o.side * (Y[0] * a + Y[1] * b + Y[2] * d);
}
const weight = (p: Pull): number => { let s = 0; for (let k = 0; k < 7; k++) s += EASY[k] * p[k] * p[k]; return s; };
/** Move by err along the pull: with one arm or both at once. */
export function shift(err: number, a: Arm, pa: Pull, b: Arm | null = null, pb: Pull | null = null): void {
  const w = weight(pa) + (pb ? weight(pb) : 0);
  if (w < 1e-6) return;
  const k = err / (w + 2e-3);
  turnBy(a, pa, k); if (b && pb) turnBy(b, pb, k);
}
function turnBy(o: Arm, p: Pull, k: number): void {
  let top = 0; for (let e = 0; e < 7; e++) { const v = Math.abs(p[e] * EASY[e] * k); if (v > top) top = v; }
  if (top === 0) return;
  if (top > 0.3) k *= 0.3 / top;
  spin(o.turn, p[0] * k, p[1] * k, p[2] * k);
  const j = o.joints; for (let e = 0; e < 4; e++) j[e] += p[3 + e] * EASY[3 + e] * k;
  clampJoints(o); pose(o);
}
