// Кристалл, который выстреливает Осколок: летит остриём к +Z, сбоку два приросших поменьше.
import { define, type V3 } from '../../kit/index.ts';
import { gem, tipped } from './rocks.ts';

const SPIKES: readonly (readonly [V3, V3, number, number])[] = [[[0, 0, -0.45], [0, 0, 1], 1, 0.15], [[0.07, 0.05, -0.4], [0.3, 0.16, 1], 0.55, 0.09], [[-0.07, -0.04, -0.4], [-0.32, 0.1, 1], 0.46, 0.08]];
export default define({
  kind: 'prop', size: [0.45, 0.35, 1.1], slack: 0.5,
  parts: () => SPIKES.map(([p, d, l, w]) => ({ name: 'кристалл', n: gem(p, d, l, w), mat: 'gem', shine: 0.05, col: tipped(p, d, l), h: 0.0205, tris: 70, wear: 0.02, cull: 0.02 })),
});
