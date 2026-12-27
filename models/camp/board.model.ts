// Map board: posts, frame, parchment with trails and beacons, pins with thread, a scroll shelf, a lantern.
import { define, rng, rope, sheet, type Part, type V3 } from '../kit/index.ts';
import { beam, board, BRASS, Bunch, GOLD, lathe, linear, WOOD } from '../common/lib.ts';
import { lampAt, post, Q, sphere, X } from './kit.ts';

const PIN: readonly (readonly [number, number, string])[] = [[-0.62, 1.2, '#3f8f45'], [-0.28, 1.62, '#5fa08a'], [0.05, 1.28, '#c98a3e'], [0.38, 1.66, '#8fc8e8'], [0.66, 1.3, '#7a5fc0']];
function parts(): Part[] {
  const R = rng(9), p: Part[] = [...post(-0.98, 0, 2.15, R, 0.075), ...post(0.98, 0, 2.15, R, 0.075)];
  for (let i = 0; i < 5; i++) p.push(board(0.96, 0.115, 0.032, X([0, 0.98 + i * 0.232, 0.01], [0, 0, R.r(-0.008, 0.008)]), { name: 'shield', col: R.pick([WOOD.mid, WOOD.plain, WOOD.light]), R, skew: 0.01 }));
  p.push(beam([-1.2, 2.16, 0], [1.2, 2.2, 0], 0.07, 0.085, R, { z: [0, 1, 0], loose: true, col: WOOD.light }));
  p.push({ name: 'map', mesh: sheet((u, v) => [(u * 2 - 1) * 0.86 + 0.012 * Math.sin(v * 9), 1.95 - v * 0.99 + 0.012 * Math.sin(u * 11), 0.085 + 0.018 * Math.sin(u * 5 + v * 3) + 0.05 * Math.max(0, v - 0.8) * Math.sin(u * 3)], 12, 9, { hem: 0.006 }), mat: 'horn', col: '#ecd9a8', loose: true });
  // forests, river, mountains as blotches
  const ink = new Bunch(), blot = (x: number, y: number, r: number, c: string): void => { ink.add(lathe([[r, 0, 1, 0], [r * 0.6, 0.004, 1, 0], [0.001, 0.005, 1, 0]], 7, X([x, y, 0.108], [Q, 0, 0])), linear(c)); };
  for (let i = 0; i < 16; i++) blot(-0.62 + R.r(-0.18, 0.18), 1.2 + R.r(-0.14, 0.2), R.r(0.03, 0.05), R.pick(['#5d8a4a', '#79a35a'])); for (let i = 0; i < 9; i++) blot(0.4 + R.r(-0.2, 0.2), 1.68 + R.r(-0.1, 0.12), R.r(0.03, 0.055), '#a9b4c4'); for (let i = 0; i < 8; i++) blot(0.66 + R.r(-0.12, 0.12), 1.28 + R.r(-0.15, 0.12), R.r(0.025, 0.045), '#8d7aa8');
  p.push(ink.part({ name: 'drawing', mat: 'plain', group: undefined, sway: undefined }), { name: 'river', mesh: rope([[-0.3, 1.92, 0.105], [-0.18, 1.6, 0.11], [-0.3, 1.32, 0.11], [-0.1, 1.02, 0.11]], 4, (_t, a) => [Math.cos(a) * 0.004, Math.sin(a) * 0.018]), mat: 'plain', col: '#5f9fc0', loose: true });
  p.push({ name: 'thread', mesh: rope(PIN.map(([x, y]): V3 => [x, y, 0.145]), 4, (_t, a) => [Math.cos(a) * 0.0075, Math.sin(a) * 0.0075]), mat: 'leather', col: '#d0402c', loose: true }, ...PIN.map(([x, y, c]) => sphere(0.034, X([x, y, 0.145]), { name: 'pin', mat: 'gem', col: c, shine: 0.2 })));
  p.push(board(0.9, 0.028, 0.14, X([0, 0.78, 0.13]), { name: 'shelf', col: WOOD.light }), ...[-0.6, -0.36, 0.48].map((x, i): Part => ({ name: 'scroll', mesh: lathe([[0.001, 0, 0.5], [0.042, 0, 1, 0.8], [0.042, 0.26, 1, 0.8], [0.001, 0.26, 0.5]], 9, X([x + 0.13, 0.852, 0.13 + i * 0.03], [0, i * 0.4 - 0.3, Q])), mat: 'horn', col: '#e8d9ae', loose: true })), { name: 'ink', mesh: lathe([[0.05, 0, 0.7, 0.5], [0.055, 0.06, 1, 0.5], [0.025, 0.08, 1, 0.6], [0.028, 0.105, 1, 0.8], [0.001, 0.1, 0.5]], 8, X([0.05, 0.81, 0.13])), mat: 'metal', col: BRASS, loose: true });
  for (const s of [-1, 1]) p.push(sphere(0.06, X([s * 0.98, 2.32, 0]), { name: 'pinecone', mat: 'metal', col: GOLD }));
  return [...p, ...lampAt(X([-1.16, 2.1, 0.05]), 0.8)];
}
export default define({ kind: 'prop', size: [2.6, 2.4, 0.6], slack: 0.5, tris: 6500, options: { ground: 0 }, parts });
