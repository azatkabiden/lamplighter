// Spitter: puffs sac and cheeks, tips back the pipe and fires with the whole body.
import { mobKind, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, general, paws, sole, stride, type Clips } from './moves.ts';

const NAMES = ['body', 'head', 'snout', 'sack', 'fan', 'tail', 'cheek.L', 'cheek.R', 'arm.L', 'arm.R', 'fore.L', 'fore.R', 'leg.L', 'leg.R', 'foot.L', 'foot.R'], REST = calm('body', 'head', 'snout', 'sack', 'fan', 'tail', 'cheek*', 'arm*', 'fore*', 'leg*', 'foot*');
export const SPITTER: Clips = {
  ...general(NAMES, { low: 0.14, far: 0.4 }),
  // throat breathes, pipe wanders side to side
  idle: { loop: true, keys: [
    { at: 0, body: [0.03, 0, 0.02], head: [0, 0.12, 0], snout: [0, 0.1, 0], sack: [0, 0, 0, 0, 0, 0, 1], fan: [0, 0, 0], tail: [0, 0.25, 0], ...both('cheek', [0, 0, 0]), ...both('arm', [0.05, 0, 0.05]) },
    { at: 0.3, body: [-0.02, 0, 0.01, 0, 0.012, 0, 1.03], sack: [0, 0, 0, 0, -0.02, 0.05, 0.88], snout: [-0.1, 0.15, 0], ...both('cheek', [0, 0, 0, 0.02, 0, 0.01]), ...both('arm', [-0.08, 0, 0.12]) },
    { at: 0.55, body: [0.05, 0, -0.02, 0, -0.006, 0, 0.98], head: [0.03, -0.14, 0], snout: [0.06, -0.12, 0], sack: [0, 0, 0, 0, 0, 0, 1.02], fan: [-0.15, 0, 0], tail: [0, -0.25, 0], ...both('cheek', [0, 0, 0]), ...both('arm', [0.05, 0, 0.05]) },
    { at: 0.8, body: [0, 0, 0, 0, 0.01, 0, 1.02], sack: [0, 0, 0, 0, -0.02, 0.04, 0.9], snout: [-0.06, 0, 0] },
  ] },
  // waddles along, sac wobbling
  run: { loop: true, keys: stride({ swing: 0.62, lift: 0.05, lean: 0.12, roll: 0.16, arm: 0.35 }).map((k, i) => ({ ...k, sack: [0, 0, 0, 0, i % 2 ? 0.03 : -0.04, 0.02, i % 2 ? 1.06 : 0.92], head: [i % 2 ? -0.05 : 0.08, 0, i < 2 ? 0.08 : -0.08], fan: [i % 2 ? 0.2 : -0.15, 0, 0], tail: [0, i < 2 ? 0.35 : -0.35, 0] })) },
  'spitter.spit': { fade: 0.08, keys: [
    { at: -1, ...REST },
    { at: -0.55, body: [-0.12, 0, 0, 0, -0.05, -0.06, 0.94], head: [-0.25, 0, 0, 0, 0.02, -0.03], snout: [-0.35, 0, 0, 0, 0, -0.04, 0.95], sack: [0, 0, 0, 0, -0.03, 0.12, 0.72], fan: [-0.5, 0, 0, 0, 0.02, 0, 1.15], ...both('cheek', [0, 0, 0, 0.06, 0, 0.02, 0.85]), ...both('arm', [0.35, 0, 0.3]), ...both('fore', [-0.4, 0, 0]) },
    { at: -0.16, body: [-0.24, 0, 0, 0, -0.08, -0.12, 0.88], head: [-0.42, 0, 0, 0, 0.03, -0.05], snout: [-0.5, 0, 0, 0, 0, -0.1, 0.9], sack: [0, 0, 0, 0, -0.04, 0.17, 0.62], fan: [-0.75, 0, 0, 0, 0.03, 0, 1.25], tail: [-0.5, 0, 0], ...both('cheek', [0, 0, 0, 0.1, 0, 0.04, 0.74]), ...both('arm', [0.55, 0, 0.5]) },
    { at: 0, body: [0.22, 0, 0, 0, 0.02, 0.1, 1.06], head: [0.2, 0, 0, 0, 0, 0.08], snout: [0.12, 0, 0, 0, 0, 0.12, 1.02], sack: [0, 0, 0, 0, 0.02, -0.04, 1.15], fan: [0.4, 0, 0], tail: [0.4, 0, 0], ...both('cheek', [0, 0, 0, -0.03, 0, -0.02, 1.08]), ...both('arm', [-0.5, 0, 0.3]), ...both('fore', [-0.2, 0, 0]) },
    { at: 0.3, body: [-0.06, 0, 0, 0, -0.02, -0.04, 0.95], head: [-0.12, 0, 0], snout: [-0.15, 0, 0, 0, 0, -0.03, 1], sack: [0, 0, 0, 0, 0, 0.02, 0.96], fan: [-0.15, 0, 0], ...both('cheek', [0, 0, 0, 0.01, 0, 0]), ...both('arm', [0.1, 0, 0.1]) },
    { at: 1, ...REST },
  ] },
  // fan: crouches, spreading paws and crest fan, sweeps the pipe and fires three spits at once
  'spitter.fan': { fade: 0.08, keys: [
    { at: -1, ...REST },
    { at: -0.66, body: [0.1, 0.5, 0, 0, -0.1, -0.04, 0.88], head: [0.05, 0.35, 0.15], snout: [-0.1, 0.3, 0], sack: [0, 0, 0, 0, -0.02, 0.04, 1.2], fan: [0.3, 0, 0, 0, 0, 0, 1.15], ...both('arm', [-0.3, 0, 0.9]), ...both('fore', [-0.3, 0, 0.2]), ...both('leg', [0, 0, 0.2]) },
    { at: -0.38, body: [0.06, -0.5, 0, 0, -0.12, -0.05, 0.86], head: [0, -0.35, -0.15], snout: [-0.2, -0.3, 0], sack: [0, 0, 0, 0, -0.02, 0.05, 1.32], fan: [0.5, 0, 0, 0, 0, 0, 1.25], ...both('cheek', [0, 0, 0, 0.08, 0, 0.03, 0.8]) },
    { at: -0.14, body: [-0.2, 0, 0, 0, -0.16, -0.16, 0.8], head: [-0.3, 0, 0], snout: [-0.35, 0, 0, 0, 0, -0.1, 0.85], sack: [0, 0, 0, 0, -0.03, 0.1, 1.4], fan: [0.7, 0, 0, 0, 0, 0, 1.35], tail: [0.4, 0, 0], ...both('cheek', [0, 0, 0, 0.13, 0, 0.05, 0.7]), ...both('arm', [0.2, 0, 1.2]) },
    { at: 0, body: [0.3, 0, 0, 0, 0.06, 0.14, 1.12], head: [0.1, 0, 0, 0, 0, 0.08], snout: [0.05, 0, 0, 0, 0, 0.14, 1.05], sack: [0, 0, 0, 0, 0, -0.06, 0.6], fan: [-0.7, 0, 0], tail: [-0.5, 0, 0], ...both('cheek', [0, 0, 0, -0.04, 0, -0.02, 1.1]), ...both('arm', [0.6, 0, 0.7]) },
    { at: 0.2, body: [0.16, 0.3, 0, 0, -0.03, 0.06, 0.96], head: [0, 0.35, 0.1], snout: [0, 0.2, 0], fan: [-0.3, 0, 0], ...both('arm', [0.2, 0, 0.4]) },
    { at: 0.45, body: [0.08, -0.25, 0, 0, -0.03, 0.02, 0.96], head: [0, -0.3, -0.1], snout: [0, -0.2, 0], sack: [0, 0, 0, 0, 0, 0, 0.85], ...both('cheek', [0, 0, 0]) },
    { at: 1, ...REST },
  ] },
  // belly shove: sucks it in leaning back, slams the sac forward, then hops back
  'spitter.shove': { fade: 0.06, keys: [
    { at: -1, ...REST },
    { at: -0.45, body: [0.42, 0, 0, 0, -0.08, -0.26, 0.9], head: [-0.4, 0, 0], snout: [0.3, 0, 0], sack: [0, 0, 0, 0, 0.02, -0.08, 0.7], ...both('arm', [0.8, 0, 0.7]), ...both('fore', [-0.6, 0, 0]), 'leg.L': [-0.45, 0, 0.05], 'leg.R': [0.35, 0, -0.05] },
    { at: -0.14, body: [0.5, 0, 0, 0, -0.12, -0.34, 0.84], ...both('arm', [1.05, 0, 0.9]) },
    { at: 0, body: [-0.42, 0, 0, 0, 0.02, 0.42, 1.05], head: [0.4, 0, 0], snout: [-0.5, 0, 0], sack: [0, 0, 0, 0, 0.04, 0.2, 1.4], fan: [0.6, 0, 0], tail: [0.5, 0, 0], ...both('arm', [0.3, 0, 1.3]), ...both('fore', [0, 0, 0.3]), 'leg.L': [-0.6, 0, 0], 'leg.R': [0.6, 0, 0], 'foot.R': [0.5, 0, 0] },
    { at: 0.35, body: [0.3, 0, 0, 0, 0.26, -0.05, 1.04], head: [-0.2, 0, 0], snout: [0.1, 0, 0], sack: [0, 0, 0, 0, 0, 0, 0.9], ...both('arm', [-0.9, 0, 0.6]), ...both('leg', [-0.7, 0, 0.1]), 'foot.R': [0.2, 0, 0] },
    { at: 0.65, body: [0.1, 0, 0, 0, -0.1, 0, 0.84], ...both('arm', [0.1, 0, 0.4]), ...both('leg', [-0.1, 0, 0.12]) },
    { at: 1, ...REST },
  ] },
};
export const spitterKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), SPITTER, { stride: 1.2, breath: 2, paws: paws('foot', sole(0.34, 0.02, 1.3), [-0.06, 0.4], [0.44, 0.9]) });
