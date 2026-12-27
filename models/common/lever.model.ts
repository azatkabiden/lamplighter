// Lever: a stone plinth with an iron slot. Handle is separate: lever-arm, pivot at [0, 0.5, 0].
import { at, box, define, fell, M, rng, stone, sub, type Part } from '../kit/index.ts';
import { BRASS, iron, rivet, SLATE } from './lib.ts';
import { rubble } from './stones.ts';

function parts(): Part[] {
  const R = rng(61), p: Part[] = [stone(0.4, 0.12, 0.33, M.euler([0, 0.06, 0]), R, { colors: SLATE, k: 0.035 }), stone(0.31, 0.15, 0.24, M.euler([0, 0.31, 0]), R, { colors: SLATE, k: 0.03, tris: 200 })];
  p.push(iron(sub(0.006, box(0.12, 0.022, 0.2, 0.012), at(box(0.035, 0.1, 0.15, 0.006), [0, 0, 0])), M.euler([0, 0.465, 0]), { name: 'slab', tris: 160, col: '#56525e' }));
  for (const s of [-1, 1]) { p.push(iron(at(fell(0.032, 0.06, 0.07, 12, 0.01, 4), [0, 0, 0]), M.euler([s * 0.066, 0.5, 0]), { name: 'cheek', tris: 70, col: BRASS })); for (const z of [-0.17, 0.17]) p.push(rivet(M.euler([s * 0.09, 0.488, z]))); }
  p.push(...rubble(9, 4, [-0.5, 0.5], [0.34, 0.5]));
  return p;
}
export default define({ kind: 'prop', size: [0.95, 0.58, 0.85], slack: 0.2, tris: 1600, options: { ground: 0 }, points: { axle: [0, 0.5, 0] }, parts });
