// Woodcutter's axe: one broad bearded blade, hammer poll, a wedge in the eye.
import { at, fell, node, smax, U } from '../kit/index.ts';
import { bar, brass, collar, iron, plate, pommel, rivet, shaft, weapon } from './parts.ts';

const Y = 0.62, circ = (x: number, y: number, a: number, b: number, r: number): number => Math.hypot(x - a, y - b) - r;
/** Axe cheek: blade arc, hollowed top and bottom. */
const cheek = (x: number, y: number): number => Math.max(circ(x, y, 0.07, Y - 0.015, 0.275), -circ(x, y, 0.09, Y + 0.275, 0.205), -circ(x, y, 0.075, Y - 0.29, 0.2), -x + 0.01);
export default weapon([0.48, 1.07, 0.14], Y, () => [
  shaft(-0.21, 0.75, -0.19, 0.19), pommel(-0.225, brass, 0.05), collar(0.19),
  { name: 'edge blade', n: plate(cheek, [0.17, Y, 0], 0.3, 0.03, 0.095, 0.006), ...iron, col: '#939dae', h: 0.0105, tris: 760, wear: 0.034 },
  { name: 'axe eye', n: U(0.012, bar(0.062, 0.088, 0.058, [0, Y, 0], 0.018), bar(0.036, 0.05, 0.042, [-0.085, Y, 0], 0.012), at(fell(0.03, 0.062, 0.054, 16, 0.01, 5), [-0.115, Y, 0])), ...iron, col: '#626a7c', h: 0.0105, tris: 420, wear: 0.024 },
  { name: 'wedge', n: node((x, y, z) => smax(smax(Math.abs(x) - 0.03, Math.abs(z) - 0.012, 0.004), Math.abs(y - 0.75) - 0.022, 0.004), [0, 0.75, 0], 0.05), ...iron, col: '#4d5264', h: 0.008, tris: 60 },
  rivet([[0.02, Y + 0.045, 0.058], [0.02, Y - 0.045, 0.058], [0.02, Y + 0.045, -0.058], [0.02, Y - 0.045, -0.058]], 0.014),
]);
