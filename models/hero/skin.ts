// Какая кость ведёт точку одежды и тела. Броня берёт те же функции, поэтому гнётся как герой.
import { ANKLE, HIP, KNEE, REST } from '../../src/view/hero/rig.ts';
import { clamp, ss, V, type Skin, type V3 } from '../kit/index.ts';

const across = (p: V3, at: V3, a: V3, b: V3): number => V.dot(V.sub(p, at), V.norm(V.add(V.norm(a), V.norm(b))));

/** Туловище по высоте. */
export const torso = (_x: number, y: number, _z: number): Skin => (y < 0.84 ? ['hips', 'spine', 1 - ss(0.68, 0.84, y)] : ['spine', 'chest', 1 - ss(0.84, 1.0, y)]);
/** Подол: каждая половина идёт за своей ногой, середина остаётся с тазом. */
export const skirt = (x: number, y: number, z: number): Skin => (y > 0.68 ? torso(x, y, z) : ['hips', x > 0 ? 'thigh.L' : 'thigh.R', 1 - 0.72 * ss(0.69, 0.5, y) * ss(0.0, 0.13, Math.abs(x))]);
/** Левый рукав от плеча до запястья. */
export const sleeve = (x: number, y: number, z: number): Skin => {
  const p = [x, y, z], a = V.dot(V.sub(p, REST.shoulder), REST.u), e = across(p, REST.elbow, REST.u, REST.f);
  if (a < 0.1) return ['clav.L', 'arm.L', 1 - ss(-0.1, 0.09, a)];
  if (e < 0.06) return ['arm.L', 'fore.L', 1 - ss(-0.055, 0.055, e)];
  return ['fore.L', 'twist.L', 1 - ss(0.08, 0.2, V.dot(V.sub(p, REST.elbow), REST.f))];
};
/** Левая штанина и сапог. */
export const leg = (x: number, y: number, z: number): Skin => {
  const p = [x, y, z], th = V.norm(V.sub(KNEE, HIP)), sh = V.norm(V.sub(ANKLE, KNEE)), k = across(p, KNEE, th, sh);
  if (y > 0.52) return ['hips', 'thigh.L', ss(0.5, 0.66, y)];
  if (k < 0.06) return ['thigh.L', 'shin.L', 1 - ss(-0.05, 0.05, k)];
  return ['shin.L', 'foot.L', ss(0.1, 0.2, y - Math.max(0, z - 0.08) * 0.9)];
};
/** Накидка на плечах: бока поднимаются вместе с руками. v от ворота 0 до низа 1. */
export const cape = (x: number, y: number, z: number): Skin => {
  const s = Math.abs(x), a = V.dot(V.sub([s, y, z], REST.shoulder), REST.u);
  return ['chest', x > 0 ? 'arm.L' : 'arm.R', 1 - 0.86 * ss(-0.12, 0.16, a) * ss(0.1, 0.27, s)];
};
/** Плащ: цепочка сверху вниз. */
export const cloak = (_x: number, y: number, _z: number): Skin => {
  const at = [1.12, 0.98, 0.74, 0.51, 0.3], names = ['chest', 'cloak1', 'cloak2', 'cloak3', 'cloak4'];
  if (y >= at[0]) return ['chest', 'cloak1', 1];
  for (let i = 1; i < 5; i++) if (y > at[i]) return [names[i - 1], names[i], clamp((y - at[i]) / (at[i - 1] - at[i]))];
  return ['cloak4', 'cloak4', 1];
};
