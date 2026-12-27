// First garlands: three poles between the awning and the forge, lanterns and flags. Spot [27, 7].
import { define, rng, type Part, type V3 } from '../kit/index.ts';
import { GOLD } from '../common/lib.ts';
import { bunting, garland, lampAt, post, sphere, X } from './kit.ts';
export default define({ kind: 'house', size: [5.4, 3.2, 3.4], slack: 0.9, tris: 9000, options: { ground: 0 }, parts(): Part[] {
  const R = rng(2), A: V3 = [-3.0, 2.9, 1.2], B: V3 = [0.1, 3.05, 2.6], C: V3 = [-1.6, 2.95, -0.3], D: V3 = [2.0, 2.6, 2.4];
  return [...[A, B, C].flatMap((q, i): Part[] => [...post(q[0], q[2], q[1], R, 0.06), sphere(0.075, X([q[0], q[1] + 0.06, q[2]]), { name: 'ball', mat: 'metal', col: GOLD }), ...(i < 2 ? lampAt(X([q[0] + 0.14, q[1] - 0.55, q[2] + 0.1]), 0.9) : [])]), ...garland(A, B, 0.42, 9), ...garland(C, A, 0.3, 5), ...garland(B, D, 0.25, 5), ...bunting(C, B, 0.34, 11)];
} });
