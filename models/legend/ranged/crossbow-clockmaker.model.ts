// Clockmaker: an alarm clock on top, dial to the sky, two bells and a little hammer, gears on the limbs.
import { at, ball, box, fell, prism, tube, U } from '../../kit/index.ts';
import { dark } from '../../melee/parts.ts';
import { brass, gold, lit, mass, star } from '../melee/deck.ts';
import { arm, cord, crossbow, plan, top } from './deck.ts';

const Y = 0.445, R = 0.11, mark = (i: number, r: number): [number, number] => { const a = (i / 12) * Math.PI * 2; return [Y + Math.cos(a) * r, Math.sin(a) * r]; };
const gear = (s: number) => top(plan((x, z) => Math.max(star(0, 0, 9, 0.07, 0.047)(x, z), Math.hypot(x, z) - 0.06, 0.018 - Math.hypot(x, z)), [0, 0, 0], 0.08, 0.017), [0.02, 0.545, s * 0.25]);
export default crossbow([0.26, 0.97, 0.64], { wood: '#553426', leather: '#2f5a55', trim: brass }, () => [
  { name: 'arc', n: arm([[0, 0.6], [0.12, 0.615], [0.2, 0.585], [0.25, 0.55]], [0.036, 0.026], [0.024, 0.017]), ...dark, h: 0.0095, tris: 460 }, cord(0.25, 0.55, '#ffe3b0'),
  { name: 'gears', n: U(0, gear(1), gear(-1)), ...gold, h: 0.0085, tris: 760 },
  mass('housing', U(0.01, top(prism(0.09, R, R, 24, 0.012), [0.042, Y, 0]), at(box(0.02, 0.05, 0.05, 0.01), [0.045, Y, 0])), '#c8843a', 460, { mat: 'metal' }),
  { name: 'small rim', n: top(plan((x, z) => Math.abs(Math.hypot(x, z) - R + 0.008) - 0.013, [0, 0, 0], R + 0.01, 0.012), [0.134, Y, 0]), ...gold, h: 0.0085, tris: 420 },
  mass('dial', top(prism(0.02, R - 0.016, R - 0.016, 24, 0.003), [0.117, Y, 0]), '#f3e7c8', 160, { mat: 'plain', shine: 0.08, wear: 0.006 }),
  // Every third burst is free: three marks light up
  lit(U(0, ...[0, 4, 8].map((i) => { const [y, z] = mark(i, 0.07); return at(ball(0.0165), [0.138, y, z]); })), '#ff9a2c', 180, 0.5),
  { name: 'clock hands', n: U(0.003, tube([[0.145, Y, 0], [0.145, Y + 0.068, 0.018]], [0.009, 0.006], 0.003), tube([[0.145, Y, 0], [0.145, Y - 0.018, -0.05]], [0.0095, 0.007], 0.003), at(ball(0.014), [0.144, Y, 0])), mat: 'plain', col: '#3a2a3c', h: 0.0065, tris: 220 },
  { name: 'chimes', n: U(0, ...[1, -1].map((s) => at(fell(0.052, 0.042, 0.052, 16, 0.006, 4), [0.1, Y + 0.128, s * 0.064], [s * 0.5, 0, 0]))), ...gold, h: 0.009, tris: 420 },
  { name: 'little hammer', n: U(0.004, tube([[0.09, Y + 0.1, 0], [0.1, Y + 0.155, 0]], 0.0085, 0.003), at(ball(0.02), [0.102, Y + 0.165, 0])), ...dark, h: 0.0075, tris: 130 },
]);
