// Spark wand: while the beam goes, the fist is raised to the shoulder and the stone looks at the target. Ended: the arm lowers.
import { HOLDS } from './holds.ts';
import { addMoves } from './moves.ts';

const B = HOLDS.wand.base, AIM = { hips: [0, -0.03, 0.02], hipTurn: [0, 0.06, 0], lean: [0.06, 0.24, 0], head: [-0.08, -0.22, 0] } as const, OUT = { at: [-0.45, 1.291, 0.219], dir: [0.485, -0.339, 0.806], face: [1, 0, 0] } as const;
addMoves(B, {
  'wand.0': { fade: 0.1, solo: true, keys: [{ at: -1 }, { at: 0, ...AIM, right: OUT }, { at: 1 }] },
  'wand.shoot': { fade: 0.08, solo: true, keys: [{ at: -1, ...AIM, right: OUT }, { at: 0 }, { ...B, at: 1 }] },
}, HOLDS.wand.second);
