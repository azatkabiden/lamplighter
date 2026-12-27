// Rustle: hits and run are in src/view/anim/rustle.ts, here is what isn't there.
import { mobKind, type MobKind } from '../../anim/clips.ts';
import { PAWS, RUSTLE as BASE } from '../../anim/rustle.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { general, type Clips } from './moves.ts';

export const RUSTLE: Clips = { ...general(['body', 'jaw', 'tuft', 'arm.L', 'arm.R', 'fore.L', 'fore.R', 'leg.L', 'leg.R', 'foot.L', 'foot.R', 'ear.L', 'ear.R'], { low: 0.12, far: 0.42 }), ...BASE };
export const rustleKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), RUSTLE, { stride: 1.15, breath: 1.7, paws: PAWS });
