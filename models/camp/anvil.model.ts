// Anvil on a stump, a water barrel and leaning blanks beside it. Horn toward −X.
import { at, box, cone, define, ell, limb, rng, U, type Part } from '../kit/index.ts';
import { barked, batten, iron, lathe, wood } from '../common/lib.ts';
import { barrelAt } from '../forest/timber.ts';
import { X } from './kit.ts';
export default define({ kind: 'prop', size: [1.6, 0.95, 1.1], slack: 0.5, tris: 3600, options: { ground: 0 }, parts(): Part[] {
  const R = rng(8);
  return [
    wood(barked(limb([0, -0.08, 0], [0, 0.42, 0], 0.34, 0.3, 11, 0.03), 0.007), X([0, 0, 0]), { name: 'stump', col: (_x, _y, _z, up) => (up > 0.86 ? [0.5, 0.3, 0.14] : [0.2, 0.105, 0.06]), tris: 620, h: 0.022 }),
    { name: 'hoop', mesh: lathe([[0.335, 0.28, 0.8, 0.6], [0.352, 0.31, 1, 0.8], [0.33, 0.34, 1, 0.6]], 16), mat: 'metal', col: '#4a4650', loose: true },
    iron(U(0.03, at(box(0.2, 0.045, 0.13, 0.02), [0, 0.46, 0]), at(box(0.11, 0.09, 0.08, 0.03), [0, 0.57, 0]), at(box(0.25, 0.075, 0.115, 0.018), [0.06, 0.71, 0]), cone([-0.16, 0.715, 0], [-0.5, 0.755, 0], 0.095, 0.02)), X([0, 0, 0]), { name: 'anvil', col: '#6a6a7c', tris: 620, h: 0.018, wear: 0.024 }),
    { name: 'forging', n: at(box(0.14, 0.014, 0.03, 0.01), [0.02, 0.8, 0.02], [0, 0.3, 0]), glow: 'fire', col: '#ff8a3a', h: 0.014, tris: 40, loose: true, noAO: true, cull: false },
    ...barrelAt(X([0.78, 0, -0.35])), { name: 'water', n: at(ell(0.19, 0.012, 0.19), [0.78, 0.715, -0.35]), mat: 'gem', col: '#4f8fa8', h: 0.02, tris: 40, loose: true },
    ...[0, 1, 2].map((i) => batten([0.5 + i * 0.09, 0, 0.05 - i * 0.05], [0.66 + i * 0.06, 1.05 + 0.1 * i, -0.22], 0.016, 0.016, { mat: 'metal', col: ['#8b8794', '#6d6e7c', '#a07a4a'][i], R, skew: 0.004 })),
  ];
} });
