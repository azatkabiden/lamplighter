// Descent: a stone mouth with a thrown-back hatch, steps going into darkness.
import { at, box, define, M, rng, stone, type Part } from '../kit/index.ts';
import { batten, board, iron, SLATE } from './lib.ts';
import { rubble } from './stones.ts';

function parts(): Part[] {
  const R = rng(81), p: Part[] = [];
  // curb: two rows of stones on three sides, a sill in front
  for (let row = 0; row < 2; row++) for (const [n, a, d, w] of [[4, 0, -1.02, 2.5], [3, Math.PI / 2, -1.02, 1.9], [3, -Math.PI / 2, -1.02, 1.9]] as const) for (let i = 0; i < n; i++) { const L = w / n, x = -w / 2 + (i + 0.5) * L + (row ? R.r(-0.05, 0.05) : 0), X = M.mul(M.euler([0, 0, 0], [0, a, 0]), M.euler([x, 0.06 + row * 0.255, d], [R.r(-0.02, 0.02), R.r(-0.03, 0.03), 0])); p.push(stone(L / 2 - 0.006, 0.13, 0.17 - row * 0.02, X, R, { colors: SLATE, k: 0.03, tris: 130 })); }
  // steps: each lower and darker
  for (let i = 0; i < 4; i++) p.push(stone(0.82, 0.05 + (3 - i) * 0.045, 0.2, M.euler([0, (3 - i) * 0.045, 0.78 - i * 0.37]), R, { colors: [['#a9a3a4', '#77727f', '#4a4555', '#252231'][i]], chips: 1, tris: 110, moss: i ? 0 : 0.6, name: 'step' }));
  p.push({ name: 'dimness', n: at(box(0.84, 0.02, 0.35, 0.004), [0, 0.005, -0.58]), mat: 'plain', col: '#07060d', h: 0.04, tris: 20 });
  // hatch thrown back
  const X = M.euler([0, 0.42, -1.12], [-0.28, 0, 0]);
  for (let i = 0; i < 5; i++) p.push(board(0.17, 0.62, 0.034, M.mul(X, M.euler([(i - 2) * 0.35, 0.6, 0])), { name: 'hatch', col: R.pick(['#7a4b2c', '#6b4228', '#855534']), R, skew: 0.012, b: 0.014 }));
  for (const y of [0.25, 0.95]) p.push(iron(at(box(0.86, 0.045, 0.014, 0.008), [0, y, 0.04]), X, { name: 'stripe', tris: 60, loose: true }));
  for (const x of [-0.6, 0.6]) p.push(batten([x, -0.02, -1.5], [x, 0.95, -1.36], 0.05, 0.045, { name: 'rest', b: 0.014 }));
  p.push(...rubble(14, 7, [-1.2, 1.2], [1.0, 1.3]));
  return p;
}
export default define({ kind: 'prop', size: [2.55, 1.6, 2.7], slack: 0.3, tris: 5200, options: { ground: 0, ao: 1.2 }, parts });
