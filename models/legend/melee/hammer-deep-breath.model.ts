// Heavy Sigh: a bellows hammer. A leather accordion between two heavy end plates, the drawn air glows in the folds.
import { at, fell, node, prism, smax, TAU, torus, U, type Sdf } from '../../kit/index.ts';
import { iron, weapon } from '../../melee/parts.ts';
import { gold, HAFT, lit, mass } from './deck.ts';

const Y = 0.7, SIDE = [0, 0, -TAU / 4] as const;
/** Faceted drum along X. */
const drum = (x: number, L: number, r0: number, r1: number, k = 0.012): Sdf => at(prism(L, r0, r1, 10, k), [x, Y, 0], SIDE);
export default weapon([0.72, 1.18, 0.46], Y, () => [
  HAFT.hammer({ wood: '#6a4632', leather: '#2f5a66' }),
  { name: 'neck', n: U(0.02, at(prism(0.13, 0.05, 0.075, 8, 0.012, { ph: 0.3927 }), [0, Y - 0.27, 0]), at(torus(0.054, 0.014), [0, Y - 0.27, 0])), ...gold, h: 0.0105, tris: 220 },
  { name: 'bellows', n: node((x, y, z) => smax((Math.hypot(y - Y, z) - 0.166 - 0.036 * Math.cos((x / 0.09) * TAU)) * 0.42, Math.abs(x) - 0.228, 0.004), [0, Y, 0], 0.32), mat: 'leather', cull: false, col: '#a63f2c', h: 0.009, tris: 1900, wear: 0.014 },
  { ...lit(node((x, y, z) => Math.max(Math.hypot(y - Y, z) - 0.15, Math.abs(x) - 0.215), [0, Y, 0], 0.28), '#5fa8ff', 300, 0.24), cull: false },
  mass('endcaps', U(0.012, ...[1, -1].flatMap((s) => [drum(s > 0 ? 0.22 : -0.27, 0.05, 0.205, 0.205), drum(s > 0 ? 0.262 : -0.335, 0.073, 0.175, 0.175, 0.02)])), '#6d7690', 900),
  { name: 'hoops', n: U(0.003, [1, -1].map((s) => at(torus(0.206, 0.013, 0.013, 0.005), [s * 0.245, Y, 0], [0, 0, TAU / 4]))), ...gold, h: 0.0095, tris: 560 },
  // valves on the ends: it breathes through them
  lit(U(0, [1, -1].map((s) => at(fell(0.02, 0.07, 0.07, 18, 0.006, 3), [s * 0.336, Y, 0]))), '#a9d4ff', 180, 0.22),
  { name: 'battens', n: U(0, [1, -1].map((s) => at(torus(0.078, 0.014, 0.012, 0.005), [s * 0.338, Y, 0], [0, 0, TAU / 4]))), ...iron, col: '#4b5166', h: 0.0085, tris: 380 },
], { grip2: [0, 0.3, 0] });
