// Old Man Stump motions. Heavy: gathers long, strikes at once, then still sways. The face acts in every key.
import type { ClipKey, MobKind } from '../../anim/clips.ts';
import { mobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, paws, type Clips } from '../../mobs/common/moves.ts';

/** Face. brow: 1 angry, −1 surprised or hurt; lid: 0 open, 1 asleep; jaw open, glad. */
const mood = (brow: number, lid: number, jaw: number) => ({
  ...both('brow', [0.06 * brow, 0, 0.2 * brow, -0.02 * brow, -0.1 * brow, 0.03 * brow]), ...both('lid', [0, 0, 0, 0, 0.03 * lid, 0.08 * lid, 1 + 0.75 * lid]), jaw: [jaw, 0, 0, 0, -0.12 * jaw, 0], ...both('stache', [-0.12 * jaw, 0, 0.3 * jaw]),
}) as const;
const STAND = { ...calm('base', 'trunk', 'beard', 'crown', 'nose', 'arm*', 'fore*', 'fist*', 'front*', 'side*', 'back*'), top: [-0.08, 0, 0], ...mood(0.35, 0.05, 0.04) } as const;
/** Sleeping stump: roots drawn in, arms hugging the trunk, eyes shut. k: inhale. */
const asleep = (k: number, brow = 0.7) => ({
  base: [0, 0, 0, 0, -0.16, 0], trunk: [0.02, 0, 0, 0, -0.1, 0, 0.93 + 0.03 * k], top: [0.14 - 0.03 * k, 0.05, 0.03, 0, -0.08, 0, 0.97 + 0.03 * k], ...mood(brow, 1, 0.02 + 0.07 * k), beard: [0.05 * k, 0, 0], crown: [0.05, 0, 0.02 * k], nose: [0.05 * k, 0, 0],
  ...both('arm', [-0.5, -0.35, -0.42, -0.12, -0.12, 0.1]), ...both('fore', [-0.35, -0.75, -0.35]), ...both('fist', [0.1, -0.3, 0]), ...both('front', [0.05, 0, 0.1, -0.2, 0, -0.2]), ...both('side', [0, 0, 0.12, -0.35, 0, 0]), ...both('back', [0, 0, 0.05, -0.15, 0, 0.25]),
}) as const;
/** Fists overhead, body back. */
const overhead = (k: number) => ({ base: [-0.1 * k, 0, 0], trunk: [-0.18 * k, 0, 0, 0, 0.05 * k, 0, 1 + 0.06 * k], top: [-0.3 * k, 0, 0, 0, 0.03 * k, 0, 1 + 0.05 * k], ...both('arm', [-1.9 * k, 0, 0.55 * k]), ...both('fore', [-0.75 * k, 0, 0.25 * k]), ...both('front', [-0.2 * k, 0, 0]) }) as const;
/** Fists in ground in front. */
const planted = (k: number) => ({ base: [0.1 * k, 0, 0, 0, -0.05 * k, 0.12 * k], trunk: [0.22 * k, 0, 0, 0, -0.08 * k, 0, 1 - 0.1 * k], top: [0.2 * k, 0, 0, 0, -0.04 * k, 0, 1 - 0.05 * k], ...both('arm', [-0.72 * k, 0, -0.1 * k]), ...both('fore', [-0.12 * k, 0, -0.15 * k]), ...both('fist', [0.35 * k, 0, 0]) }) as const;
/** Curled into a block before rolling. */
const TUCK = { trunk: [0.05, 0, 0, 0, -0.05, 0, 0.96], top: [0.1, 0, 0, 0, -0.05, 0, 0.96], ...mood(1, 0.75, 0), ...both('arm', [-0.7, -0.4, -0.4, -0.15, 0, 0.05]), ...both('fore', [-0.5, -0.9, -0.3]), ...both('front', [-0.5, 0, 0.3, -0.25, 0.25, -0.35]), ...both('side', [0, 0, 0.75, -0.45, 0.2, 0]), ...both('back', [0.5, 0, 0.3, -0.2, 0.25, 0.4]) } as const;
const shake = (from: number, to: number, n: number, f: (s: number, i: number) => Omit<ClipKey, 'at'>): ClipKey[] => Array.from({ length: n }, (_, i) => ({ at: from + ((to - from) * i) / (n - 1), ...f(i % 2 ? 1 : -1, i) }) as ClipKey);

