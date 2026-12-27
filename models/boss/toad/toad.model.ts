import { define } from '../../kit/index.ts';
import { far } from '../../mobs/common/beast.ts';
import { body, BONES, crown, head, limbs, swamp } from './old.ts';

const parts = () => [...body(), ...head(), ...limbs(), ...crown(), ...swamp()];
export default define({ kind: 'boss', size: [5, 4.4, 4.2], slack: 0.5, tris: 33000, bones: BONES, reach: 2.6, points: { mouth: [0, 1.5, 1.7], chest: [0, 1.2, 1.2] }, options: { ground: 0, ao: 1.7 }, lods: 2, parts: (lod) => (lod ? far(parts(), 0.42, ['nostrils', 'flower', 'fishing line']) : parts()) });
