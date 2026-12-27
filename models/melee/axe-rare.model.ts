// Rare axe: a big crescent, a hooked beak behind, an ember burns in the gap by the shaft.
import { at, ball, fell, tube, U } from '../kit/index.ts';
import { bar, collar, dark, EMBER, ember, gold, plate, pommel, shaft, slab, weapon } from './parts.ts';

const Y = 0.62, circ = (x: number, y: number, a: number, b: number, r: number): number => Math.hypot(x - a, y - b) - r;
const moon = (x: number, y: number): number => Math.max(circ(x, y, 0.03, Y, 0.33), -circ(x, y, -0.075, Y, 0.315), 0.02 - x, Math.abs(y - Y) - 0.27);
const cheek = (x: number, y: number): number => Math.max(Math.abs(y - Y) - 0.055 - 0.16 * Math.max(0, x - 0.05), x - 0.27, 0.01 - x);
export default weapon([0.58, 1.16, 0.15], Y, () => [
  shaft(-0.21, 0.76, -0.19, 0.19, { wood: '#5b3a2a', leather: '#7a2f2a' }), pommel(-0.225, gold, 0.056), collar(0.19, gold), collar(0.44, gold),
  { name: 'edge blade', n: plate(moon, [0.2, Y, 0], 0.34, 0.03, 0.07, 0.006), ...dark, col: '#66718f', h: 0.0105, tris: 900, wear: 0.034 },
  { name: 'cheek', n: plate(cheek, [0.14, Y, 0], 0.18, 0.036, 0.02, 0.006), ...gold, h: 0.0095, tris: 320 },
  ember(U(0, [0.12, 0.18].map((x) => slab((a, b) => Math.abs(a - x) * 1.2 + Math.abs(b - Y) - 0.026, [x, Y, 0], 0.03, 0.0405, 0.003))), 110),
  { name: 'axe eye', n: U(0.012, bar(0.058, 0.1, 0.056, [0, Y, 0], 0.02), at(fell(0.05, 0.05, 0.05, 16, 0.012, 3), [0, Y + 0.13, 0]), tube([[0, Y + 0.15, 0], [0, Y + 0.23, 0]], [0.032, 0.006], 0.01)), ...gold, h: 0.0105, tris: 420 },
  { name: 'beak', n: tube([[-0.03, Y + 0.01, 0], [-0.13, Y + 0.015, 0], [-0.205, Y - 0.03, 0], [-0.235, Y - 0.09, 0]], [0.044, 0.038, 0.024, 0.006], 0.012), ...dark, col: '#66718f', h: 0.0105, tris: 240, wear: 0.026 },
  { name: 'ember', n: U(0, at(ball(0.03), [0, Y, 0.052]), at(ball(0.03), [0, Y, -0.052])), mat: 'gem', col: EMBER, shine: 0.4, h: 0.009, tris: 120 },
]);
