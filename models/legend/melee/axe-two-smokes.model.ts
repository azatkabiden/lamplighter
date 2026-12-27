// Two Smokes: a double axe with a pair of stove pipes. Blades face apart, the right one higher than the left, like a strike and its echo.
import { at, prism, sub, tube, U } from '../../kit/index.ts';
import { bar, collar, dark, plate, ring, weapon } from '../../melee/parts.ts';
import { disc, HAFT, lit, mass } from './deck.ts';

const Y = 0.6, HOT = '#ff6a3a', COPPER = { mat: 'metal', col: '#b5673c', wear: 0.016 } as const;
const moon = (s: number, up: number, r: number) => (x: number, y: number): number => Math.max(disc(s * 0.07, Y + up, r)(x, y), -disc(-s * 0.08, Y + up + 0.21, 0.2)(x, y), -disc(-s * 0.08, Y + up - 0.21, 0.2)(x, y), 0.02 - s * x);
const PIPE = 0.045;
export default weapon([0.65, 1.27, 0.15], Y, () => [
  HAFT.axe({ wood: '#40343c', leather: '#6a3a4c' }, COPPER), collar(0.42, COPPER),
  mass('right edge', plate(moon(1, 0.045, 0.27), [0.18, Y, 0], 0.34, 0.027, 0.07, 0.006), '#6f6a86', 760, { asym: true }),
  mass('left edge', plate(moon(-1, -0.045, 0.23), [-0.16, Y, 0], 0.3, 0.027, 0.065, 0.006), '#8f8aa2', 620, { asym: true }),
  { ...lit(U(0, plate((x, y) => moon(1, 0.045, 0.27)(x, y) + 0.066, [0.18, Y, 0], 0.34, 0.031, 0.01), plate((x, y) => moon(-1, -0.045, 0.23)(x, y) + 0.06, [-0.16, Y, 0], 0.3, 0.031, 0.01)), HOT, 420, 0.2), asym: true },
  { name: 'axe eye', n: U(0.012, bar(0.085, 0.12, 0.062, [0, Y, 0], 0.024)), ...dark, col: '#4b4660', h: 0.0105, tris: 240 },
  mass('pipes', U(0.006, ...[1, -1].flatMap((s) => [at(sub(0.003, prism(0.2, 0.034, 0.034, 10, 0.006), at(prism(0.1, 0.022, 0.022, 10, 0.003), [0, 0.13, 0])), [s * PIPE, Y + 0.1 + s * 0.035, 0]), at(sub(0.003, prism(0.035, 0.044, 0.044, 10, 0.006), at(prism(0.1, 0.022, 0.022, 10, 0.003), [0, -0.02, 0])), [s * PIPE, Y + 0.29 + s * 0.035, 0])])), '#b5673c', 800, { h: 0.0075, mat: 'metal', asym: true, wear: 0.016 }),
  { ...lit(U(0, ...[1, -1].map((s) => at(prism(0.05, 0.024, 0.024, 10, 0.004), [s * PIPE, Y + 0.255 + s * 0.035, 0]))), HOT, 120, 0.41), asym: true },
  { name: 'staple', n: U(0.006, tube([[-0.085, Y + 0.19, 0.03], [0.085, Y + 0.19, 0.03]], 0.012), tube([[-0.085, Y + 0.19, -0.03], [0.085, Y + 0.19, -0.03]], 0.012)), ...dark, h: 0.0085, tris: 160 },
  lit(U(0, ...[1, -1].map((s) => at(ring(-0.01, 0.01, 0.034, 0.004, 4), [0, Y, s * 0.06], [Math.PI / 2, 0, 0]))), HOT, 80, 0.34),
]);
