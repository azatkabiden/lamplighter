// Bench with a back: carved sides, a blanket, a cushion and a mug. Faces +Z.
import { define, rng, type Part, type V3 } from '../kit/index.ts';
import { batten, board, lathe, WOOD } from '../common/lib.ts';
import { cloth2, pot, X } from '../camp/kit.ts';
export default define({ kind: 'prop', size: [2.1, 1, 0.8], slack: 0.45, tris: 3500, options: { ground: 0 }, parts(): Part[] {
  const R = rng(9), p: Part[] = [];
  for (let i = 0; i < 3; i++) p.push(board(0.92, 0.03, 0.085, X([0, 0.46, -0.16 + i * 0.185]), { name: 'seat', col: R.pick([WOOD.light, WOOD.mid, '#a9764c']), R, skew: 0.008 }), board(0.9, 0.075, 0.025, X([0, 0.62 + i * 0.17, -0.3 - i * 0.04], [-0.22, 0, 0]), { name: 'backrest', col: R.pick([WOOD.light, WOOD.mid]), R, skew: 0.008 }));
  for (const s of [-1, 1]) p.push(board(0.05, 0.23, 0.29, X([s * 0.78, 0.21, 0]), { name: 'sidewall', col: WOOD.old }), batten([s * 0.82, 0.4, -0.3], [s * 0.82, 1.08, -0.46], 0.045, 0.045, { col: WOOD.old }), batten([s * 0.86, 0.72, -0.34], [s * 0.86, 0.68, 0.24], 0.045, 0.035, { z: [0, 1, 0], col: WOOD.mid }), batten([s * 0.86, 0.42, 0.2], [s * 0.86, 0.68, 0.2], 0.04, 0.04, { col: WOOD.mid }));
  const plaid = (u: number, v: number): V3 => { const x = 0.28 + u * 0.44; return v < 0.5 ? [x, 0.99 - v * 0.88 + 0.02, -0.375 + v * 0.18 + 0.015 * Math.sin(u * 9)] : [x, 0.555 - Math.max(0, v - 0.86) * 1.9, -0.27 + (v - 0.5) * 1.2 - Math.max(0, v - 0.86) * 0.9]; };
  return [...p, { name: 'blanket', mesh: cloth2(plaid, 7, 15), mat: 'knit', col: (x) => (Math.floor((x - 0.28) * 14) % 2 ? [0.5, 0.09, 0.05] : [0.75, 0.48, 0.16]), loose: true, tuck: true }, board(0.17, 0.16, 0.055, X([-0.52, 0.69, -0.17], [-0.3, 0.1, 0.12]), { name: 'pillow', mat: 'cloth', col: '#3f7f86', b: 0.05, tuck: true }), { name: 'mug', mesh: lathe([[0.05, 0, 0.7, 0.5], [0.055, 0.1, 1, 0.8], [0.045, 0.1, 0.8], [0.04, 0.03, 0.4], [0.001, 0.03, 0.4]], 10, X([-0.1, 0.495, 0.06])), mat: 'metal', col: '#d8c8a8', loose: true }, ...pot(-1.12, 0, 0.02, 0.9, R)];
} });
