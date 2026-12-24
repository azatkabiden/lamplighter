// Заросль папоротника.
import { patch } from './patches.ts';
import { bells, fern } from './plants.ts';
export default patch(3, [2.8, 0.55, 2.8], 5000, [[fern(0), 4, 0, 1, 1.25], [fern(1), 4, 0.5, 1.3, 1], [bells(0), 3, 0.6, 1.3, 1]]);
