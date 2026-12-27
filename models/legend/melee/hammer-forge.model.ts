// Furnace: a stove for a head. A stone vault with fire behind a grate, anvils on the sides, a pipe with embers on top.
import { at, box, fell, node, prism, sub, tube, U } from '../../kit/index.ts';
import { iron, weapon } from '../../melee/parts.ts';
import { gold, HAFT, lit, mass } from './deck.ts';

const Y = 0.7, FIRE = '#ff5a1c';
const mouth = node((x, y, z) => Math.max(Math.abs(z) - 0.3, Math.max(Math.abs(x) - 0.092, -(y - Y + 0.105), y - Y > 0.01 ? Math.hypot(x, y - Y - 0.01) - 0.092 : -1)), [0, Y, 0], 0.4);
export default weapon([0.74, 1.27, 0.38], Y, () => [
  HAFT.hammer({ wood: '#4a3226', leather: '#7a2f2a' }),
  { name: 'neck', n: U(0.02, at(prism(0.12, 0.05, 0.09, 8, 0.012, { ph: 0.3927 }), [0, Y - 0.28, 0]), at(fell(0.055, 0.03, 0.055, 14, 0.01, 2), [0, Y - 0.29, 0])), ...iron, h: 0.0105, tris: 200 },
  mass('vault', sub(0.008, at(box(0.17, 0.17, 0.16, 0.04), [0, Y, 0]), mouth), '#8d7f86', 620, { mat: 'stone', moss: 0 }),
  mass('arch', sub(0.006, node((x, y, z) => Math.max(Math.abs(Math.abs(z) - 0.158) - 0.02, Math.max(Math.abs(x) - 0.128, -(y - Y + 0.13), y - Y > 0.01 ? Math.hypot(x, y - Y - 0.01) - 0.128 : -1)), [0, Y, 0], 0.26), mouth), '#c9a77c', 520, { mat: 'stone', moss: 0 }),
  lit(at(box(0.115, 0.125, 0.115, 0.02), [0, Y - 0.005, 0]), FIRE, 120, 0.29),
  { name: 'grate', n: U(0.004, [-0.042, 0, 0.042].flatMap((x) => [1, -1].map((s) => tube([[x, Y - 0.115, s * 0.15], [x, Y + 0.105, s * 0.15]], 0.011)))), ...iron, col: '#4b5166', h: 0.0085, tris: 260 },
  { ...mass('anvils', U(0.014, ...[1, -1].flatMap((s) => [at(box(0.05, 0.15, 0.135, 0.02), [s * 0.2, Y, 0]), at(box(0.058, 0.2, 0.178, 0.034), [s * 0.285, Y, 0]), at(box(0.012, 0.15, 0.13, 0.01), [s * 0.35, Y, 0])])), '#5f6880', 900) },
  { name: 'hoops', n: U(0.004, [1, -1].map((s) => at(box(0.016, 0.186, 0.172, 0.03), [s * 0.178, Y, 0]))), ...gold, h: 0.0105, tris: 420 },
  mass('pipe', sub(0.004, U(0.01, at(prism(0.13, 0.085, 0.056, 4, 0.012, { ph: Math.PI / 4 }), [0, Y + 0.15, 0]), at(box(0.062, 0.02, 0.062, 0.01), [0, Y + 0.285, 0])), at(box(0.036, 0.05, 0.036, 0.006), [0, Y + 0.32, 0])), '#8d7f86', 300, { mat: 'stone', moss: 0 }),
  lit(at(fell(0.036, 0.03, 0.036, 14, 0.006, 3), [0, Y + 0.292, 0]), FIRE, 90, 0.34),
], { grip2: [0, 0.3, 0] });
