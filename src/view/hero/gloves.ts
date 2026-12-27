// Gloves: a long flurry of punches, arms pumping like pistons, legs springing; the last hit is a spinning one with the whole body.
import { HOLDS } from './holds.ts';
import { addMoves, like, type Spec } from './moves.ts';

const S = HOLDS.gloves, B = S.base, BOX = { L: [0.17, 0.2, 0.1], R: [-0.2, -0.2, -0.7] } as const, R = B.right!, L = B.left!;
/** Short straight punch: side which fist, high height. The other fist guards the chin. */
const jab = (side: 1 | -1, high: number, bend: number): Spec => {
  const turn = -side * 0.14, out = { at: [side * 0.2, high, 0.68] as const, dir: side < 0 ? [0.86, 0.5, -0.06] as const : [-0.86, 0.5, -0.06] as const }, back = side < 0 ? { at: [-0.42, high - 0.08, 0.3], dir: [0.8, 0.6, 0.06] } as const : { at: [0.4, high - 0.07, 0.29], dir: [-0.82, 0.57, 0.07] } as const, name = side < 0 ? 'right' : 'left';
  return { fade: 0.05, keys: [
    { at: -1 },
    { at: -0.72, hips: [side * 0.02, -0.06, -0.01], hipTurn: [0.04, -turn * 0.7, 0], lean: [bend * 0.7, -turn, 0], head: [-bend * 0.7, turn * 1.5, 0], [name]: { ...(side < 0 ? R : {}), ...back }, stand: BOX, hit: 1 },
    { at: 0, hips: [-side * 0.02, -0.08, 0.08], hipTurn: [0.06, turn, 0], lean: [bend, turn * 1.3, 0], head: [-bend, -turn * 2, 0], [name]: { ...(side < 0 ? R : {}), ...out } },
    { ...B, at: 1, hips: [0, -0.04, 0.03], hit: 0 },
  ] };
};
addMoves(B, {
  'gloves.0': jab(1, 1.02, 0.14),
  'gloves.1': jab(-1, 1.02, 0.14),
  // to the body, crouched
  'gloves.2': jab(1, 0.8, 0.3),
  'gloves.3': jab(-1, 0.8, 0.3),
  // uppercut to the chin
  'gloves.4': { fade: 0.05, keys: [
    { at: -1 },
    { at: -0.58, hips: [0.015, -0.069, 0], hipTurn: [0.03, 0.116, 0], lean: [0.116, 0.097, -0.039], head: [-0.126, -0.174, 0], left: { at: [0.483, 0.791, 0.304], dir: [-0.831, 0.335, 0.445] }, stand: BOX, hit: 1 },
    { at: 0, hips: [-0.009, 0, 0.033], hipTurn: [-0.02, -0.097, 0], lean: [-0.02, -0.145, 0.024], head: [0, 0.202, 0], left: { at: [0.18, 0.851, 0.723], dir: [-0.858, 0.241, -0.454] } },
    { ...B, at: 1, hips: [0, -0.02, 0.015], hit: 0 },
  ] },
  // right spinning: fist drawn behind the shoulder, the hero falls into the hit and holds it
  'gloves.5': { fade: 0.08, keys: [
    { at: -1 },
    { at: -0.68, hips: [-0.028, -0.067, -0.056], hipTurn: [0.011, -0.279, 0], lean: [0.011, -0.312, 0.045], head: [-0.033, 0.474, 0], right: { at: [-0.533, 0.831, -0.029], dir: [0.107, 0.993, 0.048], face: [0.3, -0.1, 0.95] }, left: { at: [0.266, 0.845, 0.423], dir: [-0.52, 0.811, -0.267] }, stand: BOX, hit: 1 },
    { at: -0.42, hips: [-0.017, -0.073, -0.028] },
    { at: 0, hips: [0.017, -0.089, 0.112], hipTurn: [0.067, 0.167, 0], lean: [0.145, 0.234, 0], head: [-0.178, -0.335, 0], right: { at: [-0.284, 0.96, 0.83], dir: [0.764, 0.643, 0.052], face: [0, 0.1, 1] }, left: { at: [0.56, 0.96, 0.14], dir: [-0.58, 0.75, 0.3] }, stand: { L: [0.2, 0.3, 0.1], R: [-0.22, -0.26, -0.75] } },
    { at: 0.3, hips: [0.017, -0.095, 0.117], right: { at: [-0.351, 0.854, 0.73], dir: [0.959, 0.276, -0.067], face: [0, 0.1, 1] } },
    { at: 0.65, hips: [0.005, -0.045, 0.045], hipTurn: [0.033, 0.056, 0], lean: [0.078, 0.067, 0], head: [-0.089, -0.084, 0], right: { at: [-0.303, 0.967, 0.504], dir: [0.864, 0.502, -0.023], face: [0, 0, 1] }, hit: 0 },
    { ...B, at: 1 },
  ] },
  // fists at chest: rolls as a ball
  'gloves.dodge': like('dodge', B, { 0: { right: { at: [-0.34, 0.86, 0.42], dir: [0.8, 0.6, 0.04], face: [0.09, -0.09, 0.99] }, left: { at: [0.44, 1.04, 0.27], dir: [-0.92, 0.33, 0.19] } }, 1: { right: { at: [-0.44, 0.52, 0.41], dir: [0.95, 0.31, 0.04], face: [0.15, -0.27, 0.95] }, left: { at: [0.19, 0.47, 0.56], dir: [-0.81, 0.43, -0.41] } }, 4: { right: { at: [-0.34, 0.8, 0.46], dir: [0.8, 0.6, 0.04], face: [0, 0, 1] }, left: { at: [0.34, 0.72, 0.56], dir: [-0.84, 0.45, -0.3] } } }, { arms: 0.16 }),
  'gloves.down': like('down', B, { 0: { right: { at: [-0.44, 0.94, 0.34], dir: [0.85, 0.52, 0.04], face: [0, 0, 1] }, left: { at: [0.46, 0.91, 0.35], dir: [-0.83, 0.52, 0.18] } }, 1: { right: { at: [-0.46, 0.6, -0.08], dir: [0.85, 0.52, 0.04], face: [0, 0, 1] }, left: { at: [0.23, 0.59, -0.09], dir: [-0.86, 0.39, -0.33] } }, 3: { right: { at: [-0.36, 0.7, 0.42], dir: [0.85, 0.52, 0.04], face: [0, 0, 1] }, left: { at: [0.41, 0.85, 0.77], dir: [-0.71, 0.68, -0.15] } } }),
  'gloves.fall': like('fall', B, { 0: { right: { at: [-0.4, 0.86, 0.5], dir: [0.85, 0.52, 0.04], face: [0, 0, 1] }, left: { at: [0.2, 0.88, 0.5], dir: [-0.75, 0.5, -0.43] } }, 1: { right: { at: [-0.4, 0.34, 0.62], dir: [0.85, 0.52, 0.04], face: [0, 0, 1] }, left: { at: [0.2, 0.56, 0.72], dir: [-0.81, 0.48, -0.32] } }, 3: { right: { at: [-0.46, 0.7, 0.42], dir: [0.85, 0.52, 0.04], face: [0, 0, 1] }, left: { at: [0.36, 0.74, 0.42], dir: [-0.78, 0.52, -0.35] } } }),
});
