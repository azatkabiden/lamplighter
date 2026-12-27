// Hut on tall stilts: gray reeds, brown door.
import { twin } from '../common/twin.ts';
import { hutOn } from './built.ts';
export default twin(hutOn(1), { reeds: [0.72, 0.68, 1.05], ridge: ['#6c6880'], door: ['#8a4a40'] });
