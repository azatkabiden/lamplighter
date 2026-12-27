// Sling: the pouch flies over the top and releases the bomb, the strap finishes the circle, the hand takes it to the belt for a new one.
import { SWINGS } from './flail.ts';
import { HOLDS } from './holds.ts';
import { addMoves } from './moves.ts';

const B = HOLDS.sling.base, DOWN = -Math.PI / 2;
addMoves(B, {
  'sling.shoot': { fade: 0.06, solo: true, keys: [
    { at: -1, lean: [-0.06, -0.2, 0], head: [0, 0.2, 0], right: { at: [-0.596, 1.076, 0.285], dir: [0.74, 0.536, 0.407], face: [0, 1, 0.001] } },
    { at: 0, hips: [0, -0.04, 0.03], lean: [0.12, 0.14, 0], head: [-0.14, -0.12, 0], right: { at: [-0.547, 1.099, 0.456], dir: [0.881, 0.267, 0.391], face: [0.002, 1, -0.001] } },
    { at: 0.2, hips: [0, -0.05, 0.03], lean: [0.16, 0.1, 0], right: { at: [-0.586, 0.905, 0.459], dir: [0.795, 0.28, 0.539], face: [0, 1, 0.001] } },
    { at: 0.45, hips: [0, -0.04, 0], lean: [0.1, -0.22, 0.04], head: [0.02, 0.1, 0], right: { at: [-0.635, 0.926, 0.138], dir: [0.532, 0.405, 0.744], face: [0, 1, -0.001] } },
    { at: 0.6, right: { at: [-0.636, 0.971, 0.159], dir: [0.596, 0.367, 0.714], face: [0, 1, 0.001] } },
    { ...B, at: 1 },
  ] },
}, HOLDS.sling.second);
SWINGS['sling.shoot'] = [{ at: -1, yaw: 0, up: -4.2, pull: 0.6 }, { at: 0, yaw: 0, up: -5.6, pull: 1 }, { at: 0.1, yaw: 0, up: -6.6, pull: 0.9 }, { at: 0.22, yaw: -0.2, up: -7.6, pull: 0.5 }, { at: 0.35, yaw: -0.4, up: DOWN - Math.PI * 2, pull: 0 }, { at: 1, yaw: 0, up: DOWN - Math.PI * 2, pull: 0 }];
