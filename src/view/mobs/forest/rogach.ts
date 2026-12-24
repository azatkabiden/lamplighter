// Рогач: ходит на кулаках. Рывок: встаёт, роет землю, опускает рога и несётся галопом все 9 метров.
import { mobKind, type Bend, type ClipKey, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, general, paws, type Clips } from '../common/moves.ts';

const NAMES = ['body', 'head', 'jaw', 'arm.L', 'arm.R', 'fore.L', 'fore.R', 'leg.L', 'leg.R', 'foot.L', 'foot.R'], base = general(NAMES, { low: 0.26, far: 0.8, heavy: true, drop: 0.25 });
/** Стойка: навис вперёд, кулаки у земли. */
const STAND = { ...calm('leg*', 'foot*'), body: [0.24, 0, 0, 0, -0.04, -0.06], head: [-0.16, 0, 0], jaw: [0.06, 0, 0], ...both('arm', [-0.26, 0, 0.02]), ...both('fore', [0.04, 0, 0]) } as const;
/** Галоп с момента from до to: n скачков. Кулаки и ноги толкаются по очереди. */
export const gallop = (from: number, to: number, n: number, pose: (push: boolean, last: boolean) => Record<string, Bend>): ClipKey[] => Array.from({ length: n * 2 }, (_, i) => ({ at: from + ((to - from) * i) / (n * 2 - 1), ...pose(i % 2 === 0, i === n * 2 - 1) }));
export const ROGACH: Clips = {
  ...base,
  idle: { loop: true, keys: [
    { at: 0, ...STAND, body: [0.24, 0.04, 0.02, 0, -0.04, -0.06] },
    { at: 0.32, body: [0.19, 0.02, 0.01, 0, -0.015, -0.06, 1.03], head: [-0.2, 0.14, 0.04], jaw: [0.2, 0, 0], ...both('arm', [-0.2, 0, 0.06]), ...both('fore', [0, 0, 0]) },
    { at: 0.55, body: [0.25, -0.04, -0.02, 0, -0.045, -0.06, 0.985], head: [-0.14, -0.06, 0], jaw: [0.04, 0, 0], ...both('arm', [-0.27, 0, 0.02]), ...both('fore', [0.05, 0, 0]) },
    { at: 0.8, body: [0.2, -0.02, -0.01, 0, -0.015, -0.06, 1.03], head: [-0.2, -0.14, -0.04], jaw: [0.16, 0, 0], ...both('arm', [-0.2, 0, 0.06]) },
  ] },
  // тяжёлая походка: кулак вперёд вместе с дальней ногой
  run: { loop: true, keys: ([[0, 1], [0.5, -1]] as const).flatMap(([at, k]): ClipKey[] => {
    const [A, B] = k > 0 ? ['L', 'R'] : ['R', 'L'];
    return [
      { at, body: [0.32, 0.16 * k, -0.05 * k, 0, -0.07, 0, 0.97], head: [-0.24, -0.12 * k, 0], jaw: [0.05, 0, 0], [`leg.${A}`]: [-0.45, 0, 0], [`foot.${A}`]: [0.2, 0, 0], [`leg.${B}`]: [0.42, 0, 0], [`foot.${B}`]: [0.35, 0, 0], [`arm.${A}`]: [0.2, 0, 0], [`fore.${A}`]: [0.05, 0, 0], [`arm.${B}`]: [-0.75, 0, 0], [`fore.${B}`]: [0.1, 0, 0] },
      { at: at + 0.25, body: [0.28, 0, 0.1 * k, 0, 0.02, 0, 1.03], head: [-0.2, 0, -0.06 * k], jaw: [0.18, 0, 0], [`leg.${A}`]: [0, 0, 0], [`foot.${A}`]: [0, 0, 0], [`leg.${B}`]: [-0.1, 0, 0, 0, 0.08, 0], [`foot.${B}`]: [0.3, 0, 0], [`arm.${A}`]: [-0.3, 0, 0], [`fore.${A}`]: [-0.35, 0, 0], [`arm.${B}`]: [-0.28, 0, 0], [`fore.${B}`]: [0.05, 0, 0] },
    ];
  }) },
  'rogach.charge': { fade: 0.1, keys: [
    { at: -1, ...STAND },
    // встал во весь рост, рога в небо
    { at: -0.66, body: [-0.2, 0, 0, 0, 0.05, -0.1, 1.05], head: [-0.42, 0, 0], jaw: [0.6, 0, 0], ...both('arm', [-0.7, 0, 0.6]), ...both('fore', [-0.7, 0, 0.1]), 'leg.L': [-0.25, 0, 0] },
    // рога к земле, вес на заднюю ногу, кулак роет
    { at: -0.36, body: [0.52, 0, 0, 0, -0.16, -0.26, 0.92], head: [0.42, 0, 0], jaw: [0.2, 0, 0], 'arm.L': [-0.15, 0, 0.1], 'fore.L': [-0.2, 0, 0], 'arm.R': [-0.95, 0, -0.1], 'fore.R': [0.1, 0, 0], 'leg.L': [-0.5, 0, 0], 'leg.R': [0.35, 0, 0] },
    { at: -0.12, body: [0.56, 0, 0, 0, -0.2, -0.36, 0.88], head: [0.5, 0, 0], 'arm.L': [0.1, 0, 0.1], 'arm.R': [0.05, 0, -0.1], 'fore.R': [-0.25, 0, 0] },
    ...gallop(0, 0.86, 4, (push) => (push
      ? { body: [0.62, 0, 0, 0, -0.12, 0.12, 0.94], head: [0.34, 0, 0], jaw: [0.35, 0, 0], ...both('arm', [0.35, 0, 0.12]), ...both('fore', [-0.1, 0, 0]), ...both('leg', [-0.5, 0, 0.05]), ...both('foot', [0.1, 0, 0]) }
      : { body: [0.42, 0, 0, 0, 0.14, 0.12, 1.08], head: [0.46, 0, 0], jaw: [0.15, 0, 0], ...both('arm', [-1.15, 0, 0.1]), ...both('fore', [-0.2, 0, 0]), ...both('leg', [0.7, 0, 0]), ...both('foot', [0.4, 0, 0]) })),
    { at: 1, ...STAND },
  ] },
};
/** Кулаки и стопы: ниже земли не уходят, на ходу не скользят. */
const FIST: [number, number, number][] = [[0.97, 0.28, 0.5], [0.97, 0.24, 0.66], [0.85, 0.3, 0.6], [1.1, 0.3, 0.6]], FOOT: [number, number, number][] = [[0.4, 0, 0.1], [0.47, 0.01, 0.35], [0.36, 0.01, -0.2]];
export const rogachKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), ROGACH, { stride: 2.1, breath: 2.6, paws: [...paws('foot', FOOT, [-0.08, 0.38], [0.42, 0.88]), ...paws('fore', FIST, [0.44, 0.86], [-0.06, 0.36])] });
