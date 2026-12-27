// Loose earth: something is buried here. A mound, two stones and a splinter.
import { at, define, fell, M, rng, U, type Part } from '../kit/index.ts';
import { wood } from './lib.ts';
import { rubble } from './stones.ts';

export default define({ kind: 'prop', size: [1.1, 0.5, 1], slack: 0.2, tris: 900, options: { ground: 0 }, parts: (): Part[] => {
  const R = rng(97), n = U(0.05, at(fell(0.46, 0.2, 0.4, 24, 0.05, 5, 0.5), [0, 0, 0]), ...[0, 1, 2, 3, 4].map((i) => at(fell(0.16, 0.11, 0.15, 12, 0.03, i + 11, 0.6), [Math.cos(i * 1.3) * 0.36, 0.02, Math.sin(i * 1.3) * 0.32])));
  return [{ name: 'ground', n, mat: 'stone', moss: 0, col: (_x, y) => (y > 0.13 ? [0.2, 0.11, 0.065] : [0.12, 0.066, 0.045]), h: 0.028, tris: 360, wear: 0.03 }, ...rubble(31, 5, [-0.5, 0.5], [0.3, 0.45], [0.03, 0.06]), wood(fell(0.02, 0.17, 0.014, 9, 0.006, 3), M.euler([0.12, 0.2, 0.05], [0.4, 0.5, R.r(0.4, 0.7)]), { name: 'chip', col: '#b98a58', tris: 40 })];
} });
