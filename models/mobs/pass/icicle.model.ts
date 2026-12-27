// Blizzard icicle: a long faceted spike point down and three short ones at the root. Origin at the point.
import { define, type Part, type V3 } from '../../kit/index.ts';
import { ice, iced, shard } from './snow.ts';

const SPIKES: readonly (readonly [V3, V3, number, number])[] = [[[0, 1.4, 0], [0, -1, 0], 1.7, 0.24], [[0.17, 1.42, 0.06], [0.16, -1, 0.05], 0.95, 0.15], [[-0.15, 1.45, 0.1], [-0.15, -1, 0.12], 0.75, 0.14], [[0, 1.4, -0.17], [0.05, -1, -0.15], 0.85, 0.14]];
export default define({
  kind: 'prop', size: [0.6, 1.5, 0.6], slack: 0.5,
  parts: () => SPIKES.map(([p, d, l, w]): Part => ({ ...ice, name: 'ice', n: shard(p, d, l, w), col: iced(p, d, l, '#5e9fd0', '#dcf0fa'), h: 0.0265, tris: 80, wear: 0.02, cull: 0.02 })),
});
