// Icepick: creeps on bent legs, beaks raised like a mantis. First lunge stabs with right, second with left spinning, leaping, drives both from above.
import { mobKind, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, general, paws, sole, stride, type Clips } from '../common/moves.ts';

const NAMES = ['body', 'chest', 'head', 'jaw', 'hood', 'arm.L', 'arm.R', 'fore.L', 'fore.R', 'leg.L', 'leg.R', 'foot.L', 'foot.R'], REST = calm('body', 'chest', 'head', 'jaw', 'hood', 'arm*', 'fore*', 'leg*', 'foot*');
const base = general(NAMES, { low: 0.3, far: 0.55, drop: 0.3 });
export const ICEPICK: Clips = {
  ...base,
  // squats, beaks stuck in snow
  sleep: { loop: true, keys: [0, 0.45].map((at, i) => ({ at, body: [0.1, 0, 0, 0, -0.36, 0, i ? 1 : 0.97], chest: [0.42, 0, 0], head: [0.4, 0.05, 0.06, 0, -0.04, 0], jaw: [i ? 0.18 : 0.03, 0, 0], hood: [0.1, 0, 0], ...both('arm', [0.25, 0, -0.1]), ...both('fore', [0.35, 0, -0.1]), ...both('leg', [-1.1, 0, 0.25]), ...both('foot', [0.95, 0, 0]) })) },
  idle: { loop: true, keys: [
    { at: 0, body: [0.02, 0.05, 0], chest: [0.05, 0, 0], head: [0, 0.1, 0], jaw: [0.03, 0, 0], hood: [0, 0, 0], ...both('arm', [-0.3, 0, 0]), ...both('fore', [-0.1, 0, 0]) },
    { at: 0.3, body: [0, 0, 0, 0, 0.015, 0], chest: [0, 0, 0, 0, 0, 0, 1.02], head: [-0.06, 0.22, 0.08], jaw: [0.14, 0, 0], ...both('arm', [-0.4, 0, 0.08]), ...both('fore', [-0.22, 0, 0]) },
    { at: 0.5, body: [0.02, -0.05, 0], chest: [0.05, 0, 0], head: [0, -0.2, -0.08], jaw: [0.03, 0, 0], ...both('arm', [-0.3, 0, 0]), ...both('fore', [-0.1, 0, 0]) },
    // taps beak on beak, chipping ice
    { at: 0.64, 'arm.L': [-0.65, 0, -0.3], 'fore.L': [-0.6, 0, -0.35], 'arm.R': [-0.55, 0, 0.3], 'fore.R': [-0.3, 0, 0.35], head: [0.14, 0, 0] }, { at: 0.69, 'fore.L': [-0.35, 0, -0.35], 'fore.R': [-0.55, 0, 0.35] }, { at: 0.74, 'fore.L': [-0.6, 0, -0.35], 'fore.R': [-0.3, 0, 0.35] }, { at: 0.79, 'fore.L': [-0.35, 0, -0.35], 'fore.R': [-0.55, 0, 0.35], jaw: [0.15, 0, 0] },
  ] },
  run: { loop: true, keys: stride({ swing: 0.72, lift: 0.055, lean: 0.24, roll: 0.07, arm: 0.2 }).map((k, i) => ({ ...k, chest: [0.12, i < 2 ? -0.16 : 0.16, 0], head: [-0.26, i < 2 ? 0.08 : -0.08, 0], jaw: [i % 2 ? 0.18 : 0.05, 0, 0], hood: [i % 2 ? 0.08 : -0.06, 0, 0], ...both('arm', [i % 2 ? -0.75 : -0.55, 0, 0.12]), ...both('fore', [i % 2 ? -0.5 : -0.25, 0, 0]) })) },
  // right beak behind, left aims; flies and stabs
  'icepick.lunge': { fade: 0.07, keys: [
    { at: -1, ...REST },
    { at: -0.55, body: [-0.1, -0.2, 0, 0, -0.14, -0.14], chest: [-0.05, -0.35, 0], head: [0.05, 0.5, 0], jaw: [0.3, 0, 0], 'arm.R': [-2.1, 0, -0.35], 'fore.R': [-1.0, 0, 0], 'arm.L': [-1.2, 0, 0.1], 'fore.L': [-0.1, 0, 0], 'leg.L': [-0.75, 0, 0.05], 'foot.L': [0.6, 0, 0], 'leg.R': [0.3, 0, 0], 'foot.R': [0.25, 0, 0] },
    { at: -0.44, body: [-0.14, -0.26, 0, 0, -0.18, -0.2], chest: [-0.12, -0.42, 0], head: [0.1, 0.62, 0], jaw: [0.55, 0, 0], 'arm.R': [-2.5, 0, -0.4], 'fore.R': [-1.15, 0, 0] },
    { at: 0, body: [0.36, 0.2, 0, 0, -0.18, 0.2], chest: [0.28, 0.4, 0], head: [-0.5, -0.5, 0], jaw: [0.2, 0, 0], hood: [-0.12, 0, 0], 'arm.R': [-1.45, 0, 0.1], 'fore.R': [0.1, 0, 0], 'arm.L': [0.7, 0, 0.3], 'fore.L': [-0.4, 0, 0], 'leg.L': [-0.95, 0, 0], 'foot.L': [0.6, 0, 0], 'leg.R': [0.85, 0, 0], 'foot.R': [0.5, 0, 0] },
    { at: 1, body: [0.28, 0.14, 0, 0, -0.16, 0.14], chest: [0.2, 0.3, 0], head: [-0.4, -0.4, 0], 'arm.R': [-1.2, 0, 0.1], 'fore.R': [-0.1, 0, 0], 'arm.L': [0.8, 0, 0.35], 'fore.L': [-0.6, 0, 0], 'leg.L': [-0.8, 0, 0], 'leg.R': [0.75, 0, 0] },
  ] },
  // without pause: left goes over the top
  'icepick.second': { fade: 0.05, keys: [
    { at: -1, body: [0.2, 0.16, 0, 0, -0.15, 0.1], chest: [0.1, 0.35, 0], head: [-0.3, -0.45, 0], jaw: [0.3, 0, 0], 'arm.L': [0.6, 0, 0.4], 'fore.L': [-0.7, 0, 0], 'arm.R': [-1.1, 0, 0.1], 'leg.L': [-0.6, 0, 0], 'leg.R': [0.6, 0, 0] },
    { at: -0.6, body: [-0.12, 0.3, 0, 0, -0.1, -0.12], chest: [-0.2, 0.45, 0], head: [0.1, -0.65, 0], jaw: [0.65, 0, 0], hood: [0.1, 0, 0], 'arm.L': [-2.7, 0, 0.35], 'fore.L': [-1.1, 0, 0], 'arm.R': [-0.9, 0, -0.2], 'fore.R': [-0.3, 0, 0], 'leg.L': [0.3, 0, 0], 'leg.R': [-0.6, 0, 0], 'foot.R': [0.5, 0, 0] },
    { at: 0, body: [0.42, -0.22, 0, 0, -0.22, 0.22], chest: [0.34, -0.42, 0], head: [-0.55, 0.55, 0], jaw: [0.15, 0, 0], hood: [-0.14, 0, 0], 'arm.L': [-1.35, 0, -0.1], 'fore.L': [0.15, 0, 0], 'arm.R': [0.8, 0, -0.35], 'fore.R': [-0.4, 0, 0], 'leg.R': [-1.0, 0, 0], 'foot.R': [0.6, 0, 0], 'leg.L': [0.9, 0, 0], 'foot.L': [0.5, 0, 0] },
    // beak stuck in ice: tugs it, open to hits
    { at: 0.4, body: [0.4, -0.15, 0, 0, -0.24, 0.18], chest: [0.3, -0.3, 0.05], head: [-0.4, 0.4, 0.1], jaw: [0.35, 0, 0] }, { at: 0.6, body: [0.32, -0.2, 0, 0, -0.2, 0.12], chest: [0.22, -0.35, -0.05], head: [-0.35, 0.45, -0.1], 'arm.L': [-1.2, 0, -0.1] },
    { at: 1, ...REST },
  ] },
  // crouches deep, both beaks crossed overhead; flies arched and drives both at once
  'icepick.leap': { fade: 0.08, keys: [
    { at: -1, ...REST },
    { at: -0.62, body: [0.3, 0, 0, 0, -0.32, -0.05, 0.9], chest: [0.34, 0, 0], head: [-0.6, 0, 0], jaw: [0.35, 0, 0], ...both('arm', [0.7, 0, 0.45]), ...both('fore', [-0.3, 0, 0]), ...both('leg', [-1.0, 0, 0.2]), ...both('foot', [0.85, 0, 0]) },
    { at: -0.45, body: [0.36, 0, 0, 0, -0.38, -0.08, 0.86], chest: [0.4, 0, 0], head: [-0.7, 0, 0], jaw: [0.6, 0, 0], ...both('arm', [0.95, 0, 0.5]) },
    { at: -0.16, body: [-0.35, 0, 0, 0, 0.12, 0, 1.08], chest: [-0.4, 0, 0], head: [0.3, 0, 0], jaw: [0.9, 0, 0], hood: [-0.3, 0, 0], ...both('arm', [-2.9, 0, -0.1]), ...both('fore', [-0.8, 0, -0.2]), ...both('leg', [0.7, 0, 0.1]), ...both('foot', [0.5, 0, 0]) },
    { at: 0, body: [0.62, 0, 0, 0, -0.36, 0.12, 0.96], chest: [0.42, 0, 0], head: [-0.65, 0, 0], jaw: [0.15, 0, 0], hood: [0.2, 0, 0], ...both('arm', [-1.0, 0, 0.05]), ...both('fore', [0.35, 0, 0]), ...both('leg', [-0.95, 0, 0.3]), ...both('foot', [0.5, 0, 0]) },
    // both beaks in ice: tugs once, twice
    { at: 0.3, body: [0.5, 0.12, 0, 0, -0.34, 0.02], chest: [0.4, 0.1, 0], head: [-0.4, 0.2, 0.15], jaw: [0.4, 0, 0] }, { at: 0.45, body: [0.62, -0.1, 0, 0, -0.36, 0.12], chest: [0.42, -0.1, 0], head: [-0.6, -0.2, -0.1] }, { at: 0.62, body: [0.4, 0, 0, 0, -0.3, -0.06], head: [-0.5, 0.1, 0], jaw: [0.6, 0, 0], ...both('arm', [-1.1, 0, 0.05]), ...both('leg', [-0.7, 0, 0.3]) },
    { at: 0.76, body: [-0.12, 0, 0, 0, 0, -0.08], chest: [-0.1, 0, 0], head: [0, 0, 0], ...both('arm', [-1.0, 0, 0.3]), ...both('fore', [-0.4, 0, 0]), ...both('leg', [0.1, 0, 0.05]) },
    { at: 1, ...REST },
  ] },
};
export const icepickKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), ICEPICK, { stride: 1.75, breath: 1.8, flinch: 'chest', paws: paws('foot', sole(0.24, 0, 1.15), [-0.06, 0.38], [0.44, 0.88]) });
