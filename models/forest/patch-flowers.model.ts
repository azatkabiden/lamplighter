// Поляна цветов.
import { patch } from './patches.ts';
import { bells, clover, flower } from './plants.ts';
export default patch(7, [2.8, 0.4, 2.8], 5000, [[flower(0), 5, 0, 1.3, 1.1], [flower(1), 5, 0, 1.3, 1.1], [flower(2), 4, 0.2, 1.3, 1.1], [flower(3), 5, 0, 1.3, 1.1], [bells(1), 3, 0.4, 1.2, 1], [clover, 6, 0, 1.3, 1]]);
