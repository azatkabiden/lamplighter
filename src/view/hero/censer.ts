// Censer: the hand moves the handle briefly, the bowl on the chain does the hitting. The bowl path (SWINGS) leads or lags the hand, the third hit swings it from the side over the top and drops it in front.
import { SWINGS } from './flail.ts';
import { HOLDS } from './holds.ts';
import { addMoves, like } from './moves.ts';

const B = HOLDS.censer.base, STEP = { L: [0.2, 0.26, 0.15], R: [-0.24, -0.24, -0.65] } as const, DOWN = -Math.PI / 2;
addMoves(B, {
  // lash right to left
  'censer.0': { keys: [
    { at: -1 },
    { at: -0.5, hips: [-0.01, -0.04, -0.05], hipTurn: [0, -0.28, 0], lean: [0, -0.46, 0.05], head: [-0.04, 0.62, 0], right: { at: [-0.68, 0.82, 0.12], dir: [-0.34, 0.85, -0.4], face: [0.62, 0, -0.78] }, stand: STEP },
    { at: -0.22, hips: [0, -0.06, 0.02], hipTurn: [0.05, -0.06, 0], lean: [0.08, -0.16, 0.02], head: [-0.1, 0.24, 0], right: { at: [-0.68, 0.69, 0.35], dir: [-0.01, 0.81, 0.59], face: [0.9, -0.2, 0.4] }, hit: 1 },
    { at: 0, hips: [0.02, -0.08, 0.07], hipTurn: [0.08, 0.14, 0], lean: [0.18, 0.12, 0], head: [-0.2, -0.15, 0], right: { at: [-0.61, 0.75, 0.57], dir: [0.53, 0.56, 0.64], face: [0.96, -0.2, -0.2] }, left: { at: [0.6, 0.97, 0.06], dir: [-0.96, 0, -0.28] } },
    { at: 0.25, hips: [0.02, -0.07, 0.07], hipTurn: [0.06, 0.26, 0], lean: [0.14, 0.3, -0.02], head: [-0.16, -0.36, 0], right: { at: [-0.52, 0.87, 0.53], dir: [0.77, 0.37, 0.53], face: [0.5, -0.1, -0.86] } },
    { at: 0.6, hips: [0.01, -0.04, 0.04], hipTurn: [0.03, 0.08, 0], lean: [0.08, 0.06, 0], head: [-0.1, -0.05, 0], right: { at: [-0.6, 0.94, 0.4], dir: [0.61, 0.64, 0.47], face: [0.5, -0.1, -0.86] }, hit: 0 },
    { ...B, at: 1 },
  ] },
  // reverse: from upper left diagonally down to the right
  'censer.1': { keys: [
    { at: -1, lean: [0.04, 0.1, 0] },
    { at: -0.45, hips: [0.02, -0.02, -0.03], hipTurn: [-0.02, 0.24, 0], lean: [-0.04, 0.34, -0.05], head: [-0.02, -0.42, 0], right: { at: [-0.24, 1.11, 0.59], dir: [0.55, 0.83, 0.03], face: [0.5, 0, -0.86] }, left: { at: [0.69, 1.51, 0], dir: [-0.99, 0, -0.17] }, stand: STEP, hit: 1 },
    { at: -0.2, hips: [0.01, -0.05, 0.02], hipTurn: [0.05, 0.1, 0], lean: [0.12, 0.12, 0], head: [-0.12, -0.15, 0], right: { at: [-0.45, 0.9, 0.68], dir: [0.59, 0.76, 0.26], face: [0.85, 0, -0.53] } },
    { at: 0, hips: [-0.01, -0.09, 0.06], hipTurn: [0.08, -0.1, 0], lean: [0.2, -0.14, 0.03], head: [-0.22, 0.2, 0], right: { at: [-0.67, 0.7, 0.54], dir: [0.37, 0.63, 0.68], face: [0.99, 0.1, 0.1] } },
    { at: 0.25, hips: [-0.02, -0.08, 0.04], hipTurn: [0.05, -0.28, 0], lean: [0.14, -0.36, 0.05], head: [-0.16, 0.5, 0], right: { at: [-0.79, 0.54, 0.15], dir: [-0.49, 0.58, 0.65], face: [0.6, 0, 0.8] } },
    { at: 0.6, hips: [-0.01, -0.04, 0.02], hipTurn: [0.02, -0.12, 0], lean: [0.06, -0.16, 0.02], head: [-0.08, 0.26, 0], right: { at: [-0.79, 0.8, 0.23], dir: [0.17, 0.64, 0.75], face: [0.99, 0, 0.11] }, hit: 0 },
    { ...B, at: 1 },
  ] },
  // circle: the bowl goes back, flies over the top and strikes the ground before the hero
  'censer.2': { keys: [
    { at: -1 },
    { at: -0.6, hips: [-0.02, -0.06, -0.06], hipTurn: [0.02, -0.26, 0], lean: [0.08, -0.36, 0.06], head: [-0.1, 0.55, 0], right: { at: [-0.94, 0.936, 0.123], dir: [-0.571, 0.585, 0.576], face: [0.62, 0, -0.78] }, stand: STEP },
    { at: -0.28, hips: [-0.02, 0.01, -0.03], hipTurn: [-0.06, -0.24, 0], lean: [-0.12, -0.3, 0.05], head: [0.02, 0.46, 0], right: { at: [-0.678, 0.868, -0.086], dir: [0.221, 0.929, 0.298], face: [0.95, 0.32, 0] }, hit: 1 },
    { at: 0, hips: [0.01, -0.16, 0.08], hipTurn: [0.16, -0.04, 0], lean: [0.44, -0.04, 0], head: [-0.42, 0.06, 0], right: { at: [-0.597, 0.536, 0.552], dir: [0.204, 0.585, 0.785], face: [1, 0, 0] }, left: { at: [0.996, 1.045, 0.03], dir: [-0.755, -0.298, 0.584] } },
    { at: 0.25, hips: [0.01, -0.17, 0.08], right: { at: [-0.886, 0.637, 0.63], dir: [-0.083, 0.524, 0.848], face: [1, 0, 0] } },
    { at: 0.65, hips: [0, -0.06, 0.03], hipTurn: [0.05, -0.06, 0], lean: [0.12, -0.08, 0], head: [-0.14, 0.14, 0], right: { at: [-0.563, 0.997, 0.544], dir: [-0.018, 0.876, 0.481], face: [0.95, 0, -0.32] }, hit: 0 },
    { ...B, at: 1 },
  ] },
  // roll: hand at the hip and aside, not at the cheek, handle points out and down, bowl flies alongside
  'censer.dodge': like('dodge', B, { 0: { right: { at: [-0.56, 0.8, 0.4], dir: [-0.62, 0.3, 0.72], face: [0.3, 0.95, 0] } }, 1: { right: { at: [-0.56, 0.5, 0.42], dir: [-0.8, 0.1, 0.6], face: [0, 1, 0] } }, 4: { right: { at: [-0.52, 0.62, 0.36], dir: [-0.6, 0.2, 0.77], face: [0, 1, 0] } } }),
}, HOLDS.censer.second);

