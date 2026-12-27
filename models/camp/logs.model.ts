// Log by the fire with a blanket and a mug: lies along Z.
import { at, box, cut, define, ell, limb, rng, type Part } from '../kit/index.ts';
import { barked, hewn, lathe, linear, wood } from '../common/lib.ts';
import { Q, X } from './kit.ts';
export default define({ kind: 'prop', size: [0.7, 0.6, 1.9], slack: 0.3, tris: 2200, options: { ground: 0 }, parts(): Part[] {
  const R = rng(4), L = X([0, 0.32, 0], [Q, 0, 0]);
  return [
    wood(cut(0.014, barked(limb([0, -0.9, 0], [0, 0.9, 0], 0.24, 0.22, 11, 0.02)), [[0, 0, -1, 0.12]]), L, { name: 'timber', col: (_x, _y, z, up) => (up > 0.86 || Math.abs(z) > 0.885 ? [0.55, 0.33, 0.15] : [0.2, 0.105, 0.058]), tris: 520, h: 0.03, wear: 0.03 }),
    ...[-0.55, 0.55].map((z) => wood(hewn(0.26, 0.1, 0.1, R), X([0, 0.07, z]), { name: 'stand', tris: 80 })),
    { name: 'blanket', n: at(box(0.225, 0.03, 0.3, 0.025), [0, 0.455, 0.32]), mat: 'cloth', col: (x, _y, z) => (Math.sin(z * 31) > 0.3 !== Math.sin(x * 31) > 0.3 ? linear('#c0492f') : linear('#e8c88a')), h: 0.028, tris: 220, tuck: true, loose: true },
    { name: 'blanket edge', n: at(box(0.02, 0.12, 0.3, 0.018), [0.225, 0.35, 0.32], [0, 0, 0.12]), mat: 'cloth', col: '#c0492f', h: 0.026, tris: 110, tuck: true, loose: true },
    { name: 'mug', mesh: lathe([[0.05, 0, 0.6, 0.5], [0.055, 0.11, 1, 0.8], [0.045, 0.11, 0.7, 0.6], [0.042, 0.09, 0.6], [0.001, 0.09, 0.9]], 9, X([0.02, 0.44, -0.35])), mat: 'metal', col: '#5f8fa8', loose: true },
    { name: 'bun', n: at(ell(0.09, 0.055, 0.07), [-0.02, 0.48, -0.6]), mat: 'horn', col: '#c98a3e', h: 0.02, tris: 70, loose: true },
  ];
} });
