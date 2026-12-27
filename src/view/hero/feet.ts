// Feet: on the ground they're planted dead in the world, so they don't slide. A step starts from distance traveled, the step target is computed from speed.
import { clamp, ease, mix, smooth, span, wrap, type Vec } from '../anim/vec.ts';
import { ANKLE } from './rig.ts';

/** From ankle to the toe edge the foot rolls on, and to the heel. */
const BALL = 0.225, HEEL = 0.13, ARC = Math.hypot(BALL, ANKLE[1]), ARC0 = Math.atan2(ANKLE[1], BALL);
export type Foot = {
  readonly side: 1 | -1;
  /** Support point (under toe), yaw, height, toe tilt down. */
  x: number; z: number; yaw: number; y: number; pitch: number;
  up: boolean; t: number; time: number;
  /** Phase at which the foot lifted off. */
  q0: number;
  fx: number; fz: number; fyaw: number; fpitch: number;
};
export type Feet = {
  readonly L: Foot; readonly R: Foot;
  /** Step phase 0…1 and step strength 0…1: 0 standing, 1 walking. */
  phase: number; walk: number; run: number;
  /** Hip turn toward the run, whether running backward and how much: way goes smoothly from 1 (facing) to −1 (backward), driving body tilts and foot roll. */
  hipYaw: number; back: boolean; way: number;
  /** hipYaw and way speeds and seconds since the last side change. */
  hipRate: number; wayRate: number; since: number;
  fresh: boolean; moving: boolean;
};
const foot = (side: 1 | -1): Foot => ({ side, x: 0, z: 0, yaw: 0, y: 0, pitch: 0, up: false, t: 0, time: 0.16, q0: 0, fx: 0, fz: 0, fyaw: 0, fpitch: 0 });
export const feet = (): Feet => ({ L: foot(1), R: foot(-1), phase: 0, walk: 0, run: 0, hipYaw: 0, back: false, way: 1, hipRate: 0, wayRate: 0, since: 9, fresh: true, moving: false });

/** Forget everything: the next step places the feet anew. */
export function renew(f: Feet): void {
  f.phase = f.walk = f.run = f.hipYaw = f.hipRate = f.wayRate = 0; f.way = 1; f.since = 9; f.back = f.moving = false; f.fresh = true;
  for (let e = 0; e < 2; e++) { const p = e ? f.R : f.L; p.x = p.z = p.yaw = p.y = p.pitch = p.t = p.q0 = p.fx = p.fz = p.fyaw = p.fpitch = 0; p.time = 0.16; p.up = false; }
}

/** Full cycle length (two steps) at speed v. */
export const stride = (v: number): number => 0.75 + 0.3 * v;
/** Fraction of the cycle with the foot on the ground. */
export const duty = (v: number): number => mix(0.62, 0.3, smooth(1.4, 4.6, v));

