// Path past the footbridge: to the greenhouse. Spot [8, 9].
import { define, rng, type Part } from '../kit/index.ts';
import { Bunch } from '../common/lib.ts';
import { paving } from './kit.ts';
import { pave } from './paths.model.ts';
export default define({ kind: 'house', size: [1.8, 0.1, 3], slack: 1.4, tris: 3000, options: { ground: -0.3 }, parts(): Part[] { const b = new Bunch(); pave(b, [[8.2, 10.3], [8.6, 8.8], [7.8, 7.2]], [8, 9], rng(27)); return [paving(b)]; } });
