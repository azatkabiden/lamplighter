// Birdhouse tower on a post: rusty roof, round entrance, a perch with a bird, ivy at the foot.
import { at, cone, define, ell, rng, U, type Part } from '../kit/index.ts';
import { board, lathe, WOOD } from '../common/lib.ts';
import { blooms, post, Q, roof, RUST, X } from '../camp/kit.ts';
export default define({ kind: 'prop', size: [1.1, 3, 1], slack: 0.5, tris: 6000, options: { ground: 0 }, parts(): Part[] {
  const R = rng(7), p: Part[] = [...post(0, 0, 1.95, R, 0.07), board(0.4, 0.035, 0.36, X([0, 1.95, 0.03]), { name: 'shelf', col: WOOD.light, R, skew: 0.01 }), board(0.27, 0.27, 0.23, X([0, 2.24, 0]), { name: 'bird house', col: '#4f8f94', b: 0.02 })];
  for (const [y, r] of [[2.3, 0.095], [2.1, 0.045]]) p.push({ name: 'small rim', mesh: lathe([[r + 0.03, 0, 0.8, 0.5], [r + 0.03, 0.025, 1, 0.8], [r, 0.025, 0.9, 0.5], [r, 0.012, 0.4]], 14, X([0, y, 0.23], [Q, 0, 0])), mat: 'wood', col: '#f0dcb4', loose: true }, { name: 'entrance', mesh: lathe([[r, 0.014, 0.3], [0.001, 0.014, 0.2]], 12, X([0, y, 0.23], [Q, 0, 0])), mat: 'plain', col: '#1c1014', loose: true });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.push(board(0.24 - i * 0.08, 0.05, 0.02, X([0, 2.55 + i * 0.1, s * 0.22]), { name: 'pincer', col: '#e8c88c', loose: true }));
  p.push(...roof({ ridge: [0, 2.93, 0], w: 0.36, run: 0.42, h: 0.46, rows: 4, cols: 5, colors: RUST, R, sag: 0.01, flare: 0.2, turn: Q }));
  p.push({ name: 'birdie', n: U(0.03, at(ell(0.065, 0.06, 0.09), [0.24, 2.06, 0.26], [0, -0.7, 0]), at(ell(0.05, 0.05, 0.05), [0.2, 2.13, 0.31])), mat: 'cloth', col: '#e0b23c', h: 0.016, tris: 160, loose: true }, { name: 'beak', n: cone([0.17, 2.13, 0.35], [0.14, 2.12, 0.4], 0.018, 0.004), mat: 'horn', col: '#d8622a', h: 0.008, tris: 24, loose: true }, ...blooms(X([0, 0.02, 0.14]), 0.26, 0.12, 12, R)); return p;
} });
