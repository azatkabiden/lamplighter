// Shieldbearer: walks behind the shield, on windup pulls it in and shoves forward with full weight.
import { mobKind, type Bend, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, general, paws, sole, stride, type Clips } from './moves.ts';

const NAMES = ['body', 'head', 'jaw', 'shield', 'arm.L', 'arm.R', 'fore.L', 'fore.R', 'leg.L', 'leg.R', 'foot.L', 'foot.R'], REST = calm('body', 'head', 'jaw', 'shield', 'arm*', 'fore*', 'leg*', 'foot*'), base = general(NAMES, { low: 0.14, far: 0.45 });
/** Shield in the five death keys. */
const DROP: readonly Bend[] = [[-0.2, 0, 0], [-0.5, 0.2, 0.2, 0, 0.1, 0.1], [0.1, 0, 0.3, 0.04, 0, 0], [-0.06, 0, 0.32, 0.04, 0, 0.03], [0.04, 0, 0.34, 0.05, 0, -0.02]];
/** Paws on shield: in stance and walking both hold it. */
const HOLD = { ...both('arm', [-0.45, 0, -0.2]), ...both('fore', [-0.45, 0, -0.5]) };
export const SHIELDBEARER: Clips = {
  ...base,
  // sleeps with the shield dug into the ground
  sleep: { loop: true, keys: base.sleep.keys.map((k) => ({ ...k, shield: [-0.3, 0, 0, 0, 0.02, 0.02], ...both('arm', [-0.3, 0, -0.1]) })) },
  // stunned: shield slid aside, open from the front
  stun: { loop: true, keys: base.stun.keys.map((k) => ({ ...k, shield: [0.35, 0.7, 0.35, 0.42, -0.12, -0.08] })) },
  // falls on its back, shield covers it like a lid
  death: { ...base.death, keys: base.death.keys.map((k, i) => ({ ...k, shield: DROP[i] })) },
  // peeks from behind the shield left, then right
  idle: { loop: true, keys: [
    { at: 0, body: [0.08, 0, 0], head: [0.06, 0.1, 0.05, 0.02, 0, 0], jaw: [0.05, 0, 0], shield: [0, 0, 0], ...HOLD },
    { at: 0.28, body: [0.04, 0.04, 0.01, 0, 0.012, 0, 1.025], head: [0, 0.2, 0.12, 0.05, 0.01, 0], jaw: [0.14, 0, 0], shield: [-0.03, 0.03, 0.01, 0, 0.015, 0] },
    { at: 0.55, body: [0.1, 0, 0, 0, -0.006, 0, 0.985], head: [0.08, -0.1, -0.05, -0.02, 0, 0], jaw: [0.04, 0, 0], shield: [0.02, 0, 0, 0, -0.005, 0] },
    { at: 0.8, body: [0.05, -0.04, -0.01, 0, 0.01, 0, 1.02], head: [0, -0.22, -0.12, -0.05, 0.01, 0], jaw: [0.12, 0, 0], shield: [-0.02, -0.03, -0.01, 0, 0.012, 0] },
  ] },
  run: { loop: true, keys: stride({ swing: 0.55, lift: 0.04, lean: 0.2, roll: 0.12 }).map((k, i) => ({ ...k, ...HOLD, head: [-0.1, 0, i < 2 ? -0.06 : 0.06], jaw: [i % 2 ? 0.2 : 0.05, 0, 0], shield: [i % 2 ? -0.18 : -0.1, 0, i < 2 ? 0.05 : -0.05, 0, i % 2 ? 0.06 : 0, 0.02] })) },
  'shieldbearer.push': { fade: 0.08, keys: [
    { at: -1, ...REST, ...HOLD },
    { at: -0.5, body: [-0.22, 0.3, 0, 0, -0.07, -0.16, 0.92], head: [0.1, -0.25, 0], jaw: [0.35, 0, 0], shield: [-0.32, 0.1, -0.1, 0, 0.1, -0.16], ...both('arm', [0.2, 0, 0.12]), ...both('fore', [-0.9, 0, -0.3]), 'leg.L': [-0.35, 0, 0.1], 'leg.R': [0.35, 0, -0.1] },
    { at: -0.14, body: [-0.3, 0.38, 0, 0, -0.1, -0.24, 0.86], head: [0.18, -0.32, 0], jaw: [0.55, 0, 0], shield: [-0.45, 0.12, -0.12, 0, 0.16, -0.2] },
    { at: 0, body: [0.36, -0.1, 0, 0, -0.03, 0.34, 1.02], head: [-0.3, 0.08, 0], jaw: [0.1, 0, 0], shield: [-0.22, 0, 0, 0, 0.08, 0.42], ...both('arm', [-0.95, 0, -0.1]), ...both('fore', [-0.1, 0, -0.2]), 'leg.L': [-0.6, 0, 0], 'leg.R': [0.6, 0, 0], 'foot.R': [0.5, 0, 0] },
    { at: 0.32, body: [0.24, 0, 0, 0, -0.06, 0.22, 0.95], head: [-0.15, 0, 0], shield: [-0.12, 0, 0, 0, 0.02, 0.24], ...both('arm', [-0.7, 0, -0.15]) },
    { at: 1, ...REST, ...HOLD },
  ] },
  // dash: ducks behind the shield, plants it, paws the ground and runs hunched
  'shieldbearer.rush': { fade: 0.08, keys: [
    { at: -1, ...REST, ...HOLD },
    { at: -0.66, body: [0.3, 0, 0, 0, -0.2, -0.14, 0.8], head: [-0.1, 0, 0], jaw: [0.2, 0, 0], shield: [0.25, 0, 0, 0, -0.06, 0.05], 'leg.L': [-0.55, 0, 0.1], 'leg.R': [0.3, 0, -0.1] },
    { at: -0.42, body: [0.38, 0, 0.05, 0, -0.22, -0.2, 0.78], jaw: [0.45, 0, 0], 'leg.R': [0.85, 0, -0.1], 'foot.R': [0.5, 0, 0] },
    { at: -0.16, body: [0.44, 0, 0, 0, -0.26, -0.32, 0.72], head: [-0.25, 0, 0], shield: [0.35, 0, 0, 0, -0.08, 0], 'leg.R': [0.45, 0, -0.1] },
    ...[0, 0.14, 0.28, 0.42].map((at, i) => { const k = i % 2 ? -1 : 1; return { at, body: [0.52, 0, 0.08 * k, 0, i ? 0.02 : -0.02, 0.3, 1] as const, head: [-0.35, 0, 0] as const, jaw: [0.6, 0, 0] as const, shield: [-0.4, 0, 0, 0, 0.08, 0.3] as const, 'leg.L': [-0.75 * k, 0, 0] as const, 'leg.R': [0.75 * k, 0, 0] as const, 'foot.R': [k > 0 ? 0.5 : 0, 0, 0] as const, 'foot.L': [k > 0 ? 0 : 0.5, 0, 0] as const, ...both('arm', [-0.9, 0, -0.1]), ...both('fore', [-0.15, 0, -0.3]) }; }),
    // digs in and brakes
    { at: 0.6, body: [-0.16, 0, 0, 0, -0.08, 0.05, 0.92], head: [0.1, 0, 0], jaw: [0.2, 0, 0], shield: [0.1, 0, 0, 0, 0, 0.1], 'leg.L': [-0.5, 0, 0], 'leg.R': [-0.2, 0, 0], ...both('foot', [0, 0, 0]) },
    { at: 1, ...REST, ...HOLD },
  ] },
};
export const shieldbearerKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), SHIELDBEARER, { stride: 1.25, breath: 2.1, paws: paws('foot', sole(0.27, -0.02, 1.35), [-0.06, 0.4], [0.44, 0.9]) });
