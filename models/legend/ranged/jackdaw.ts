// Galka's Boomerang: a bird with wide-spread wings, a shiny button in its beak. Held by a wingtip.
import type { Defined } from '../../kit/define.ts';
import { at, ball, cone, ell, fell, torus, tube, U, type V3 } from '../../kit/index.ts';
import { limb } from '../../ranged/parts.ts';
import { gold, lit, mass } from '../melee/deck.ts';
import { DISC, flat } from './deck.ts';

const INK = '#2c3566', ASH = '#9aa3bd', F = -DISC;
/** Wing in plan [x, z]: straight through the fist, then an arc to the second tip. */
const wing = [[0.07, F], [0.15, F + 0.012], [0.22, F + 0.055], [0.262, F + 0.13], [0.27, F + 0.21], [0.25, F + 0.3], [0.205, F + 0.385]] as const;
const lie = (n: ReturnType<typeof limb>) => at(n, [0, 0, 0], [Math.PI / 2, 0, 0]);
/** Feather: root on the wing, tip into the arc and back. */
const feather = (x: number, z: number, a: number, l: number) => lie(limb([[x, z], [x + Math.sin(a) * l * 1.7, z + Math.cos(a) * l * 1.7]], [0.0135, 0.0105], [0.023, 0.015]));
const inner: [number, number, number, number][] = [[0.108, F + 0.02, -0.42, 0.058], [0.142, F + 0.026, -0.46, 0.076], [0.178, F + 0.04, -0.52, 0.09], [0.24, F + 0.19, -2.05, 0.09], [0.242, F + 0.235, -1.98, 0.092], [0.23, F + 0.28, -1.92, 0.082], [0.215, F + 0.32, -1.85, 0.07], [0.196, F + 0.36, -1.75, 0.055]];
const HEAD: V3 = [0.302, 0, F + 0.05];
export const jackdaw = (held: boolean): Defined => flat(held, held ? [0.13, 0.62, 0.5] : [0.62, 0.13, 0.5], [0.15, -0.04], [
  mass('wings', lie(limb(wing.map(([x, z]) => [x, z] as const), [0.017, 0.012], [0.044, 0.03])), INK, 620, { mat: 'plain', h: 0.0095, wear: 0.016, shine: 0.05 }),
  mass('plumage', U(0.012, ...inner.map((p) => feather(...p)), feather(-0.09, F, -1.35, 0.052), feather(-0.09, F, -1.75, 0.05)), '#5566a8', 1000, { mat: 'plain', h: 0.0085, shine: 0.05 }),
  // Tail: fanned into the arc, between the wings
  mass('tail', U(0.003, ...[-1.25, -1, -0.75].map((a) => feather(0.2, F + 0.115, a, 0.085))), '#3c4786', 360, { mat: 'plain', h: 0.0095, shine: 0.05 }),
  { name: 'grip', n: tube([[-0.095, 0, F], [0.09, 0, F]], 0.0285, 0.004), mat: 'leather', col: '#6b3a3a', h: 0.0095, tris: 200 },
  { name: 'circles', n: U(0, ...[-0.095, 0.092].map((x) => at(torus(0.031, 0.0115), [x, 0, F], [0, 0, Math.PI / 2]))), ...gold, h: 0.0085, tris: 260 },
  mass('breast', U(0.016, at(ell(0.05, 0.036, 0.062), [0.24, 0, F + 0.09], [0, -0.95, 0]), at(fell(0.05, 0.044, 0.05, 16, 0.006, 4), HEAD)), ASH, 420, { mat: 'plain', h: 0.0095 }),
  mass('little cap', at(ell(0.045, 0.047, 0.045), [HEAD[0] + 0.011, 0, HEAD[2] - 0.007]), INK, 200, { mat: 'plain', h: 0.0095 }),
  { name: 'beak', n: cone([HEAD[0] + 0.035, 0, HEAD[2] - 0.022], [HEAD[0] + 0.108, 0, HEAD[2] - 0.062], 0.021, 0.006), mat: 'plain', col: '#2a2c40', h: 0.0085, tris: 100 },
  lit(U(0, ...[1, -1].map((s) => at(ball(0.0165), [HEAD[0] + 0.02, s * 0.036, HEAD[2] - 0.016]))), '#dff6ff', 130, 0.8),
  lit(at(torus(0.026, 0.0115), [HEAD[0] + 0.118, 0, HEAD[2] - 0.068]), '#ffc83a', 200, 0.45),
]);