SWINGS['censer.0'] = [{ at: -1, yaw: -1.2, up: DOWN, pull: 0.2 }, { at: -0.5, yaw: -2, up: -0.7, pull: 0.7 }, { at: -0.25, yaw: -1.35, up: -0.2, pull: 1 }, { at: 0, yaw: 0, up: -0.12, pull: 1 }, { at: 0.12, yaw: 0.6, up: 0, pull: 0.8 }, { at: 0.3, yaw: 1, up: 0.3, pull: 0 }, { at: 1, yaw: 1, up: 0.3, pull: 0 }];
SWINGS['censer.1'] = [{ at: -1, yaw: 0.6, up: -0.6, pull: 0.3 }, { at: -0.5, yaw: 0.75, up: 0.7, pull: 0.8 }, { at: -0.25, yaw: 0.6, up: 0.75, pull: 1 }, { at: 0, yaw: 0, up: -0.15, pull: 1 }, { at: 0.12, yaw: -0.5, up: -0.5, pull: 0.8 }, { at: 0.3, yaw: -1.2, up: -0.6, pull: 0 }, { at: 1, yaw: -1.2, up: -0.6, pull: 0 }];
SWINGS['censer.2'] = [{ at: -1, yaw: 0.35, up: DOWN, pull: 0.2 }, { at: -0.6, yaw: 0.5, up: -2.7, pull: 0.8 }, { at: -0.3, yaw: 0.35, up: -4.4, pull: 1 }, { at: 0, yaw: 0, up: -6.98, pull: 1 }, { at: 0.12, yaw: 0, up: -7.02, pull: 1 }, { at: 0.3, yaw: 0, up: -6.9, pull: 0 }, { at: 1, yaw: 0, up: -6.9, pull: 0 }];
// in a roll the bowl flies beside the body and always below the hand: the chain hangs under weight instead of sticking sideways
SWINGS.dodge = [{ at: -1, yaw: -1.3, up: -0.9, pull: 0.3 }, { at: -0.75, yaw: -0.9, up: -0.6, pull: 0.8 }, { at: 0.5, yaw: -1.57, up: -0.5, pull: 0.5 }, { at: 1, yaw: -1.2, up: -1, pull: 0 }];
