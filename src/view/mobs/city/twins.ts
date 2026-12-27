// The Twins: walk a ballet step on tiptoe, blade behind the back like a cane. Under a gaze they freeze in a window-display pose. Pincers: lunge, blades close on the hero.
import { mobKind, type Bend, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, general, type Clips } from '../common/moves.ts';

const NAMES = ['body', 'chest', 'head', 'jaw', 'hat', 'tail.L', 'tail.R', 'arm.L', 'arm.R', 'fore.L', 'fore.R', 'leg.L', 'leg.R', 'shin.L', 'shin.R', 'foot.L', 'foot.R'], REST = calm('body', 'chest', 'head', 'jaw', 'hat', 'tail*', 'arm*', 'fore*', 'leg*', 'shin*', 'foot*');
const leg = (s: string, hip: number, knee: number, toe = 0, side = 0): Record<string, Bend> => ({ [`leg.${s}`]: [hip, 0, s === 'L' ? side : -side], [`shin.${s}`]: [knee, 0, 0], [`foot.${s}`]: [-(hip + knee) + toe, 0, s === 'L' ? -side : side] });
/** Display pose: hand at top hat, blade to floor, foot on toe. */
const POSE: Record<string, Bend> = { body: [0, 0.1, 0.03], chest: [-0.05, 0.12, 0], head: [0, -0.2, 0.12], jaw: [0, 0, 0], hat: [0, 0, 0], ...both('tail', [0, 0, 0]), 'arm.L': [-1.9, 0, 0.75], 'fore.L': [-1.6, 0, -0.5], 'arm.R': [0.15, 0, -0.25], 'fore.R': [0.45, 0, 0], ...leg('L', 0, 0), ...leg('R', 0.12, 0.3, 0.55) };
export const TWINS: Clips = {
  ...general(NAMES, { low: 0.3, far: 0.9, heavy: true }),
  // last bow: top hat to foot, knees gave way, fell face down on the coattails
  death: { fade: 0.08, keys: [
    { at: -1, body: [-0.15, 0, 0, 0, 0.03, -0.08], chest: [-0.3, 0, 0], head: [-0.4, 0, 0], jaw: [0.9, 0, 0], hat: [-0.3, 0, 0.1, 0, 0.12, 0], 'arm.L': [-1.4, 0, 0.9], 'arm.R': [-1.0, 0, -1.0] },
    { at: -0.45, body: [0.1, 0.1, 0.08, 0, -0.1, 0], chest: [0.35, 0, 0], head: [0.3, 0, 0.3], jaw: [0.4, 0, 0], hat: [0.5, 0, 0.3, 0.1, 0.3, 0.2], 'arm.L': [-0.8, 0, -0.5], 'fore.L': [-1.0, 0, -0.6], 'arm.R': [0.3, 0, -1.2], ...leg('L', -0.4, 0.6), ...leg('R', 0.2, 0.7, 0.4) },
    { at: -0.05, body: [0.1, 0.1, 0.05, 0, -0.56, -0.05], chest: [0.5, 0, 0.1], head: [0.4, 0, 0.3], hat: [1.2, 0, 0.6, 0.2, 0.05, 0.6], ...both('tail', [0.5, 0, 0.3]), 'arm.L': [-0.4, 0, 0.2], 'arm.R': [-0.4, 0, -0.8], ...leg('L', -0.2, 1.7, 0.7), ...leg('R', 0, 1.6, 0.7) },
    { at: 0.3, body: [1.25, 0.15, 0.05, 0, -0.98, 0.1], chest: [0.15, 0, 0.1], head: [-0.2, 0.6, 0.2], jaw: [0.25, 0, 0], hat: [0.6, 0, 1.0, 0.45, 0.3, 0.1], ...both('tail', [-0.2, 0, 0.3]), 'arm.L': [-2.2, 0, 0.6], 'arm.R': [-1.8, 0, -0.8], 'fore.L': [-0.3, 0, 0], ...leg('L', 0.2, 0.2, 1.1), ...leg('R', 0.1, 0.4, 1.1) },
    { at: 1, body: [1.36, 0.15, 0.05, 0, -1.03, 0.1, 0.94], jaw: [0.1, 0, 0] },
  ] },
  sleep: { loop: true, keys: [0, 0.5].map((at, i) => ({ at, body: [0, 0, 0] as Bend, chest: [0.4, 0, 0] as Bend, head: [i ? 0.5 : 0.56, 0, 0.15] as Bend, jaw: [i ? 0.14 : 0.02, 0, 0] as Bend, hat: [0.15, 0, 0] as Bend, 'arm.L': [-0.35, 0, -0.05] as Bend, 'arm.R': [-0.25, 0, 0] as Bend, 'fore.L': [0.4, 0, 0] as Bend, 'fore.R': [0.8, 0, 0] as Bend })) },
  // bows to the audience, straightens the top hat
  idle: { loop: true, keys: [
    { at: 0, body: [0, 0.06, 0.02], chest: [0, 0, 0], head: [0, 0.12, 0.05], jaw: [0.02, 0, 0], hat: [0, 0, 0], ...both('tail', [0, 0, 0]), 'arm.L': [0, 0, 0.1], 'fore.L': [0, 0, 0], 'arm.R': [0.1, 0, -0.1], 'fore.R': [0.35, 0, 0] },
    { at: 0.25, body: [-0.02, 0, 0, 0, 0.012, 0], chest: [-0.05, 0, 0, 0, 0, 0, 1.015], head: [-0.03, -0.1, -0.05], jaw: [0.1, 0, 0], ...both('tail', [0.06, 0, 0.03]), 'arm.L': [-0.1, 0, 0.2] },
    { at: 0.5, body: [0, -0.06, -0.02], chest: [0, 0, 0], head: [0, -0.2, -0.1], jaw: [0.02, 0, 0], 'arm.L': [0, 0, 0.1], 'fore.L': [0, 0, 0] },
    { at: 0.62, head: [0, 0.1, 0.1], 'arm.L': [-1.9, 0, 0.6], 'fore.L': [-1.5, 0, -0.4] }, { at: 0.7, chest: [0.16, 0, 0], head: [0.24, 0.1, 0.1], hat: [0.16, 0, 0], 'arm.L': [-1.8, 0, 0.55] }, { at: 0.8, chest: [0, 0, 0], head: [-0.06, 0, 0], hat: [0, 0, 0], jaw: [0.2, 0, 0], 'arm.L': [-1.2, 0, 0.7], 'fore.L': [-0.4, 0, 0] },
  ] },
  run: { loop: true, keys: ([[0, 1], [0.5, -1]] as const).flatMap(([at, k]) => {
    const [A, B] = k > 0 ? ['L', 'R'] : ['R', 'L'];
    return [
      { at, body: [0.1, 0.1 * k, -0.03 * k, 0, -0.08, 0] as Bend, chest: [0.05, -0.1 * k, 0] as Bend, head: [-0.12, 0, 0.1 * k] as Bend, jaw: [0.05, 0, 0] as Bend, hat: [0.05, 0, 0] as Bend, ...both('tail', [0.35, 0, 0.05]), 'arm.L': [-0.3 + 0.35 * k, 0, 0.5] as Bend, 'fore.L': [-0.4, 0, 0.2] as Bend, 'arm.R': [0.6, 0, -0.3] as Bend, 'fore.R': [0.9, 0, 0] as Bend, ...leg(A, -0.75, 0.12, 0.3), ...leg(B, 0.6, 0.3, 0.7) },
      { at: at + 0.24, body: [0.04, 0, 0.05 * k, 0, 0.08, 0] as Bend, chest: [0, 0, 0] as Bend, head: [-0.04, 0, -0.08 * k] as Bend, jaw: [0.14, 0, 0] as Bend, hat: [-0.08, 0, 0, 0, 0.02, 0] as Bend, ...both('tail', [0.55, 0, 0.1]), 'arm.L': [-0.3, 0, 0.7] as Bend, 'arm.R': [0.65, 0, -0.35] as Bend, ...leg(A, -0.05, 0, 0.35), ...leg(B, -0.9, 1.5, 0.5) },
    ];
  }) },
  // blade above the top hat, chops from above
  'mannequin.slam': { fade: 0.08, keys: [
    { at: -1, ...REST },
    { at: -0.6, body: [-0.04, -0.1, 0], chest: [-0.12, -0.15, 0], head: [0.05, 0.15, 0], jaw: [0.2, 0, 0], 'arm.R': [-1.9, 0, -0.2], 'fore.R': [-0.7, 0, 0], 'arm.L': [-1.5, 0, 0.1], 'fore.L': [-0.8, 0, -0.4], ...leg('L', -0.3, 0.2), ...leg('R', 0.1, 0.2) },
    { at: -0.14, body: [-0.14, -0.1, 0, 0, 0.06, -0.14], chest: [-0.28, -0.15, 0], head: [0.15, 0.1, 0], jaw: [0.8, 0, 0], hat: [-0.1, 0, 0], ...both('tail', [-0.1, 0, 0]), 'arm.R': [-2.6, 0, 0.1], 'fore.R': [-1.2, 0, 0.1], 'arm.L': [-2.1, 0, 0], 'fore.L': [-1.0, 0, -0.5] },
    { at: 0, body: [0.3, 0.05, 0, 0, -0.28, 0.24], chest: [0.4, 0.05, 0], head: [-0.4, 0, 0], jaw: [0.15, 0, 0], hat: [0.15, 0, 0, 0, 0.05, 0], ...both('tail', [0.8, 0, 0.2]), 'arm.R': [-1.2, 0, 0.15], 'fore.R': [0.6, 0, 0], 'arm.L': [-0.8, 0, -0.1], 'fore.L': [-0.3, 0, -0.3], ...leg('L', -0.95, 0.85), ...leg('R', 0.45, 0.4, 0.4) },
    { at: 0.4, body: [0.28, 0.05, 0.02, 0, -0.28, 0.22], jaw: [0.4, 0, 0], ...both('tail', [0.2, 0, 0.05]) },
    { at: 1, ...REST },
  ] },
  // pirouette: blade draws a circle on the outstretched arm
  'guard.swing': { fade: 0.08, keys: [
    { at: -1, ...REST },
    { at: -0.45, body: [0, -0.7, 0, 0, -0.04, -0.05], chest: [0, -0.4, 0], head: [0, 0.8, 0], jaw: [0.3, 0, 0], ...both('tail', [0.1, 0, 0.1]), 'arm.R': [-1.2, 0, -1.2], 'fore.R': [0.4, 0, -0.3], 'arm.L': [-1.3, 0, -0.2], 'fore.L': [-0.8, 0, -0.5] },
    { at: -0.14, body: [-0.04, -1.0, 0.04, 0, -0.08, -0.08], chest: [-0.04, -0.5, 0], head: [0, 1.0, 0], jaw: [0.7, 0, 0], 'arm.R': [-1.2, 0, -1.4] },
    { at: 0, body: [0.08, 0.35, -0.04, 0, 0.02, 0.1], chest: [0.06, 0.3, 0], head: [-0.05, -0.2, 0], jaw: [0.2, 0, 0], ...both('tail', [0.7, 0, 0.35]), 'arm.R': [-1.45, 0, 0.1], 'fore.R': [0.3, 0, 0.2], 'arm.L': [0.3, 0, 1.1], 'fore.L': [-0.1, 0, 0.2], ...leg('L', 0, 0, 0.4), ...leg('R', 0.5, 0.7, 0.5) },
    { at: 0.25, body: [0.06, 1.5, 0, 0, 0.02, 0.05], chest: [0.04, 0.5, 0], head: [0, -0.8, 0], 'arm.R': [-1.4, 0, 0.6] },
    { at: 0.6, body: [0, 0.6, 0], chest: [0, 0.1, 0], head: [0, -0.4, 0], ...both('tail', [0.15, 0, 0.05]), 'arm.R': [-0.4, 0, 0], 'arm.L': [0, 0, 0.3], ...leg('L', 0, 0), ...leg('R', 0, 0) },
    { at: 1, ...REST },
  ] },
  // draws half the scissors aside, crouches and brings it to the middle in a long lunge
  'twins.pincer': { fade: 0.1, keys: [
    { at: -1, ...REST },
    { at: -0.55, body: [0.02, -0.3, 0, 0, -0.16, -0.14], chest: [0, -0.35, 0], head: [0, 0.6, 0.1], jaw: [0.3, 0, 0], 'arm.R': [-1.35, 0, -1.0], 'fore.R': [0.5, 0, -0.2], 'arm.L': [-1.35, 0, 0.9], 'fore.L': [-0.2, 0, 0.2], ...leg('L', -0.5, 0.6), ...leg('R', 0.1, 0.55) },
    { at: -0.14, body: [0, -0.4, 0, 0, -0.26, -0.24], chest: [-0.05, -0.45, 0], head: [0.05, 0.75, 0.1], jaw: [0.9, 0, 0], hat: [-0.1, 0, 0], 'arm.R': [-1.35, 0, -1.35], 'arm.L': [-1.35, 0, 1.2] },
    { at: 0, body: [0.36, 0.3, 0, 0, -0.42, 0.42], chest: [0.12, 0.35, 0], head: [-0.4, -0.5, 0], jaw: [0.05, 0, 0], hat: [0.1, 0, 0, 0, 0.06, 0], ...both('tail', [1.0, 0, 0.25]), 'arm.R': [-1.75, 0, 0.35], 'fore.R': [0.2, 0, 0.1], 'arm.L': [0.7, 0, 0.6], 'fore.L': [0.2, 0, 0], ...leg('L', -1.15, 0.95), ...leg('R', 0.75, 0.35, 0.4) },
    { at: 0.35, body: [0.34, 0.3, 0, 0, -0.42, 0.4], ...both('tail', [0.4, 0, 0.1]), jaw: [0.35, 0, 0] },
    { at: 1, ...REST },
  ] },
  freeze: { fade: 0.05, keys: [{ at: -1, ...POSE, body: [0.1, 0.1, 0, 0, 0.05, 0] }, { at: -0.4, ...POSE, body: [-0.04, 0.1, 0.05], hat: [0, 0, 0.12] }, { at: 0, ...POSE, hat: [0, 0, -0.05] }, { at: 1, ...POSE }] },
  wake: { fade: 0.06, keys: [{ at: -1, ...POSE }, { at: -0.2, ...POSE, head: [0, 0.4, -0.15], jaw: [0.5, 0, 0] }, { at: 0.3, body: [0.08, 0, 0, 0, -0.04, 0], head: [0, 0, 0], jaw: [0.2, 0, 0], 'arm.L': [-0.5, 0, 0.3], 'fore.L': [-0.3, 0, 0], ...leg('R', 0, 0) }, { at: 1, ...REST }] },
};
const FOOT: [number, number, number][] = [[0.2, 0.005, 0.02], [0.2, 0.01, 0.24], [0.2, 0.01, -0.1]];
export const twinsKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), TWINS, { stride: 2.6, breath: 3.2, flinch: 'chest', paws: [{ bone: 'foot.L', at: FOOT, on: [-0.04, 0.36] }, { bone: 'foot.R', at: FOOT.map(([x, y, z]): [number, number, number] => [-x, y, z]), on: [0.46, 0.86] }] });
