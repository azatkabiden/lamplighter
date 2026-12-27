// Hut on tall stilts, mirrored: mossy reeds, ochre door.
import { twin } from '../common/twin.ts';
import { hutOn } from './built.ts';
export default twin(hutOn(1.05), { reeds: [0.55, 0.95, 0.62], ridge: ['#5d7448'], door: ['#b07a3c'], 'mirror frame': ['#8c9aa0'] }, true);
