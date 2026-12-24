// Хижина на высоких сваях, зеркальная: замшелый камыш, охристая дверь.
import { twin } from '../common/twin.ts';
import { hutOn } from './built.ts';
export default twin(hutOn(1.05), { камыш: [0.55, 0.95, 0.62], конёк: ['#5d7448'], дверь: ['#b07a3c'], рама: ['#8c9aa0'] }, true);
