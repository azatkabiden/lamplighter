// Dagger: a short working knife with a wide belly, a staple guard. A second one just like it in the left hand.
import { iron, brass, bar, collar, pommel, plate, rivet, shaft, slab, weapon } from './parts.ts';
import { U } from '../kit/index.ts';

/** Blade belly and the bevel to the point at the spine. */
const edge = (y: number): number => 0.046 + 0.022 * Math.sin(((y - 0.15) / 0.24) * 1.9), tip = (x: number, y: number): number => (y - 0.55) * 0.5 + (x + 0.05) * 0.86;
export default weapon([0.16, 0.77, 0.12], 0.4, () => [
  shaft(-0.15, 0.16, -0.14, 0.12), pommel(-0.165, brass, 0.05), collar(0.12),
  { name: 'blade', n: plate((x, y) => Math.max(x - edge(y), -x - 0.05, 0.15 - y, tip(x, y)) * 0.92, [0, 0.35, 0], 0.27, 0.019, 0.034), ...iron, col: '#98a2b2', h: 0.0085, tris: 520, wear: 0.024 },
  { name: 'spine', n: slab((x, y) => Math.max(-x - 0.057, x + 0.024, 0.17 - y, y - 0.42), [-0.045, 0.28, 0], 0.15, 0.0235, 0.006), ...iron, col: '#5d6577', h: 0.0085, tris: 150 },
  { name: 'guard', n: U(0.01, bar(0.078, 0.016, 0.03, [0, 0.155, 0], 0.01), bar(0.05, 0.026, 0.04, [0, 0.158, 0], 0.012)), ...iron, col: '#626a7c', h: 0.0085, tris: 240 },
  rivet([[-0.043, 0.24, 0.022], [-0.043, 0.32, 0.022], [-0.043, 0.24, -0.022], [-0.043, 0.32, -0.022]], 0.011),
]);
