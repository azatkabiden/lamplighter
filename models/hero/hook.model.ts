// Bracket on the left side of the belt: the lantern hangs on it when both hands are busy. Zero at the suspension point, axes like the pelvis at rest.
// Two plaques on the belt, from them a crane arm and a brace in a triangle: the arm holds the lantern out to the side of the leg and above the ground. The plaques sit outside the belt, so any armor fits under them.
// The crane arm runs low ahead of the forearm, and the fork stands outside the bail: otherwise the hand holding the lantern beside it would pass through metal.
// A fork with two tines: the bail rests on them at the sides of the fist, so the hand hangs and takes the lantern without touching metal.
import { HOOK, HOOK_DIR } from '../../src/view/hero/lamp.ts';
import { at, ball, curve, define, fell, tube, U, V, type V3 } from '../kit/index.ts';
import { K } from './palette.ts';

const local = (p: V3): V3 => V.sub(p, [HOOK[0], HOOK[1], HOOK[2]]), D: V3 = [HOOK_DIR[0], 0, HOOK_DIR[2]], OUT: V3 = [-D[2] * -1, 0, -D[0]];
/** Point at the handle: along it, by height, outward. */
const side = (k: number, y: number, o: number): V3 => [D[0] * k + OUT[0] * o, y, D[2] * k + OUT[2] * o];
/** Plaques on the belt, the front one holds the crane arm, the side one the brace; fork neck in front of the bail. */
const ROOT = local([0.185, 0.75, 0.165]), FOOT = local([0.25, 0.75, 0.06]), NECK = side(0.2, -0.13, 0.075);
const stem = curve([ROOT, local([0.25, 0.742, 0.27]), local([0.37, 0.745, 0.395]), local([0.53, 0.79, 0.445]), NECK], 16), JOIN = stem[Math.round(stem.length * 0.38)];
const brace = curve([FOOT, V.add(FOOT, [0.035, -0.01, 0.07]), V.add(JOIN, [0, -0.012, -0.07]), JOIN], 10);
/** Tines: from the neck outside the bail, under the handle at its ends and up on the inner side. */
const arms = [curve([NECK, side(0.16, -0.085, 0.05), side(0.141, -0.036, 0.002), side(0.141, -0.012, -0.03)], 12), curve([NECK, side(0.07, -0.13, 0.068), side(-0.07, -0.12, 0.062), side(-0.135, -0.075, 0.035), side(-0.141, -0.036, 0.002), side(-0.141, -0.012, -0.03)], 18)];
export default define({
  kind: 'prop', tris: 1400, size: [0.54, 0.29, 0.43], bones: [{ name: 'root', parent: -1, at: [0, 0, 0] }],
  parts: () => [[
    { name: 'sweep pole', n: U(0.012, tube(stem, stem.map((_, i) => 0.0215 - i * 0.0003)), tube(brace, brace.map(() => 0.0135)), at(ball(0.026), NECK), at(ball(0.027), JOIN)), mat: 'metal', col: K.brass, h: 0.0085, tris: 540, wear: 0.012, asym: true },
    { name: 'fork', n: U(0.014, ...arms.map((a) => tube(a, a.map((_, i) => 0.0145 - i * 0.0003))), ...arms.map((a) => at(ball(0.0165), a[a.length - 1]))), mat: 'metal', col: K.brass, h: 0.0076, tris: 520, wear: 0.012, asym: true },
    { name: 'badges', n: U(0.004, at(fell(0.045, 0.045, 0.022, 14, 0.01, 2, 0.1, true), V.add(ROOT, [0.003, 0, 0.005]), [0, 0.7, 0]), at(fell(0.034, 0.034, 0.02, 14, 0.008, 2, 0.1, true), V.add(FOOT, [0.004, 0, 0]), [0, 1.4, 0])), mat: 'metal', col: K.gold, h: 0.009, tris: 260, wear: 0.014, asym: true },
  ]],
});
