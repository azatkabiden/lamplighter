// Boulder the Stonemason tosses and hits with a sledgehammer: four fused chunks of slate. Origin in the middle: it spins. Smaller, it serves as shards.
import { define, type V3 } from '../../kit/index.ts';
import { slab } from './rocks.ts';

const LUMPS: readonly (readonly [V3, V3, V3, string])[] = [
  [[0, 0, 0], [0.56, 0.5, 0.54], [0.2, 0.3, 0.1], '#a195a6'],
  [[0.42, 0.2, 0.1], [0.36, 0.34, 0.4], [0.9, 1.1, 0.4], '#b5a5ae'],
  [[-0.34, 0.27, 0.22], [0.37, 0.31, 0.33], [2.1, 0.5, 1.3], '#857d9c'],
  [[-0.1, -0.3, -0.37], [0.4, 0.34, 0.35], [0.4, 2.2, 0.8], '#9187a3'],
];
export default define({
  kind: 'prop', size: [1.5, 1.2, 1.4], slack: 0.5,
  parts: () => LUMPS.map(([p, r, turn, col], i) => ({ name: 'stone', n: slab(p, r, turn, i * 5 + 3, 11), mat: 'stone', moss: 0, col, h: 0.034, tris: 150, wear: 0.05, bev: 0.02, cull: 0.03 })),
});
