// Big garlands: four carved posts, a tent of lanterns and flags converging to a wreath in the middle.
import { define, rng, rope, type Part, type V3 } from '../kit/index.ts';
import { Bunch, GOLD, linear, ribbon } from '../common/lib.ts';
import { bunting, garland, post, sphere, X } from '../camp/kit.ts';
export default define({ kind: 'house', size: [5.6, 3.6, 3], slack: 0.8, tris: 12000, options: { ground: 0 }, parts(): Part[] {
  const R = rng(18), T: V3 = [0, 3.0, 0], P: V3[] = [[-2.6, 3.2, -1.2], [2.6, 3.2, -1.2], [2.6, 3.2, 1.2], [-2.6, 3.2, 1.2]], p: Part[] = [], leaf = new Bunch();
  P.forEach((q, i) => { p.push(...post(q[0], q[2], q[1] + 0.15, R, 0.06), sphere(0.085, X([q[0], q[1] + 0.22, q[2]]), { mat: 'metal', col: GOLD }), ...garland(q, T, 0.22, 7)); p.push(...bunting([q[0], q[1] - 0.12, q[2]], [P[(i + 1) % 4][0], P[(i + 1) % 4][1] - 0.12, P[(i + 1) % 4][2]], 0.3, i % 2 ? 7 : 14)); });
  const ring = Array.from({ length: 25 }, (_, i): V3 => { const a = (i / 24) * 6.283; return [Math.cos(a) * 0.42, 2.92, Math.sin(a) * 0.42]; }); p.push({ name: 'wreath', mesh: rope(ring, 7, (_t, w) => [Math.cos(w) * 0.06, Math.sin(w) * 0.06], { closed: true }), mat: 'moss', col: '#3f6f38', loose: true });
  for (let i = 0; i < 44; i++) { const a = i * 0.571, c = Math.cos(a), s = Math.sin(a), y = 2.92 + R.r(-0.05, 0.05); leaf.add(ribbon([[c * 0.42, y, s * 0.42], [c * 0.5, y + R.r(-0.04, 0.08), s * 0.5], [c * R.r(0.55, 0.62), y + R.r(-0.1, 0.08), s * 0.58]], 0.05, [0, 1, 0], { prof: (t) => Math.sin(Math.PI * Math.min(0.96, 0.1 + t * 0.87)), nor: [0, 1, 0] }), linear('#35602f'), linear('#8ab850')); }
  for (let i = 0; i < 7; i++) { const a = i * 0.898; p.push(sphere(0.065, X([Math.cos(a) * 0.43, 2.99, Math.sin(a) * 0.43]), { mat: 'gem', col: i % 2 ? '#d8402c' : '#f0b43c' })); }
  return [...p, leaf.part({ name: 'leaves', mat: 'moss', group: undefined, sway: undefined })];
} });
