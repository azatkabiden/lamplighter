// Snowling: waddles, the snowdrift on its back lags half a step. Shapes with both mittens, throws the ball from behind the shoulder.
import { mobKind, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, general, paws, sole, stride, type Clips } from '../common/moves.ts';

const NAMES = ['body', 'drift', 'head', 'jaw', 'cap', 'arm.L', 'arm.R', 'fore.L', 'fore.R', 'leg.L', 'leg.R', 'foot.L', 'foot.R'], REST = calm('body', 'drift', 'head', 'jaw', 'cap', 'arm*', 'fore*', 'leg*', 'foot*'), base = general(NAMES, { low: 0.17, far: 0.35, heavy: true });
export const SNOWLING: Clips = {
  ...base,
  // sleeps as a heap of snow: only the hat and breathing show
  sleep: { loop: true, keys: [0, 0.45].map((at, i) => ({ at, body: [0.32, 0, 0, 0, -0.2, 0, i ? 0.98 : 0.92], drift: [0.1, 0, 0, 0, 0.04, 0.1, i ? 1.1 : 1.04], head: [0.45, 0, 0.06, 0, -0.1, -0.08], jaw: [i ? 0.2 : 0.03, 0, 0], cap: [0.12, 0, 0], ...both('arm', [0.3, 0, -0.1]), ...both('fore', [-0.7, 0, -0.35]), ...both('leg', [-0.4, 0, 0.3]) })) },
  idle: { loop: true, keys: [
    { at: 0, body: [0.02, 0.06, 0.05], drift: [0, 0, -0.03], head: [0, 0.14, -0.05], jaw: [0.04, 0, 0], cap: [0, 0, 0], ...both('arm', [0, 0, 0.04]), ...both('fore', [-0.1, 0, 0]) },
    { at: 0.25, body: [-0.02, 0, 0, 0, 0.015, 0, 1.025], drift: [0.03, 0, 0, 0, 0.02, 0, 1.03], head: [-0.05, 0, 0], jaw: [0.14, 0, 0], ...both('arm', [-0.06, 0, 0.12]) },
    { at: 0.5, body: [0.02, -0.06, -0.05], drift: [0, 0, 0.03], head: [0, -0.16, 0.05], jaw: [0.03, 0, 0], ...both('arm', [0, 0, 0.04]) },
    // shakes the hat: snow slides over the eyes
    { at: 0.64, head: [0.12, 0, 0.18], cap: [0.18, 0, 0.1, 0, -0.02, 0.03], drift: [0, 0, 0.05] }, { at: 0.7, head: [0.02, 0, -0.2], cap: [0.05, 0, -0.12], drift: [0, 0, -0.06] }, { at: 0.76, head: [-0.04, 0, 0.12], cap: [-0.05, 0, 0.05, 0, 0.03, 0], jaw: [0.2, 0, 0] },
    { at: 0.86, head: [0, 0.05, 0], cap: [0, 0, 0], drift: [0, 0, 0], jaw: [0.05, 0, 0] },
  ] },
  run: { loop: true, keys: stride({ swing: 0.55, lift: 0.05, lean: 0.16, roll: 0.24, arm: 0.3 }).map((k, i) => ({ ...k, drift: [i % 2 ? -0.1 : 0.12, 0, i < 2 ? -0.16 : 0.16, 0, i % 2 ? 0.03 : -0.03, 0], head: [i % 2 ? -0.12 : 0, 0, i < 2 ? 0.12 : -0.12], jaw: [i % 2 ? 0.18 : 0.05, 0, 0], cap: [i % 2 ? -0.06 : 0.1, 0, 0, 0, i % 2 ? 0.03 : 0, 0], ...both('fore', [-0.35, 0, 0.1]) })) },
  // scooped from the back, drew behind the shoulder, threw
  'snowling.ball': { fade: 0.08, keys: [
    { at: -1, ...REST },
    { at: -0.68, body: [-0.08, -0.32, 0.06, 0, 0, -0.05], head: [0.02, 0.3, 0], jaw: [0.2, 0, 0], drift: [0.12, 0, 0, 0, 0, 0, 1.04], 'arm.R': [-2.3, 0, -0.5], 'fore.R': [-1.2, 0, 0.3], 'arm.L': [-0.9, 0, 0.1], 'fore.L': [-0.4, 0, 0] },
    { at: -0.16, body: [-0.24, -0.5, 0.1, 0, 0.02, -0.14, 1.03], head: [0.1, 0.48, 0], jaw: [0.5, 0, 0], drift: [0.06, 0, 0], cap: [-0.08, 0, 0], 'arm.R': [-2.7, 0, -0.65], 'fore.R': [-0.9, 0, 0.2], 'arm.L': [-1.3, 0, 0.2], 'fore.L': [-0.2, 0, 0], 'leg.L': [-0.35, 0, 0.05], 'leg.R': [0.3, 0, 0] },
    { at: 0, body: [0.26, 0.42, -0.06, 0, -0.04, 0.12, 0.98], head: [-0.2, -0.32, 0], jaw: [0.25, 0, 0], drift: [-0.2, 0, 0, 0, 0.05, 0], cap: [0.18, 0, 0, 0, 0.03, 0.02], 'arm.R': [-1.0, 0, 0.2], 'fore.R': [0, 0, 0], 'arm.L': [0.5, 0, 0.3], 'leg.L': [-0.4, 0, 0], 'leg.R': [0.45, 0, 0], 'foot.R': [0.35, 0, 0] },
    { at: 0.35, body: [0.2, 0.3, 0, 0, -0.05, 0.08], drift: [0.1, 0, 0], cap: [0, 0, 0], 'arm.R': [-0.4, 0, 0.25], 'arm.L': [0.2, 0, 0.15] },
    { at: 1, ...REST },
  ] },
  // rakes snow from the sides and slams up a wall with both paws
  'snowling.wall': { fade: 0.08, keys: [
    { at: -1, ...REST },
    { at: -0.62, body: [0.36, 0, 0, 0, -0.12, 0.05, 0.94], head: [0, 0, 0], jaw: [0.1, 0, 0], drift: [-0.1, 0, 0], ...both('arm', [-0.4, 0, 0.75]), ...both('fore', [-0.3, 0, 0.1]) },
    { at: -0.18, body: [-0.22, 0, 0, 0, 0.1, -0.1, 1.06], head: [-0.05, 0, 0], jaw: [0.6, 0, 0], drift: [0.15, 0, 0, 0, 0, 0, 1.05], cap: [-0.1, 0, 0, 0, 0.05, 0], ...both('arm', [-2.5, 0, 0.35]), ...both('fore', [-0.5, 0, -0.15]) },
    { at: 0, body: [0.4, 0, 0, 0, -0.14, 0.14, 0.94], head: [-0.32, 0, 0], jaw: [0.3, 0, 0], drift: [-0.2, 0, 0, 0, 0.07, 0], cap: [0.16, 0, 0], ...both('arm', [-0.95, 0, 0.12]), ...both('fore', [-0.1, 0, 0]), ...both('leg', [-0.2, 0, 0.12]) },
    { at: 0.4, body: [0.34, 0, 0.06, 0, -0.12, 0.12, 0.97], drift: [0.06, 0, 0], ...both('arm', [-0.85, 0, 0.2]) },
    { at: 1, ...REST },
  ] },
};
export const snowlingKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), SNOWLING, { stride: 1.05, breath: 2.6, paws: paws('foot', sole(0.29, 0.02, 1.35), [-0.06, 0.4], [0.44, 0.9]) });
