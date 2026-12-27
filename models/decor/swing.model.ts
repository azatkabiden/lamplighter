// Swing: a frame of poles with flowers. Seat is separate: swing-seat, pivot [0, 2.35, 0].
import { define, rng, type Part } from '../kit/index.ts';
import { batten, lashing, WOOD } from '../common/lib.ts';
import { blooms, garland, Q, X } from '../camp/kit.ts';
export default define({ kind: 'prop', size: [2.9, 2.6, 1.8], slack: 0.6, tris: 5000, options: { ground: 0 }, parts(): Part[] {
  const R = rng(4), p: Part[] = [batten([-1.4, 2.42, 0], [1.4, 2.42, 0], 0.07, 0.07, { z: [0, 0, 1], col: WOOD.mid, R, skew: 0.006 })];
  for (const s of [-1, 1]) { for (const z of [-1, 1]) p.push(batten([s * 1.32, -0.08, z * 0.8], [s * 1.12, 2.55, -z * 0.06], 0.06, 0.06, { col: WOOD.light, R, skew: 0.006 })); p.push(batten([s * 1.28, 0.85, -0.52], [s * 1.28, 0.85, 0.52], 0.045, 0.045, { col: WOOD.old }), { ...lashing(0.1, 0.1, X([s * 1.13, 2.42, 0], [0, 0, Q]), 3), loose: true }, ...blooms(X([s * 1.1, 2.5, 0.05]), 0.22, 0.09, 9, R), ...blooms(X([s * 1.3, 0.02, 0.62]), 0.24, 0.12, 9, R)); }
  return [...p, ...garland([-1.1, 2.4, 0.1], [1.1, 2.4, 0.1], 0.18, 7)];
} });
