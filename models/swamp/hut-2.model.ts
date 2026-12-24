// Хижина на высоких сваях: сизый камыш, бурая дверь.
import { twin } from '../common/twin.ts';
import { hutOn } from './built.ts';
export default twin(hutOn(1), { камыш: [0.72, 0.68, 1.05], конёк: ['#6c6880'], дверь: ['#8a4a40'] });
