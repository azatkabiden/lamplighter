// Палатка героя: залатанное красное полотно на жердях, раскрытый вход, лежанка, фонарь на коньке. Вход к +Z, 4 × 3 м.
import { at, box, define, limb, rng, type Part, type V3 } from '../kit/index.ts';
import { batten, board, hangLamp, lashing, linear, WOOD } from '../common/lib.ts';
import { crateAt, sackAt } from '../forest/timber.ts';
import { bunting, cloth2, Q, X } from './kit.ts';

const H = 2.15, W = 1.75, Z0 = -1.35, Z1 = 1.25, RED = linear('#c0492f'), DARK = linear('#96361f'), PATCH = linear('#d9a24a');
/** Скат: провисает между жердями, край подвёрнут. */
const side = (s: number): Part => ({ name: 'полотно', mesh: cloth2((u, v) => { const z = Z0 + (Z1 - Z0) * u, t = v, sag = 0.13 * Math.sin(Math.PI * t) * (0.6 + 0.4 * Math.sin(u * Math.PI * 2) ** 2); return [s * (W * t - sag * 0.6), H * (1 - t) - sag * 0.9 + 0.02 - 0.07 * Math.sin(u * Math.PI) * (1 - t), s > 0 ? z : Z1 + Z0 - z]; }, 18, 14), mat: 'cloth', col: (_x, y, z) => { const stripe = Math.sin(z * 4.6) > 0.72; return (s > 0 && Math.hypot(z - 0.3, y - 1) < 0.27) || (s < 0 && Math.max(Math.abs(z + 0.4), Math.abs(y - 0.75)) < 0.22) ? PATCH : stripe ? DARK : RED; }, loose: true, tuck: true });
function parts(): Part[] {
  const R = rng(21), p: Part[] = [side(1), side(-1)];
  p.push(batten([0, H, Z0 - 0.3], [0, H, Z1 + 0.42], 0.045, 0.045, { z: [1, 0, 0], col: WOOD.mid }));
  for (const z of [Z0 - 0.06, Z1 + 0.06]) for (const s of [-1, 1]) p.push(batten([s * (W + 0.12), -0.12, z], [-s * 0.16, H + 0.22, z], 0.045, 0.045, { col: WOOD.mid, R, skew: 0.008 }));
  p.push(...[Z0 - 0.06, Z1 + 0.06].map((z) => ({ ...lashing(0.05, 0.05, X([0, H, z], [Q, 0, 0]), 3), loose: true })));
  // задняя стенка и отвёрнутые полы входа
  p.push({ name: 'задник', mesh: cloth2((u, v) => { const y = H * (1 - v), w = W * v * 0.96; return [(u * 2 - 1) * w, y, Z0 + 0.02 - 0.05 * Math.sin(Math.PI * u) * v]; }, 10, 8), mat: 'cloth', col: '#7d2f1f', loose: true, tuck: true });
  for (const s of [-1, 1]) p.push({ name: 'пола', mesh: cloth2((u, v) => { const y = H * (1 - v), edge = W * v, k = Math.max(0.05, 0.42 * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.08))); return [s * (edge - (s > 0 ? 1 - u : u) * edge * k), y * 0.98 + 0.02, Z1 + 0.03 + 0.1 * Math.sin((s > 0 ? 1 - u : u) * Math.PI) * v]; }, 6, 12), mat: 'cloth', col: '#d8c394', loose: true, tuck: true });
  p.push({ name: 'лежанка', n: at(box(0.55, 0.08, 1.05, 0.06), [-0.45, 0.09, -0.15]), mat: 'cloth', col: '#d8c394', h: 0.045, tris: 130, tuck: true }, { name: 'одеяло', n: at(box(0.58, 0.05, 0.7, 0.045), [-0.45, 0.18, 0.18]), mat: 'cloth', col: (_x, _y, z) => (Math.sin(z * 17) > 0.4 ? linear('#e0ab5c') : linear('#2f6f78')), h: 0.04, tris: 190, tuck: true, loose: true }, { name: 'подушка', n: at(limb([-0.35, 0, 0], [0.35, 0, 0], 0.13, 0.13, 10, 0.06), [-0.45, 0.24, -0.92]), mat: 'cloth', col: '#f0e4cc', h: 0.034, tris: 120, tuck: true, loose: true });
  p.push(...crateAt(X([0.85, 0, -0.5], [0, 0.2, 0]), 0.24, R), ...sackAt(1.95, 0, 1.0, 0.9, 3), ...hangLamp(X([0, H - 0.03, Z1 + 0.34]), true, 0.9).map((q) => ({ ...q, loose: true })));
  for (const s of [-1, 1]) for (const z of [Z0 + 0.1, Z1 - 0.1]) { p.push(batten([s * W, 0.12, z], [s * (W + 0.55), 0.03, z + (z > 0 ? 0.12 : -0.12)], 0.012, 0.012, { mat: 'leather', col: '#a88c5c' }), batten([s * (W + 0.5), -0.1, z + (z > 0 ? 0.11 : -0.11)], [s * (W + 0.6), 0.22, z + (z > 0 ? 0.14 : -0.14)], 0.026, 0.026, { col: WOOD.light })); }
  p.push(board(0.5, 0.018, 0.75, X([0.05, 0.02, Z1 + 0.62], [0, 0.06, 0]), { name: 'половик', mat: 'cloth', col: '#7a5fa0', tuck: true }), ...[-0.62, 0.62].map((z) => board(0.5, 0.02, 0.07, X([0.05 + z * 0.06, 0.022, Z1 + 0.62 + z], [0, 0.06, 0]), { name: 'кайма', mat: 'cloth', col: '#e0ab5c', tuck: true })));
  return [...p, ...bunting([0, H + 0.12, Z1 + 0.1], [2.2, 1.2, Z1 + 1.0] as V3, 0.1, 6)];
}
export default define({ kind: 'house', size: [4.4, 2.4, 3.6], slack: 0.8, tris: 12000, options: { ground: 0, ao: 1.3 }, parts });
