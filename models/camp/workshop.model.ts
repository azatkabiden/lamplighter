// Spark's workshop: a log house under a plum roof, a round stained-glass window, crystals grown through the corners, a grinding wheel, a lens on the ridge. Door toward +Z, 6 × 4 m.
import { define, limb, M, rng, stone, torus, at, type Part, type V3 } from '../kit/index.ts';
import { batten, beam, board, BRASS, GOLD, iron, lathe, linear, SLATE, WOOD } from '../common/lib.ts';
import { cluster, doorAt, garland, lampAt, mul, PLUM, post, Q, roof, round, shard, stones, windowAt, X } from './kit.ts';

const HX = 2.55, HZ = 1.55, GEMS = ['#5fd6e8', '#c07bff', '#ff8fd0', '#7fe0b0'];
function parts(): Part[] {
  const R = rng(64), p: Part[] = [], r = 0.145, bark: V3 = [0.3, 0.17, 0.1];
  p.push(...stones([-HX - 0.15, 0.17, HZ], [HX + 0.15, 0.17, HZ], 9, 0.18, 0.2, R), ...stones([-HX, 0.17, -HZ], [-HX, 0.17, HZ], 5, 0.18, 0.2, R), ...stones([HX, 0.17, -HZ], [HX, 0.17, HZ], 5, 0.18, 0.2, R));
  for (let i = 0; i < 9; i++) { const y = 0.45 + i * 0.26, y2 = y + 0.13; if (i % 2 === 0 || i > 7) p.push(round([-HX - 0.3, y, -HZ], [HX + 0.3, y, -HZ], r, R, bark)); if (y > 0.35 && y < 2.2) p.push(round([-HX - 0.3, y, HZ], [-1.62, y, HZ], r, R, bark), ...(y < 0.9 || y > 2.0 ? [round([-1.62, y, HZ], [-0.5, y, HZ], r, R, bark)] : []), round([0.5, y, HZ], [HX + 0.3, y, HZ], r, R, bark)); else p.push(round([-HX - 0.3, y, HZ], [HX + 0.3, y, HZ], r, R, bark)); for (const s of [-1, 1]) p.push(round([s * HX, y2, -HZ - 0.3], [s * HX, y2, HZ + 0.3], r, R, bark)); }
  p.push(board(HX - 0.05, 1.2, HZ - 0.05, X([0, 1.4, 0]), { name: 'innards', mat: 'plain', col: '#1c1420' }));
  // gable with a round stained-glass window over the entrance: a small cross roof
  p.push(...roof({ ridge: [0, 4.2, 0], w: HX + 0.55, run: HZ + 0.55, h: 1.75, rows: 8, cols: 14, colors: PLUM, R, sag: 0.07, flare: 0.5, cap: '#5a4030', under: '#33264a' }));
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const z = -1.44 + i * 0.36, h = 1.5 * (1 - Math.abs(z) / 1.75); p.push(board(0.03, Math.max(0.07, h / 2), 0.17, X([s * (HX + 0.02), 2.72 + h / 2, z]), { name: 'pincer', col: R.pick(['#8a5a48', '#7b4d40', '#9c6c55']), R, skew: 0.012 })); }
  // stained-glass dormer
  const D = X([-1.1, 3.15, 1.25]); p.push(board(0.62, 0.5, 0.5, mul(D, X([0, 0, -0.32])), { name: 'crate', col: '#7b4d40' }), { name: 'rim', mesh: lathe([[0.42, -0.05, 0.7, 0.6], [0.47, 0, 1, 0.8], [0.42, 0.06, 1, 0.8], [0.36, 0.03, 0.8, 0.5]], 20, mul(D, X([0, 0.02, 0.2], [Q, 0, 0]))), mat: 'metal', col: GOLD, loose: true });
  for (let i = 0; i < 6; i++) { const a = i * 1.0472, m = lathe([[0.001, 0, 1], [0.001, 0.001, 1]], 3), c = linear(GEMS[i % 4]); m.pos = [0, 0, 0, Math.cos(a) * 0.37, Math.sin(a) * 0.37, 0, Math.cos(a + 0.52) * 0.38, Math.sin(a + 0.52) * 0.38, 0, Math.cos(a + 1.047) * 0.37, Math.sin(a + 1.047) * 0.37, 0].flatMap((v, k, all) => (k % 3 ? [] : [all[k], all[k + 1], 0])); m.nor = Array.from({ length: 4 }, () => [0, 0, 1]).flat(); m.paint = [...m.pos]; m.ao = [1, 1, 1, 1]; m.edge = [0, 0, 0, 0]; m.gap = [0, 0, 0, 0]; m.idx = [0, 1, 2, 0, 2, 3]; const F = mul(D, X([0, 0.02, 0.215])); for (let k = 0; k < 4; k++) { const q = M.pt(F, m.pos.slice(k * 3, k * 3 + 3)); m.pos.splice(k * 3, 3, ...q); } p.push({ name: 'stained glass', mesh: m, mat: 'gem', col: c, shine: 0.32, loose: true, noAO: true }, batten(M.pt(F, [0, 0, 0.01]), M.pt(F, [Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0.01]), 0.013, 0.016, { mat: 'metal', col: GOLD })); }
  p.push(...roof({ ridge: [-1.1, 3.86, 0.62], w: 0.95, run: 0.72, h: 0.5, rows: 3, cols: 5, colors: PLUM, R, sag: 0.02, turn: Q, under: '#33264a' }));
  // door, window, porch
  p.push(...doorAt(X([0, 0.42, HZ + 0.06]), 0.42, 0.82, { col: ['#3f7f86', '#4a8f94'], R, metal: GOLD }), ...windowAt(X([-1.06, 1.45, HZ + 0.02]), 0.5, 0.48, { R, box: true, frame: '#9c6c45' }), ...windowAt(X([1.65, 1.5, HZ + 0.12]), 0.36, 0.42, { R, shutters: '#6b5698' }));
  for (let i = 0; i < 4; i++) p.push(board(0.95, 0.04, 0.14, X([0, 0.3, HZ + 0.35 + i * 0.285]), { name: 'porch', col: R.pick([WOOD.mid, WOOD.light]), R, skew: 0.01 })); p.push(stone(0.75, 0.09, 0.22, X([0, 0.07, HZ + 1.6]), R, { colors: SLATE, tris: 120, loose: true }));
  for (const s of [-1, 1]) p.push(beam([s * 0.88, -0.05, HZ + 1.25], [s * 0.88, 2.35, HZ + 1.25], 0.055, 0.055, R, { loose: true, col: WOOD.light }), batten([s * 0.88, 2.72, HZ], [s * 0.88, 2.33, HZ + 1.45], 0.045, 0.05, { z: [1, 0, 0] }));
  p.push(...roof({ ridge: [0, 2.8, HZ - 0.05], w: 1.15, run: 1.55, h: 0.48, rows: 5, cols: 6, colors: PLUM, R, sag: 0.02, flare: 0.1, sides: [1], under: '#33264a' }));
  // crystals sprouted at the corners and on the roof
  p.push(...cluster(-HX - 0.35, 0, HZ + 0.35, 1.25, GEMS, R, 7), ...cluster(HX + 0.4, 0, -0.5, 1.0, GEMS.slice(1), R, 5), ...cluster(1.55, 3.25, 0.75, 0.62, ['#c07bff', '#5fd6e8'], R, 5));
  // brass lens on the ridge: gathers light
  p.push(iron(limb([1.0, 4.15, 0], [1.0, 4.62, 0], 0.045, 0.035, 8, 0.01), M.id(), { name: 'rack', col: BRASS, tris: 60, loose: true }), { name: 'lens rim', n: at(torus(0.3, 0.035), [1.0, 4.95, 0.02], [Q - 0.5, 0, 0]), mat: 'metal', col: GOLD, h: 0.024, tris: 260, loose: true }, { name: 'lens', mesh: lathe([[0.28, 0, 1], [0.18, 0.035, 1, 0.1], [0.001, 0.05, 1]], 16, X([1.0, 4.95, 0.02], [Q - 0.5, 0, 0])), mat: 'gem', col: '#9fe8ff', shine: 0.28, loose: true });
  // grinding wheel and a box of stones
  p.push({ name: 'grindstone', mesh: lathe([[0.32, -0.06, 0.7, 0.6], [0.32, 0.06, 1, 0.8], [0.06, 0.07, 1], [0.001, 0.07, 1]], 18, X([2.25, 0.62, HZ + 0.95], [0, 0, Q])), mat: 'stone', col: '#a8a29c', loose: true, moss: 0 }, { name: 'grindstone', mesh: lathe([[0.32, -0.06, 0.7, 0.6], [0.32, 0.06, 1, 0.8], [0.06, 0.07, 1], [0.001, 0.07, 1]], 18, X([2.25, 0.62, HZ + 0.95], [0, 0, -Q])), mat: 'stone', col: '#a8a29c', loose: true, moss: 0 });
  for (const s of [-1, 1]) p.push(batten([2.25 + s * 0.14, 0, HZ + 0.65], [2.25 + s * 0.14, 0.75, HZ + 0.98], 0.035, 0.035, { col: WOOD.mid }), batten([2.25 + s * 0.14, 0, HZ + 1.27], [2.25 + s * 0.14, 0.75, HZ + 0.92], 0.035, 0.035, { col: WOOD.mid }));
  p.push(...post(-1.95, HZ + 1.15, 0.01, R).slice(1)); for (const s of [-1, 1]) p.push(board(0.36, 0.12, 0.02, X([-1.75, 0.14, HZ + 0.95 + s * 0.2]), { name: 'box', col: WOOD.light }), board(0.02, 0.12, 0.2, X([-1.75 + s * 0.34, 0.14, HZ + 0.95]), { name: 'box', col: WOOD.light })); for (let i = 0; i < 6; i++) p.push(shard(X([-2.0 + i * 0.1, 0.17, HZ + 0.88 + (i % 3) * 0.07], [R.r(-0.6, 0.6), 0, R.r(-0.6, 0.6)]), 0.06, 0.24, GEMS[i % 4]));
  return [...p, ...lampAt(X([0.88, 2.24, HZ + 1.4]), 0.75), ...garland([-0.88, 2.3, HZ + 1.35], [0.8, 2.3, HZ + 1.35], 0.15, 4, ['#8fe8f0', '#d8a8ff', '#ffb0e0'])];
}
export default define({ kind: 'house', size: [6.6, 5.3, 5.2], slack: 1, tris: 32000, options: { ground: 0, ao: 1.5 }, parts });
