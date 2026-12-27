// Footbridge to the greenhouse: low deck, railing with flower boxes, lanterns on posts. Along X, 5 × 3 m.
import { define, rng, type Part } from '../kit/index.ts';
import { batten, board, GOLD, WOOD } from '../common/lib.ts';
import { blooms, lampAt, post, sphere, X } from './kit.ts';
const arch = (x: number): number => 0.015 + 0.03 * (1 - (x / 2.6) ** 2);
export default define({ kind: 'house', size: [5.4, 2.1, 3.2], slack: 0.7, tris: 11000, options: { ground: -0.6 }, parts(): Part[] {
  const R = rng(14), p: Part[] = [];
  for (let i = 0; i < 24; i++) { const x = -2.62 + (i + 0.5) * (5.24 / 24); p.push(board(0.103, 0.035, 1.42 + R.r(-0.04, 0.04), X([x, arch(x), 0], [0, R.r(-0.015, 0.015), -(0.06 * x) / 6.8]), { name: 'board', col: R.pick([WOOD.light, WOOD.mid, '#a9764c', '#94683f']), R, skew: 0.008, b: 0.014 })); }
  for (const s of [-1, 1]) { const z = s * 1.36; for (const x of [-2.5, -0.85, 0.85, 2.5]) { const h = arch(x); p.push(...post(x, z, h + (Math.abs(x) > 2 ? 1.02 : 0.85), R, 0.06, WOOD.mid)); if (Math.abs(x) > 2) p.push(sphere(0.075, X([x, h + 1.06, z]), { name: 'ball', mat: 'metal', col: GOLD })); }
    for (let i = 0; i < 3; i++) { const a = -2.5 + i * 1.67, b = a + 1.67; for (const y of [0.42, 0.76]) p.push(batten([a, arch(a) + y, z], [b, arch(b) + y, z], 0.034, 0.045, { z: [0, 0, 1], col: WOOD.light, R, skew: 0.006 })); }
    for (let i = 0; i < 5; i++) { const a = -2.6 + i * 1.04; p.push(batten([a, arch(a) - 0.12, z * 0.9], [a + 1.04, arch(a + 1.04) - 0.12, z * 0.9], 0.075, 0.075, { z: [0, 0, 1], col: WOOD.old })); }
    for (const x of [-1.68, 0, 1.68]) p.push(board(0.42, 0.075, 0.085, X([x, arch(x) + 0.68, z + s * 0.13]), { name: 'box', col: ['#a8452c', '#3f7f86', '#c98a3e'][Math.round((x + 1.68) / 1.68)] }), ...blooms(X([x, arch(x) + 0.77, z + s * 0.13]), 0.38, 0.06, 8, R)); }
  // two tall lanterns diagonally
  for (const [x, z] of [[-2.5, -1.36], [2.5, 1.36]]) p.push(batten([x, 0.9, z], [x, 2.15, z], 0.042, 0.042, { col: WOOD.mid }), batten([x - 0.05, 2.08, z], [x + 0.36, 2.12, z], 0.03, 0.03, { z: [0, 0, 1], col: WOOD.mid }), ...lampAt(X([x + 0.3, 2.06, z]), 0.7));
  for (const s of [-1, 1]) p.push(board(0.2, 0.07, 1.35, X([s * 2.72, 0, 0], [0, 0, 0]), { name: 'threshold', mat: 'stone', col: '#8a8c9c', b: 0.03, R, skew: 0.02 }));
  return p;
} });
