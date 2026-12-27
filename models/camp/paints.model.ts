// Decoration corner: trestles with a drawing, paint cans, brushes, a coil of garland. Faces +Z.
import { define, rng, rope, sheet, type Part, type V3 } from '../kit/index.ts';
import { batten, board, lathe, WOOD } from '../common/lib.ts';
import { PARTY, X } from './kit.ts';
export default define({ kind: 'prop', size: [1.95, 1.1, 0.8], slack: 0.3, tris: 3200, options: { ground: 0 }, parts(): Part[] {
  const R = rng(6), p: Part[] = [board(0.68, 0.035, 0.34, X([0, 0.78, 0]), { name: 'tabletop', col: WOOD.light, R, skew: 0.01 })];
  for (const s of [-1, 1]) { for (const z of [-1, 1]) p.push(batten([s * 0.52, 0, z * 0.32], [s * 0.46, 0.76, z * 0.08], 0.035, 0.03, { col: WOOD.mid })); p.push(batten([s * 0.5, 0.32, -0.24], [s * 0.5, 0.32, 0.24], 0.025, 0.025, { col: WOOD.old })); }
  p.push({ name: 'blueprint', mesh: sheet((u, v) => [(u * 2 - 1) * 0.34 - 0.12, 0.822 + 0.012 * Math.sin(u * 6) + 0.05 * Math.max(0, v - 0.85) * 4 * 0.2, -0.24 + v * 0.5], 7, 6, { hem: 0.005 }), mat: 'horn', col: '#4f7fa8', loose: true });
  for (const [x, z, w, r] of [[-0.12, -0.05, 0.2, 0], [-0.12, 0.1, 0.2, 0], [-0.3, 0.02, 0.08, 1.57], [0.06, 0.02, 0.08, 1.57]]) p.push(board(w, 0.003, 0.007, X([x, 0.842, z], [0, r, 0]), { name: 'stroke', mat: 'plain', col: '#e8f0f8' }));
  const can = (x: number, y: number, z: number, c: string): void => { p.push({ name: 'jar', mesh: lathe([[0.075, 0, 0.6, 0.6], [0.078, 0.14, 1, 0.8], [0.068, 0.14, 0.8, 0.6], [0.066, 0.12, 0.7]], 11, X([x, y, z])), mat: 'metal', col: '#8b94a8', loose: true }, { name: 'paint', mesh: lathe([[0.069, 0.118, 1], [0.001, 0.125, 1]], 11, X([x, y, z])), mat: 'gem', col: c, loose: true }); };
  can(0.33, 0.815, -0.12, PARTY[0]); can(0.5, 0.815, 0.02, PARTY[1]); can(0.34, 0.815, 0.13, PARTY[2]); can(0.78, 0, 0.2, PARTY[3]); can(0.88, 0, 0.02, PARTY[4]);
  p.push(batten([0.5, 0.9, 0.02], [0.58, 1.18, -0.05], 0.011, 0.011, { col: WOOD.light }), batten([0.34, 0.9, 0.13], [0.24, 1.14, 0.15], 0.011, 0.011, { col: '#c0492f' }), { name: 'hank', mesh: rope(Array.from({ length: 40 }, (_, i): V3 => { const a = i * 0.5; return [-0.8 + Math.cos(a) * 0.17, 0.05 + (i % 13) * 0.007, 0.12 + Math.sin(a) * 0.17]; }), 5, (_t, a) => [Math.cos(a) * 0.017, Math.sin(a) * 0.017]), mat: 'leather', col: '#a88c5c', loose: true });
  return p;
} });
