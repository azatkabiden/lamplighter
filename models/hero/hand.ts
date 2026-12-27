// Gloved fist around a grip. Grip along Y through zero, fingers toward +X, back of the hand toward −Z.
import { GRIP_R } from '../../src/view/hero/rig.ts';
import { at, ball, cone, node, ss, sub, tube, U, type Sdf, type Skin, type V3 } from '../kit/index.ts';

const RF = 0.034, SPAN = 0.0605, LOW = -0.098;
const around = (deg: number, r: number, y: number): number[] => { const a = deg / 57.2958; return [Math.sin(a) * r, y, -Math.cos(a) * r]; };

const thumbTube = (rh: number): Sdf => { const b = rh + 0.036, o = rh + RF * 1.86; return tube([[-0.082, 0.052, -b * 0.75], [-rh - 0.045, 0.1, 0.004], [-o * 0.62, 0.118, o * 0.72], [o * 0.12, 0.112, o * 1.04]], [0.042, 0.038, 0.034, 0.029], 0.013); };
/** Fist for a grip of radius rh. */
export function fist(rh = GRIP_R): Sdf {
  const b = rh + 0.036, F = Array.from({ length: 4 }, (_, i) => {
    const y = LOW + i * SPAN, l = [0.92, 0.98, 1, 0.96][i], q = RF * [0.93, 1, 1.02, 1][i], c = rh + q * 0.86;
    return tube([[-0.01, y, -c - 0.01], around(28, c * 1.16, y), around(28 + 62 * l, c * 1.1, y), around(28 + 118 * l, c * 1.07, y), around(28 + 176 * l, c, y - 0.003)], [q * 1.12, q * 1.08, q * 1.02, q, q * 0.88], 0.011);
  });
  const slab = node((x, y, z) => { const X = Math.abs(x) - 0.042, Y = Math.abs(y) - 0.09, Z = Math.abs(z) - 0.004; return Math.min(Math.max(X, Y, Z), 0) + Math.hypot(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) - 0.03; }, [0, 0, 0], 0.16);
  const palm = U(0.03, at(slab, [-0.03, 0, -rh - 0.0325]), cone([-0.075, 0, -b * 0.85], [-0.15, 0, -0.073], 0.066, 0.058));
  const knuckles = U(0.01, [0, 1, 2, 3].map((i) => at(ball(0.023), [0.036, LOW + i * SPAN, -b - 0.012])));
  return sub(0.002, U(0.009, U(0.018, palm, knuckles), F, thumbTube(rh)), node((x, _y, z) => Math.hypot(x, z) - rh, [0, 0, 0], 0.4));
}
const T = thumbTube(GRIP_R);
/** Hand bones for a point in hand axes. side: ".L" or ".R". */
export function fingers(p: V3, side = '.L'): Skin {
  const [x, y, z] = p, hand = `hand${side}`, th = T.f(x, y, z), deg = Math.atan2(x, -z) * 57.2958, up = y - (LOW + 3.5 * SPAN);
  if (th < 0.006 && (up > 0 || x < -0.02 || deg < -30)) return [hand, `thumb${side}`, 1 - ss(-0.105, -0.07, x + (z + 0.05) * 0.6)];
  if (deg < 0 && deg > -150) return [hand, hand, 1];
  const d = deg < 0 ? 180 : deg;
  return d < 82 ? [hand, `fingers${side}`, 1 - ss(18, 60, d)] : [`fingers${side}`, `tips${side}`, 1 - ss(84, 118, d)];
}
