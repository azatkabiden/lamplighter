// Awning over the map board: four poles, a cloth with a tear and patches, water in a bucket. 4 × 1 m, faces +Z.
import { define, rng, type Part } from '../kit/index.ts';
import { batten, board, lathe, linear, lashing, WOOD } from '../common/lib.ts';
import { barrelAt, sackAt } from '../forest/timber.ts';
import { cloth2, post, X } from './kit.ts';

function parts(): Part[] {
  const R = rng(17), p: Part[] = [...post(-1.95, -0.7, 2.5, R), ...post(1.95, -0.7, 2.6, R), ...post(-1.95, 1.0, 3.0, R), ...post(1.95, 1.0, 2.95, R)], A = linear('#7f8a52'), B = linear('#98a262'), C = linear('#c9803c');
  p.push(batten([-2.2, 2.5, -0.7], [2.2, 2.55, -0.7], 0.045, 0.045, { col: WOOD.mid }), batten([-2.2, 2.98, 1.0], [2.2, 2.93, 1.0], 0.045, 0.045, { col: WOOD.mid }));
  for (const [x, y, z] of [[-1.95, 2.5, -0.7], [1.95, 2.55, -0.7], [-1.95, 2.97, 1], [1.95, 2.93, 1]]) p.push({ ...lashing(0.075, 0.075, X([x, y, z]), 2), loose: true });
  // cloth of strips, one has a hole
  for (let i = 0; i < 5; i++) { const x0 = -2.05 + i * 0.82, hole = i === 3; p.push({ name: 'cloth', mesh: cloth2((u, v) => { const q = v * (hole ? 0.62 : 1), z = 1.25 - q * 2.2, x = x0 + u * 0.8; return [x, 3.02 - q * 0.52 - 0.13 * Math.sin(Math.PI * q) * (0.6 + 0.4 * Math.sin(Math.PI * ((x + 2) / 4))) + (hole && v > 0.94 ? 0.05 * Math.sin(u * 14) - 0.1 : 0) + 0.02, z]; }, 7, 10), mat: 'cloth', col: (x, _y, z) => (i === 1 && Math.max(Math.abs(x + 0.8), Math.abs(z - 0.2)) < 0.24 ? C : i % 2 ? A : B), loose: true, tuck: true }); }
  p.push({ name: 'bucket', mesh: lathe([[0.13, 0, 0.5, 0.5], [0.17, 0.28, 1, 0.8], [0.15, 0.28, 0.7, 0.6], [0.14, 0.22, 0.6], [0.001, 0.22, 0.8]], 10, X([1.05, 0, -0.15])), mat: 'metal', col: '#6d7484', loose: true }, ...barrelAt(X([-1.55, 0, -0.35])), ...sackAt(-1.0, 0, -0.5, 0.9, 2), board(0.4, 0.05, 0.3, X([1.55, 0.35, -0.55], [0, 0, 0]), { name: 'box', col: WOOD.light }), board(0.34, 0.16, 0.26, X([1.55, 0.16, -0.55]), { name: 'box', col: WOOD.old }));
  return p;
}
export default define({ kind: 'house', size: [4.5, 3.1, 2.3], slack: 0.6, tris: 9000, options: { ground: 0, ao: 1.2 }, parts });
