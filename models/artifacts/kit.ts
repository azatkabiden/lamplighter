// Artifact parts. The item is held by its handle in the left hand: Y axis, palm at zero, radius shared with weapon grips. +Y is at the thumb, the item's body usually at the little finger, like a vial.
import { GRIP_R } from '../../src/view/hero/rig.ts';
import { K } from '../hero/palette.ts';
import { at, cone, define, node, prism, smax, TAU, U, type Part, type Sdf, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';

export { GRIP_R, K };
export const gold = { mat: 'metal', col: K.gold, wear: 0.012 } as const, brass = { mat: 'metal', col: K.brass, wear: 0.012 } as const, iron = { mat: 'steel', col: '#77809a', wear: 0.014 } as const, wood = { mat: 'wood', col: '#8a5a34' } as const;
/** Handle from a to b: wood or metal sized to the fist. */
export const handle = (a: number, b: number, o: Partial<Part> = wood, r = GRIP_R): Part => ({ name: 'grip', n: cone([0, a, 0], [0, b, 0], r, r), h: 0.0115, tris: 150, ...o });
/** Core under the wrapping is thinner than the fist: otherwise the two surfaces fight. */
export const THIN = GRIP_R - 0.007;
/** Rope or leather wrapping over the THIN core, fist-sized. */
export const wound = (a: number, b: number, col: string = K.leaL): Part => ({
  name: 'binding', n: at(node((x, y, z) => { const f = (((y / 0.036 + Math.atan2(x, z) / TAU) % 1) + 1) % 1; return smax(Math.hypot(x, z) - (GRIP_R - 0.005) - 0.005 * Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2)), Math.abs(y) - (b - a) / 2, 0.006) * 0.8; }, [0, 0, 0], (b - a) / 2 + 0.04), [0, (a + b) / 2, 0]),
  mat: 'leather', col, h: 0.0095, tris: 260,
});
/** Rim: a solid disc, its middle hidden in the item. Half the cost of a ring and does not tear. */
const hoop = (y: number, r: number, t: number): Sdf => at(prism(t * 2.2, r + t, r + t, 20, 0.007), [0, y - t * 1.1, 0]);
export const bands = (list: readonly (readonly [number, number])[], o: Partial<Part> = gold, t = 0.012): Part => ({ name: 'rims', n: U(0, list.map(([y, r]) => hoop(y, r, t))), h: 0.011, tris: list.reduce((a, [, r]) => a + Math.round(80 + r * 700), 0), ...o });
export const band = (y: number, r: number, o: Partial<Part> = gold, t = 0.012): Part => bands([[y, r]], o, t);
/** A flat item (mirror, drum, feather) is modeled facing Z, and turned face forward in the fist. */
export const faced = (p: readonly Part[]): Part[] => p.map((q) => ({ ...q, n: at(q.n!, [0, 0, 0], [0, Math.PI / 2, 0]) }));
/** Passport of the held item. */
export const held = (size: V3, parts: () => (Part | Part[])[], tris = 2400): Defined => define({ kind: 'weapon', size, tris, bones: [{ name: 'root', parent: -1, at: [0, 0, 0] }], points: { grip: [0, 0, 0] }, parts: () => parts().map((p) => (Array.isArray(p) ? p : [p])) });
