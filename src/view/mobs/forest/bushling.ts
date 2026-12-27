// Bushling: sleeps as a bush, eyes barely visible in leaves. Lunge: compresses, sickle arms back, and flies with the last 0.2 s of windup.
import { mobKind, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, general, paws, sole, stride, type Clips } from '../common/moves.ts';

const NAMES = ['body', 'head', 'jaw', 'bush', 'twig.L', 'twig.R', 'arm.L', 'arm.R', 'fore.L', 'fore.R', 'leg.L', 'leg.R', 'foot.L', 'foot.R'], REST = calm('body', 'head', 'jaw', 'bush', 'twig*', 'arm*', 'fore*', 'leg*', 'foot*');
/** Bush: sat on the ground, face under leaves, arms folded under. */
const BUSH = { body: [0.1, 0, 0, 0, -0.26, 0, 0.92], head: [0.35, 0, 0, 0, -0.1, -0.2], jaw: [-0.05, 0, 0], bush: [0.08, 0, 0, 0, -0.04, 0.06, 1.06], ...both('twig', [0.1, 0, 0.1]), ...both('arm', [0.55, -0.5, -0.9, -0.1, -0.1, -0.1]), ...both('fore', [-0.6, -0.5, -1.1]), ...both('leg', [0.2, 0, 0.1]) } as const;
export const BUSHLING: Clips = {
  ...general(NAMES, { low: 0.16, far: 0.5 }),
  sleep: { loop: true, fade: 0.25, keys: [
    { at: 0, ...BUSH },
    { at: 0.4, body: [0.1, 0, 0, 0, -0.25, 0, 0.96], bush: [0.06, 0.02, 0.01, 0, -0.03, 0.06, 1.03] },
    { at: 0.8, body: [0.1, 0, 0, 0, -0.26, 0, 0.91], bush: [0.09, -0.02, -0.01, 0, -0.04, 0.06, 1.07] },
  ] },
  // shiver before waking: called by cue bushling.rustle
  rustle: { fade: 0.06, keys: [{ at: -1, ...BUSH }, ...[-0.75, -0.5, -0.25, 0, 0.25, 0.5].map((at, i) => ({ at, bush: [0.05, 0, i % 2 ? 0.13 : -0.13, i % 2 ? 0.02 : -0.02, i ? 0.03 : 0, 0.06, 1.02] as const, head: [0.2, i % 2 ? 0.12 : -0.12, 0, 0, -0.05, -0.12] as const, ...both('twig', [0, 0, i % 2 ? 0.3 : -0.2]) })), { at: 1, ...BUSH }] },
  idle: { loop: true, keys: [
    { at: 0, body: [0.1, 0.05, 0.02], head: [0, 0.12, 0.05], jaw: [0.08, 0, 0], bush: [0, 0, 0], ...both('twig', [0, 0, 0]), ...both('arm', [0.05, 0, 0]), ...both('fore', [0.05, 0, 0]) },
    { at: 0.28, body: [0.05, 0, 0, 0, 0.012, 0, 1.03], jaw: [0.2, 0, 0], bush: [-0.05, 0, 0.03, 0, 0.012, 0], ...both('twig', [0, 0, 0.1]), 'arm.L': [-0.12, 0, 0.12], 'fore.L': [-0.2, 0, 0] },
    { at: 0.55, body: [0.12, -0.05, -0.02, 0, -0.006, 0, 0.98], head: [0.05, -0.14, -0.05], jaw: [0.06, 0, 0], bush: [0.05, 0, -0.02], ...both('twig', [0, 0, -0.04]), 'arm.L': [0.05, 0, 0], 'fore.L': [0.05, 0, 0] },
    { at: 0.78, body: [0.06, 0, 0, 0, 0.012, 0, 1.03], jaw: [0.18, 0, 0], bush: [-0.05, 0, -0.03, 0, 0.012, 0], 'arm.R': [-0.12, 0, -0.12], 'fore.R': [-0.2, 0, 0] },
  ] },
  // runs hunched, sickles in front
  run: { loop: true, keys: stride({ swing: 0.75, lift: 0.07, lean: 0.34, roll: 0.12, arm: 0.45 }).map((k, i) => ({ ...k, head: [-0.24, 0, 0], jaw: [i % 2 ? 0.3 : 0.1, 0, 0], bush: [i % 2 ? -0.12 : 0.1, 0, i < 2 ? 0.05 : -0.05, 0, i % 2 ? 0.03 : -0.01, -0.02], ...both('fore', [i % 2 ? -0.35 : -0.15, 0, 0]), ...both('twig', [i % 2 ? 0.2 : -0.15, 0, 0]) })) },
  'bushling.lunge': { fade: 0.07, keys: [
    { at: -1, ...REST },
    { at: -0.62, body: [-0.08, 0, 0, 0, -0.14, -0.16, 0.8], head: [-0.05, 0, 0], jaw: [0.45, 0, 0], bush: [-0.2, 0, 0, 0, 0.04, -0.04, 1.12], ...both('twig', [-0.3, 0, 0.2]), ...both('arm', [0.6, 0.2, 0.75]), ...both('fore', [-1.1, 0, 0.35]), ...both('leg', [-0.2, 0, 0.12]) },
    { at: -0.4, body: [-0.12, 0, 0, 0, -0.17, -0.22, 0.75], jaw: [0.65, 0, 0], ...both('arm', [0.8, 0.25, 0.95]), ...both('fore', [-1.35, 0, 0.4]) },
    { at: -0.18, body: [0.5, 0, 0, 0, 0.18, 0.05, 1.15], head: [-0.5, 0, 0], jaw: [0.75, 0, 0], bush: [0.3, 0, 0, 0, -0.02, -0.06, 0.92], ...both('twig', [0.5, 0, 0]), ...both('arm', [-0.6, 0, 0.7]), ...both('fore', [-0.9, 0, 0.3]), ...both('leg', [0.9, 0, 0]), ...both('foot', [0.5, 0, 0]) },
    { at: 0, body: [0.42, 0, 0, 0, 0.02, 0.2, 1], head: [-0.2, 0, 0], jaw: [0.05, 0, 0], bush: [-0.1, 0, 0, 0, 0.03, 0], ...both('twig', [-0.2, 0, 0]), ...both('arm', [-0.55, -0.5, -0.35]), ...both('fore', [0.5, -0.4, -0.3]), ...both('leg', [0.3, 0, 0]), ...both('foot', [0, 0, 0]) },
    { at: 0.35, body: [0.3, 0, 0, 0, -0.12, 0.1, 0.84], head: [-0.1, 0, 0], jaw: [0.2, 0, 0], bush: [0.1, 0, 0, 0, -0.02, 0, 1.04], ...both('arm', [-0.2, -0.3, -0.15]), ...both('fore', [0.3, -0.2, -0.15]), ...both('leg', [-0.2, 0, 0.1]) },
    { at: 1, ...REST },
  ] },
  // thorns: hugs itself with sickles, coils like a spring and spins with paws spread
  'bushling.spin': { fade: 0.07, keys: [
    { at: -1, ...REST },
    { at: -0.55, body: [0.25, -0.7, 0, 0, -0.16, 0, 0.82], head: [0.35, -0.3, 0], bush: [0.15, -0.2, 0, 0, -0.05, 0.04, 1.12], ...both('twig', [0.4, 0, -0.3]), ...both('arm', [-0.7, -0.7, -0.5]), ...both('fore', [-1, -0.5, -0.5]), ...both('leg', [0, 0, 0.18]) },
    { at: -0.16, body: [0.32, -1.15, 0, 0, -0.22, 0, 0.74], head: [0.45, -0.4, 0], bush: [0.2, -0.3, 0, 0, -0.06, 0.04, 1.18] },
    { at: 0, body: [0.1, 1.6, 0.1, 0, 0.06, 0, 1.06], head: [-0.1, 0.3, 0], jaw: [0.7, 0, 0], bush: [-0.15, 0.4, 0, 0, 0.05, 0, 1.2], ...both('twig', [-0.4, 0, 0.7]), ...both('arm', [-0.3, 0, 1.45]), ...both('fore', [-0.1, 0, 0.3]), ...both('leg', [0.1, 0, 0.3]) },
    { at: 0.25, body: [0.12, 4.4, -0.1, 0, 0.04, 0, 1.02], bush: [-0.1, 0.4, 0, 0, 0.03, 0, 1.14] },
    { at: 0.55, body: [0.16, 6.1, 0.05, 0, -0.08, 0, 0.9], head: [0.1, 0, 0], jaw: [0.2, 0, 0], bush: [0.05, 0, 0, 0, 0, 0, 1.03], ...both('twig', [0.1, 0, 0.2]), ...both('arm', [0, 0, 0.7]), ...both('fore', [-0.2, 0, 0.1]) },
    { at: 1, ...REST, body: [0, 6.2832, 0] },
  ] },
};
export const bushlingKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), BUSHLING, { stride: 1.5, breath: 1.9, paws: paws('foot', sole(0.24, -0.02, 1.2), [-0.06, 0.34], [0.44, 0.84]) });
