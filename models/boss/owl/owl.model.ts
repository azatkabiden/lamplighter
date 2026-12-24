import { define } from '../../kit/index.ts';
import { far } from '../../mobs/common/beast.ts';
import { BONES, owl } from './bird.ts';

export default define({ kind: 'boss', size: [9.6, 4.1, 3.4], slack: 0.8, tris: 21000, bones: BONES, reach: 5.6, points: { beak: [0, 2.7, 1.2], chest: [0, 1.6, 1.1] }, options: { ground: 0, ao: 1.4 }, lods: 2, parts: (lod) => (lod ? far(owl(1), 0.4, ['глотка', 'подклювье', 'лёд крыла']) : owl()) });
