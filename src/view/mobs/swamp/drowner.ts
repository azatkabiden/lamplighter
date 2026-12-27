// Drowner: drags its arms along the ground. Grab: arm goes behind the back, shoots out five meters and slowly drags in the caught.
import { mobKind, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, general, paws, sole, stride, type Clips } from '../common/moves.ts';
import { reach } from './reach.ts';

const NAMES = ['body', 'head', 'jaw', 'weed', 'pile', 'arm.L', 'arm.R', 'fore.L', 'fore.R', 'hand.L', 'hand.R', 'leg.L', 'leg.R', 'foot.L', 'foot.R'], REST = calm('body', 'head', 'jaw', 'weed', 'pile', 'arm*', 'fore*', 'hand*', 'leg*', 'foot*');
export const DROWNER: Clips = {
  ...general(NAMES, { low: 0.16, far: 0.45 }),
  // sways as in water, head nods
  idle: { loop: true, keys: [
    { at: 0, body: [0.02, 0.05, 0.04], head: [0.05, 0.1, 0.12], jaw: [0.08, 0, 0], weed: [0, 0, 0.06], pile: [0, 0, 0], ...both('arm', [0, 0, 0.02]), ...both('hand', [0, 0, 0]) },
    { at: 0.28, body: [-0.03, 0, 0, 0, 0.015, 0, 1.025], head: [0.16, 0, 0], jaw: [0.22, 0, 0], weed: [-0.1, 0, 0], pile: [0.03, 0, 0.02], ...both('arm', [-0.06, 0, 0.06]), ...both('hand', [0.15, 0, 0]) },
    { at: 0.5, body: [0.02, -0.05, -0.04], head: [0.02, -0.1, -0.12], jaw: [0.05, 0, 0], weed: [0.04, 0, -0.06], ...both('arm', [0, 0, 0.02]), ...both('hand', [0, 0, 0]) },
    { at: 0.72, body: [-0.03, 0, 0, 0, 0.015, 0, 1.025], head: [0.2, 0.05, 0], jaw: [0.26, 0, 0], weed: [-0.12, 0, 0], 'hand.R': [-0.35, 0, 0] },
    { at: 0.8, head: [-0.05, 0.05, 0], 'hand.R': [0.1, 0, 0] },
  ] },
  run: { loop: true, keys: stride({ swing: 0.5, lift: 0.04, lean: 0.16, roll: 0.2 }).map((k, i) => ({ ...k, head: [i % 2 ? 0.02 : 0.2, 0, i < 2 ? 0.2 : -0.2], jaw: [i % 2 ? 0.3 : 0.08, 0, 0], weed: [i % 2 ? 0.16 : -0.12, 0, i < 2 ? -0.16 : 0.16], pile: [i % 2 ? -0.06 : 0.05, 0, i < 2 ? -0.06 : 0.06], ...both('hand', [i % 2 ? 0.3 : 0, 0, 0]) })) },
  'drowner.grab': { fade: 0.08, keys: [
    { at: -1, ...REST },
    { at: -0.55, body: [-0.12, -0.35, 0.05, 0, -0.03, -0.1], head: [0.05, 0.3, 0], jaw: [0.3, 0, 0], weed: [-0.15, 0, 0.1], 'arm.R': [0.9, 0, -0.55], 'fore.R': [-0.5, 0, -0.2], 'hand.R': [-0.4, 0, 0], 'arm.L': [-0.4, 0, 0.15], 'leg.L': [-0.3, 0, 0.05], 'leg.R': [0.35, 0, 0] },
    { at: -0.16, body: [-0.2, -0.5, 0.08, 0, -0.06, -0.18, 0.95], head: [0.05, 0.42, 0], jaw: [0.6, 0, 0], 'arm.R': [1.25, 0, -0.7], 'fore.R': [-0.7, 0, -0.2], 'hand.R': [-0.7, 0, 0] },
    { at: 0, body: [0.34, 0, 0, 0, -0.08, 0.22], head: [-0.3, 0, 0], jaw: [0.75, 0, 0], weed: [0.3, 0, 0], 'arm.R': [-1.1, 0, 0], 'fore.R': [-0.5, 0, 0], 'hand.R': reach(-1.26, [0.5, 0.1, 3.7]), 'arm.L': [0.7, 0, 0.3], 'leg.L': [-0.5, 0, 0], 'leg.R': [0.5, 0, 0], 'foot.R': [0.4, 0, 0] },
    // holds and pulls: the arm shortens in jerks
    { at: 0.18, body: [0.3, 0.08, 0, 0, -0.08, 0.16], jaw: [0.35, 0, 0], 'hand.R': reach(-1.3, [0.5, 0.2, 3.1]) },
    { at: 0.36, body: [0.18, -0.1, 0, 0, -0.08, 0.06], head: [-0.15, 0.08, 0.1], jaw: [0.6, 0, 0], 'hand.R': reach(-1.42, [0.5, 0.25, 1.9]) },
    { at: 0.55, body: [0.1, -0.16, 0, 0, -0.06, 0], head: [-0.1, 0.14, -0.1], jaw: [0.3, 0, 0], 'hand.R': reach(-1.5, [0.45, 0.3, 0.8]) },
    { at: 0.74, body: [0.05, -0.1, 0, 0, -0.03, 0], jaw: [0.5, 0, 0], 'arm.R': [-0.6, 0, 0], 'fore.R': [-0.3, 0, 0], 'hand.R': [0.2, 0, 0], 'arm.L': [0.1, 0, 0.1], 'leg.L': [-0.1, 0, 0], 'leg.R': [0.1, 0, 0], 'foot.R': [0.1, 0, 0] },
    { at: 1, ...REST },
  ] },
  // wave: scoops with both arms from behind and splashes forward
  'drowner.wave': { fade: 0.08, keys: [
    { at: -1, ...REST },
    { at: -0.55, body: [0.4, 0, 0, 0, -0.14, -0.12, 0.92], head: [-0.2, 0, 0], jaw: [0.35, 0, 0], weed: [-0.2, 0, 0], ...both('arm', [0.95, 0, 0.45]), ...both('fore', [-0.1, 0, 0.1]), ...both('hand', [0.4, 0, 0]), 'leg.L': [-0.35, 0, 0.05], 'leg.R': [0.35, 0, -0.05] },
    { at: -0.15, body: [0.52, 0, 0, 0, -0.22, -0.2, 0.84], head: [-0.35, 0, 0], jaw: [0.65, 0, 0], ...both('arm', [1.35, 0, 0.6]), ...both('hand', [0.7, 0, 0]) },
    { at: 0, body: [-0.12, 0, 0, 0, 0.08, 0.26, 1.12], head: [0.1, 0, 0], jaw: [0.8, 0, 0], weed: [0.35, 0, 0], pile: [-0.1, 0, 0], ...both('arm', [-1.35, 0, 0.35]), ...both('fore', [-0.3, 0, 0.1]), ...both('hand', [-0.6, 0, 0]), 'leg.L': [-0.5, 0, 0], 'leg.R': [0.5, 0, 0], 'foot.R': [0.4, 0, 0] },
    { at: 0.25, body: [-0.2, 0, 0, 0, 0.06, 0.2, 1.08], ...both('arm', [-2.1, 0, 0.7]), ...both('hand', [-0.2, 0, 0]) },
    { at: 0.6, body: [0.1, 0, 0, 0, -0.05, 0.05, 0.96], head: [0.15, 0, 0], jaw: [0.3, 0, 0], ...both('arm', [-0.6, 0, 0.4]), ...both('fore', [-0.1, 0, 0]), 'leg.L': [-0.1, 0, 0], 'leg.R': [0.1, 0, 0], 'foot.R': [0, 0, 0] },
    { at: 1, ...REST },
  ] },
};
export const drownerKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), DROWNER, { stride: 1.05, breath: 2.6, paws: paws('foot', sole(0.25, 0, 1.2), [-0.06, 0.4], [0.44, 0.9]) });
