// Self-loading crossbow: stock at the hip, each bolt kicks back, after a burst both hands jerk it briefly and cock the bow.
import { HOLDS } from './holds.ts';
import { addMoves, like } from './moves.ts';

const B = HOLDS.crossbow.base, STEP = { L: [0.2, 0.22, 0.12], R: [-0.24, -0.2, -0.6] } as const;
addMoves(B, {
  'crossbow.shoot': { fade: 0.06, keys: [
    { at: -1, hips: [0, -0.03, 0.02], lean: [0.1, -0.3, 0], head: [-0.12, 0.34, 0], right: { at: [-0.34, 0.7, -0.05], dir: [0.44, 0.2, 0.88], face: [0, 1, 0] }, stand: STEP },
    { at: 0, hips: [0, -0.04, -0.02], lean: [0.02, -0.34, 0], head: [-0.06, 0.38, 0], right: { at: [-0.35, 0.69, -0.1], dir: [0.41, 0.24, 0.88], face: [0, 1, 0] } },
    { at: 0.3, hips: [0, -0.03, 0.01], lean: [0.08, -0.3, 0], head: [-0.1, 0.34, 0], right: { at: [-0.45, 0.69, -0.06], dir: [0.44, 0.21, 0.87], face: [-0.04, 1, 0] } },
    { at: 0.5, hips: [0, -0.05, -0.01], lean: [0.12, -0.24, 0], head: [0.04, 0.26, 0], right: { at: [-0.37, 0.69, 0.04], dir: [0.5, 0.41, 0.77], face: [0, 1, 0] } },
    { at: 0.68, right: { at: [-0.39, 0.72, 0.07], dir: [0.52, 0.43, 0.74], face: [0, 1, 0] } },
    { ...B, at: 1 },
  ] },
  'crossbow.dodge': like('dodge', B, { 0: { roll: 0.08, free: 0.1, lean: [0.45, 0, 0], right: { at: [-0.13, 0.84, 0.38], dir: [0.56, 0.76, -0.33], face: [0.61, 0.74, -0.27] } }, 1: { roll: 0.7, lean: [0.8, 0, 0], head: [0.15, 0, 0], right: { at: [-0.17, 0.41, 0.52], dir: [0.89, 0.44, 0.13], face: [0.22, 0.69, -0.69] } }, 4: { right: { at: [-0.37, 0.59, 0.31], dir: [0.76, 0.17, 0.63], face: [-0.11, 0.99, -0.08] } }, 5: { lean: [0.3, -0.2, 0] } }, { arms: 0.12 }),
  'crossbow.down': like('down', B, { 0: { right: { at: [-0.24, 0.91, 0.3], dir: [0.81, 0.52, -0.26], face: [-0.04, 1, -0.04] } }, 1: { right: { at: [-0.23, 0.67, 0.01], dir: [0.77, 0.53, -0.36], face: [-0.03, 1, -0.03] } }, 3: { right: { at: [-0.3, 0.39, 0.37], dir: [0.77, 0.5, 0.4], face: [0, 1, 0] } } }),
  'crossbow.rest': like('rest', B, { 1: { right: { at: [-0.38, 0.66, 0.26], dir: [0.8, 0.4, 0.4], face: [0, 1, 0] } }, 2: {} }),
}, HOLDS.crossbow.second);
