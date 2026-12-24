// Головастик: весь из хвоста и пасти. Семенит, виляя, прыгает торпедой и щёлкает зубами.
import { mobKind, type Bend, type ClipKey, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, general, paws, type Clips } from '../common/moves.ts';

const NAMES = ['body', 'jaw', 'tail', 'tail2', 'tail3', 'stalk.L', 'stalk.R', 'leg.L', 'leg.R', 'foot.L', 'foot.R'], REST = calm('body', 'jaw', 'tail', 'tail2', 'tail3', 'stalk*', 'leg*', 'foot*'), base = general(NAMES, { low: 0.1, far: 0.5 });
/** Волна по хвосту: сдвиг фазы от корня к концу. */
const wave = (at: number, w: number, up = 0): Record<string, Bend> => Object.fromEntries(['tail', 'tail2', 'tail3'].map((n, i) => [n, [up, w * (1 + i * 0.35) * Math.sin(at * 6.2832 - i * 1.1), 0] as Bend]));
const turn = (n: number, f: (at: number) => Record<string, Bend>): ClipKey[] => Array.from({ length: n }, (_, i) => ({ at: i / n, ...f(i / n) }) as ClipKey);
export const GOLOVASTIK: Clips = {
  ...base,
  sleep: { loop: true, keys: base.sleep.keys.map((k) => ({ ...k, body: [0.05, 0, 0.3, 0, -0.1, 0, k.at === 0.42 ? 1.02 : 0.94], tail: [0, 0.7, 0], tail2: [0, 0.8, 0], tail3: [0, 0.7, 0] })) },
  stun: { loop: true, keys: base.stun.keys.map((k) => ({ ...k, ...wave(k.at, 0.25, 0.2) })) },
  death: { ...base.death, keys: base.death.keys.map((k, i) => ({ ...k, body: [[-0.3, 0, 0], [-1.4, 0.3, 0.4, 0, 0.3, -0.35, 1.05], [-2.6, 0.3, 0.3, 0, 0.2, -0.5, 0.9], [-3.0, 0.3, 0.15, 0, 0.24, -0.52], [-3.05, 0.3, 0.1, 0, 0.2, -0.52, 0.8]][i] as unknown as Bend, ...wave(i * 0.3, 0.5, i < 2 ? -0.4 : 0.15) })) },
  // пыхтит, хлопает жабрами, хвост лениво ходит
  idle: { loop: true, keys: turn(8, (at) => ({ body: [-0.05 + 0.05 * Math.sin(at * 12.566), 0.06 * Math.sin(at * 6.2832), 0, 0, 0.012 * Math.sin(at * 12.566), 0, 1 + 0.04 * Math.sin(at * 12.566)], jaw: [0.14 + 0.12 * Math.sin(at * 12.566), 0, 0], ...both('stalk', [0, 0, 0.25 * Math.sin(at * 12.566 + 1)]), ...wave(at, 0.28) })) },
  run: { loop: true, keys: turn(8, (at) => {
    const a = at * 6.2832, s = Math.sin(a), c = Math.cos(a);
    return { body: [0.02 + 0.06 * Math.cos(a * 2), 0.22 * s, 0.12 * c, 0, 0.03 + 0.03 * Math.cos(a * 2), 0, 1 + 0.04 * Math.cos(a * 2)], jaw: [0.2 + 0.14 * Math.cos(a * 2), 0, 0], 'leg.L': [-0.8 * c, 0, 0], 'leg.R': [0.8 * c, 0, 0], 'foot.L': [Math.max(0, -s) * 0.7, 0, 0], 'foot.R': [Math.max(0, s) * 0.7, 0, 0], ...both('stalk', [0, 0, 0.2 + 0.15 * c]), ...wave(at + 0.5, 0.5) };
  }) },
  'golovastik.leap': { fade: 0.06, keys: [
    { at: -1, ...REST },
    { at: -0.7, body: [0.12, 0, 0, 0, -0.06, -0.08, 0.86], jaw: [0.05, 0, 0], tail: [-0.35, 0, 0], tail2: [-0.5, 0, 0], tail3: [-0.5, 0, 0], ...both('stalk', [0, 0, -0.3]), ...both('leg', [-0.3, 0, 0.1]) },
    { at: -0.42, body: [0.2, 0, 0, 0, -0.09, -0.14, 0.76], tail: [-0.5, 0.2, 0], tail2: [-0.7, 0.3, 0], tail3: [-0.7, 0.3, 0] },
    { at: -0.18, body: [-0.4, 0, 0, 0, 0.36, 0, 1.12], jaw: [0.75, 0, 0], tail: [0.3, 0, 0], tail2: [0.3, 0, 0], tail3: [0.3, 0, 0], ...both('stalk', [0, 0, 0.6]), ...both('leg', [0.9, 0, 0.1]) },
    { at: 0, body: [0.3, 0, 0, 0, 0.05, 0.24, 0.94], jaw: [-0.12, 0, 0], tail: [-0.2, 0, 0], tail2: [0.4, 0, 0], tail3: [0.5, 0, 0], ...both('leg', [-0.4, 0, 0]) },
    { at: 0.25, body: [0.05, 0.25, 0.1, 0, -0.03, 0.1, 0.92], jaw: [0.2, 0, 0], tail: [0, -0.3, 0], tail2: [0, -0.4, 0] },
    { at: 0.5, body: [0, -0.2, -0.08], jaw: [0, 0, 0], tail: [0, 0.25, 0], tail2: [0, 0.35, 0], tail3: [0, 0.3, 0], ...both('leg', [0, 0, 0]) },
    { at: 1, ...REST },
  ] },
};
export const golovastikKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), GOLOVASTIK, { stride: 0.8, breath: 1.5, paws: paws('foot', [[0.26, 0, 0.11], [0.29, 0.005, 0.2], [0.23, 0.005, 0.03]], [0.02, 0.36], [0.52, 0.86]) });
