// Conductor: doesn't walk but glides on skis, long and straight like a semaphore. Before a run folds double, ticket ribbon trailing.
import { mobKind, type Bend, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, type Clips } from '../common/moves.ts';

const REST = calm('body', 'chest', 'head', 'jaw', 'tash', 'cap', 'tails', 'tape', 'tape2', 'tape3', 'arm*', 'fore*', 'leg*', 'foot*');
/** Ribbon waves, up: how much the wind lifted it. */
const tape = (t: number, up: number, k = 1): Record<string, Bend> => ({ tape: [up + 0.12 * k * Math.sin(t), 0.2 * k * Math.cos(t), 0], tape2: [up * 0.4 + 0.25 * k * Math.sin(t - 1.2), 0.25 * k * Math.cos(t - 1.2), 0], tape3: [0.4 * k * Math.sin(t - 2.4), 0.3 * k * Math.cos(t - 2.4), 0.3 * k * Math.sin(t)] });
/** Ski crouch: knees forward, skis flat. low m, split: one leg ahead. */
const squat = (low: number, bend: number, split = 0, lean = 0): Record<string, Bend> => ({ 'leg.L': [-bend * 0.4 - split, 0, 0.04], 'foot.L': [bend * 0.4 + split - lean, 0, -0.04, 0, low * 0.95, 0], 'leg.R': [-bend * 0.4 + split, 0, -0.04], 'foot.R': [bend * 0.4 - split - lean, 0, 0.04, 0, low * 0.95, 0] });
export const CONDUCTOR: Clips = {
  idle: { loop: true, keys: [
    { at: 0, body: [0, 0.05, 0.03], chest: [0, 0, 0], head: [0.04, 0.12, 0], jaw: [0.02, 0, 0], tash: [0, 0, 0], cap: [0, 0, 0], tails: [0, 0, 0], ...tape(0, 0), ...both('arm', [0, 0, 0]), ...both('fore', [0, 0, 0]) },
    { at: 0.25, body: [-0.02, 0, 0, 0, 0.015, 0, 1.01], chest: [-0.04, 0, 0, 0, 0.01, 0, 1.02], head: [-0.03, 0.02, 0], jaw: [0.12, 0, 0], tails: [0.05, 0, 0], ...tape(1.57, 0) },
    { at: 0.5, body: [0, -0.05, -0.03], chest: [0, 0, 0], head: [0.04, -0.2, 0], jaw: [0.02, 0, 0], tails: [-0.03, 0, 0], ...tape(3.14, 0) },
    // checks a watch that isn't there and lifts the cap with a shoulder
    { at: 0.62, head: [0.3, 0.42, 0.08], 'arm.L': [-0.35, 0, -0.2], 'fore.L': [-0.5, 0, -0.35], tash: [0, 0, 0.12] }, { at: 0.7, head: [0.32, 0.44, -0.06], tash: [0, 0, -0.14], cap: [0.08, 0, 0], ...tape(4.71, 0) }, { at: 0.78, head: [-0.08, 0, 0], jaw: [0.24, 0, 0], tash: [0, 0, 0.1], cap: [-0.08, 0, 0, 0, 0.03, 0] },
  ] },
  // skating stride: pushes with one, glides on the other, poles back at once
  run: { loop: true, keys: ([[0, 1], [0.5, -1]] as const).flatMap(([at, k]) => {
    const [A, B] = k > 0 ? ['L', 'R'] : ['R', 'L'];
    return [
      { at, body: [0.3, 0.08 * k, -0.1 * k, 0.06 * k, -0.1, 0] as Bend, chest: [0.14, 0, 0.04 * k] as Bend, head: [-0.36, 0, 0.05 * k] as Bend, jaw: [0.05, 0, 0] as Bend, tails: [0.35, 0, 0.1 * k] as Bend, tash: [0.1, 0, 0] as Bend, ...tape(at * 12.566, 0.22), ...both('arm', [-0.75, 0, 0.1]), ...both('fore', [-0.2, 0, 0]), [`leg.${A}`]: [-0.5, 0, 0] as Bend, [`foot.${A}`]: [0.2, 0, 0.1 * k, 0, 0.08, 0] as Bend, [`leg.${B}`]: [0.05, 0, -0.1 * k] as Bend, [`foot.${B}`]: [-0.35, 0, 0.18 * k, 0, 0.05, 0] as Bend },
      { at: at + 0.24, body: [0.2, -0.06 * k, 0.12 * k, 0.1 * k, -0.02, 0] as Bend, chest: [0.05, 0, -0.05 * k] as Bend, head: [-0.2, 0, -0.06 * k] as Bend, jaw: [0.16, 0, 0] as Bend, tails: [0.5, 0, -0.05 * k] as Bend, tash: [-0.08, 0, 0] as Bend, ...tape(at * 12.566 + 3, 0.3), ...both('arm', [0.55, 0, 0.18]), ...both('fore', [0.25, 0, 0]), [`leg.${A}`]: [-0.18, 0, -0.06 * k] as Bend, [`foot.${A}`]: [-0.02, 0, -0.06 * k, 0, 0.02, 0] as Bend, [`leg.${B}`]: [0.62, 0, -0.42 * k] as Bend, [`foot.${B}`]: [-0.35, -0.35 * k, 0.34 * k, 0, 0.12, 0] as Bend },
    ];
  }) },
  // sleeps standing, hung on poles like on a rack
  sleep: { loop: true, keys: [0, 0.45].map((at, i) => ({ at, body: [0.2, 0, 0, 0, -0.14, 0], chest: [i ? 0.36 : 0.42, 0, 0, 0, 0, 0, i ? 1.02 : 1], head: [i ? 0.5 : 0.58, 0.05, 0.12], jaw: [i ? 0.22 : 0.03, 0, 0], cap: [0.18, 0, 0.05, 0, -0.03, 0.05], tash: [i ? -0.08 : 0.05, 0, 0], tails: [0.05, 0, 0], ...tape(i * 0.8, -0.35, 0.3), ...both('arm', [-0.6, 0, 0.12]), ...both('fore', [0.05, 0, 0]), ...squat(0.14, 0.6, 0, 0.2) })) },
  stun: { loop: true, keys: [0, 0.25, 0.5, 0.75].map((at) => { const s = Math.sin(at * 6.2832), c = Math.cos(at * 6.2832); return { at, body: [0.12 * c, 0.1 * s, 0.14 * s, 0.05 * s, -0.08, 0] as Bend, chest: [0.12 + 0.1 * c, 0, 0.12 * s] as Bend, head: [0.2 + 0.15 * s, 0.2 * c, 0.3 * c] as Bend, jaw: [0.5, 0, 0] as Bend, cap: [0.1 * c, 0, 0.2 * s, 0, 0.05, 0] as Bend, tash: [0, 0, 0.12 * c] as Bend, ...tape(at * 6.2832, -0.2), 'arm.L': [-0.3 + 0.3 * c, 0, 0.3] as Bend, 'arm.R': [-0.3 - 0.3 * c, 0, -0.3] as Bend, 'leg.L': [0, 0, 0.22] as Bend, 'foot.L': [0, 0.3, -0.22, 0, 0.05, 0] as Bend, 'leg.R': [0, 0, -0.22] as Bend, 'foot.R': [0, -0.3, 0.22, 0, 0.05, 0] as Bend }; }) },
  spawn: { fade: 0.01, keys: [
    { at: -1, body: [0.6, 0, 0, 0, -1.6, -0.6, 0.7], ...both('arm', [0.6, 0, 0.2]) },
    { at: -0.2, body: [-0.18, 0, 0, 0, 0.3, 0, 1.05], chest: [-0.2, 0, 0], head: [-0.1, 0, 0], jaw: [0.7, 0, 0], cap: [0, 0, 0, 0, 0.2, 0], tails: [0.6, 0, 0], ...tape(1, 0.5), ...both('arm', [-1.6, 0, 0.6]), ...both('leg', [-0.4, 0, 0.1]) },
    { at: 0.3, body: [0.25, 0, 0, 0, -0.2, 0], chest: [0.15, 0, 0], head: [-0.2, 0, 0], cap: [0, 0, 0], tails: [0, 0, 0], ...both('arm', [-0.3, 0, 0.2]), ...squat(0.2, 0.9, 0, 0.25) },
    { at: 1, ...REST },
  ] },
  // skis slid apart: sat, swayed and lay down, cap rolled off
  death: { fade: 0.08, keys: [
    { at: -1, body: [-0.2, 0, 0, 0, 0.05, -0.1], chest: [-0.25, 0, 0], head: [-0.4, 0, 0], jaw: [0.8, 0, 0], tash: [-0.3, 0, 0], ...tape(0, 0.4), ...both('arm', [-1.8, 0, 0.5]) },
    { at: -0.35, body: [0.1, 0.1, 0.06, 0, -0.25, 0], chest: [-0.15, 0.2, 0], head: [-0.3, 0, 0.2], jaw: [0.9, 0, 0], cap: [-0.4, 0, 0.2, 0, 0.25, -0.05], ...tape(2, 0.3), 'arm.L': [-1.4, 0, 1.1], 'arm.R': [-1.9, 0, -0.9], 'leg.L': [-0.7, 0, 0.25], 'foot.L': [0.6, 0, -0.25, 0, 0.1, 0], 'leg.R': [0.75, 0, -0.2], 'foot.R': [-0.85, 0, 0.2, 0, 0.1, 0] },
    { at: 0, body: [-0.3, 0.15, 0.1, 0, -0.72, -0.1], chest: [0.1, 0.1, 0], head: [0.1, 0.1, 0.2], jaw: [0.5, 0, 0], cap: [-0.6, 0.3, 0.4, 0.1, 0.35, -0.15], tash: [0.2, 0, 0], ...tape(4, 0.1), 'arm.L': [-0.5, 0, 0.9], 'arm.R': [-0.6, 0, -0.9], 'leg.L': [-1.15, 0, 0.35], 'foot.L': [1.0, 0, 0, 0, 0.05, 0], 'leg.R': [-1.2, 0, -0.35], 'foot.R': [1.0, 0, 0, 0, 0.05, 0] },
    { at: 0.4, body: [-1.35, 0.15, 0.1, 0, -0.8, -0.3, 0.95], chest: [-0.1, 0.1, 0], head: [-0.15, 0.2, 0.25], cap: [-0.9, 0.4, 0.6, 0.3, 0.3, -0.05], tails: [-0.3, 0, 0], ...tape(5, 0.9, 0.4), 'arm.L': [-1.1, 0, 1.2], 'arm.R': [-1.1, 0, -1.2], 'leg.L': [-0.35, 0, 0.3], 'foot.L': [0.4, 0.4, 0], 'leg.R': [-0.6, 0, -0.3], 'foot.R': [0.5, -0.3, 0] },
    { at: 1, body: [-1.45, 0.15, 0.1, 0, -0.84, -0.32, 0.86], head: [0.1, 0.3, 0.3], jaw: [0.2, 0, 0], tash: [0, 0, 0], 'leg.L': [-0.2, 0, 0.35], 'leg.R': [-0.35, 0, -0.35] },
  ] },
  // rapier: left pole aims at the forehead, right goes back and shoots out at full reach
  'icepick.lunge': { fade: 0.07, keys: [
    { at: -1, ...REST },
    { at: -0.5, body: [-0.12, -0.35, 0, 0, -0.14, -0.2], chest: [-0.05, -0.5, 0], head: [0.08, 0.8, 0], jaw: [0.3, 0, 0], tails: [0.1, 0, 0], ...tape(1, 0.1), 'arm.R': [0.95, 0, -0.35], 'fore.R': [-1.9, 0, 0], 'arm.L': [-1.35, 0, 0], 'fore.L': [0.15, 0, 0], ...squat(0.14, 0.8, 0.15, -0.12) },
    { at: -0.42, body: [-0.18, -0.42, 0, 0, -0.2, -0.28], chest: [-0.08, -0.58, 0], jaw: [0.5, 0, 0], 'arm.R': [1.1, 0, -0.4], 'fore.R': [-2.1, 0, 0], ...squat(0.2, 1, 0.15, -0.18) },
    { at: 0, body: [0.42, 0.3, 0, 0, -0.36, 0.3], chest: [0.2, 0.5, 0], head: [-0.6, -0.7, 0], jaw: [0.15, 0, 0], tash: [0.3, 0, 0], tails: [0.7, 0, 0], ...tape(3, 0.4, 0.5), 'arm.R': [-1.75, 0, 0.05], 'fore.R': [-0.15, 0, 0], 'arm.L': [0.9, 0, 0.45], 'fore.L': [0.2, 0, 0], ...squat(0.36, 0.5, 0.75, 0.42) },
    { at: 1, body: [0.34, 0.24, 0, 0, -0.32, 0.22], chest: [0.15, 0.4, 0], head: [-0.5, -0.6, 0], tash: [0, 0, 0], tails: [0.4, 0, 0], 'arm.R': [-1.55, 0, 0.05], 'arm.L': [0.8, 0, 0.4], ...squat(0.32, 0.5, 0.65, 0.34) },
  ] },
  // both poles overhead and crisscross down
  'icepick.second': { fade: 0.05, keys: [
    { at: -1, body: [0.2, 0.2, 0, 0, -0.26, 0.1], chest: [0.1, 0.3, 0], head: [-0.3, -0.4, 0], jaw: [0.3, 0, 0], 'arm.R': [-1.3, 0, 0], 'arm.L': [0.4, 0, 0.3], ...squat(0.26, 0.5, 0.5, 0.2) },
    { at: -0.55, body: [-0.2, 0, 0, 0, 0.02, -0.16, 1.03], chest: [-0.28, 0, 0], head: [0.2, 0, 0], jaw: [0.7, 0, 0], tash: [-0.3, 0, 0], cap: [-0.1, 0, 0], tails: [-0.1, 0, 0], ...tape(1, -0.1), ...both('arm', [-2.6, 0, 0.45]), ...both('fore', [0.5, 0, 0]), ...squat(0, 0.3, 0.2, -0.2) },
    { at: 0, body: [0.5, 0, 0, 0, -0.38, 0.28], chest: [0.4, 0, 0], head: [-0.7, 0, 0], jaw: [0.15, 0, 0], tash: [0.4, 0, 0], cap: [0.1, 0, 0, 0, 0.06, 0], tails: [0.7, 0, 0], ...tape(3, 0.5, 0.5), ...both('arm', [-1.8, 0, -0.35]), ...both('fore', [0.1, 0, -0.1]), ...squat(0.38, 0.4, -0.7, 0.5) },
    { at: 0.4, body: [0.48, 0.05, 0.04, 0, -0.38, 0.24], chest: [0.36, 0, 0.05], head: [-0.55, 0.1, 0.1], jaw: [0.4, 0, 0], cap: [0.15, 0, 0.1], tash: [0, 0, 0] }, { at: 0.6, body: [0.4, -0.05, -0.04, 0, -0.32, 0.16], chest: [0.28, 0, -0.05], head: [-0.45, -0.1, -0.1] },
    { at: 1, ...REST },
  ] },
  // folded into a spring, poles behind, lantern to floor, and shot off, pikes forward
  'conductor.run': { fade: 0.1, keys: [
    { at: -1, ...REST },
    { at: -0.5, body: [0.55, 0, 0, 0, -0.42, -0.1], chest: [0.4, 0, 0], head: [-0.65, 0, 0], jaw: [0.3, 0, 0], tash: [-0.2, 0, 0], tails: [0.35, 0, 0], ...tape(1, 0.2), ...both('arm', [1.0, 0, 0.25]), ...both('fore', [0.4, 0, 0]), ...squat(0.42, 1.2, 0, 0.55) },
    { at: -0.3, body: [0.62, 0.05, 0, 0, -0.5, -0.2], ...both('arm', [1.2, 0, 0.3]), 'foot.L': [-0.1, 0, 0, 0, 0.5, 0.12] }, { at: -0.22, body: [0.62, -0.05, 0, 0, -0.5, -0.2], 'foot.L': [-0.1, 0, 0, 0, 0.5, -0.1], 'foot.R': [-0.1, 0, 0, 0, 0.5, 0.12] },
    { at: -0.12, body: [0.66, 0, 0, 0, -0.54, -0.28], chest: [0.46, 0, 0], head: [-0.75, 0, 0], jaw: [0.6, 0, 0], ...tape(3, 0.25), ...both('arm', [1.35, 0, 0.35]), ...squat(0.54, 1.3, 0, 0.66) },
    { at: 0, body: [0.5, 0, 0, 0, -0.3, 0.3], chest: [0.25, 0, 0], head: [-0.65, 0, 0], jaw: [0.9, 0, 0], tash: [-0.5, 0, 0], cap: [-0.12, 0, 0], tails: [0.9, 0, 0], ...tape(2, 0.55, 0.6), ...both('arm', [-1.95, 0, -0.05]), ...both('fore', [-0.3, 0, 0]), ...squat(0.3, 0.6, 0.4, 0.5) },
    { at: 0.3, body: [0.52, 0.04, 0.04, 0, -0.34, 0.3], tails: [0.75, 0, 0.1], ...tape(6, 0.5, 0.7) },
    // brakes sideways
    { at: 0.62, body: [-0.1, 0.5, 0.18, 0, -0.2, 0], chest: [0, -0.2, 0], head: [0, -0.3, 0], jaw: [0.4, 0, 0], tash: [0.1, 0, 0], cap: [0.08, 0, 0], tails: [0.1, 0, 0.3], ...tape(8, 0.1), ...both('arm', [-0.8, 0, 0.35]), ...squat(0.2, 0.7, 0, -0.1) },
    { at: 1, ...REST },
  ] },
};
const FOOT: [number, number, number][] = [[0.27, 0.01, 0.1], [0.27, 0.01, -0.85], [0.27, 0.01, 0.75]];
export const conductorKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), CONDUCTOR, { stride: 4.4, breath: 2.8, flinch: 'chest', paws: [{ bone: 'foot.L', at: FOOT }, { bone: 'foot.R', at: FOOT.map(([x, y, z]): [number, number, number] => [-x, y, z]) }] });
