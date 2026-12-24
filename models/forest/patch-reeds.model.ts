// Камыш.
import { patch } from './patches.ts';
import { reed } from './plants.ts';
export default patch(9, [2.4, 1.25, 2.4], 3000, [[reed(0), 6, 0, 1, 1], [reed(1), 6, 0.2, 1.1, 0.95]]);
