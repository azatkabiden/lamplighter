// Spear: straight thrusts. Point goes forward with the hips, shaft slides along the thigh; pulls back faster than it went.
import { HOLDS } from './holds.ts';
import { addMoves, like } from './moves.ts';

const S = HOLDS.spear, B = S.base, STEP = { L: [0.16, 0.22, 0.1], R: [-0.22, -0.2, -0.7] } as const, DEEP = { L: [0.18, 0.32, 0.05], R: [-0.25, -0.22, -0.85] } as const;
addMoves(B, {
  // to the chest
  'spear.0': { fade: 0.08, keys: [
    { at: -1 },
    { at: -0.52, hips: [-0.015, -0.045, -0.068], hipTurn: [0, -0.3, 0], lean: [0, -0.3, 0], head: [-0.045, 0.525, 0], right: { at: [-0.44, 0.84, -0.24], dir: [0.36, 0.3, 0.88], face: [0, 1, 0] }, stand: STEP, hit: 1 },
    { at: 0, hips: [0.007, -0.075, 0.105], hipTurn: [0.06, -0.06, 0], lean: [0.15, -0.12, 0], head: [-0.18, 0.15, 0], right: { at: [-0.44, 0.82, 0.18], dir: [0.39, 0.16, 0.91], face: [0, 1, 0] } },
    { at: 0.18, hips: [0.007, -0.075, 0.112], right: { at: [-0.43, 0.76, 0.14], dir: [0.24, 0.12, 0.96], face: [0, 1, 0] } },
    { at: 0.55, hips: [-0.007, -0.045, -0.015], hipTurn: [0, -0.188, 0], lean: [0.03, -0.24, 0], head: [-0.06, 0.375, 0], right: { at: [-0.48, 0.76, -0.02], dir: [0.42, 0.2, 0.88], face: [0, 1, 0] }, hit: 0 },
    { ...B, at: 1 },
  ] },
  // from above, down over a shield
  'spear.1': { fade: 0.08, keys: [
    { at: -1, hips: [-0.007, -0.03, -0.015], lean: [0.015, -0.255, 0], right: { at: [-0.49, 0.78, 0], dir: [0.42, 0.24, 0.87], face: [0, 1, 0] } },
    { at: -0.52, hips: [-0.015, 0, -0.06], hipTurn: [-0.038, -0.27, 0], lean: [-0.075, -0.27, 0.03], head: [0, 0.465, 0], right: { at: [-0.53, 1.12, -0.2], dir: [0.37, 0, 0.93], face: [0, 1, 0] }, stand: STEP, hit: 1 },
    { at: 0, hips: [0.007, -0.038, 0.098], hipTurn: [0.075, -0.06, 0], lean: [0.195, -0.09, 0], head: [-0.195, 0.12, 0], right: { at: [-0.54, 1.14, 0.27], dir: [0.37, -0.31, 0.88], face: [0, 0.97, 0.24] } },
    { at: 0.18, right: { at: [-0.61, 1.07, 0.23], dir: [0.27, -0.24, 0.93], face: [0, 0.96, 0.27] } },
    { at: 0.55, hips: [-0.007, -0.022, -0.015], hipTurn: [0, -0.165, 0], lean: [0.03, -0.225, 0], head: [-0.06, 0.338, 0], right: { at: [-0.59, 0.96, -0.01], dir: [0.39, 0.13, 0.91], face: [0, 1, 0] }, hit: 0 },
    { ...B, at: 1 },
  ] },
  // long low lunge: hero lies out behind the point
  'spear.2': { fade: 0.1, keys: [
    { at: -1, right: { at: [-0.5, 0.76, 0], dir: [0.54, 0.21, 0.81], face: [0, 1, 0] } },
    { at: -0.62, hips: [-0.019, -0.087, -0.093], hipTurn: [0.012, -0.31, 0], lean: [0.05, -0.298, 0], head: [-0.062, 0.527, 0], right: { at: [-0.51, 0.67, -0.22], dir: [0.28, 0.21, 0.94], face: [0, 1, 0] }, stand: STEP, hit: 1 },
    { at: -0.34, hips: [-0.019, -0.093, -0.087] },
    { at: 0, hips: [0.012, -0.118, 0.149], hipTurn: [0.099, -0.037, 0], lean: [0.211, -0.087, 0], head: [-0.26, 0.112, 0], right: { at: [-0.42, 0.68, 0.32], dir: [0.33, 0.26, 0.91], face: [0, 1, 0] }, stand: DEEP },
    { at: 0.28, hips: [0.012, -0.124, 0.155], right: { at: [-0.4, 0.61, 0.28], dir: [0.28, 0.13, 0.95], face: [0, 1, 0] } },
    { at: 0.62, hips: [0, -0.062, 0.025], hipTurn: [0.031, -0.124, 0], lean: [0.087, -0.174, 0], head: [-0.099, 0.26, 0], right: { at: [-0.48, 0.74, 0.08], dir: [0.42, 0.2, 0.88], face: [0, 1, 0] }, hit: 0 },
    { ...B, at: 1 },
  ] },
  // shaft across the chest: rolls with the body and doesn't reach the ground
  'spear.dodge': like('dodge', B, { 0: { roll: 0.08, free: 0.1, lean: [0.45, 0, 0], right: { at: [-0.493, 0.719, 0.372], dir: [0.773, 0.629, -0.082], face: [0, 1, 0] } }, 1: { roll: 0.7, lean: [0.8, 0, 0], head: [0.15, 0, 0], right: { at: [-0.257, 0.599, 0.436], dir: [0.994, 0.113, -0.011], face: [0, 1, 0] } }, 4: { right: { at: [-0.318, 0.688, 0.336], dir: [0.815, 0.35, 0.462], face: [0.04, 1, -0.04] } }, 5: { lean: [0.3, -0.25, 0] } }, { arms: 0.12 }),
  'spear.down': like('down', B, { 0: { right: { at: [-0.34, 0.9, 0.32], dir: [0.93, 0.34, -0.13], face: [0, 1, 0] } }, 1: { right: { at: [-0.33, 0.69, -0.04], dir: [0.88, 0.31, -0.36], face: [0, 1, 0] } }, 3: { right: { at: [-0.42, 0.63, 0.27], dir: [0.92, 0.28, 0.26], face: [0, 1, 0] } } }),
  'spear.fall': like('fall', B, { 0: { right: { at: [-0.39, 0.92, 0.46], dir: [0.97, 0.21, 0.13], face: [0, 1, 0] } }, 1: { right: { at: [-0.36, 0.39, 0.81], dir: [0.94, 0.34, 0.06], face: [0, 1, 0] } }, 3: { right: { at: [-0.43, 0.48, 0.38], dir: [0.9, 0.26, 0.36], face: [0, 1, 0] } } }),
}, S.second);
