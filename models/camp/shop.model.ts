// Прилавок к повозке Галки: полосатый полог, стол с диковинами, ковёр, вешалка со шляпами, вывеска-монета. Лицом к +Z.
import { at, box, cone, define, ell, fell, rng, torus, type Part, type V3 } from '../kit/index.ts';
import { batten, board, Bunch, coin, GOLD, lathe, linear, WOOD } from '../common/lib.ts';
import { crateAt } from '../forest/timber.ts';
import { awning, bunting, garland, lampAt, post, Q, shard, sphere, X } from './kit.ts';

function parts(): Part[] {
  const R = rng(55), p: Part[] = [...post(-2.05, 1.05, 2.25, R, 0.055), ...post(2.05, 1.05, 2.25, R, 0.055)];
  p.push(batten([-2.25, 2.28, 1.05], [2.25, 2.28, 1.05], 0.045, 0.05, { z: [0, 1, 0], col: WOOD.light }), ...awning(X([0, 2.86, -0.1]), 2.2, 1.45, 0.62, ['#e8b23c', '#7a2f52'], 9));
  // стол
  p.push(board(1.6, 0.045, 0.36, X([0.15, 0.82, 0.72]), { name: 'столешница', col: WOOD.light, R, skew: 0.008 }), ...[-1.25, 1.55].map((x) => board(0.05, 0.4, 0.28, X([x, 0.41, 0.72]), { name: 'нога', col: WOOD.old })), board(1.62, 0.3, 0.014, X([0.15, 0.56, 1.085]), { name: 'скатерть', mat: 'cloth', col: '#3f6f8a', tuck: true }), board(1.62, 0.045, 0.018, X([0.15, 0.3, 1.09]), { name: 'кайма', mat: 'cloth', col: '#e8b23c', tuck: true }));
  p.push({ name: 'ковёр', mesh: lathe([[1, 0.02, 0.8, 0.2], [1, 0.035, 1, 0.5], ...[0.92, 0.9, 0.7, 0.68, 0.4, 0.38].map((r): V3 => [r, 0.036, 1, 0]), [0.001, 0.036, 1]], 30, X([0.1, 0, 1.85], [0, 0, 0], 1.05)), mat: 'cloth', col: (x, _y, z) => { const r = Math.hypot(x - 0.1, z - 1.85); return linear(r > 0.95 ? '#e8b23c' : r > 0.73 ? '#7a2f52' : r > 0.41 ? '#3f6f8a' : '#c0492f'); }, loose: true, tuck: true });
  // диковины: шар на подставке, чайник, часы, шкатулка с монетами, самоцветы, зеркало
  const top = 0.865;
  p.push(sphere(0.13, X([-1.1, top + 0.21, 0.72]), { name: 'шар гадалки', mat: 'gem', col: '#8f6fe0', shine: 0.35 }), { name: 'подставка', mesh: lathe([[0.11, 0, 0.7, 0.7], [0.07, 0.05, 0.9, 0.5], [0.1, 0.1, 1, 0.8]], 10, X([-1.1, top, 0.72])), mat: 'metal', col: GOLD, loose: true });
  p.push({ name: 'чайник', mesh: lathe([[0.07, 0, 0.6, 0.4], [0.13, 0.07, 1, 0.2], [0.1, 0.16, 1, 0.3], [0.04, 0.19, 1, 0.6], [0.03, 0.22, 1, 0.6], [0.001, 0.24, 1]], 12, X([-0.72, top, 0.62])), mat: 'metal', col: '#c96a3a', loose: true }, { name: 'носик', n: cone([-0.61, top + 0.07, 0.62], [-0.5, top + 0.17, 0.62], 0.028, 0.014), mat: 'metal', col: '#c96a3a', h: 0.014, tris: 50, loose: true });
  p.push({ name: 'часы', n: at(box(0.11, 0.15, 0.06, 0.03), [-0.3, top + 0.15, 0.68], [0, 0.15, 0]), mat: 'wood', col: '#7b3f2a', h: 0.022, tris: 110, loose: true }, { name: 'циферблат', mesh: lathe([[0.08, 0, 1, 0.8], [0.07, 0.012, 1, 0.4], [0.001, 0.014, 1]], 14, X([-0.292, top + 0.18, 0.74], [Q, 0.15, 0])), mat: 'horn', col: '#f4e8c8', loose: true });
  p.push(board(0.2, 0.07, 0.14, X([0.18, top + 0.07, 0.72], [0, -0.1, 0]), { name: 'шкатулка', col: '#6b3a2a', b: 0.02 })); const gold = new Bunch();
  for (let i = 0; i < 26; i++) gold.add(coin(X([0.18 + R.r(-0.15, 0.15), top + 0.15 + 0.06 * R(), 0.72 + R.r(-0.09, 0.09)], [R.r(-0.5, 0.5), 0, R.r(-0.5, 0.5)]), 0.042), linear(R.pick(['#f0b43c', '#ffcf62']))); p.push(gold.part({ name: 'монеты', mat: 'metal', group: undefined, sway: undefined, shine: 0.08 }));
  for (const [x, c] of [[1.42, '#3fc0a8'], [1.54, '#e0413a'], [1.66, '#5fa8f0']] as const) p.push(shard(X([x, top + 0.05, 0.74], [0.1, x * 7, 0.2]), 0.05, 0.2, c));
  p.push({ name: 'зеркало', n: at(torus(0.17, 0.028), [1.22, top + 0.26, 0.6], [Q - 0.15, 0, 0]), mat: 'metal', col: GOLD, h: 0.018, tris: 220, loose: true }, { name: 'стекло', mesh: lathe([[0.16, 0, 1], [0.001, 0.004, 1]], 16, X([1.22, top + 0.26, 0.6], [Q - 0.15, 0, 0])), mat: 'gem', col: '#a8d8e8', shine: 0.15, loose: true });
  // шляпы на вешалке, ящики-подставка для хозяйки
  const hat = (x: number, y: number, z: number, c: string): number => p.push({ name: 'шляпа', mesh: lathe([[0.2, 0, 0.8, 0.8], [0.2, 0.015, 1, 0.8], [0.105, 0.025, 0.8, 0.3], [0.1, 0.13, 1, 0.5], [0.07, 0.165, 1, 0.4], [0.001, 0.17, 1]], 12, X([x, y, z], [0.35, 0, 0.1])), mat: 'cloth', col: c, loose: true });
  p.push(batten([2.5, 0, 0.35], [2.5, 1.75, 0.35], 0.04, 0.04, { col: WOOD.mid })); for (const [y, s] of [[1.6, 1], [1.25, -1], [0.95, 1]]) p.push(batten([2.5, y - 0.1, 0.35], [2.5 + s * 0.25, y, 0.5], 0.02, 0.02, { col: WOOD.light })); hat(2.76, 1.6, 0.52, '#8f3a60'); hat(2.24, 1.25, 0.52, '#3fa7a0'); hat(2.76, 0.96, 0.52, '#c98a3e');
  p.push(...crateAt(X([-1.75, 0, 1.55], [0, 0.35, 0]), 0.24, R), { name: 'тыква', n: at(fell(0.17, 0.13, 0.17, 18, 0.04, 3, 0.1), [-1.75, 0.6, 1.55]), mat: 'horn', col: '#e0802e', h: 0.028, tris: 130, loose: true }, { name: 'хвостик', n: at(ell(0.02, 0.05, 0.02), [-1.74, 0.74, 1.55]), mat: 'wood', col: '#5d7a3a', h: 0.014, tris: 30, loose: true });
  // вывеска-монета над пологом
  p.push({ name: 'вывеска', mesh: lathe([[0.36, -0.045, 0.7, 0.7], [0.36, 0.045, 1, 0.8], [0.29, 0.05, 0.9, 0.6], [0.28, 0.03, 0.8, 0.3], [0.001, 0.035, 1]], 20, X([0, 3.1, 0.05], [Q - 0.25, 0, 0])), mat: 'metal', col: '#f0b43c', shine: 0.06, loose: true }, shard(X([0, 3.02, 0.12], [-0.25, 0, 0]), 0.1, 0.3, '#3fc0a8'));
  return [...p, ...bunting([-2.2, 2.9, 0.0], [2.2, 2.9, 0.0], 0.25, 14), ...garland([-2.05, 2.2, 1.1], [2.05, 2.2, 1.1], 0.22, 7), ...lampAt(X([-2.05, 2.2, 1.2]), 0.7)];
}
export default define({ kind: 'house', size: [5, 3.5, 3.1], slack: 0.8, tris: 14000, options: { ground: 0, ao: 1.2 }, parts });
