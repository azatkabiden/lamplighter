// Which bone drives a clothing or body point. Armor uses the same functions, so it bends like the hero.
import { ANKLE, HIP, KNEE, REST } from '../../src/view/hero/rig.ts';
import { clamp, ss, V, type Skin, type V3 } from '../kit/index.ts';

const across = (p: V3, at: V3, a: V3, b: V3): number => V.dot(V.sub(p, at), V.norm(V.add(V.norm(a), V.norm(b))));

/** Torso by height. */
export const torso = (_x: number, y: number, _z: number): Skin => (y < 0.84 ? ['hips', 'spine', 1 - ss(0.68, 0.84, y)] : ['spine', 'chest', 1 - ss(0.84, 1.0, y)]);
/** Hem: each half follows its own leg, the middle stays with the pelvis. */
export const skirt = (x: number, y: number, z: number): Skin => (y > 0.68 ? torso(x, y, z) : ['hips', x > 0 ? 'thigh.L' : 'thigh.R', 1 - 0.72 * ss(0.69, 0.5, y) * ss(0.0, 0.13, Math.abs(x))]);
/** Left sleeve from shoulder to wrist. */
export const sleeve = (x: number, y: number, z: number): Skin => {
  const p = [x, y, z], a = V.dot(V.sub(p, REST.shoulder), REST.u), e = across(p, REST.elbow, REST.u, REST.f);
  if (a < 0.1) return ['clav.L', 'arm.L', 1 - ss(-0.1, 0.09, a)];
  if (e < 0.06) return ['arm.L', 'fore.L', 1 - ss(-0.055, 0.055, e)];
  return ['fore.L', 'twist.L', 1 - ss(0.08, 0.2, V.dot(V.sub(p, REST.elbow), REST.f))];
};
/** Left trouser leg and boot. */
export const leg = (x: number, y: number, z: number): Skin => {
  const p = [x, y, z], th = V.norm(V.sub(KNEE, HIP)), sh = V.norm(V.sub(ANKLE, KNEE)), k = across(p, KNEE, th, sh);
  if (y > 0.52) return ['hips', 'thigh.L', ss(0.5, 0.66, y)];
  if (k < 0.06) return ['thigh.L', 'shin.L', 1 - ss(-0.05, 0.05, k)];
  return ['shin.L', 'foot.L', ss(0.1, 0.2, y - Math.max(0, z - 0.08) * 0.9)];
};
/** How much the cape follows the arm: the chest holds the middle, the arm lifts the shoulder and side, the front by the scarf lags. */
const lift = (x: number, y: number, z: number): number => { const s = Math.abs(x); return 0.95 * ss(-0.12, 0.07, V.dot(V.sub([s, y, z], REST.shoulder), REST.u)) * ss(0.09, 0.22, s - 0.09 * ss(0.08, 0.18, z) - 0.08 * ss(0.1, 0.24, -z)); };
/** Cape on the shoulders. */
export const cape = (x: number, y: number, z: number): Skin => ['chest', x > 0 ? 'arm.L' : 'arm.R', 1 - lift(x, y, z)];
/** Cloak. Under the cape it moves with it and does not lift it; bends only below its edge. */
export const cloak = (x: number, y: number, z: number): Skin => {
  const at = [0.8, 0.62, 0.46, 0.28], names = ['chest', 'cloak2', 'cloak3', 'cloak4'];
  if (y >= at[0]) return ['chest', x > 0 ? 'arm.L' : 'arm.R', 1 - lift(x, y, z) * ss(at[0], 0.88, y)];
  for (let i = 1; i < 4; i++) if (y > at[i]) return [names[i - 1], names[i], clamp((y - at[i]) / (at[i - 1] - at[i]))];
  return ['cloak4', 'cloak4', 1];
};
