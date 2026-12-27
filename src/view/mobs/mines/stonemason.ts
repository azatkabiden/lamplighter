// Stonemason: leans on the sledge, slams it into the floor over the head, launches a boulder from afar and sweeps around up close.
import { mobKind, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, paws, type Clips } from '../common/moves.ts';
import { flat, heavy, MAUL_REST, over, strikes, trudge, type Haft } from './maul.ts';

const HAFT: Haft = { up: -2.13, rise: 1.15, rest: MAUL_REST };

export const STONEMASON: Clips = {
  ...heavy(MAUL_REST, 0.42), ...strikes(HAFT),
  // hooks the boulder with the head, it flies overhead, and hits it like a ball; watches it and taps at the moment it falls
  'stonemason.throw': { fade: 0.1, keys: [
    { at: -1, ...MAUL_REST },
    { at: -0.86, body: [0.3, -0.25, 0, 0, -0.2, 0.05, 0.96], chest: [0.35, -0.2, 0], head: [-0.2, 0.2, 0], jaw: [0.2, 0, 0], ...over(HAFT, 1.5, 0.1, 0.05), ...both('arm', [-0.6, 0, 0]), ...both('leg', [-0.3, 0, 0.15]) },
    { at: -0.7, body: [-0.22, 0, 0, 0, 0.05, -0.15, 1.03], chest: [-0.3, 0, 0], head: [-0.35, 0, 0], jaw: [0.6, 0, 0], ...over(HAFT, -0.55, HAFT.rise * 0.9, -0.35), ...both('arm', [-1.9, 0, 0.15]), 'leg.L': [-0.35, 0, 0.05], 'leg.R': [0.3, 0, 0] },
    { at: -0.62, body: [-0.26, 0, 0, 0, 0.07, -0.18, 1.04], chest: [-0.34, 0, 0], ...over(HAFT, -0.75, HAFT.rise, -0.4) },
    { at: -0.53, body: [0.18, 0, 0, 0, 0, 0.18], chest: [0.2, 0, 0], head: [-0.4, 0, 0], jaw: [0.9, 0, 0], ...over(HAFT, 0.75, HAFT.rise * 0.8, 0.1), ...both('arm', [-1.4, 0, 0]), 'leg.L': [-0.45, 0, 0.05], 'leg.R': [0.4, 0, 0] },
    { at: -0.35, body: [0.1, 0.1, 0, 0, -0.08, 0.08], chest: [0.12, 0.1, 0], head: [-0.35, 0, 0], jaw: [0.3, 0, 0], ...flat(HAFT, 0.8, 0.1, 0.05), ...both('arm', [-0.4, 0, 0]) },
    { at: -0.1, body: [-0.06, 0, 0, 0, 0.05, 0], chest: [-0.08, 0, 0], head: [-0.25, 0, 0], maul: [0, 0, -0.2, 0, 0.42, 0.05], ...both('arm', [-0.4, 0, 0.05]), 'leg.L': [0, 0, 0], 'leg.R': [0, 0, 0] },
    { at: 0, body: [0.12, 0, 0, 0, -0.14, 0.03, 0.96], chest: [0.16, 0, 0], head: [-0.1, 0, 0], jaw: [0.6, 0, 0], maul: [0, 0, 0, 0, -0.03, 0.02], ...both('arm', [0, 0, 0.05]), ...both('leg', [-0.15, 0, 0.12]) },
    { at: 0.5, body: [0.02, 0, 0.04], jaw: [0.4, 0, 0], head: [-0.1, 0, 0.08] },
    { at: 1, ...MAUL_REST },
  ] },
  // wound all the way back, sledge near the ground behind; carries it around and can't stop it for long
  'stonemason.sweep': { fade: 0.1, keys: [
    { at: -1, ...MAUL_REST },
    { at: -0.55, body: [0.1, -0.5, 0.05, 0, -0.14, -0.05], chest: [0.08, -0.5, 0], head: [0, 0.8, 0], jaw: [0.3, 0, 0], ...flat(HAFT, -0.7, -0.1, 0), ...both('arm', [-0.3, 0, 0]), 'leg.L': [-0.4, 0, 0.1], 'leg.R': [0.3, 0, -0.1] },
    { at: -0.15, body: [0.16, -0.8, 0.08, 0, -0.24, -0.1, 0.97], chest: [0.1, -0.7, 0], head: [0, 1.1, 0], jaw: [0.75, 0, 0], ...flat(HAFT, -1.1, -0.15, 0) },
    { at: 0, body: [0.12, 0.35, -0.05, 0, -0.14, 0.14], chest: [0.15, 0.35, 0], head: [-0.1, -0.3, 0], jaw: [0.4, 0, 0], ...flat(HAFT, 1.5, 0.15, 0.1), ...both('arm', [-0.7, 0, -0.05]), 'leg.L': [-0.45, 0, 0.1], 'leg.R': [0.4, 0, -0.1] },
    { at: 0.16, body: [0.08, 0.9, -0.1, 0, -0.1, 0.1], chest: [0.1, 0.65, 0], head: [0, -0.7, 0], ...flat(HAFT, 2.6, 0.2, 0) },
    { at: 0.4, body: [-0.05, 1.05, -0.14, 0.05, -0.06, 0], chest: [0, 0.7, -0.05], head: [0.1, -0.8, 0.1], jaw: [0.6, 0, 0], ...flat(HAFT, 2.9, 0.1, 0) },
    { at: 0.72, body: [0.05, 0.3, 0, 0, -0.05, 0], chest: [0.05, 0.2, 0], head: [0, -0.2, 0], ...flat(HAFT, 1.0, 0, 0), ...both('arm', [-0.2, 0, 0]), 'leg.L': [0, 0, 0], 'leg.R': [0, 0, 0] },
    { at: 1, ...MAUL_REST },
  ] },
  idle: { loop: true, keys: [
    { at: 0, ...MAUL_REST, body: [0.02, 0.03, 0.02] },
    { at: 0.3, body: [-0.02, 0, 0, 0, 0.02, 0, 1.015], chest: [-0.04, 0.02, 0, 0, 0.02, 0, 1.02], head: [0, 0.14, 0.04], jaw: [0.18, 0, 0], maul: [0.02, 0, 0.02, 0, -0.01, 0], ...both('arm', [-0.03, 0, 0.03]) },
    { at: 0.55, body: [0.02, -0.03, -0.02], chest: [0.02, 0, 0], head: [0.05, -0.05, 0], jaw: [0.04, 0, 0], maul: [0, 0, 0], ...both('arm', [0, 0, 0]) },
    // regrips and taps
    { at: 0.72, maul: [0.05, 0, -0.16, 0, 0.12, 0], head: [0, -0.16, -0.04], jaw: [0.14, 0, 0], chest: [-0.03, -0.03, 0] },
    { at: 0.79, maul: [0, 0, 0.02, 0, -0.02, 0], chest: [0.05, 0, 0], head: [0.06, -0.12, 0] },
  ] },
  run: trudge(() => ({})),
};
const FOOT: [number, number, number][] = [[0.5, 0, 0.06], [0.56, 0.01, 0.38], [0.46, 0.01, -0.26]];
export const stonemasonKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), STONEMASON, { stride: 1.75, breath: 3, flinch: 'chest', paws: paws('foot', FOOT, [-0.06, 0.36], [0.44, 0.86]) });
