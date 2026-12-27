// Lampthief: struts like a heron, neck bobbing, roof rattling. Snuffs by capping the flame and puffing its cheeks.
import { mobKind, type Bend, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, general, type Clips } from '../common/moves.ts';

const NAMES = ['body', 'neck', 'head', 'jaw', 'roof', 'tails', 'arm.L', 'arm.R', 'fore.L', 'fore.R', 'leg.L', 'leg.R', 'shin.L', 'shin.R', 'foot.L', 'foot.R'], REST = calm('body', 'neck', 'head', 'jaw', 'roof', 'tails', 'arm*', 'fore*', 'leg*', 'shin*', 'foot*');
/** Stilt leg: thigh, knee, foot flat. */
const pace = (s: string, hip: number, knee: number, up = 0): Record<string, Bend> => ({ [`leg.${s}`]: [hip, 0, 0], [`shin.${s}`]: [knee, 0, 0], [`foot.${s}`]: [-(hip + knee) + up, 0, 0] });
export const LAMPTHIEF: Clips = {
  ...general(NAMES, { low: 0.2, far: 0.6 }),
  // a post without roots: swayed and crashed flat on its back, roof flew off
  death: { fade: 0.05, keys: [
    { at: -1, body: [-0.15, 0, 0, 0, 0.03, -0.05], neck: [-0.4, 0, 0], head: [-0.3, 0, 0], jaw: [0.8, 0, 0], roof: [-0.2, 0, 0.1, 0, 0.12, 0], ...both('arm', [-0.9, 0, 0.7]) },
    { at: -0.3, body: [0.22, 0, 0.1, 0, -0.04, 0], neck: [0.5, 0, 0], head: [0.2, 0, 0.3], jaw: [0.5, 0, 0], roof: [0, 0, -0.2, 0, 0.18, 0], ...both('arm', [-0.4, 0, 1.0]), ...pace('L', -0.3, 0.5), ...pace('R', 0.2, 0.2) },
    { at: 0.05, body: [-0.8, 0.1, 0.05, 0, -0.42, -0.3], neck: [-0.3, 0, 0.2], head: [-0.2, 0.3, 0], roof: [-0.5, 0, 0.6, 0.1, 0.25, -0.1], ...both('arm', [-1.4, 0, 0.9]), ...pace('L', -0.5, 0.3, 0.6), ...pace('R', -0.2, 0.2, 0.4) },
    { at: 0.35, body: [-1.42, 0.12, 0.05, 0, -0.68, -0.5, 0.97], neck: [0.1, 0, 0.25], head: [0.2, 0.5, 0], jaw: [0.3, 0, 0], roof: [-0.9, 0, 1.1, 0.35, 0.1, -0.1], ...both('arm', [-1.2, 0, 1.2]) },
    { at: 1, body: [-1.5, 0.12, 0.05, 0, -0.74, -0.5, 0.88], head: [0.25, 0.6, 0], jaw: [0.15, 0, 0] },
  ] },
  // pretends to be a post, head hanging
  sleep: { loop: true, keys: [0, 0.45].map((at, i) => ({ at, body: [0.02, 0, 0, 0, -0.04, 0] as Bend, neck: [0.18, 0, 0.05] as Bend, head: [i ? 0.62 : 0.72, 0, 0.12] as Bend, jaw: [i ? 0.2 : 0.02, 0, 0] as Bend, roof: [i ? -0.08 : 0, 0, 0] as Bend, 'arm.L': [0.1, 0, -0.1] as Bend, 'arm.R': [-0.1, 0, 0] as Bend })) },
  idle: { loop: true, keys: [
    { at: 0, body: [0, 0.05, 0.03], neck: [0, 0, 0], head: [0, 0.2, 0], jaw: [0.03, 0, 0], roof: [0, 0, 0], tails: [0, 0, 0], ...both('arm', [0, 0, 0.03]) },
    { at: 0.25, body: [0.03, 0, 0, 0, 0.015, 0], neck: [0.12, 0, 0], head: [-0.08, 0, 0.1], jaw: [0.16, 0, 0], roof: [-0.05, 0, 0, 0, 0.015, 0], tails: [0.05, 0, 0] },
    { at: 0.5, body: [0, -0.05, -0.03], neck: [0, 0, 0], head: [0, -0.35, 0], jaw: [0.03, 0, 0], roof: [0, 0, 0] },
    // sniffs at another's flame: neck stretches
    { at: 0.66, neck: [0.32, 0.1, 0], head: [-0.36, 0.1, 0], jaw: [0.1, 0, 0] }, { at: 0.72, head: [-0.3, 0.1, 0.06], roof: [-0.1, 0, 0.04, 0, 0.02, 0] }, { at: 0.78, head: [-0.38, 0.1, -0.06], roof: [0, 0, -0.04] }, { at: 0.9, neck: [0, 0, 0], head: [0, 0.1, 0], roof: [0, 0, 0] },
  ] },
  run: { loop: true, keys: ([[0, 1], [0.5, -1]] as const).flatMap(([at, k]) => {
    const [A, B] = k > 0 ? ['L', 'R'] : ['R', 'L'];
    return [
      { at, body: [0.14, 0.08 * k, -0.04 * k, 0, -0.06, 0] as Bend, neck: [0.3, 0, 0] as Bend, head: [-0.36, 0, 0.06 * k] as Bend, jaw: [0.06, 0, 0] as Bend, roof: [0.06, 0, 0] as Bend, tails: [0.35, 0, 0.1 * k] as Bend, 'arm.L': [-0.2 + 0.3 * k, 0, 0.1] as Bend, 'arm.R': [-0.25 - 0.12 * k, 0, 0] as Bend, ...pace(A, -0.62, 0.3), ...pace(B, 0.5, 0.25, 0.5) },
      { at: at + 0.24, body: [0.06, 0, 0.07 * k, 0.02 * k, 0.03, 0] as Bend, neck: [-0.08, 0, 0] as Bend, head: [0.06, 0, -0.06 * k] as Bend, jaw: [0.2, 0, 0] as Bend, roof: [-0.12, 0, 0.05 * k, 0, 0.03, 0] as Bend, tails: [0.15, 0, -0.1 * k] as Bend, 'arm.L': [-0.2, 0, 0.12] as Bend, 'arm.R': [-0.3, 0, 0] as Bend, ...pace(A, 0, 0), ...pace(B, -0.85, 1.25, 0.3) },
    ];
  }) },
  // mows low with the pole like a scythe
  'lampthief.strike': { fade: 0.07, keys: [
    { at: -1, ...REST },
    { at: -0.5, body: [-0.05, -0.45, 0, 0, -0.04, -0.08], neck: [-0.15, 0.3, 0], head: [0.1, 0.4, 0], jaw: [0.3, 0, 0], tails: [0.1, 0, 0.2], 'arm.R': [-0.7, 0, -0.9], 'fore.R': [0.2, 0, -0.5], 'arm.L': [-0.7, 0, 0.2], ...pace('L', -0.35, 0.2), ...pace('R', 0.25, 0.1) },
    { at: -0.15, body: [-0.1, -0.65, 0, 0, -0.06, -0.14], neck: [-0.25, 0.4, 0], head: [0.2, 0.5, 0], jaw: [0.7, 0, 0], roof: [-0.15, 0, 0], 'arm.R': [-0.8, 0, -1.2], 'fore.R': [0.3, 0, -0.7] },
    { at: 0, body: [0.2, 0.4, 0, 0, -0.12, 0.16], neck: [0.35, -0.3, 0], head: [-0.3, -0.3, 0], jaw: [0.15, 0, 0], roof: [0.15, 0, 0, 0, 0.04, 0], tails: [0.4, 0, -0.3], 'arm.R': [-0.7, 0, 0.1], 'fore.R': [1.0, 0, 0.3], 'arm.L': [0.4, 0, 0.4], ...pace('L', -0.5, 0.35), ...pace('R', 0.45, 0.1, 0.3) },
    { at: 0.25, body: [0.18, 0.7, 0, 0, -0.12, 0.12], neck: [0.25, -0.5, 0], 'arm.R': [-0.5, 0, 0.5], 'fore.R': [0.9, 0, 0.6] },
    { at: 0.6, body: [0.05, 0.25, 0, 0, -0.04, 0.04], neck: [0, -0.1, 0], head: [0, 0, 0], roof: [0, 0, 0], tails: [0, 0, 0], 'arm.R': [-0.2, 0, 0.1], 'fore.R': [0.2, 0, 0.1] },
    { at: 1, ...REST },
  ] },
  // whirls the lantern overhead and throws with a step; waits and, when it breaks, snaps its jaws
  'lampthief.toss': { fade: 0.07, keys: [
    { at: -1, ...REST },
    { at: -0.8, body: [-0.08, -0.35, 0, 0, 0, -0.08], neck: [-0.2, 0.2, 0], head: [-0.2, 0.2, 0], jaw: [0.4, 0, 0], 'arm.L': [-2.6, 0, 0.5], 'fore.L': [-0.9, 0, 0.3], 'arm.R': [-0.3, 0, -0.3], ...pace('L', -0.2, 0.2), ...pace('R', 0.25, 0.1) },
    { at: -0.62, body: [-0.2, -0.6, 0.05, 0, 0.03, -0.16], neck: [-0.3, 0.4, 0], 'arm.L': [-3.0, 0, 0.2], 'fore.L': [-1.3, 0, -0.2] },
    { at: -0.5, body: [0.26, 0.5, 0, 0, -0.1, 0.2], neck: [0.4, -0.3, 0], head: [-0.3, -0.2, 0], jaw: [0.7, 0, 0], roof: [-0.2, 0, 0, 0, 0.05, 0], tails: [0.4, 0, 0], 'arm.L': [-1.1, 0, -0.1], 'fore.L': [0.1, 0, 0], ...pace('L', -0.55, 0.35), ...pace('R', 0.45, 0.1, 0.3) },
    { at: -0.15, body: [0.05, 0.1, 0, 0, -0.1, 0], neck: [-0.3, 0, 0], head: [0.15, 0, 0.1], jaw: [0.6, 0, 0], roof: [-0.15, 0, 0], tails: [0, 0, 0], 'arm.L': [-0.7, 0, 0.3], 'arm.R': [-0.6, 0, 0.1], ...pace('L', -0.3, 0.4), ...pace('R', 0.1, 0.3) },
    { at: 0, body: [0.12, 0, 0, 0, 0.04, 0.06], neck: [0.45, 0, 0], head: [-0.35, 0, -0.1], jaw: [0.02, 0, 0], roof: [0.15, 0, 0, 0, 0.09, 0], 'arm.L': [-0.3, 0, 0.6], 'arm.R': [-0.2, 0, -0.4], ...pace('L', 0, 0), ...pace('R', 0, 0) },
    { at: 1, ...REST },
  ] },
  // reaches long for the flame with the cap, inhales and covers
  'lampthief.snuff': { fade: 0.12, keys: [
    { at: -1, ...REST },
    { at: -0.75, body: [0.02, 0.1, 0, 0, 0.02, 0], neck: [-0.12, 0, 0], head: [0, 0, 0], jaw: [0.1, 0, 0], 'arm.R': [-0.9, 0, 0.1], 'fore.R': [0.4, 0, 0], 'arm.L': [-0.3, 0, 0.3] },
    { at: -0.45, body: [-0.06, 0.1, 0, 0, 0.03, -0.06], neck: [-0.25, 0, 0], head: [0.05, 0, 0.05], jaw: [0.4, 0, 0], roof: [-0.12, 0, 0], 'arm.R': [-1.3, 0, 0.1], 'fore.R': [0.45, 0, 0] },
    { at: -0.12, body: [-0.12, 0.1, 0, 0, 0.05, -0.1, 1.03], neck: [-0.35, 0, 0], head: [0, 0, 0, 0, 0, 0, 1.08], jaw: [0.75, 0, 0], roof: [-0.25, 0, 0, 0, 0.03, 0], 'arm.R': [-1.5, 0, 0.1], 'fore.R': [0.5, 0, 0], 'arm.L': [-0.6, 0, 0.5] },
    { at: 0, body: [0.22, 0.05, 0, 0, -0.08, 0.14], neck: [0.5, 0, 0], head: [-0.3, 0, 0, 0, 0, 0, 0.98], jaw: [0.02, 0, 0], roof: [0.1, 0, 0, 0, 0.06, 0], tails: [0.3, 0, 0], 'arm.R': [-1.0, 0, 0.1], 'fore.R': [1.15, 0, 0], 'arm.L': [0.3, 0, 0.3], ...pace('L', -0.35, 0.25), ...pace('R', 0.3, 0.1, 0.2) },
    { at: 0.45, body: [0.18, 0.05, 0, 0, -0.06, 0.1], neck: [0.4, 0, 0], roof: [0, 0, 0], jaw: [0.3, 0, 0] },
    { at: 1, ...REST },
  ] },
};
const FOOT: [number, number, number][] = [[0.25, 0, 0], [0.25, 0.01, 0.24], [0.25, 0.01, -0.12]];
export const lampthiefKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), LAMPTHIEF, { stride: 1.9, breath: 2.6, paws: [{ bone: 'foot.L', at: FOOT, on: [-0.04, 0.38] }, { bone: 'foot.R', at: FOOT.map(([x, y, z]): [number, number, number] => [-x, y, z]), on: [0.46, 0.88] }] });
