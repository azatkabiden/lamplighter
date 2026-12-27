// Paths of the eastern half: to the forge and the wagon. Spot [27, 15].
import { define, rng, type Part } from '../kit/index.ts';
import { Bunch } from '../common/lib.ts';
import { paving } from './kit.ts';
import { pave } from './paths.model.ts';
export default define({ kind: 'house', size: [9, 0.1, 7], slack: 3, tris: 8000, options: { ground: -0.3 }, parts(): Part[] { const R = rng(17), b = new Bunch(); pave(b, [[22.8, 13.8], [24.4, 13.7], [27.6, 13.2], [30.6, 12.9]], [27, 15], R); pave(b, [[23.8, 17.0], [26.8, 18.3], [28.7, 18.3]], [27, 15], R); return [paving(b)]; } });
