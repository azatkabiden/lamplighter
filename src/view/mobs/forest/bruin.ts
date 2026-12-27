// Old Bruin: goes on all fours, paws turned in. Paw strike from behind the head, roar reared on hind legs.
import { mobKind, type ClipKey, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, paws, type Clips } from '../common/moves.ts';
import { gallop } from './antlerback.ts';

const STAND = { ...calm('body', 'chest', 'trees', 'tail', 'ear*', 'arm*', 'fore*', 'leg*', 'foot*'), head: [0, 0, 0], jaw: [0.05, 0, 0] } as const;
/** Reared on hind legs: whole torso raised. k fraction. */
const rear = (k: number) => ({ body: [-0.62 * k, 0, 0, 0, 0.12 * k, -0.05 * k], chest: [-0.35 * k, 0, 0, 0, 0.05 * k, 0], ...both('leg', [0.55 * k, 0, 0.08 * k]) }) as const;
export const BRUIN: Clips = {
  idle: { loop: true, keys: [
    { at: 0, ...STAND },
    { at: 0.3, chest: [-0.03, 0.03, 0.01, 0, 0.025, 0, 1.03], head: [-0.05, 0.16, 0.05], jaw: [0.18, 0, 0], trees: [-0.03, 0, 0.04], ...both('arm', [0.03, 0, 0.02]), 'ear.L': [0.3, 0, 0.3] },
    { at: 0.42, 'ear.L': [0, 0, 0] },
    { at: 0.55, chest: [0.02, 0, 0, 0, -0.012, 0, 0.985], head: [0.05, -0.05, 0], jaw: [0.04, 0, 0], trees: [0.03, 0, -0.03], tail: [0, 0.3, 0], ...both('arm', [-0.02, 0, 0]) },
    { at: 0.8, chest: [-0.03, -0.03, -0.01, 0, 0.025, 0, 1.03], head: [-0.05, -0.18, -0.05], jaw: [0.15, 0, 0], trees: [-0.02, 0, -0.05], tail: [0, -0.3, 0], 'ear.R': [0.3, 0, -0.3] },
    { at: 0.9, 'ear.R': [0, 0, 0] },
  ] },
  // waddling: front paw and far hind together
  run: { loop: true, keys: ([[0, 1], [0.5, -1]] as const).flatMap(([at, k]): ClipKey[] => {
    const [A, B] = k > 0 ? ['L', 'R'] : ['R', 'L'];
    return [
      { at, body: [0.03, 0.08 * k, 0.06 * k, 0.04 * k, -0.05, 0], chest: [0.05, 0.1 * k, 0.04 * k], head: [0.06, -0.16 * k, -0.06 * k], trees: [0, 0, 0.1 * k], tail: [0, 0.4 * k, 0], [`arm.${A}`]: [-0.5, 0, 0], [`fore.${A}`]: [0.1, 0, 0], [`arm.${B}`]: [0.42, 0, 0], [`fore.${B}`]: [0.1, 0, 0], [`leg.${B}`]: [-0.42, 0, 0], [`foot.${B}`]: [0.2, 0, 0], [`leg.${A}`]: [0.4, 0, 0], [`foot.${A}`]: [0.3, 0, 0] },
      { at: at + 0.25, body: [-0.02, 0, 0.08 * k, 0.07 * k, 0.03, 0], chest: [-0.03, 0, 0.05 * k, 0, 0.02, 0, 1.02], head: [-0.04, 0, -0.08 * k], trees: [-0.08, 0, -0.06 * k], [`arm.${A}`]: [0, 0, 0], [`fore.${A}`]: [0, 0, 0], [`arm.${B}`]: [-0.15, 0, 0, 0, 0.12, 0], [`fore.${B}`]: [-0.4, 0, 0], [`leg.${B}`]: [0, 0, 0], [`foot.${B}`]: [0, 0, 0], [`leg.${A}`]: [-0.1, 0, 0, 0, 0.1, 0], [`foot.${A}`]: [0.35, 0, 0] },
    ];
  }) },
  stun: { loop: true, keys: [0, 0.25, 0.5, 0.75].map((at) => { const s = Math.sin(at * 6.2832), c = Math.cos(at * 6.2832); return { at, body: [0.02, 0, 0.05 * s, 0.05 * s, -0.12, 0], chest: [0.1 + 0.05 * c, 0.08 * s, 0.08 * s], head: [0.3 + 0.12 * s, 0.25 * c, 0.3 * c], jaw: [0.45, 0, 0], trees: [0.1 * c, 0, 0.14 * s], ...both('ear', [0.2, 0, -0.4]), ...both('arm', [-0.1, 0, 0.2]), ...both('fore', [0.1, 0, 0]), ...both('leg', [0, 0, 0.15]) }; }) },
  sleep: { loop: true, keys: [0, 0.45].map((at, i) => ({ at, body: [0, 0, 0, 0, -0.5, 0, i ? 1.03 : 0.96], chest: [0.12, 0, 0, 0, -0.12, 0, i ? 1.04 : 0.97], head: [0.3, 0, 0, 0, -0.2, 0], jaw: [i ? 0.2 : 0.04, 0, 0], ...both('ear', [0.3, 0, -0.3]), ...both('arm', [-0.5, 0, 0.35]), ...both('fore', [-0.6, 0, 0]), ...both('leg', [-0.7, 0, 0.3]) })) },
  spawn: { fade: 0.01, keys: [
    { at: -1, body: [0.2, 0, 0, 0, -1.2, 0, 0.7], chest: [0.2, 0, 0], head: [0.5, 0, 0] }, { at: -0.1, ...rear(0.5), head: [-0.4, 0, 0], jaw: [0.7, 0, 0], ...both('arm', [-0.8, 0, 0.3]) }, { at: 1, ...STAND },
  ] },
  'antlerback.charge': { fade: 0.12, keys: [
    { at: -1, ...STAND },
    { at: -0.62, ...rear(0.45), head: [-0.3, 0, 0], jaw: [0.6, 0, 0], ...both('arm', [-0.7, 0, 0.25]), ...both('fore', [-0.5, 0, 0]), trees: [-0.2, 0, 0], ...both('ear', [0, 0, -0.3]) },
    { at: -0.32, body: [0.12, 0, 0, 0, -0.18, -0.22, 0.95], chest: [0.16, 0, 0, 0, -0.1, -0.12, 0.94], head: [0.42, 0, 0], jaw: [0.15, 0, 0], ...both('arm', [-0.25, 0, 0.12]), ...both('fore', [-0.15, 0, 0]), ...both('leg', [-0.25, 0, 0.08]), trees: [0.18, 0, 0] },
    { at: -0.1, body: [0.14, 0, 0, 0, -0.22, -0.34, 0.92], chest: [0.18, 0, 0, 0, -0.12, -0.16, 0.92], head: [0.5, 0, 0], 'arm.R': [0.15, 0, -0.1] },
    ...gallop(0, 0.86, 3, (push) => (push
      ? { body: [0.16, 0, 0, 0, -0.05, 0.1], chest: [0.14, 0, 0], head: [0.32, 0, 0], jaw: [0.4, 0, 0], trees: [-0.35, 0, 0], ...both('arm', [0.55, 0, 0.05]), ...both('fore', [0.1, 0, 0]), ...both('leg', [-0.65, 0, 0]), ...both('foot', [0.2, 0, 0]) }
      : { body: [-0.12, 0, 0, 0, 0.2, 0.1], chest: [-0.08, 0, 0, 0, 0.05, 0, 1.04], head: [0.4, 0, 0], jaw: [0.15, 0, 0], trees: [-0.15, 0, 0], ...both('arm', [-0.95, 0, 0.05]), ...both('fore', [-0.25, 0, 0]), ...both('leg', [0.7, 0, 0]), ...both('foot', [0.4, 0, 0]) })),
    { at: 1, ...STAND },
  ] },
  // right paw goes behind the head and sweeps in front
  'guard.swing': { fade: 0.1, keys: [
    { at: -1, ...STAND },
    { at: -0.45, body: [-0.2, -0.15, 0.04, 0, 0.02, -0.12], chest: [-0.3, -0.45, -0.12], head: [0, 0.35, 0], jaw: [0.4, 0, 0], 'arm.R': [-1.3, 0.2, -0.75], 'fore.R': [-0.7, 0, 0.1], 'arm.L': [0.3, 0, 0.05], ...both('leg', [0.15, 0, 0.05]), trees: [-0.1, 0, -0.15] },
    { at: -0.14, body: [-0.24, -0.18, 0.05, 0, 0.03, -0.18], chest: [-0.36, -0.58, -0.16], head: [0, 0.45, 0], jaw: [0.6, 0, 0], 'arm.R': [-1.55, 0.25, -0.95], 'fore.R': [-0.85, 0, 0.1] },
    { at: 0, body: [0.04, 0.12, 0, 0, -0.04, 0.12], chest: [0.12, 0.3, 0.05], head: [-0.05, -0.2, 0], jaw: [0.25, 0, 0], 'arm.R': [-1.0, 0.35, 0.05], 'fore.R': [-0.1, 0.1, 0.1], 'arm.L': [0.1, 0, 0.1], ...both('leg', [0, 0, 0.05]), trees: [0.2, 0, 0.2] },
    { at: 0.25, body: [0.05, 0.2, 0, 0, -0.06, 0.12], chest: [0.16, 0.55, 0.06], head: [0, -0.35, 0], 'arm.R': [-0.7, 0.6, 0.4], 'fore.R': [0.1, 0, 0.2] },
    { at: 1, ...STAND },
  ] },
  // crouches low drawing breath, jerks up onto hind legs and roars; Rustles crawl out at contact
  'bruin.roar': { fade: 0.12, keys: [
    { at: -1, ...STAND },
    { at: -0.6, body: [0.06, 0, 0, 0, -0.12, -0.1], chest: [0.16, 0, 0, 0, -0.08, 0, 0.94], head: [0.4, 0, 0], jaw: [0, 0, 0], ...both('arm', [-0.15, 0, 0.1]), ...both('ear', [0.2, 0, -0.4]), trees: [0.12, 0, 0] },
    { at: -0.2, body: [0.08, 0, 0, 0, -0.16, -0.16], chest: [0.2, 0, 0, 0, -0.1, 0, 0.9], head: [0.5, 0, 0], ...both('arm', [-0.2, 0, 0.14]), trees: [0.2, 0, 0] },
    { at: -0.08, ...rear(0.85), head: [-0.1, 0, 0], jaw: [0.2, 0, 0], ...both('arm', [-0.5, 0, 0.5]), ...both('fore', [-0.6, 0, 0.1]), trees: [-0.25, 0, 0] },
    { at: 0, ...rear(1.05), head: [0.12, 0, 0], jaw: [0.95, 0, 0], ...both('arm', [-0.75, 0, 0.95]), ...both('fore', [-0.4, 0, 0.15]), ...both('ear', [0, 0, 0.35]), trees: [0.25, 0, 0] },
    ...[0.12, 0.24, 0.36, 0.48].map((at, i) => ({ at, head: [0.12, i % 2 ? 0.14 : -0.14, i % 2 ? 0.1 : -0.1] as const, trees: [i % 2 ? 0.2 : -0.1, 0, i % 2 ? 0.16 : -0.16] as const })),
    { at: 0.74, body: [0.05, 0, 0, 0, -0.1, 0], chest: [0.12, 0, 0, 0, -0.06, 0, 0.94], head: [0.2, 0, 0], jaw: [0.2, 0, 0], ...both('arm', [-0.1, 0, 0.05]), ...both('fore', [0.05, 0, 0]), ...both('leg', [0, 0, 0.05]) },
    { at: 1, ...STAND },
  ] },
  // stands up, staggers and topples sideways
  death: { fade: 0.08, keys: [
    { at: -1, ...rear(0.4), head: [-0.4, 0, 0], jaw: [0.8, 0, 0], ...both('arm', [-0.7, 0, 0.5]) },
    { at: -0.2, ...rear(0.95), head: [-0.3, 0.3, 0.2], jaw: [0.9, 0, 0], ...both('arm', [-0.6, 0, 0.9]), trees: [-0.2, 0, 0.2] },
    { at: 0.15, body: [-0.3, 0.1, 0.5, 0.1, 0, 0], chest: [-0.2, 0, 0.2], head: [0, 0.3, 0.3], trees: [0, 0, -0.5] },
    { at: 0.5, body: [0, 0.2, 1.35, 0.15, -0.35, 0], chest: [0, 0, 0.12], head: [0.2, 0.2, 0.2], jaw: [0.5, 0, 0], ...both('arm', [-0.6, 0, 0.3]), ...both('leg', [-0.3, 0, 0.2]), trees: [0, 0, 0.3] },
    { at: 1, body: [0, 0.2, 1.42, 0.15, -0.42, 0, 0.94], head: [0.3, 0.2, 0.25], jaw: [0.25, 0, 0], trees: [0, 0, 0] },
  ] },
};
/** Palms with knuckles and feet, places from bruin.model.ts. */
const PALM: [number, number, number][] = [[1.0, 0.1, 0.95], [0.9, 0.06, 1.2], [1.12, 0.12, 1.12]], FOOT: [number, number, number][] = [[0.72, 0, -0.62], [0.82, 0.01, -0.2], [0.66, 0.01, -1.02]];
export const bruinKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), BRUIN, { stride: 2.4, breath: 3, flinch: 'chest', paws: [...paws('foot', FOOT, [0.44, 0.86], [-0.06, 0.36]), ...paws('fore', PALM, [-0.06, 0.36], [0.44, 0.86])] });
