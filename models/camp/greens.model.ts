// Greenhouse greenery: beds, vines, huge leaves, glowing mushrooms and fruit. Sways.
import { define, rng, V, type Part, type V3 } from '../kit/index.ts';
import { board, Bunch, lathe, linear, ribbon, WOOD } from '../common/lib.ts';
import { sphere, X } from './kit.ts';
export default define({ kind: 'prop', size: [5.4, 2.6, 3.2], slack: 0.9, tris: 7500, options: { ground: 0 }, parts(): Part[] {
  const R = rng(3), p: Part[] = [], g = new Bunch(), leaf = (a: V3, d: V3, L: number, w: number, c: V3): void => { const s = V.norm([d[0], 0, d[2]]); g.add(ribbon([a, V.add(a, [d[0] * L * 0.3, d[1] * L * 0.6, d[2] * L * 0.3]), V.add(a, [d[0] * L * 0.7, d[1] * L * 0.85, d[2] * L * 0.7]), V.add(a, [s[0] * L, d[1] * L * 0.55, s[2] * L])], w, [0, 1, 0], { prof: (t) => Math.sin(Math.PI * Math.min(0.97, t * 0.8 + 0.18)), nor: [0, 1, 0.2] }), V.mul(c, 0.45), V.mul(c, 1.25)); };
  for (const z of [-1.2, 1.2]) for (const x of [-1.65, 1.65]) p.push(board(0.95, 0.2, 0.36, X([x, 0.24, z]), { name: 'bed', col: WOOD.old }), board(0.9, 0.05, 0.31, X([x, 0.44, z]), { name: 'ground', mat: 'moss', col: '#4a2f22' }));
  for (let k = 0; k < 17; k++) { const z = (k % 2 ? 1 : -1) * R.r(1.0, 1.35), x = (R() < 0.5 ? -1 : 1) * R.r(0.85, 2.45), tall = R.r(0.5, 1.15), c = linear(R.pick(['#4f9a4a', '#6fb04a', '#3f8a5a', '#8fbf4f'])); for (let i = 0; i < 9; i++) { const a = i * 2.4 + k; leaf([x, 0.45, z], [Math.cos(a) * 0.55, tall * R.r(0.9, 1.5), Math.sin(a) * 0.55], R.r(0.5, 0.8), R.r(0.06, 0.11), c); } if (k % 3 === 0) for (let i = 0; i < 3; i++) p.push(sphere(0.065, X([x + R.r(-0.2, 0.2), 0.75 + R() * 0.45, z + R.r(-0.15, 0.15)]), { name: 'fruit', mat: 'horn', col: R.pick(['#e0523c', '#f0a43c', '#d8407a']), shine: 0.06 })); }
  // vines from the beams
  for (let k = 0; k < 9; k++) { const x = -2.4 + k * 0.6, z = R.r(-0.7, 0.7), y = 2.75 - Math.abs(z) * 0.7, n = 4 + Math.floor(R() * 3); for (let i = 0; i < n; i++) { const q: V3 = [x + R.r(-0.05, 0.05), y - i * 0.17, z]; for (const s of [1, -1]) leaf(q, [s * 0.6, -0.5, 0.35 * s], 0.24, 0.06, linear(k % 3 ? '#5fa04a' : '#7a5fb0')); } }
  // teal mushrooms glow in the corners
  for (const [x, z, s] of [[-2.35, -0.55, 1], [-2.15, -0.35, 0.7], [2.3, 0.4, 0.9], [2.1, 0.6, 0.6]]) p.push({ name: 'mushroom', mesh: lathe([[0.05, 0, 0.6], [0.035, 0.24, 0.8]], 7, X([x, 0, z], [0, 0, 0], s)), mat: 'horn', col: '#e8dfc8', loose: true }, { name: 'cap', mesh: lathe([[0.03, 0.2, 0.6], [0.17, 0.2, 0.8, 0.6], [0.15, 0.27, 1, 0.4], [0.08, 0.33, 1, 0.2], [0.001, 0.345, 1]], 10, X([x, 0, z], [0.1, 0, 0.1], s)), mat: 'gem', col: '#4fe0d0', shine: 0.5, loose: true });
  return [...p, g.part({ name: 'foliage', sway: (_x, y) => Math.max(0, y - 0.45) * 0.05 })];
} });
