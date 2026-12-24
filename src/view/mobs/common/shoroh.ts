// Шорох: удары и бег лежат в src/view/anim/shoroh.ts, здесь то, чего там нет.
import { mobKind, type MobKind } from '../../anim/clips.ts';
import { PAWS, SHOROH as BASE } from '../../anim/shoroh.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { general, type Clips } from './moves.ts';

export const SHOROH: Clips = { ...general(['body', 'jaw', 'tuft', 'arm.L', 'arm.R', 'fore.L', 'fore.R', 'leg.L', 'leg.R', 'foot.L', 'foot.R', 'ear.L', 'ear.R'], { low: 0.12, far: 0.42 }), ...BASE };
export const shorohKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), SHOROH, { stride: 1.15, breath: 1.7, paws: PAWS });
