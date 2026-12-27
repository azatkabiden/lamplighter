// Pumpkineer's pumpkin in flight, also the small shards.
import { at, define } from '../../kit/index.ts';
import { gourd } from './gourd.ts';

export default define({ kind: 'prop', size: [0.3, 0.32, 0.3], slack: 0.3, tris: 1900, parts: () => gourd(0.13).map((p) => ({ ...p, n: at(p.n!, [0, 0, 0], [Math.PI, 0, 0]) })) });
