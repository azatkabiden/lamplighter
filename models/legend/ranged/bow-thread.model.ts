// The Thread: two spools on the limbs, red and teal, bow tips like big needles, and a string of common light thread.
import { at, node, prism, smax, torus, tube, U } from '../../kit/index.ts';
import { lit, mass } from '../melee/deck.ts';
import { bow } from './deck.ts';

const X = 0.075, Y = 0.31, SILVER = { mat: 'steel', col: '#cfd6e6', wear: 0.014 } as const;
/** Winding: turns along the spool, thicker in the middle. */
const wound = node((x, y, z) => { const v = y - Y, f = (((v / 0.024) % 1) + 1) % 1; return smax(Math.hypot(x - X, z) - 0.07 + 0.35 * v * v - 0.007 * Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2)), Math.abs(v) - 0.085, 0.006) * 0.75; }, [X, Y, 0], 0.12);
export default bow([0.66, 1.4, 0.48], { wood: '#d9b27c', leather: '#7d4a63', string: '#ffc2dc', trim: SILVER }, (up) => [
  mass('cheeks', U(0, ...[Y - 0.105, Y + 0.082].map((y) => at(prism(0.024, 0.09, 0.09, 16, 0.007), [X, y, 0]))), '#e4bf86', 340, { mat: 'wood' }),
  lit(wound, up ? '#ff4d6d' : '#35d6c8', 620, 0.3),
  { name: 'axle', n: U(0.004, at(prism(0.28, 0.017, 0.017, 8, 0.004), [X, Y - 0.14, 0]), at(torus(0.02, 0.008), [X, Y + 0.145, 0], [Math.PI / 2, 0, 0])), ...SILVER, h: 0.0085, tris: 200 },
  lit(tube([[X - 0.02, Y + 0.07, 0.068], [0.03, 0.46, 0.05], [-0.045, 0.545, 0.022], [-0.092, 0.565, 0]], 0.0085, 0.004), up ? '#ff7d95' : '#6df0e4', 130, 0.45),
  // Needle: eye at the limb, point forward
  { name: 'needle', n: U(0.005, at(torus(0.026, 0.0105), [-0.075, 0.6, 0], [Math.PI / 2, 0, 0]), tube([[-0.06, 0.62, 0], [0, 0.665, 0], [0.065, 0.672, 0], [0.13, 0.65, 0]], [0.017, 0.016, 0.012, 0.004], 0.004)), ...SILVER, h: 0.0075, tris: 320 },
]);
