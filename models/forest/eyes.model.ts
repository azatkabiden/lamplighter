// Eyes in the bushes: two pairs of different height, drawn over foliage. Faces +Z.
import { at, define, ell } from '../kit/index.ts';
export default define({ kind: 'prop', size: [1.2, 0.35, 0.12], slack: 0.5, tris: 700, options: {}, parts: () => [[-0.36, 0.02, 1], [0.34, 0.2, 0.8]].flatMap(([x, y, k]) => [-1, 1].map((s) => ({ name: 'eye', loose: true, n: at(ell(0.085 * k, 0.055 * k, 0.03), [x + s * 0.13 * k, y + 0.06, 0], [0, 0, s * 0.35]), mat: 'plain' as const, col: '#ffffff', glow: 'eye' as const, h: 0.014, tris: 80, noAO: true, cull: false as const }))) });
