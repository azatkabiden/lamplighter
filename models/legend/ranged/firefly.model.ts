// Firefly in flight and on the ground: lies on its belly, wings spread, head forward along +Z.
import { at, define } from '../../kit/index.ts';
import { bug } from './bug.ts';

export default define({ kind: 'prop', size: [0.42, 0.18, 0.34], slack: 0.3, tris: 2000, parts: () => bug(0.75).map((p) => ({ ...p, n: at(p.n!, [0, 0, 0], [-Math.PI / 2, 0, 0]) })) });
