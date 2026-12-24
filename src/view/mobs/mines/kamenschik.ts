// Каменщик: опирается на кувалду, бьёт ею в пол через голову.
import { mobKind, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, paws, type Clips } from '../common/moves.ts';
import { heavy, MAUL_REST, strikes, trudge } from './maul.ts';

export const KAMENSCHIK: Clips = {
  ...heavy(MAUL_REST, 0.42), ...strikes({ up: -2.13, rise: 1.15, rest: MAUL_REST }),
  idle: { loop: true, keys: [
    { at: 0, ...MAUL_REST, body: [0.02, 0.03, 0.02] },
    { at: 0.3, body: [-0.02, 0, 0, 0, 0.02, 0, 1.015], chest: [-0.04, 0.02, 0, 0, 0.02, 0, 1.02], head: [0, 0.14, 0.04], jaw: [0.18, 0, 0], maul: [0.02, 0, 0.02, 0, -0.01, 0], ...both('arm', [-0.03, 0, 0.03]) },
    { at: 0.55, body: [0.02, -0.03, -0.02], chest: [0.02, 0, 0], head: [0.05, -0.05, 0], jaw: [0.04, 0, 0], maul: [0, 0, 0], ...both('arm', [0, 0, 0]) },
    // перехватывает и пристукивает
    { at: 0.72, maul: [0.05, 0, -0.16, 0, 0.12, 0], head: [0, -0.16, -0.04], jaw: [0.14, 0, 0], chest: [-0.03, -0.03, 0] },
    { at: 0.79, maul: [0, 0, 0.02, 0, -0.02, 0], chest: [0.05, 0, 0], head: [0.06, -0.12, 0] },
  ] },
  run: trudge(() => ({})),
};
const FOOT: [number, number, number][] = [[0.5, 0, 0.06], [0.56, 0.01, 0.38], [0.46, 0.01, -0.26]];
export const kamenschikKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), KAMENSCHIK, { stride: 1.75, breath: 3, flinch: 'chest', paws: paws('foot', FOOT, [-0.06, 0.36], [0.44, 0.86]) });
