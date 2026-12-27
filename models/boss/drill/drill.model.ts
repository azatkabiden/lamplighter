import { define } from '../../kit/index.ts';
import { far } from '../../mobs/common/beast.ts';
import { body, BONES, cap, gear, head, limbs } from './old.ts';

const parts = () => [...body(), ...head(), ...cap(), ...limbs(), ...gear()];
export default define({ kind: 'boss', size: [5.7, 2.5, 6], slack: 0.5, tris: 33000, bones: BONES, reach: 2.6, points: { mouth: [0, 0.8, 2.2], chest: [0, 1, 1.2] }, options: { ground: 0, ao: 1.7 }, lods: 2, parts: (lod) => (lod ? far(parts(), 0.42, ['nostrils', 'patch', 'leg claws', 'whiskers']).map((p) => (p.name === 'claws' ? { ...p, tris: 1200 } : p)) : parts()) });
