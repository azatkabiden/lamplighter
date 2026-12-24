// Указатель на развилке: две доски-стрелки, под ними камни.
import { at, cut, define, fell, M, rng, type Part } from '../kit/index.ts';
import { footing, hewn, lashing, rivet, wood } from './lib.ts';

function parts(): Part[] {
  const R = rng(91), Q = Math.PI / 2, L = M.euler([0, 0, 0], [0.02, 0.1, -0.04]), p: Part[] = [footing(0.22, 9), wood(at(hewn(0.062, 0.92, 0.06, R), [0, 0.88, 0]), L, { name: 'столб', tris: 150 })];
  for (const [y, s, a, c, w] of [[1.52, 1, 0.12, '#9c6c45', 0.5], [1.2, -1, -0.16, '#8a5d3b', 0.44]] as const) {
    const X = M.mul(L, M.euler([s * 0.16, y, 0.075], [0, a, -s * Q + s * 0.05]));
    p.push(wood(cut(0.008, hewn(0.115, w, 0.024, R), [[0.7071, 0.7071, 0, w * 0.7071 - 0.02], [-0.7071, 0.7071, 0, w * 0.7071 - 0.02]]), X, { name: 'стрелка', col: c, tris: 120 }));
    for (const q of [-0.05, 0.05]) p.push(rivet(M.mul(L, M.euler([q * 0.6, y + q, 0.112], [Q, 0, 0]))));
    // резьба: три зарубки
    for (let i = 0; i < 3; i++) p.push(wood(at(fell(0.012, 0.055, 0.008, 8, 0.004, i), [0, 0.02 + i * 0.09, 0.026]), X, { name: 'резьба', col: '#e4c58a', tris: 24, h: 0.0095 }));
  }
  p.push(lashing(0.06, 0.058, M.mul(L, M.euler([0, 1.0, 0])), 2), wood(at(fell(0.09, 0.05, 0.09, 12, 0.014, 5), [0, 1.8, 0]), L, { name: 'шапка', tris: 70 }));
  return p;
}
export default define({ kind: 'prop', size: [1.3, 2.02, 0.45], slack: 0.2, tris: 2000, options: { ground: 0 }, parts });
