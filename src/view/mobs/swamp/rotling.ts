// Rotling: scoops rot from the jug on its back and hurls it overhead. The lump flies half a second, it waits for the splat and dances.
import { mobKind, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, general, paws, sole, stride, type Clips } from '../common/moves.ts';

const NAMES = ['body', 'head', 'jaw', 'hood', 'jar', 'lid', 'arm.L', 'arm.R', 'fore.L', 'fore.R', 'leg.L', 'leg.R', 'foot.L', 'foot.R'], REST = calm('body', 'head', 'jaw', 'hood', 'jar', 'lid', 'arm*', 'fore*', 'leg*', 'foot*');
export const ROTLING: Clips = {
  ...general(NAMES, { low: 0.13, far: 0.4 }),
  // stirs its sides, jug lid lifts from bubbles
  idle: { loop: true, keys: [
    { at: 0, body: [0.02, 0.08, 0.05], head: [0, 0.12, -0.05], jaw: [0.04, 0, 0], hood: [0, 0, 0], jar: [0, 0, -0.05], lid: [0.1, 0, 0], ...both('arm', [0, 0, 0.05]), ...both('fore', [-0.2, 0, 0]) },
    { at: 0.25, body: [-0.03, 0, 0, 0, 0.014, 0, 1.03], head: [0.05, 0, 0], jaw: [0.12, 0, 0], hood: [0.06, 0, 0.04], jar: [0.03, 0, 0], lid: [-0.05, 0, 0], ...both('arm', [-0.08, 0, 0.14]) },
    { at: 0.5, body: [0.02, -0.08, -0.05], head: [0, -0.14, 0.05], jaw: [0.03, 0, 0], hood: [0, 0, -0.04], jar: [0, 0, 0.05], lid: [0.12, 0, 0], ...both('arm', [0, 0, 0.05]), ...both('fore', [-0.3, 0, 0]) },
    { at: 0.62, lid: [-0.5, 0, 0], jar: [0.02, 0, 0.04, 0, 0, 0, 1.05] },
    { at: 0.72, lid: [0.15, 0, 0], body: [-0.03, 0, 0, 0, 0.014, 0, 1.03], jaw: [0.14, 0, 0], jar: [0.02, 0, 0], hood: [0.06, 0, 0] },
  ] },
  // waddles in a hurry, jug sloshes and drags back
  run: { loop: true, keys: stride({ swing: 0.6, lift: 0.05, lean: 0.14, roll: 0.22, arm: 0.3 }).map((k, i) => ({ ...k, head: [i % 2 ? -0.05 : 0.08, 0, i < 2 ? 0.1 : -0.1], hood: [i % 2 ? 0.2 : -0.14, 0, i < 2 ? -0.1 : 0.1], jar: [i % 2 ? -0.08 : 0.08, 0, i < 2 ? -0.16 : 0.16], lid: [i % 2 ? -0.5 : 0.1, 0, 0], ...both('fore', [-0.5, 0, 0]) })) },
  'rotling.puddle': { fade: 0.05, keys: [
    { at: -1, ...REST },
    // hand already in the jug
    { at: -0.86, body: [-0.22, -0.3, 0.08, 0, 0, -0.06], head: [0.1, 0.25, 0], jaw: [0.2, 0, 0], jar: [0.1, 0, 0], lid: [-0.9, 0, 0], 'arm.R': [-2.5, 0, -0.35], 'fore.R': [-1.5, 0, 0.2], 'arm.L': [-0.5, 0, 0.3], ...both('leg', [0.05, 0, 0.05]) },
    // throw
    { at: -0.7, body: [0.24, 0.35, -0.05, 0, 0, 0.1, 1.04], head: [-0.15, -0.25, 0], jaw: [0.6, 0, 0], hood: [0.35, 0, 0], jar: [-0.12, 0, 0, 0, 0, 0, 1.06], lid: [0.3, 0, 0], 'arm.R': [-1.3, 0, 0.15], 'fore.R': [-0.1, 0, 0], 'arm.L': [0.5, 0, 0.3], 'leg.L': [-0.4, 0, 0], 'leg.R': [0.4, 0, 0] },
    // watches the lump, crouching lower and lower
    { at: -0.42, body: [0.12, 0.1, 0, 0, -0.06, 0.03, 0.94], head: [-0.35, -0.1, 0], jaw: [0.1, 0, 0], hood: [-0.1, 0, 0], jar: [0.05, 0, 0], ...both('arm', [-0.8, 0, 0.1]), ...both('fore', [-1.3, 0, -0.4]), ...both('leg', [0, 0, 0.06]) },
    { at: -0.12, body: [0.18, 0, 0, 0, -0.1, 0, 0.86], head: [-0.28, 0, 0], jaw: [0.05, 0, 0], ...both('arm', [-0.7, 0, 0]), ...both('fore', [-1.5, 0, -0.5]) },
    // hit: jumps, arms up
    { at: 0, body: [-0.12, 0, 0, 0, 0.16, 0, 1.12], head: [-0.2, 0, 0], jaw: [0.7, 0, 0], hood: [-0.4, 0, 0], jar: [0.1, 0, 0], lid: [-0.7, 0, 0], ...both('arm', [-2.3, 0, 0.7]), ...both('fore', [-0.4, 0, 0]), ...both('leg', [0.2, 0, 0.2]) },
    { at: 0.3, body: [0.06, 0.2, 0.12, 0, -0.05, 0, 0.9], head: [0, 0, 0.15], jaw: [0.3, 0, 0], hood: [0.2, 0, 0], lid: [0.15, 0, 0], ...both('arm', [-0.6, 0, 0.4]), ...both('leg', [0, 0, 0.05]) },
    { at: 0.6, body: [0, -0.15, -0.1, 0, 0.03, 0, 1.04], head: [0, 0, -0.12], jaw: [0.4, 0, 0], ...both('arm', [-0.3, 0, 0.3]) },
    { at: 1, ...REST },
  ] },
  // splat: jumps with palms overhead and slaps them on the ground
  'rotling.slap': { fade: 0.06, keys: [
    { at: -1, ...REST },
    { at: -0.6, body: [0.2, 0, 0, 0, -0.14, 0, 0.8], head: [-0.2, 0, 0], jaw: [0.1, 0, 0], ...both('arm', [0.3, 0, 0.6]), ...both('fore', [-0.6, 0, 0]), ...both('leg', [0, 0, 0.12]) },
    { at: -0.26, body: [-0.22, 0, 0, 0, 0.26, -0.05, 1.16], head: [-0.25, 0, 0], jaw: [0.6, 0, 0], hood: [-0.3, 0, 0], jar: [0.12, 0, 0], lid: [-0.8, 0, 0], ...both('arm', [-2.7, 0, 0.35]), ...both('fore', [-0.3, 0, 0]), ...both('leg', [-0.4, 0, 0.2]) },
    { at: -0.12, body: [-0.26, 0, 0, 0, 0.32, -0.05, 1.18], ...both('arm', [-2.85, 0, 0.3]) },
    { at: 0, body: [0.62, 0, 0, 0, -0.18, 0.08, 0.78], head: [-0.35, 0, 0], jaw: [0.75, 0, 0], hood: [0.5, 0, 0], jar: [-0.15, 0, 0, 0, 0, 0, 1.12], lid: [0.4, 0, 0], ...both('arm', [-0.7, 0, 0.65]), ...both('fore', [0, 0, 0.1]), ...both('leg', [-0.1, 0, 0.25]) },
    { at: 0.3, body: [0.42, 0.1, 0.06, 0, -0.12, 0.05, 0.86], jaw: [0.3, 0, 0], hood: [0.1, 0, 0], jar: [0.05, 0, 0], lid: [-0.3, 0, 0], ...both('arm', [-0.6, 0, 0.5]) },
    { at: 1, ...REST },
  ] },
};
export const rotlingKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), ROTLING, { stride: 1.1, breath: 2.3, paws: paws('foot', sole(0.27, 0.02, 1.25), [-0.06, 0.4], [0.44, 0.9]) });
