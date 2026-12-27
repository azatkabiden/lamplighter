// Mushroom family.
import { patch } from './patches.ts';
import { fern, shroom } from './plants.ts';
import { mush } from './houses.ts';
export default patch(5, [2.4, 0.65, 2.4], 6500, [[mush(1), 1, 0, 0.1, 1.1], [mush(0), 2, 0.6, 0.9, 0.7], [shroom(3), 4, 0.4, 1.1, 1.3], [shroom(0), 3, 0.6, 1.2, 1.2], [fern(0), 2, 0.8, 1.1, 0.8]]);