export const STUMP: Clips = {
  // grumbles into mustache: breathes, glances, blinks
  idle: { loop: true, keys: [
    { at: 0, ...STAND },
    { at: 0.24, trunk: [0, 0, 0, 0, 0.02, 0, 1.03], top: [-0.12, 0.08, 0.02, 0, 0.02, 0, 1.025], ...mood(0.6, 0.1, 0.14), beard: [0.08, 0, 0.04], crown: [-0.04, 0, 0.03], ...both('arm', [0.04, 0, 0.05]), nose: [-0.06, 0, 0] },
    { at: 0.4, top: [-0.1, 0.12, 0.02], ...mood(0.2, 0.05, 0.05), 'brow.L': [0, 0, -0.14, 0, 0.09, 0] },
    { at: 0.46, ...both('lid', [0, 0, 0, 0, 0.03, 0.08, 1.75]) }, { at: 0.51, ...both('lid', [0, 0, 0]) },
    { at: 0.7, trunk: [0.01, 0, 0, 0, -0.01, 0, 0.99], top: [-0.05, -0.1, -0.02, 0, 0, 0, 0.99], ...mood(0.8, 0.2, 0.1), beard: [-0.05, 0, -0.04], crown: [0.03, 0, -0.03], ...both('arm', [-0.03, 0, 0]), nose: [0.05, 0, 0] },
  ] },
  // waddles on roots like a chest on its corners
  run: { loop: true, keys: ([[0, 1], [0.5, -1]] as const).flatMap(([at, k]): ClipKey[] => {
    const [A, B] = k > 0 ? ['L', 'R'] : ['R', 'L'];
    return [
      { at, base: [0.03, 0.16 * k, 0.03 * k, 0, -0.03, 0], trunk: [0.04, 0.06 * k, 0.02 * k, 0, -0.04, 0, 0.95], top: [-0.02, -0.16 * k, 0.03 * k, 0, 0, 0, 0.97], ...mood(0.7, 0.05, 0.1), crown: [0.08, 0, 0.06 * k], beard: [0.12, 0, 0], [`arm.${A}`]: [0.4, 0, 0.05 * k], [`arm.${B}`]: [-0.5, 0, -0.05 * k], [`fore.${B}`]: [-0.35, 0, 0], [`fore.${A}`]: [0, 0, 0], [`front.${A}`]: [-0.18, 0, 0], [`front.${B}`]: [0.12, 0, 0], [`back.${B}`]: [-0.18, 0, 0], [`back.${A}`]: [0.12, 0, 0] },
      { at: at + 0.25, base: [0, 0, 0.13 * k, 0.05 * k, 0.07, 0], trunk: [0, 0, 0.04 * k, 0, 0.02, 0, 1.03], top: [-0.08, 0, -0.1 * k, 0, 0, 0, 1.02], crown: [-0.06, 0, -0.08 * k], beard: [-0.1, 0, -0.08 * k], [`arm.${A}`]: [0, 0, 0.12 * k], [`arm.${B}`]: [0, 0, -0.02 * k], [`fore.${A}`]: [-0.1, 0, 0], [`fore.${B}`]: [-0.1, 0, 0], [`front.${B}`]: [-0.3, 0, -0.1 * k], [`side.${B}`]: [0, 0, 0.2 * -k], [`side.${A}`]: [0, 0, 0], [`front.${A}`]: [0, 0, 0], [`back.${B}`]: [0, 0, 0], [`back.${A}`]: [-0.25, 0, 0] },
    ];
  }) },
  // intro: climbed out as a stump, started, cracked an eye, shook off sleep and yelled "Who's stomping?"
  wake: { fade: 0.01, keys: [
    { at: -1, ...asleep(0), base: [0, 0, 0, 0, -3.6, 0] }, { at: -0.7, ...asleep(0.4), base: [0, 0, 0, 0, -0.1, 0] }, { at: -0.6, ...asleep(0) },
    ...shake(-0.46, -0.36, 4, (s) => ({ top: [0.1, 0.06 * s, 0.05 * s, 0, -0.06, 0], crown: [0, 0, 0.12 * s] })),
    { at: -0.28, 'lid.L': [0.05, 0, 0, 0, -0.05, 0.02], 'brow.L': [0, 0, -0.2, 0, 0.12, 0], top: [0.04, 0.16, 0.05, 0, -0.05, 0] },
    { at: -0.16, 'lid.R': [0.05, 0, 0, 0, -0.05, 0.02], 'brow.R': [0, 0, 0.2, 0, 0.12, 0], top: [0.04, -0.18, -0.05, 0, -0.05, 0] },
    { at: -0.05, ...planted(0.7), ...mood(1, 0, 0), ...calm('front*', 'side*', 'back*') },
    { at: 0.1, base: [0, 0, 0, 0, 0.12, 0], trunk: [-0.1, 0, 0, 0, 0.06, 0, 1.1], top: [-0.26, 0, 0, 0, 0.05, 0, 1.08], ...mood(1, -0.2, 0.6), beard: [-0.1, 0, 0], ...both('arm', [-0.9, 0, 0.95]), ...both('fore', [-0.5, 0, 0.3]), ...both('fist', [0, 0, 0]), crown: [-0.2, 0, 0] },
    ...shake(0.2, 0.52, 6, (s) => ({ top: [-0.22, 0.1 * s, 0.06 * s, 0, 0.05, 0, 1.06], crown: [-0.1, 0, 0.12 * s], beard: [-0.1, 0, 0.12 * s] })),
    { at: 0.74, ...planted(0.25), ...mood(0.9, 0.1, 0.1), beard: [0.1, 0, 0] }, { at: 1, ...STAND },
  ] },
  // popped up at a new spot (Night)
  rouse: { fade: 0.01, keys: [{ at: -1, ...asleep(0), base: [0, 0, 0, 0, -3.4, 0] }, { at: 0, ...STAND, base: [0, 0, 0, 0, 0.16, 0], trunk: [-0.05, 0, 0, 0, 0, 0, 1.12], ...both('arm', [-0.4, 0, 0.4]) }, { at: 0.35, trunk: [0.05, 0, 0, 0, -0.05, 0, 0.92], base: [0, 0, 0], ...both('arm', [0, 0, 0.05]) }, { at: 1, ...STAND }] },
  'stump.roots': { fade: 0.1, keys: [
    { at: -1, ...STAND }, { at: -0.72, ...planted(0.35), ...mood(1, 0.2, 0) },
    { at: -0.3, ...overhead(0.95), ...mood(0.7, 0, 0.35), crown: [0.12, 0, 0], beard: [-0.25, 0, 0] }, { at: -0.12, ...overhead(1.08), ...mood(1, 0, 0.5) },
    { at: 0, ...planted(1.2), ...mood(1, 0.4, 0.1), crown: [0.35, 0, 0], beard: [0.3, 0, 0] },
    ...shake(0.12, 0.5, 5, (s, i) => ({ ...planted(1.15 - i * 0.05), top: [0.2, 0.05 * s, 0.05 * s, 0, -0.05, 0, 0.95], crown: [0.1, 0, 0.1 * s] })), { at: 1, ...STAND },
  ] },
  // one right-hand windup: whole body goes back and aside, then follows the fist
  'stump.fist': { fade: 0.1, keys: [
    { at: -1, ...STAND }, { at: -0.7, trunk: [0.08, 0.1, 0, 0, -0.04, 0, 0.95], top: [0.05, 0.18, 0], ...mood(1, 0.1, 0), 'arm.R': [-0.4, 0, 0] },
    { at: -0.32, base: [-0.06, -0.1, 0.05], trunk: [-0.14, -0.25, 0.06, 0, 0.03, 0, 1.04], top: [-0.24, -0.4, 0.05, 0, 0, 0, 1.04], ...mood(0.6, 0, 0.4), 'arm.R': [-2.1, 0.1, -0.5], 'fore.R': [-0.95, 0, -0.1], 'fist.R': [-0.3, 0, 0], 'arm.L': [-0.45, 0, 0.35], 'fore.L': [-0.5, 0, 0], crown: [0.1, 0, 0.1] },
    { at: -0.1, top: [-0.3, -0.48, 0.06, 0, 0, 0, 1.05], 'arm.R': [-2.35, 0.15, -0.55], ...mood(1, 0, 0.6) },
    { at: 0, base: [0.14, 0.1, 0, 0, -0.04, 0.22], trunk: [0.26, 0.22, -0.05, 0, -0.08, 0, 0.92], top: [0.28, 0.32, 0, 0, -0.04, 0, 0.95], ...mood(1, 0.5, 0.05), 'arm.R': [-1.05, 0.2, 0.1, 0, 0, 0, 1.25], 'fore.R': [-0.1, 0, 0.1, 0, 0, 0, 1.3], 'fist.R': [0.3, 0, 0], 'arm.L': [0.4, 0, 0.3], crown: [0.4, 0, 0], beard: [0.35, 0, 0] },
    { at: 0.18, base: [0.1, 0.1, 0, 0, 0, 0.18], trunk: [0.22, 0.2, -0.05, 0, -0.04, 0, 0.97] }, { at: 0.5, trunk: [0.14, 0.12, 0, 0, -0.03, 0, 0.98], top: [0.1, 0.15, 0.04], 'arm.R': [-0.6, 0.1, 0], 'fore.R': [-0.35, 0, 0], ...mood(0.5, 0.1, 0.15) }, { at: 1, ...STAND },
  ] },
  // takes air, swells and shakes his head: pine cones fly from the branches
  'stump.cones': { fade: 0.1, keys: [
    { at: -1, ...STAND }, { at: -0.35, trunk: [-0.08, 0, 0, 0, 0.02, 0, 1.08], top: [-0.36, 0, 0, 0, 0.04, 0, 1.1], ...mood(-0.8, -0.1, 0.05), crown: [-0.25, 0, 0], ...both('arm', [0.3, 0, 0.35]), ...both('fore', [-0.3, 0, 0]), beard: [-0.2, 0, 0], nose: [-0.15, 0, 0] },
    ...shake(-0.3, -0.12, 4, (s) => ({ top: [-0.36, 0.1 * s, 0.06 * s, 0, 0.04, 0, 1.1], crown: [-0.25, 0, 0.16 * s] })),
    { at: 0, trunk: [0.14, 0, 0, 0, -0.05, 0, 0.94], top: [0.34, 0, 0, 0, -0.03, 0, 0.95], ...mood(1, 0.6, 0.6), crown: [0.55, 0, 0], ...both('arm', [0.55, 0, 0.5]), beard: [-0.35, 0, 0] },
    { at: 0.3, top: [0.2, 0, 0.05], crown: [-0.1, 0, 0.06], ...mood(0.8, 0.1, 0.3) }, { at: 1, ...STAND },
  ] },
  // index.ts computes the roll itself, here he's tucked and curled
  'stump.roll': { fade: 0.12, keys: [
    { at: -1, ...STAND }, { at: -0.7, ...overhead(0.35), ...mood(-0.6, 0, 0.5) }, { at: -0.4, ...planted(0.5), ...mood(1, 0.1, 0) }, { at: -0.18, ...TUCK }, { at: 0.72, ...TUCK },
    { at: 0.84, ...STAND, base: [0, 0.1, 0.1, 0, 0.05, 0], ...both('arm', [0.1, 0, 0.7]), ...mood(-1, -0.1, 0.4) }, { at: 0.92, base: [0, 0, -0.07], ...both('arm', [0, 0, 0.3]) }, { at: 1, ...STAND },
  ] },
  // drives fists into ground and holds: roots go in a ring
  'stump.ring': { fade: 0.1, keys: [
    { at: -1, ...planted(0.6), ...mood(1, 0.2, 0) }, { at: -0.55, ...overhead(0.75), ...mood(0.8, 0, 0.5), beard: [-0.2, 0, 0] },
    ...shake(-0.5, -0.12, 5, (s, i) => ({ ...overhead(0.8 + i * 0.07), top: [-0.3, 0.05 * s, 0.05 * s, 0, 0.03, 0, 1.06], crown: [0.1, 0, 0.13 * s] })),
    { at: 0, ...planted(1.35), ...mood(1, 0.7, 0), crown: [0.35, 0, 0], beard: [0.3, 0, 0], base: [0.06, 0, 0, 0, -0.2, 0.05] }, { at: 0.5, ...planted(1.1), base: [0.04, 0, 0, 0, -0.12, 0.05] }, { at: 1, ...planted(0.6) },
  ] },
  // spent: the shoot drew his sap, fists stuck in ground
  bound: { loop: true, fade: 0.3, keys: [0, 0.5].map((at, i) => ({ at, ...planted(i ? 0.95 : 1.15), ...mood(-1, i ? 0.45 : 0.6, i ? 0.5 : 0.2), beard: [i ? -0.15 : 0.1, 0, 0], crown: [0.1, 0, i ? 0.05 : -0.05] }) as ClipKey) },
  stun: { loop: true, fade: 0.15, keys: [0, 0.25, 0.5, 0.75].map((at) => { const s = Math.sin(at * 6.2832), c = Math.cos(at * 6.2832); return { at, base: [0.03 * c, 0, 0.05 * s, 0, -0.08, 0], trunk: [0.05 + 0.06 * c, 0, 0.1 * s, 0, -0.06, 0, 0.95], top: [0.08 + 0.12 * c, 0.1 * s, 0.17 * s], ...mood(-1.1, 0.55, 0.55), 'lid.L': [0.1, 0, 0, 0, -0.08, 0.03], beard: [0.1 * c, 0, 0.2 * s], crown: [0.15 * c, 0, 0.2 * s], ...both('arm', [0.1, 0, 0.3]), ...both('fore', [0.1, 0, 0.1]), ...both('front', [0, 0, 0.12]), ...both('side', [0, 0, 0.1]) } as ClipKey; }) },
  // calls Rustles
  call: { fade: 0.12, keys: [{ at: -1, ...STAND }, { at: -0.2, ...planted(0.5), ...mood(1, 0.2, 0) }, { at: 0, top: [-0.32, 0, 0, 0, 0.05, 0, 1.08], ...mood(0.6, 0, 0.8), ...both('arm', [-0.6, 0, 0.9]), beard: [-0.3, 0, 0] }, ...shake(0.1, 0.6, 5, (s) => ({ top: [-0.3, 0.12 * s, 0.05 * s, 0, 0.05, 0, 1.06], crown: [0, 0, 0.12 * s] })), { at: 1, ...STAND }] },
  // form change: cramped, bark cracks, straightened with a roar
  change: { fade: 0.15, keys: [
    { at: -1, ...STAND }, { at: -0.75, ...planted(0.8), ...mood(-1, 0.8, 0.1), ...both('arm', [-0.9, -0.3, -0.5]), ...both('fore', [-0.6, -0.6, -0.3]) },
    ...shake(-0.65, -0.12, 8, (s, i) => ({ trunk: [0.2, 0.04 * s, 0.05 * s, 0, -0.08 - 0.01 * i, 0, 0.92 - 0.01 * i], top: [0.24, 0.08 * s, 0.07 * s, 0, -0.05, 0, 0.94], crown: [0.1, 0, 0.18 * s], beard: [0, 0, 0.15 * s] })),
    { at: 0.02, base: [0, 0, 0, 0, 0.2, 0], trunk: [-0.16, 0, 0, 0, 0.08, 0, 1.14], top: [-0.34, 0, 0, 0, 0.06, 0, 1.12], ...mood(1.2, -0.2, 0.6), ...both('arm', [-0.7, 0, 1.25]), ...both('fore', [-0.4, 0, 0.4]), beard: [-0.1, 0, 0], crown: [-0.3, 0, 0] },
    ...shake(0.12, 0.6, 7, (s) => ({ base: [0, 0, 0, 0, 0.02, 0], top: [-0.3, 0.12 * s, 0.07 * s, 0, 0.05, 0, 1.09], crown: [-0.1, 0, 0.16 * s], beard: [-0.1, 0, 0.16 * s], ...both('arm', [-0.6, 0, 1.1 + 0.08 * s]) })),
    { at: 0.8, ...planted(0.3), ...mood(1, 0.1, 0.1) }, { at: 1, ...STAND },
  ] },
  // staggers, anger leaves, sits, yawns and falls asleep: the last key is the start of sleep
  death: { fade: 0.1, keys: [
    { at: -1, ...overhead(0.5), ...mood(-1, -0.1, 0.7) }, { at: -0.6, base: [0, 0.1, 0.12], trunk: [0, 0, 0.1], top: [-0.1, 0.2, 0.15], ...both('arm', [-0.2, 0, 0.6]), ...both('fore', [0, 0, 0]), ...mood(-1, 0.3, 0.4), crown: [0, 0, -0.2] },
    { at: -0.2, base: [0, -0.1, -0.12], trunk: [0.05, 0, -0.1], top: [0, -0.2, -0.14], crown: [0, 0, 0.2] }, { at: 0, ...planted(0.7), ...mood(-0.6, 0.5, 0.1), base: [0, 0, 0, 0, -0.14, 0] },
    { at: 0.25, ...STAND, top: [-0.05, 0.12, 0.05], ...mood(-1.1, 0.1, 0.1), ...both('arm', [0, 0, 0.05]) }, { at: 0.45, top: [-0.3, 0, 0, 0, 0.04, 0, 1.06], ...mood(-1, 0.85, 0.7), ...both('arm', [-0.5, 0, 0.7]), beard: [-0.3, 0, 0] },
    { at: 0.62, top: [0, 0, 0], ...mood(-0.7, 0.8, 0.1), ...both('arm', [-0.2, 0, 0.1]) }, { at: 1, ...asleep(0, -0.7) },
  ] },
  /** Kindly sleep: brows raised, snoring softly. */
  kind: { loop: true, fade: 0.3, keys: [{ at: 0, ...asleep(0, -0.7) }, { at: 0.42, ...asleep(1, -0.7) }] },
};
export const stumpKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), STUMP, { stride: 2.6, breath: 3.4, flinch: 'top', paws: [...paws('front', [[1.42, 0.02, 1.72], [1.2, 0.02, 1.4]]), ...paws('back', [[1.3, 0.02, -1.85]]), ...paws('side', [[2.12, 0.02, -0.3]])] });
