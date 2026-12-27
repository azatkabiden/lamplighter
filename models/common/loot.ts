// What lies on the ground: item bundle, ember, spark, potion, lens, world gift. Bottom at ground, the view adds the hovering.
import { at, ball, box, define, ell, fell, limb, M, node, prism, sub, torus, tube, U, type Part, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { BRASS, GOLD, iron, lashing } from './lib.ts';

const loot = (size: V3, tris: number, parts: () => Part[]): Defined => define({ kind: 'prop', size, slack: 0.09, tris, parts: () => parts().map((p) => ({ ...p, loose: true })) });
/** Item: a leather bundle with a gold buckle, a handle shows from the neck. */
export const item = loot([0.4, 0.56, 0.36], 1300, () => [
  { name: 'knot', n: U(0.05, at(fell(0.19, 0.16, 0.17, 26, 0.045, 3, 0.4), [0, 0.15, 0]), at(limb([0, 0.24, 0], [0, 0.4, 0], 0.09, 0.075, 9, 0.02), [0, 0, 0])), mat: 'leather', col: '#a5643a', h: 0.0165, tris: 320, wear: 0.03 },
  { name: 'neck opening', n: sub(0.01, at(prism(0.09, 0.065, 0.13, 9, 0.02), [0, 0.38, 0]), at(ball(0.075), [0, 0.5, 0])), mat: 'leather', col: '#c07a48', h: 0.0145, tris: 170, wear: 0.02 },
  { ...lashing(0.06, 0.06, M.euler([0, 0.355, 0]), 2) },
  iron(node((x, y, z) => Math.hypot(Math.max(Math.abs(x), Math.abs(y)) - 0.045, z) - 0.014, [0, 0, 0], 0.09), M.euler([0, 0.17, 0.165], [-0.1, 0, 0.785]), { name: 'buckle', col: GOLD, tris: 120, h: 0.0105 }),
  { name: 'gem', n: at(fell(0.032, 0.036, 0.022, 11, 0.004, 3), [0, 0.17, 0.178]), mat: 'gem', col: '#46c8e0', h: 0.0095, tris: 50, shine: 0.3 },
]);
/** Ember: dark crust, heat in the cracks. */
export const ember = loot([0.21, 0.18, 0.2], 420, () => [
  { name: 'heat', n: at(fell(0.088, 0.078, 0.084, 16, 0.012, 5, 0.4), [0, 0.085, 0]), glow: 'fire', col: '#ff8a35', h: 0.015, tris: 90, noAO: true },
  ...([[0.06, 0.12, 0.03, 0.055], [-0.055, 0.1, 0.045, 0.052], [0.01, 0.055, -0.06, 0.058], [-0.03, 0.14, -0.035, 0.044], [0.05, 0.05, 0.055, 0.046]] as const).map(([x, y, z, r], i): Part => ({ name: 'crust', n: at(fell(r, r * 0.8, r * 0.9, 10, 0.008, i + 2, 0.5), [x, y, z]), mat: 'stone', col: '#3a2a2c', h: 0.0145, tris: 50, moss: 0, cull: false })),
]);
/** Spark: a faceted light. */
export const spark = loot([0.2, 0.36, 0.2], 260, () => [{ name: 'spark', n: at(fell(0.1, 0.18, 0.1, 9, 0.006, 2, 0.1, true), [0, 0.18, 0]), glow: 'fire', col: '#fff0b0', h: 0.0145, tris: 90, noAO: true }, iron(at(torus(0.105, 0.009, 0.009, 0), [0, 0.18, 0]), M.id(), { name: 'rim', col: GOLD, tris: 120, h: 0.0085, cull: false })]);
/** Potion: a round vial with red light. */
export const potion = loot([0.27, 0.4, 0.27], 900, () => [
  { name: 'flask', n: U(0.03, at(ell(0.125, 0.115, 0.125), [0, 0.125, 0]), limb([0, 0.18, 0], [0, 0.3, 0], 0.052, 0.042, 9, 0.008)), mat: 'gem', col: '#e0281e', shine: 0.35, h: 0.0145, tris: 240 },
  { name: 'brew', n: at(ell(0.03, 0.045, 0.012), [-0.055, 0.15, 0.1], [0.2, -0.5, 0.3]), glow: 'fire', col: '#ffd9c0', h: 0.0105, tris: 40, noAO: true, cull: false },
  iron(at(torus(0.052, 0.013, 0.013, 0), [0, 0.292, 0]), M.id(), { name: 'bottleneck', col: BRASS, tris: 100, h: 0.0095, cull: false }),
  { name: 'cork', n: limb([0, 0.29, 0], [0, 0.375, 0], 0.036, 0.046, 8, 0.01), mat: 'wood', col: '#b98a58', h: 0.0115, tris: 70 },
  { ...lashing(0.036, 0.036, M.euler([0, 0.215, 0]), 2, { tris: 110 }) },
]);
/** Beacon lens: a gold ring and blue glass. */
export const lens = loot([0.62, 0.66, 0.2], 1100, () => [
  iron(at(node((x, y, z) => Math.max(Math.abs(Math.hypot(x, y) - 0.26) - 0.038, Math.abs(z) - 0.045), [0, 0, 0], 0.32), [0, 0.32, 0]), M.id(), { name: 'setting', col: GOLD, tris: 260, h: 0.0145 }),
  { name: 'glass', n: at(ell(0.23, 0.23, 0.085), [0, 0.32, 0]), mat: 'gem', col: '#7fd8ff', shine: 0.35, h: 0.02, tris: 160, noAO: true, cull: false },
  ...[0, 1, 2, 3].map((i) => iron(box(0.03, 0.05, 0.055, 0.012), M.euler([Math.sin(i * 1.571 + 0.785) * 0.29, 0.32 + Math.cos(i * 1.571 + 0.785) * 0.29, 0], [0, 0, -i * 1.571 - 0.785]), { name: 'prong', col: BRASS, tris: 50 })),
]);
/** World gift: a crystal in the claws of a stand. */
export const relic = loot([0.32, 0.52, 0.32], 900, () => [
  { name: 'crystal', n: at(fell(0.11, 0.2, 0.11, 13, 0.006, 7, 0.2), [0, 0.31, 0]), mat: 'gem', col: '#a86cff', shine: 0.4, h: 0.016, tris: 110, noAO: true },
  iron(U(0.012, prism(0.05, 0.14, 0.1, 8, 0.012), ...[0, 1, 2, 3].map((i) => { const a = i * 1.571 + 0.4, c = Math.cos(a), s = Math.sin(a); return tube([[c * 0.08, 0.03, s * 0.08], [c * 0.155, 0.14, s * 0.155], [c * 0.09, 0.27, s * 0.09]], [0.02, 0.017, 0.006], 0.004); })), M.id(), { name: 'stand', col: GOLD, tris: 340, h: 0.0115 }),
]);
