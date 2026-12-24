import { define } from '../../kit/index.ts';
import { far } from '../../mobs/common/beast.ts';
import { arms, body, BONES, crown, face, legs } from './old.ts';

const parts = () => [...body(), ...face(), ...arms(), ...legs(), ...crown()];
export default define({ kind: 'boss', size: [4.9, 4.2, 3.7], slack: 0.5, tris: 30000, bones: BONES, reach: 2.2, points: { mouth: [0, 1.44, 1.2], chest: [0, 1.4, 1] }, options: { ground: 0, ao: 1.7 }, lods: 2, parts: (lod) => (lod ? far(parts(), 0.42, ['пятнышки']) : parts()) });
