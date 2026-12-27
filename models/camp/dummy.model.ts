// Training dummy: a straw figure with a bucket helmet, a target and a plank shield. Sways: pivot at the ground.
import { at, box, define, rng, rope, type Part, type V3 } from '../kit/index.ts';
import { batten, board, lashing, lathe, WOOD } from '../common/lib.ts';
import { Q, X } from './kit.ts';
/** Bunch of straw: a ribbed body around an axis, radius along the length. */
const straw = (name: string, [a, b]: readonly V3[], r: (t: number) => number, col: string, flat: number): Part => ({ name, mesh: rope(Array.from({ length: 15 }, (_, i): V3 => a.map((v, k) => v + ((b[k] - v) * i) / 14)), 36, (t, w) => { const q = r(t) * (1 + 0.07 * Math.sin(w * 12 + t * 4)); return [Math.cos(w) * q, Math.sin(w) * q * flat]; }, { up: [0, 0, 1] }), mat: 'hair', col, loose: true });
export default define({ kind: 'prop', size: [1.4, 1.95, 0.7], slack: 0.4, tris: 7200, options: { ground: 0 }, parts(): Part[] {
  const R = rng(6), S = '#d8ae58', p: Part[] = [batten([0, -0.1, 0], [0, 1.75, 0], 0.055, 0.055, { col: WOOD.mid }), batten([-0.68, 1.22, 0], [0.68, 1.25, 0], 0.045, 0.045, { z: [0, 0, 1], col: WOOD.mid }), batten([-0.45, 0.02, 0], [0.45, 0.02, 0], 0.05, 0.06, { z: [0, 0, 1], col: WOOD.old }), batten([0, 0.025, -0.4], [0, 0.025, 0.4], 0.05, 0.06, { col: WOOD.old })];
  p.push(straw('body', [[0, 0.56, 0], [0, 1.4, 0]], (t) => 0.06 + 0.2 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.86)) ** 0.6, S, 0.76), straw('head', [[0, 1.33, 0], [0, 1.72, 0]], (t) => 0.02 + 0.16 * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.92)) ** 0.6, '#c9ad78', 0.92));
  for (const s of [-1, 1]) p.push(straw('bunch', [[s * 0.18, 1.23, 0], [s * 0.76, 1.24, 0]], (t) => (t < 0.62 ? 0.09 - 0.03 * t : 0.071 + (t - 0.62) * 0.16) * (t > 0.99 ? 0.3 : 1), S, 1), { ...lashing(0.075, 0.075, X([s * 0.55, 1.24, 0], [0, 0, Q]), 2), loose: true });
  p.push(straw('skirt', [[0, 0.38, 0], [0, 0.72, 0]], (t) => (t < 0.03 ? 0.05 : 0.29 - 0.13 * t), '#c59a48', 0.9), { ...lashing(0.19, 0.16, X([0, 0.68, 0]), 3, { tris: 420 }), loose: true });
  for (const [k, r] of [0.2, 0.15, 0.1, 0.05].entries()) p.push({ name: 'target', mesh: lathe([[r, k ? 0 : -0.02, 0.8, 0.4], [r, 0.015 + k * 0.004, 1, 0.6], [0.001, 0.018 + k * 0.004, 1]], 18, X([0, 1.0, 0.205], [Q, 0, 0])), mat: 'wood', col: k % 2 ? '#d0402c' : '#f0e4cc', loose: true });
  p.push({ name: 'bucket', mesh: lathe([[0.215, 0, 0.6, 0.8], [0.21, 0.03, 1, 0.8], [0.175, 0.26, 1, 0.5], [0.17, 0.27, 1, 0.8], [0.001, 0.27, 1]], 13, X([0.01, 1.58, 0], [0.06, 0, 0.13])), mat: 'metal', col: '#7f8796', loose: true });
  for (const s of [-1, 1]) for (const r of [-0.6, 0.6]) p.push(board(0.038, 0.01, 0.006, X([s * 0.062, 1.515, 0.158], [0, s * 0.35, r + s * 0.15]), { name: 'eye', mat: 'plain', col: '#3a2418' }));
  p.push({ name: 'mouth', n: at(box(0.05, 0.007, 0.006, 0.003), [0, 1.435, 0.146]), mat: 'plain', col: '#3a2418', h: 0.008, tris: 30, loose: true }, board(0.17, 0.2, 0.025, X([0.62, 1.12, 0.12], [0, 0.1, 0.12]), { name: 'shield', col: '#5f7a9a', b: 0.03 }), board(0.05, 0.05, 0.02, X([0.62, 1.12, 0.155], [0, 0.1, 0.9]), { name: 'boss', mat: 'metal', col: '#dba23d' }));
  for (let i = 0; i < 3; i++) p.push(batten([0.05 + i * 0.06, 1.12 - i * 0.1, 0.2], [0.12 + i * 0.09, 1.2 - i * 0.12, 0.62], 0.0085, 0.0085, { col: WOOD.light, R }), board(0.028, 0.045, 0.003, X([0.118 + i * 0.088, 1.195 - i * 0.12, 0.59], [Q, 0, 0]), { name: 'feather', mat: 'cloth', col: ['#e0523c', '#f4ecd6', '#3fa7a0'][i], tuck: true }));
  return p;
} });
