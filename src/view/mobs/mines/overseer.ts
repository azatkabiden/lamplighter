// Overseer: puffs out the belly, twirls the mustache. Holds the whistle in the left: swells, mustache bristling, and blows till red.
import { mobKind, type Bend, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, paws, type Clips } from '../common/moves.ts';
import { heavy, MAUL_REST, strikes, trudge } from './maul.ts';

const REST = { ...MAUL_REST, ...calm('cap', 'tash', 'whistle', 'tails') };
/** Whistle in mouth, fist under it. k path fraction. */
const mouth = (k: number): Record<string, Bend> => ({ whistle: [0, 0, 0, -0.12 * k, 0.33 * k, -0.06 * k], gripL: [-0.4 * k, 0, 0.3 * k, -0.16 * k, 0.24 * k, 0.02 * k], 'arm.L': [-0.45 * k, 0, 0.1 * k] });
export const OVERSEER: Clips = {
  ...heavy(REST, 0.44, { cap: [-0.5, 0.3, 0.3, 0.05, 0.35, -0.2], tash: [0, 0, 0.15] }), ...strikes({ up: -2.22, rise: 1.2, rest: REST }),
  idle: { loop: true, keys: [
    { at: 0, ...REST, body: [-0.03, 0.03, 0.01] },
    { at: 0.28, body: [-0.06, 0, 0, 0, 0.02, 0, 1.015], chest: [-0.05, 0.02, 0, 0, 0.02, 0.02, 1.03], head: [0.04, 0.16, 0.04], jaw: [0.1, 0, 0], tash: [0, 0, 0.05], tails: [0.05, 0, 0], ...both('arm', [-0.03, 0, 0.03]) },
    { at: 0.5, body: [-0.03, -0.03, -0.01], chest: [0, 0, 0], head: [0.02, -0.06, 0], jaw: [0.02, 0, 0], tash: [0, 0, -0.02], tails: [-0.03, 0, 0], ...both('arm', [0, 0, 0]) },
    // twitches the mustache, fixes the cap with a nod
    { at: 0.64, tash: [0, 0, 0.2], head: [0.08, -0.16, -0.06] }, { at: 0.7, tash: [0, 0, -0.2] }, { at: 0.76, tash: [0, 0, 0.12], cap: [0.1, 0, 0], head: [-0.08, -0.12, 0] }, { at: 0.84, tash: [0, 0, 0], cap: [0, 0, 0] },
  ] },
  run: trudge((k, up) => ({ tash: [up ? 0.12 : -0.1, 0, 0.1 * k], cap: [up ? -0.05 : 0.05, 0, 0.04 * k], tails: [up ? 0.25 : 0.1, 0, 0.12 * k], whistle: [0, 0, 0.2 * k, 0.03 * k, up ? 0.05 : 0, 0] })),
  'overseer.whistle': { fade: 0.12, keys: [
    { at: -1, ...REST },
    { at: -0.7, ...mouth(1), body: [-0.04, 0, 0], chest: [-0.04, 0, 0], head: [0.05, 0, 0], jaw: [0.2, 0, 0] },
    // inhale: grows the whole windup
    { at: -0.4, ...mouth(1), body: [-0.12, 0, 0, 0, 0.03, -0.05, 1.03], chest: [-0.16, 0, 0, 0, 0.05, 0, 1.08], head: [-0.12, 0, 0], jaw: [0.35, 0, 0], tash: [-0.2, 0, 0, 0, 0.03, 0], cap: [-0.1, 0, 0], tails: [0.15, 0, 0] },
    { at: -0.12, ...mouth(1.05), body: [-0.18, 0, 0, 0, 0.06, -0.09, 1.05], chest: [-0.24, 0, 0, 0, 0.08, 0, 1.14], head: [-0.2, 0, 0], jaw: [0.3, 0, 0], tash: [-0.35, 0, 0, 0, 0.05, 0], cap: [-0.18, 0, 0, 0, 0.04, 0] },
    { at: 0, ...mouth(1), body: [0.16, 0, 0, 0, -0.08, 0.1, 0.97], chest: [0.22, 0, 0, 0, -0.02, 0, 0.92], head: [0.05, 0, 0], jaw: [-0.02, 0, 0], tash: [0.4, 0, 0, 0, 0.02, 0.05], cap: [0.1, 0, 0, 0, 0.12, 0], tails: [-0.2, 0, 0] },
    ...[0.14, 0.28, 0.42].map((at, i) => ({ at, tash: [0.3, 0, i % 2 ? 0.14 : -0.14] as Bend, cap: [0.05, 0, i % 2 ? 0.05 : -0.05, 0, 0.05, 0] as Bend, head: [0.05, 0, i % 2 ? -0.05 : 0.05] as Bend })),
    { at: 0.68, ...mouth(0.6), body: [0.02, 0, 0], chest: [0.05, 0, 0], jaw: [0.2, 0, 0], tash: [0, 0, 0], cap: [0, 0, 0], tails: [0, 0, 0] },
    { at: 1, ...REST },
  ] },
};
const FOOT: [number, number, number][] = [[0.42, 0, 0.1], [0.5, 0.01, 0.42], [0.42, 0.01, -0.12]];
export const overseerKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), OVERSEER, { stride: 1.8, breath: 3, flinch: 'chest', paws: paws('foot', FOOT, [-0.06, 0.36], [0.44, 0.86]) });
