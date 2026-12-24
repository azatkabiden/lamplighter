// Площадь у костра: мозаика кругами со звездой, четыре фонарных столба, гирлянды крест-накрест и флаги. Костёр в нуле.
import { define, rng, type Part, type V3 } from '../kit/index.ts';
import { Bunch, GOLD, linear } from '../common/lib.ts';
import { bunting, flag, garland, lampAt, PAVE, paving, post, sphere, X } from './kit.ts';
import { pave } from './paths.model.ts';
export default define({ kind: 'house', size: [11.6, 3.7, 8.2], slack: 1.4, tris: 26000, options: { ground: -0.3 }, parts(): Part[] {
  const R = rng(19), b = new Bunch(), p: Part[] = [];
  for (let k = 0; k < 6; k++) { const r = 1.2 + k * 0.5, n = Math.round((r * 6.283) / 0.52); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + k * 0.4, star = Math.abs(((a / 6.283) * 8 + 8.5) % 1 - 0.5) < 0.24 * (1 - (r - 1.2) / 2.6); flag(Math.cos(a) * r, Math.sin(a) * r, 0.275, 0.045 + R.r(-0.008, 0.008), R, linear(k === 5 ? R.pick(['#8a8c9c', '#80798a']) : star ? R.pick(['#e0a850', '#d89a44']) : R.pick(PAVE)), b); } }
  pave(b, [[17.3, 18.6], [16.0, 19.7], [15.0, 20.6]], [20, 16], R);
  p.push(paving(b, 'мозаика'));
  const P: V3[] = [[-4.9, 3.25, -3.0], [4.4, 3.25, -3.5], [5.0, 3.2, 3.3], [-4.4, 3.2, 3.8]];
  for (const q of P) { const s = q[0] > 0 ? -1 : 1; p.push(...post(q[0], q[2], q[1] + 0.2, R, 0.07), sphere(0.1, X([q[0], q[1] + 0.27, q[2]]), { name: 'шар', mat: 'metal', col: GOLD }), ...lampAt(X([q[0] + s * 0.16, q[1] - 0.6, q[2] + 0.12]), 0.9)); }
  const top = (i: number): V3 => [P[i][0], P[i][1] + 0.05, P[i][2]];
  p.push(...garland(top(0), top(1), 0.5, 13), ...garland(top(1), top(2), 0.45, 9), ...garland(top(3), top(0), 0.45, 9), ...bunting([P[0][0], 2.95, P[0][2]], [P[1][0], 2.95, P[1][2]], 0.45, 20), ...bunting([P[3][0], 2.9, P[3][2]], [P[0][0], 2.9, P[0][2]], 0.4, 14), ...bunting([P[1][0], 2.9, P[1][2]], [P[2][0], 2.9, P[2][2]], 0.4, 14));
  return p;
} });