/** Advance the feet. home: foot spots from the pose [x, z, yaw] left and right, in hero axes. */
export function step(f: Feet, x: number, z: number, face: number, vx: number, vz: number, home: ArrayLike<number>, h: number, dt: number): void {
  const v = span(vx, vz), moving = v > 0.35;
  f.walk += ((moving ? 1 : 0) - f.walk) * ease(moving ? 18 : 12, dt);
  f.run += (smooth(1.4, 4.6, v) - f.run) * ease(12, dt);
  let rel = 0;
  if (moving) {
    rel = wrap(Math.atan2(vx, vz) - face);
    // threshold with margin and at most once per 0.2 s: a gaze trembling near it doesn't jerk the hero
    const back = Math.abs(rel) > (f.back ? 1.65 : 2.0); f.since += dt; if (back !== f.back && f.since > 0.2) { f.back = back; f.since = 0; }
    if (f.back) rel = wrap(rel - Math.PI);
  }
  { // spring without overshoot: the turn starts and ends without a jerk
    const w = 14, keep = Math.exp(-w * dt), hip = clamp(rel, -1, 1) * f.walk, way = f.back ? -1 : 1, a = f.hipYaw - hip, b = f.way - way, p = (f.hipRate + w * a) * dt, q = (f.wayRate + w * b) * dt;
    f.hipYaw = hip + (a + p) * keep; f.hipRate = (f.hipRate - w * p) * keep; f.way = way + (b + q) * keep; f.wayRate = (f.wayRate - w * q) * keep;
  }
  const L = stride(v), D = duty(v), base = face + f.hipYaw;
  if (moving && !f.moving) { // first step is made by the leg farther behind
    f.phase = (f.L.x - f.R.x) * vx + (f.L.z - f.R.z) * vz < 0 ? D : (D + 0.5) % 1;
  }
  f.moving = moving;
  if (moving) f.phase = (f.phase + (v * dt) / L) % 1;
  for (let e = 0; e < 2; e++) {
    const p = e ? f.R : f.L, o = h + (p.side > 0 ? 0 : 3), narrow = mix(1, 0.62, f.walk), hx = home[o] * narrow, hz = home[o + 1] * (1 - f.walk), a = mix(face, base, f.walk), s = Math.sin(a), c = Math.cos(a), yaw = a + home[o + 2] * mix(1, 0.35, f.walk);
    // spot under the toe where the foot would stand if stopping
    const rx = x + hx * c + hz * s + Math.sin(yaw) * BALL, rz = z - hx * s + hz * c + Math.cos(yaw) * BALL;
    if (f.fresh) { p.x = rx; p.z = rz; p.yaw = yaw; p.up = false; p.y = 0; p.pitch = 0; continue; }
    if (moving) {
      const q = (f.phase + (p.side > 0 ? 0 : 0.5)) % 1, along = f.way, behind = (1 - along) / 2, gone = span(p.x - rx, p.z - rz), trail = ((p.x - rx) * vx + (p.z - rz) * vz) / v;
      // the rear leg reaches with the toe; running backward it's in front and runs out earlier
      const front = ((p.x - rx) * s + (p.z - rz) * c) / (gone + 1e-6), far = trail < -(L * D) / 2 - 0.12 || gone > (L * D) / 2 + 0.02 + 0.15 * clamp(-front) - 0.08 * clamp(-(vx * s + vz * c) / v), landed = p.up && q < p.q0;
      if (q < D && !(p.up && !landed) && !far) {
        if (p.up) { p.up = false; p.y = 0; }
        const e = q / D;
        p.pitch = along * mix(0.45, 0.8, f.run) * smooth(0.4, 1, e) - (1 - smooth(0, 0.16, e)) * 0.16 * along * (1 - f.run);
        if (p.pitch < 0) p.pitch = Math.max(p.pitch, -0.16);
      } else {
        if (!p.up || landed) { p.up = true; p.q0 = q; p.fx = p.x; p.fz = p.z; p.fyaw = p.yaw; p.fpitch = p.pitch; }
        const u = clamp((q - p.q0) / Math.max(0.05, 1 - p.q0)), left = ((1 - q) * L) / v, ahead = (L * D) / 2 - BALL * 0.3, w = u * u * (3 - 2 * u), tx = rx + vx * left + (vx / v) * ahead, tz = rz + vz * left + (vz / v) * ahead;
        p.x = mix(p.fx, tx, w); p.z = mix(p.fz, tz, w); p.yaw = p.fyaw + wrap(yaw - p.fyaw) * w;
        p.y = mix(0.09, 0.2, f.run) * Math.sin(Math.PI * Math.min(1, u * 1.04)) ** 1.2;
        p.pitch = mix(p.fpitch, -0.16 * (1 - behind) * (1 - f.run), smooth(0.25, 0.95, u)) + along * 0.35 * f.run * Math.sin(Math.PI * u) * (1 - u);
      }
    } else if (p.up) { // bring the foot into place
      if (p.t >= p.time || p.t === 0) { p.fx = p.x; p.fz = p.z; p.fyaw = p.yaw; p.fpitch = p.pitch; p.t = 0; }
      p.t += dt;
      const u = clamp(p.t / p.time), w = u * u * (3 - 2 * u);
      p.x = mix(p.fx, rx, w); p.z = mix(p.fz, rz, w); p.yaw = p.fyaw + wrap(yaw - p.fyaw) * w; p.pitch = p.fpitch * (1 - w);
      p.y = Math.max(p.y * (1 - w), 0.07 * Math.sin(Math.PI * u) * Math.min(1, span(p.fx - rx, p.fz - rz) * 6 + 0.2));
      if (u >= 1) { p.up = false; p.y = 0; p.pitch = 0; p.t = 0; }
    } else {
      p.pitch *= 1 - ease(16, dt);
      const other = p.side > 0 ? f.R : f.L, off = span(p.x - rx, p.z - rz), turned = Math.abs(wrap(p.yaw - yaw));
      if ((off > 0.05 || turned > 0.3) && (!other.up || off > 0.34)) { p.up = true; p.t = 0; p.time = clamp(0.1 + off * 0.18, 0.11, 0.2); }
    }
    if (moving) p.t = 0;
  }
  f.fresh = false;
}
/** Ankle in world: the foot rolls over the toe, the support point doesn't move. */
export function ankle(out: Vec, p: Foot): Vec {
  const a = ARC0 + Math.max(0, p.pitch), back = Math.cos(a) * ARC, up = Math.sin(a) * ARC + Math.sin(Math.max(0, -p.pitch)) * HEEL;
  out[0] = p.x - Math.sin(p.yaw) * back; out[1] = p.y + up; out[2] = p.z - Math.cos(p.yaw) * back;
  return out;
}
