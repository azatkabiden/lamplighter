// Осколок: две половины ходят вразнобой, щель дышит. В замахе расходится, в ударе схлопывается и колет обеими косами; гибель разваливает его надвое.
import { mobKind, type Bend, type ClipKey, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, general, paws, sole, stride, type Clips } from '../common/moves.ts';

const NAMES = ['body', 'vein', 'head', 'jaw', 'arm.L', 'arm.R', 'fore.L', 'fore.R', 'leg.L', 'leg.R', 'foot.L', 'foot.R'];
/** Голова тоже из двух половин: поворачиваются вместе. */
const face = (head: Bend, jaw?: Bend): Record<string, Bend> => ({ 'head.L': head, 'head.R': head, ...(jaw && { 'jaw.L': jaw, 'jaw.R': jaw }) });
/** Половины разошлись на gap м и завалились наружу. */
const crack = (gap: number, lean = gap * 1.2): Record<string, Bend> => both('half', [0, 0, -lean, gap, 0, 0]);
const joined = (keys: readonly ClipKey[]): ClipKey[] => keys.map(({ head, jaw, ...k }) => ({ ...k, ...(head ? face(head as Bend, jaw as Bend | undefined) : {}) }) as ClipKey);
const REST = { ...calm('body', 'vein', 'half*', 'arm*', 'fore*', 'leg*', 'foot*'), ...face([0, 0, 0], [0, 0, 0]) }, base = general(NAMES, { low: 0.16, far: 0.4 });
export const OSKOLOK: Clips = {
  ...Object.fromEntries(Object.entries(base).map(([id, c]) => [id, { ...c, keys: joined(c.keys) }])),
  idle: { loop: true, keys: [
    { at: 0, body: [0.05, 0.04, 0], ...crack(0), ...face([0, 0.1, 0], [0.05, 0, 0]), ...both('arm', [0, 0, 0]), ...both('fore', [0, 0, 0]) },
    { at: 0.3, body: [0, 0, 0, 0, 0.012, 0, 1.02], ...crack(0.025), ...face([-0.05, 0.16, 0.06], [0.16, 0, 0]), ...both('arm', [-0.1, 0, 0.1]), ...both('fore', [-0.15, 0, 0]) },
    { at: 0.5, body: [0.05, -0.04, 0], ...crack(0), ...face([0.03, -0.08, 0], [0.04, 0, 0]), ...both('arm', [0, 0, 0]), ...both('fore', [0, 0, 0]) },
    // точит косу о косу
    { at: 0.66, 'arm.L': [-0.5, 0, -0.35], 'fore.L': [-0.5, 0, -0.5], 'arm.R': [-0.5, 0, 0.35], 'fore.R': [-0.3, 0, 0.5], ...face([0.16, 0, 0]) },
    { at: 0.76, 'fore.L': [-0.3, 0, -0.5], 'fore.R': [-0.5, 0, 0.5] },
    { at: 0.86, ...crack(0.02), ...face([-0.05, -0.12, -0.05], [0.14, 0, 0]) },
  ] },
  run: { loop: true, keys: joined(stride({ swing: 0.62, lift: 0.05, lean: 0.26, roll: 0.12, arm: 0.35 }).map((k, i) => ({ ...k, ...crack(i % 2 ? 0.03 : 0), head: [i % 2 ? -0.22 : -0.12, 0, i < 2 ? -0.05 : 0.05] as Bend, jaw: [i % 2 ? 0.2 : 0.06, 0, 0] as Bend, ...both('fore', [i % 2 ? -0.35 : -0.2, 0, 0.1]) }))) },
  'oskolok.lunge': { fade: 0.07, keys: [
    { at: -1, ...REST },
    { at: -0.5, body: [-0.1, 0, 0, 0, -0.08, -0.14, 0.95], ...crack(0.09), ...face([0.1, 0, 0], [0.35, 0, 0]), ...both('arm', [0.7, 0, 0.5]), ...both('fore', [-0.9, 0, 0.1]), 'leg.L': [-0.35, 0, 0.05], 'leg.R': [0.35, 0, 0] },
    { at: -0.14, body: [-0.14, 0, 0, 0, -0.13, -0.22, 0.9], ...crack(0.14), ...face([0.12, 0, 0], [0.6, 0, 0]), ...both('arm', [0.95, 0, 0.65]), ...both('fore', [-1.1, 0, 0.1]) },
    { at: 0, body: [0.42, 0, 0, 0, -0.06, 0.24, 1.04], ...crack(-0.01, 0), ...face([-0.35, 0, 0], [0.1, 0, 0]), ...both('arm', [-1.15, 0, -0.35]), ...both('fore', [-0.55, 0, -0.15]), 'leg.L': [-0.65, 0, 0], 'leg.R': [0.65, 0, 0], 'foot.R': [0.5, 0, 0] },
    { at: 0.35, body: [0.3, 0, 0, 0, -0.08, 0.14, 0.97], ...crack(0.02), ...both('arm', [-0.9, 0, -0.2]), ...both('fore', [-0.3, 0, -0.1]) },
    { at: 1, ...REST },
  ] },
  // встаёт боком, половины отходят, косы за спиной; раскрывается веером, и осколки летят из щели
  'oskolok.fan': { fade: 0.07, keys: [
    { at: -1, ...REST },
    { at: -0.55, body: [0.1, 0.7, 0.05, 0, -0.1, -0.08, 0.94], ...crack(0.05), ...face([0, -0.6, 0], [0.2, 0, 0]), ...both('arm', [-0.7, 0, -0.55]), ...both('fore', [-0.9, 0, -0.5]), 'leg.L': [0.2, 0, 0.1], 'leg.R': [-0.2, 0, -0.1] },
    { at: -0.15, body: [0.22, 1.0, 0.05, 0, -0.18, -0.14, 0.88], vein: [0, 0, 0, 0, 0, 0, 1.12], ...crack(0.13), ...face([0.1, -0.85, 0], [0.5, 0, 0]), ...both('arm', [-0.9, 0, -0.75]), ...both('fore', [-1.2, 0, -0.6]) },
    { at: 0, body: [-0.08, -0.25, 0, 0, 0.06, 0.12, 1.08], vein: [0, 0, 0, 0, 0, 0, 1], ...crack(0.03), ...face([-0.1, 0.2, 0], [0.75, 0, 0]), ...both('arm', [-0.9, 0, 0.95]), ...both('fore', [-0.1, 0, 0.35]), 'leg.L': [-0.4, 0, 0.1], 'leg.R': [0.4, 0, -0.1] },
    { at: 0.4, body: [0, -0.2, 0, 0, 0, 0.06], ...crack(0), ...face([0, 0.15, 0], [0.2, 0, 0]), ...both('arm', [-0.5, 0, 0.6]) },
    { at: 1, ...REST },
  ] },
  // жила гаснет, половины валятся в разные стороны: из них встанут малые
  death: { fade: 0.05, keys: [
    { at: -1, body: [-0.15, 0, 0, 0, 0.02, 0], ...crack(0.05), ...face([-0.3, 0, 0], [0.5, 0, 0]), ...both('arm', [-0.8, 0, 0.6]) },
    { at: -0.3, vein: [0, 0, 0, 0, 0, 0, 1.15], body: [-0.2, 0, 0, 0, 0.12, -0.1, 1.04], ...crack(0.24, 0.3), ...face([-0.4, 0, 0], [0.8, 0, 0]), ...both('arm', [-1.2, 0, 1]), ...both('leg', [-0.3, 0, 0.2]) },
    { at: 0.05, vein: [0, 0, 0, 0, -0.8, 0, 0.1], body: [0, 0, 0, 0, -0.1, -0.1], ...both('half', [0.1, 0, -1.25, 0.42, 0.05, 0]), ...face([0, 0, 0], [0.3, 0, 0]), ...both('arm', [-0.4, 0, 0.4]), ...both('leg', [-0.6, 0, 0.7]) },
    { at: 0.3, ...both('half', [0.1, 0, -1.4, 0.48, 0.0, 0]) },
    { at: 1, body: [0, 0, 0, 0, -0.16, -0.1, 0.9], ...both('half', [0.1, 0, -1.45, 0.5, 0, 0]), ...face([0, 0, 0], [0.1, 0, 0]) },
  ] },
};
export const oskolokKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), OSKOLOK, { stride: 1.2, breath: 2.4, paws: paws('foot', sole(0.24, 0.02, 1.2), [-0.06, 0.4], [0.44, 0.9]) });
