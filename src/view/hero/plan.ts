// Motion keys: from grip position and axis the whole arm is solved once, the most comfortable of the allowed ones. Not done per frame: there ready angles are blended.
import { joint, rotate } from '../anim/ik.ts';
import { clamp, copy, cross, dot, len, mad, norm, perp, put, smooth, sub, vec, type Vec } from '../anim/vec.ts';
import { arm, clampJoints, LIMITS, measure, pose, type Arm } from './arm.ts';
import { ARM, REST } from './rig.ts';

const DEG = 180 / Math.PI, POLE = norm(vec(), vec(0.55, -0.75, -0.45)), CLAV = vec(0.08, 1.09, 0), REACH = ARM.upper + ARM.fore;
const over = (x: number, m: number): number => (x > m ? (x - m) ** 2 : 0), acos = (c: number): number => Math.acos(clamp(c, -1, 1)) * DEG;
/** Previous answer: wrist rotation around the grip, elbow around the shoulder–hand line, handle around plumb. */
export type Place = { psi: number; phi: number; yaw: number };
export type Plan = { cost: number; place: Place };
const a = vec(), b = vec(), pole = vec(), f = vec(), u = vec(), n = vec(), t = vec(), E = vec(), W = vec(), X = vec(), Z = vec(), v = vec(), S = vec(), D = vec();

/** Shoulder moves after a distant item on the clavicle. */
function shoulderFor(side: number, grip: Vec): void {
  put(S, REST.shoulder[0] * side, REST.shoulder[1], REST.shoulder[2]);
  sub(v, grip, S);
  const d = len(v); mad(S, S, v, (0.055 * smooth(0.34, 0.62, d)) / (d || 1));
  put(t, CLAV[0] * side, CLAV[1], CLAV[2]); sub(v, S, t); mad(S, t, norm(v), Math.hypot(REST.shoulder[0] - CLAV[0], REST.shoulder[1] - CLAV[1], REST.shoulder[2]));
}
function price(o: Arm, grip: Vec, head: Vec, psi: number, phi: number): number {
  // at zero psi fingers point away from the shoulder, i.e. wrist straight
  sub(a, grip, S); perp(a, a, D); cross(b, D, a);
  const c1 = Math.cos(psi), s1 = Math.sin(psi);
  put(X, a[0] * c1 + b[0] * s1, a[1] * c1 + b[1] * s1, a[2] * c1 + b[2] * s1); cross(Z, X, D); if (o.side < 0) put(Z, -Z[0], -Z[1], -Z[2]);
  mad(W, grip, X, -ARM.palm); mad(W, W, Z, o.thin[0] - ARM.back);
  let c = 0;
  const d = Math.hypot(W[0] - S[0], W[1] - S[1], W[2] - S[2]);
  if (d > REACH - 2e-3) c += 4e4 * (d - REACH + 2e-3) ** 2 + 60 * (d - REACH + 2e-3);
  sub(v, W, S); norm(v); put(t, POLE[0] * o.side, POLE[1], POLE[2]); perp(t, t, v); rotate(pole, t, v, phi);
  joint(E, S, W, ARM.upper, ARM.fore, pole);
  norm(f, sub(f, W, E)); norm(u, sub(u, S, E)); perp(n, u, f); perp(t, D, f);
  const fy = dot(f, D), grip_ = acos(fy), flex = Math.abs(Math.atan2(dot(f, Z), dot(f, X)) * DEG), side = 90 - grip_, elbow = acos(dot(u, f)), twist = acos(dot(n, t)), m = 7;
  c += (flex / 28) ** 2 + (side > 0 ? side / 30 : side / 16) ** 2 + (twist / 60) ** 2 + 1.2 * (1 - Math.cos(phi));
  c += 0.6 * (over(flex, LIMITS.flex - m) + over(side, 90 - LIMITS.rest[0] - m) + over(-side, LIMITS.radial - m) + over(twist, LIMITS.twist - m) + over(elbow, LIMITS.elbow[1] - 3) + over(LIMITS.elbow[0] + m, elbow));
  // hand doesn't lie on the face, elbow doesn't enter the chest
  for (let i = 0; i < 2; i++) { const p = i ? W : E; const h = 0.4 - Math.hypot(p[0] - head[0], p[1] - head[1], p[2] - head[2]); if (h > 0) c += 900 * h * h + 20 * h; }
  return c + 900 * Math.max(0, 0.02 - o.side * (E[0] - S[0]) - 0.06) + 500 * Math.max(0, 0.2 - Math.hypot(E[0], E[2] * 1.2)) * (E[1] > 0.6 && E[1] < 1.15 ? 1 : 0);
}
const seen = new Map<string, { plan: Plan; arm: Arm }>();
/** Fit an arm: grip palm center, d grip axis toward the thumb, head head middle. was: previous key's arm, new one nearer to it at equal cost. axis: handle is free around it (lantern bail). Returns cost, zero is ideal, above 40 means the key is out of limits and the arm is clamped. */
export function plan(o: Arm, grip: Vec, d: Vec, head: Vec, was: Place | null, axis: Vec | null = null): Plan {
  // tuning and identical keys ask the same thing
  const key = `${o.side} ${o.thin[0]} ${grip} ${d} ${head} ${axis} ${was && [was.psi, was.phi, was.yaw]}`, known = seen.get(key);
  if (known) { copy(o.shoulder, known.arm.shoulder); for (let k = 0; k < 4; k++) { o.turn[k] = known.arm.turn[k]; o.joints[k] = known.arm.joints[k]; } pose(o); return known.plan; }
  const best = { c: Infinity, psi: 0, phi: 0, yaw: 0 }, base = norm(vec(), d);
  shoulderFor(o.side, grip);
  const at = (psi: number, phi: number, yaw: number): void => {
    if (Math.abs(phi) > 1.7 || Math.abs(yaw) > 1.7 || Math.abs(psi) > 2) return;
    if (axis) rotate(D, base, axis, yaw); else copy(D, base);
    const c = price(o, grip, head, psi, phi) + 0.35 * yaw * yaw + (was ? 0.8 * ((psi - was.psi) ** 2 + (phi - was.phi) ** 2 + (yaw - was.yaw) ** 2) : 0);
    if (c < best.c) { best.c = c; best.psi = psi; best.phi = phi; best.yaw = yaw; }
  };
  const Y = axis ? 2 : 0;
  for (let r = -Y; r <= Y; r++) for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) at(i * 0.2, j * 0.2, r * 0.5);
  for (let k = 0, s = 0.15; k < 9; k++, s *= 0.6) { const { psi, phi, yaw } = best; for (let r = -Y; r <= Y; r++) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) at(psi + i * s, phi + j * s, yaw + r * s); }
  if (axis) rotate(D, base, axis, best.yaw); else copy(D, base);
  const cost = price(o, grip, head, best.psi, best.phi);
  copy(o.shoulder, S); copy(o.elbow, E); copy(o.wrist, W); copy(o.x, X); copy(o.y, D); copy(o.z, Z);
  measure(o); clampJoints(o); pose(o);
  const out = { cost, place: { psi: best.psi, phi: best.phi, yaw: best.yaw } }, saved = arm(o.side);
  copy(saved.shoulder, o.shoulder); for (let k = 0; k < 4; k++) { saved.turn[k] = o.turn[k]; saved.joints[k] = o.joints[k]; }
  if (seen.size > 4000) seen.clear(); seen.set(key, { plan: out, arm: saved });
  return out;
}
