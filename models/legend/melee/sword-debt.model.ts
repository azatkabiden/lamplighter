// The Debt: a heavy cleaver with a saw edge. A tally on the blade: four notches and a fifth across, guard and pommel of coins.
import { at, box, fell, prism, TAU, torus, U } from '../../kit/index.ts';
import { iron, plate, slab, weapon } from '../../melee/parts.ts';
import { HAFT, lit, mass, shape } from './deck.ts';

const RED = '#ff2a3a', COIN = { mat: 'metal', col: '#c98a4a', wear: 0.014 } as const;
const body = shape([[-0.06, 0.16], [0.055, 0.16], [0.07, 0.4], [0.03, 0.44], [0.095, 0.52], [0.05, 0.57], [0.12, 0.66], [0.075, 0.71], [0.145, 0.82], [0.14, 0.93], [0.02, 1.05], [-0.075, 0.99], [-0.06, 0.6]]);
/** A stroke on both sides of the blade. */
const dash = (x: number, y: number, long: number, turn: number) => at(box(0.012, long, 0.031, 0.003), [x, y, 0], [0, 0, turn]);
export default weapon([0.3, 1.29, 0.14], 0.74, () => [
  HAFT.sword({ wood: '#3a2a2a', leather: '#3c2f3e' }, COIN),
  mass('blade', plate(body, [0.03, 0.6, 0], 0.48, 0.0225, 0.032), '#5b5a6c', 1100, { h: 0.0095, asym: true }),
  { name: 'spine', n: slab((x, y) => Math.max(Math.abs(x + 0.058 + (y > 0.6 ? (y - 0.6) * 0.04 : 0)) - 0.014, 0.19 - y, y - 0.93), [-0.06, 0.55, 0], 0.4, 0.03, 0.006), ...iron, col: '#8a8ea2', h: 0.0095, tris: 260, asym: true },
  { ...lit(U(0, ...[-0.03, 0.005, 0.04, 0.075].map((x) => dash(x, 0.8, 0.1, 0)), dash(0.022, 0.8, 0.13, 0.62)), RED, 420, 0.34), h: 0.0065, tris: 640, asym: true },
  { name: 'guard', n: U(0.01, at(box(0.13, 0.022, 0.036, 0.014), [0, 0.175, 0]), ...[1, -1].map((s) => at(fell(0.036, 0.036, 0.04, 16, 0.008, 2), [s * 0.12, 0.175, 0]))), ...iron, col: '#4b4a5c', h: 0.0095, tris: 340 },
  { name: 'coin', n: U(0.003, at(prism(0.056, 0.05, 0.05, 14, 0.006), [0, 0.32, -0.028], [TAU / 4, 0, 0]), ...[1, -1].map((s) => at(torus(0.04, 0.006), [0, 0.32, s * 0.028], [TAU / 4, 0, 0]))), ...COIN, h: 0.0075, tris: 460 },
  lit(U(0, [1, -1].map((s) => at(box(0.012, 0.012, 0.004, 0.002), [0, 0.32, s * 0.03], [0, 0, TAU / 8]))), RED, 40, 0.31),
]);
