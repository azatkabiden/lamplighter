// Pool Lurker: crawls on four arms, boat rocking on its back. Cross: raises all four arms and throws them to the four directions.
import { mobKind, type Bend, type ClipKey, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, paws, type Clips } from '../common/moves.ts';
import { reach } from './reach.ts';

const REST = calm('body', 'chest', 'head', 'jaw', 'boat', 'whisk*', 'arm*', 'fore*', 'hand*', 'armb*', 'foreb*', 'handb*', 'leg*', 'foot*');
/** Four arms raised: k fraction. */
const lift = (k: number): Record<string, Bend> => ({ ...both('arm', [-1.5 * k, 0, 0.5 * k]), ...both('fore', [-0.7 * k, 0, 0.1 * k]), ...both('hand', [-0.5 * k, 0, 0]), ...both('armb', [-0.9 * k, 0, 1.0 * k]), ...both('foreb', [-0.6 * k, 0, 0.3 * k]), ...both('handb', [-0.4 * k, 0, 0]) });
/** Cross of arms of length k of full: right forward, left left, lower back and right. Shoulders at rest, forearms stretch. */
const cross = (k: number): Record<string, Bend> => {
  const out = (pitch: number, to: readonly [number, number, number], x: number, z: number): Bend => { const r = reach(pitch, to); return [x, 0, z, r[3], r[4], r[5]]; };
  return { ...calm('arm*', 'fore*', 'armb*', 'foreb*'), 'hand.R': out(0.15, [1.1 * k, -0.3, 5.4 * k], -1, 0), 'hand.L': out(0.15, [5.2 * k, -0.3, -0.6 * k], -0.3, 1), 'handb.L': out(0.1, [-1.1 * k, 0.05, -5.9 * k], 0.9, 0), 'handb.R': out(0.1, [-5.2 * k, 0.05, 0.1 * k], 0, -1) };
};
export const LURKER: Clips = {
  idle: { loop: true, keys: [
    { at: 0, ...REST, body: [0, 0.03, 0.02], boat: [0, 0, 0.02] },
    { at: 0.28, body: [-0.02, 0, 0, 0, 0.03, 0, 1.015], chest: [-0.03, 0, 0, 0, 0.02, 0, 1.02], head: [-0.05, 0.12, 0.04], jaw: [0.22, 0, 0], boat: [0.04, 0, 0], ...both('whisk', [0.1, 0.1, 0.2]), ...both('arm', [-0.05, 0, 0.05]), 'hand.L': [-0.3, 0, 0] },
    { at: 0.4, 'hand.L': [0.05, 0, 0] },
    { at: 0.55, body: [0.01, -0.03, -0.02], chest: [0.02, 0, 0], head: [0.04, -0.05, 0], jaw: [0.05, 0, 0], boat: [-0.02, 0, -0.03], ...both('whisk', [-0.1, -0.1, 0]), ...both('arm', [0, 0, 0]), ...both('armb', [0.05, 0, 0.06]) },
    { at: 0.8, body: [-0.02, 0, 0, 0, 0.03, 0, 1.015], head: [-0.05, -0.14, -0.04], jaw: [0.18, 0, 0], boat: [0.03, 0, 0], ...both('whisk', [0.05, 0.1, 0.15]), 'hand.R': [-0.25, 0, 0], ...both('armb', [0, 0, 0]) },
    { at: 0.92, 'hand.R': [0, 0, 0] },
  ] },
  // arms step crosswise, boat rocks
  run: { loop: true, keys: ([[0, 1], [0.5, -1]] as const).flatMap(([at, k]): ClipKey[] => {
    const [A, B] = k > 0 ? ['L', 'R'] : ['R', 'L'];
    return [
      { at, body: [0.08, 0.1 * k, 0.05 * k, 0, -0.05, 0], chest: [0.06, 0.08 * k, 0], head: [-0.08, -0.14 * k, 0], jaw: [0.06, 0, 0], boat: [0, 0, -0.1 * k], ...both('whisk', [0.1, 0, 0.1]), [`arm.${A}`]: [-0.55, 0, 0], [`arm.${B}`]: [0.4, 0, 0], [`fore.${A}`]: [-0.2, 0, 0], [`fore.${B}`]: [0.1, 0, 0], [`armb.${A}`]: [0.45, 0, 0], [`armb.${B}`]: [-0.5, 0, 0], [`leg.${A}`]: [0.4, 0, 0], [`leg.${B}`]: [-0.4, 0, 0], [`foot.${A}`]: [0.3, 0, 0], [`foot.${B}`]: [0.15, 0, 0] },
      { at: at + 0.25, body: [0.05, 0, 0.09 * k, 0.05 * k, 0.03, 0], chest: [0.02, 0, 0], head: [-0.02, 0, -0.06 * k], jaw: [0.2, 0, 0], boat: [-0.06, 0, 0.05 * k], ...both('whisk', [-0.15, 0, 0]), [`arm.${A}`]: [0, 0, 0], [`arm.${B}`]: [-0.4, 0, 0], [`fore.${B}`]: [-0.6, 0, 0], [`fore.${A}`]: [0, 0, 0], [`armb.${A}`]: [-0.3, 0, 0.2 * k], [`armb.${B}`]: [0, 0, 0], [`leg.${A}`]: [-0.1, 0, 0, 0, 0.1, 0], [`leg.${B}`]: [0, 0, 0], [`foot.${A}`]: [0.3, 0, 0], [`foot.${B}`]: [0, 0, 0] },
    ];
  }) },
  stun: { loop: true, keys: [0, 0.25, 0.5, 0.75].map((at) => { const s = Math.sin(at * 6.2832), c = Math.cos(at * 6.2832); return { at, body: [0.06 * c, 0, 0.08 * s, 0.05 * s, -0.12, 0], chest: [0.12, 0.08 * s, 0.05 * s], head: [0.2 + 0.1 * s, 0.2 * c, 0.24 * c], jaw: [0.5, 0, 0], boat: [0.08 * c, 0, 0.12 * s], ...both('whisk', [0.3 * s, 0, 0.3]), ...both('arm', [0.2, 0, 0.2]), ...both('fore', [0.2, 0, 0]), ...both('armb', [0.1, 0, 0.2]), ...both('leg', [0, 0, 0.12]) }; }) },
  // sleeps under the boat: stern down, whiskers and fingers stick out
  sleep: { loop: true, keys: [0, 0.45].map((at, i) => ({ at, body: [0.1, 0, 0, 0, -0.42, 0, i ? 1.02 : 0.97], chest: [0.25, 0, 0, 0, -0.1, 0], head: [0.3, 0, 0, 0, -0.12, 0], jaw: [i ? 0.24 : 0.04, 0, 0], boat: [0.2 + i * 0.04, 0, 0, 0, 0.06, 0.1], ...both('whisk', [i ? 0.2 : 0, 0, 0.2]), ...both('arm', [-0.4, 0, 0.1]), ...both('fore', [-0.7, 0, -0.3]), ...both('armb', [0.3, 0, 0.1]), ...both('leg', [-0.8, 0, 0.3]) })) },
  spawn: { fade: 0.01, keys: [{ at: -1, ...lift(0.8), body: [0.3, 0, 0, 0, -2.2, 0, 0.8] }, { at: -0.1, ...lift(1), body: [-0.15, 0, 0, 0, 0.15, 0, 1.06], jaw: [0.8, 0, 0], boat: [-0.12, 0, 0] }, { at: 1, ...REST }] },
  'drowner.grab': { fade: 0.1, keys: [
    { at: -1, ...REST },
    { at: -0.55, body: [-0.08, -0.3, 0.04, 0, 0.02, -0.12], chest: [-0.12, -0.2, 0], head: [0.1, 0.35, 0], jaw: [0.4, 0, 0], boat: [0.06, 0, 0.06], 'arm.R': [0.7, 0, -0.75], 'fore.R': [-0.6, 0, -0.1], 'hand.R': [-0.4, 0, 0], 'arm.L': [-0.3, 0, 0.1], ...both('whisk', [-0.3, 0, 0.3]) },
    { at: -0.15, body: [-0.12, -0.4, 0.05, 0, 0.02, -0.2], chest: [-0.16, -0.3, 0], head: [0.1, 0.45, 0], jaw: [0.7, 0, 0], 'arm.R': [1.0, 0, -0.95], 'fore.R': [-0.8, 0, -0.1], 'hand.R': [-0.7, 0, 0] },
    { at: 0, body: [0.12, 0, 0, 0, -0.06, 0.2], chest: [0.16, 0, 0], head: [-0.2, 0, 0], jaw: [0.8, 0, 0], boat: [-0.1, 0, 0], 'arm.R': [-1.0, 0, 0], 'fore.R': [-0.4, 0, 0], 'hand.R': reach(-1.12, [1.1, 0.1, 3.4]), 'arm.L': [0.3, 0, 0.1], ...both('whisk', [0.4, 0, 0]) },
    { at: 0.2, 'hand.R': reach(-1.12, [1.1, 0.2, 2.9]), jaw: [0.4, 0, 0] },
    { at: 0.4, body: [0.05, -0.08, 0, 0, -0.06, 0.05], chest: [0.08, -0.06, 0], jaw: [0.7, 0, 0], 'hand.R': reach(-1.27, [1.0, 0.2, 1.7]) },
    { at: 0.6, body: [0.03, -0.1, 0, 0, -0.03, 0], chest: [0.02, -0.08, 0], head: [-0.1, 0.1, 0], jaw: [0.35, 0, 0], 'hand.R': reach(-1.35, [0.8, 0.2, 0.6]) },
    { at: 1, ...REST },
  ] },
  // both right arms sweep
  'guard.swing': { fade: 0.1, keys: [
    { at: -1, ...REST },
    { at: -0.45, body: [-0.04, -0.3, 0.05, 0, 0, -0.08], chest: [-0.12, -0.35, -0.08], head: [0, 0.4, 0], jaw: [0.4, 0, 0], boat: [0, 0, 0.12], 'arm.R': [-0.8, -0.1, -0.9], 'fore.R': [-0.7, 0, 0], 'armb.R': [-0.2, 0, -0.7], 'arm.L': [0.2, 0, 0], ...both('whisk', [0, 0.2, 0.2]) },
    { at: -0.14, body: [-0.06, -0.4, 0.06, 0, 0, -0.12], chest: [-0.16, -0.48, -0.1], head: [0, 0.52, 0], jaw: [0.6, 0, 0], 'arm.R': [-1.0, -0.15, -1.1], 'fore.R': [-0.9, 0, 0], 'armb.R': [-0.3, 0, -0.95] },
    { at: 0, body: [0.06, 0.18, 0, 0, -0.06, 0.12], chest: [0.12, 0.3, 0.05], head: [0, -0.25, 0], jaw: [0.2, 0, 0], boat: [0, 0, -0.14], 'arm.R': [-0.8, 0.3, 0.1], 'fore.R': [-0.2, 0, 0.1, 0, 0, 0], 'hand.R': [-0.4, 0, 0, 0.2, 0, 0.6], 'armb.R': [-0.9, 0.3, 0], 'handb.R': [-0.4, 0, 0, 0, 0, 0.5], 'arm.L': [0.1, 0, 0.1] },
    { at: 0.25, body: [0.06, 0.28, 0, 0, -0.06, 0.12], chest: [0.12, 0.5, 0.06], 'arm.R': [-0.6, 0.6, 0.4], 'hand.R': [-0.2, 0, 0, 0.1, 0, 0.2], 'armb.R': [-0.7, 0.6, 0.2], 'handb.R': [-0.2, 0, 0] },
    { at: 1, ...REST },
  ] },
  'lurker.hands': { fade: 0.12, keys: [
    { at: -1, ...REST },
    { at: -0.6, ...lift(0.7), body: [-0.06, 0, 0, 0, 0.05, 0, 1.03], chest: [-0.12, 0, 0], head: [-0.1, 0, 0], jaw: [0.5, 0, 0], boat: [0.05, 0, 0], ...both('whisk', [-0.4, 0, 0.4]) },
    { at: -0.14, ...lift(1), body: [-0.08, 0, 0, 0, 0.1, 0, 1.06], chest: [-0.16, 0, 0, 0, 0.05, 0, 1.03], head: [-0.2, 0, 0], jaw: [0.85, 0, 0], boat: [0.08, 0, 0] },
    { at: 0, ...cross(1), body: [0.1, 0, 0, 0, -0.2, 0, 0.94], chest: [0.05, 0, 0], head: [-0.05, 0, 0], jaw: [0.3, 0, 0], boat: [-0.12, 0, 0], ...both('whisk', [0.5, 0, 0]), ...both('leg', [0, 0, 0.15]) },
    { at: 0.35, ...cross(0.97), body: [0.08, 0, 0, 0, -0.17, 0, 0.96], boat: [0.03, 0, 0] },
    { at: 0.7, ...cross(0.25), body: [0.05, 0, 0, 0, -0.08, 0], jaw: [0.4, 0, 0], ...both('whisk', [0, 0, 0]), ...both('leg', [0, 0, 0.05]) },
    { at: 1, ...REST },
  ] },
  // arms give way, boat covers it like a lid
  death: { fade: 0.08, keys: [
    { at: -1, ...lift(0.6), body: [-0.12, 0, 0, 0, 0.05, -0.1], head: [-0.4, 0, 0], jaw: [0.9, 0, 0] },
    { at: -0.3, ...lift(1), body: [-0.2, 0, 0.1, 0, 0.08, -0.16, 1.05], head: [-0.45, 0.2, 0.2], jaw: [1, 0, 0], boat: [-0.2, 0, 0] },
    { at: 0.1, body: [0.2, 0, -0.08, 0, -0.45, 0, 0.92], chest: [0.3, 0, 0], head: [0.2, 0.2, 0.1], jaw: [0.6, 0, 0], boat: [0.2, 0, 0], ...both('arm', [-0.6, 0, 0.7]), ...both('fore', [-0.5, 0, 0.2]), ...both('armb', [0.3, 0, 0.7]), ...both('leg', [-0.8, 0, 0.3]) },
    { at: 0.4, body: [0.25, 0, 0, 0, -0.52, 0, 0.8], chest: [0.4, 0, 0, 0, -0.1, 0], head: [0.3, 0.1, 0.1, 0, -0.1, -0.1], jaw: [0.2, 0, 0], boat: [0.55, 0, 0, 0, 0.1, 0.35], ...both('hand', [-0.3, 0, 0]) },
    { at: 1, body: [0.25, 0, 0, 0, -0.57, 0, 0.74], boat: [0.62, 0, 0.04, 0, 0.02, 0.4], jaw: [0.1, 0, 0] },
  ] },
};
const FOOT: [number, number, number][] = [[0.5, 0, -0.04], [0.56, 0.01, 0.3], [0.46, 0.01, -0.36]];
export const lurkerKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), LURKER, { stride: 1.9, breath: 3, flinch: 'chest', paws: [...paws('foot', FOOT, [0.44, 0.86], [-0.06, 0.36]), ...paws('hand', [[1.22, 0.36, 1.3], [1.4, 0.34, 1.26], [1.0, 0.34, 1.26]]), ...paws('handb', [[1.32, 0.08, 0.05], [1.5, 0.08, 0.0]])] });
