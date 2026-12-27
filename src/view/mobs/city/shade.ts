// Shade: glides over the pavement, train trailing. Mimics the hero's roll as an ink blot, in light writhes and pales.
import { mobKind, type Bend, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, general, type Clips } from '../common/moves.ts';

const NAMES = ['body', 'head', 'jaw', 'hood', 'cape', 'tail', 'tail2', 'arm.L', 'arm.R', 'fore.L', 'fore.R', 'lamp'], REST = calm('body', 'head', 'jaw', 'hood', 'cape', 'tail', 'tail2', 'lamp', 'arm*', 'fore*');
/** The train snakes along the ground. */
const snake = (a: number, k: number): Record<string, Bend> => ({ tail: [0, k * Math.sin(a), 0], tail2: [0, k * 1.7 * Math.sin(a - 1.1), 0] });
const round = (n: number, f: (a: number) => Record<string, Bend>) => Array.from({ length: n }, (_, i) => ({ at: i / n, ...f((i / n) * 6.2832) }));
export const TEN: Clips = {
  ...general(NAMES, { low: 0.24, far: 0.5 }),
  // sleeps as a puddle: a hood sticks out
  sleep: { loop: true, keys: round(4, (a) => ({ body: [0.3, 0, 0, 0, -0.5 + 0.02 * Math.sin(a), 0, 0.92], head: [0.45, 0, 0.12], jaw: [0.06 + 0.06 * Math.sin(a), 0, 0], hood: [0.1, 0, 0], cape: [-0.4, 0, 0], tail: [0.1, 0.1 * Math.sin(a), 0, 0, 0.38, 0], tail2: [0, 0.1 * Math.sin(a - 1), 0], lamp: [0, 0, 0, 0, 0.5, 0.1], ...both('arm', [0.2, 0, 0.1]), ...both('fore', [-0.6, 0, -0.2]) })) },
  idle: { loop: true, keys: round(6, (a) => ({ body: [0.04 + 0.03 * Math.cos(a), 0.06 * Math.sin(a), 0.05 * Math.sin(a), 0, 0.035 * Math.sin(a * 2), 0], head: [0.02, 0.16 * Math.sin(a), -0.14 * Math.sin(a)], jaw: [0.05 + 0.05 * Math.sin(a * 2), 0, 0], hood: [0.05 * Math.sin(a * 2 - 1), 0, 0.08 * Math.sin(a - 0.8)], cape: [0.12 + 0.1 * Math.sin(a * 2), 0, 0.06 * Math.sin(a)], lamp: [0.14 * Math.cos(a), 0, 0.12 * Math.sin(a)], ...snake(a, 0.12), 'arm.L': [-0.15 + 0.06 * Math.sin(a), 0, 0.05], 'arm.R': [0.05 * Math.cos(a), 0, -0.06], 'fore.R': [0.1 * Math.sin(a), 0, 0] })) },
  run: { loop: true, keys: round(6, (a) => ({ body: [0.42, 0.06 * Math.sin(a), 0.1 * Math.sin(a), 0, -0.05 + 0.03 * Math.sin(a * 2), 0.05], head: [-0.4, 0, -0.08 * Math.sin(a)], jaw: [0.14, 0, 0], hood: [-0.18 + 0.08 * Math.sin(a * 2), 0, 0.1 * Math.sin(a - 0.8)], cape: [0.75 + 0.14 * Math.sin(a * 2), 0, 0.12 * Math.sin(a)], lamp: [0.7 + 0.2 * Math.sin(a), 0, 0.1 * Math.cos(a)], ...snake(a, 0.26), 'arm.L': [-0.45, 0, 0.15], 'arm.R': [0.75 + 0.06 * Math.sin(a), 0, -0.3], 'fore.R': [0.4, 0, 0] })) },
  // blade behind back, lantern forward; slashes diagonally, spinning
  'shade.strike': { fade: 0.06, keys: [
    { at: -1, ...REST },
    { at: -0.55, body: [-0.06, -0.5, 0.05, 0, 0.02, -0.12], head: [0.04, 0.5, 0], jaw: [0.35, 0, 0], hood: [0.08, 0, 0], cape: [0.2, 0, 0.2], lamp: [0.4, 0, 0], tail: [0, 0.3, 0], tail2: [0, 0.4, 0], 'arm.R': [-1.3, 0, -1.1], 'fore.R': [-0.7, 0, -0.3], 'arm.L': [-1.0, 0, 0], 'fore.L': [0, 0, 0] },
    { at: -0.16, body: [-0.14, -0.75, 0.08, 0, 0.06, -0.2, 1.03], head: [0.1, 0.75, 0], jaw: [0.75, 0, 0], hood: [0.14, 0, 0], 'arm.R': [-1.7, 0, -1.3], 'fore.R': [-1.0, 0, -0.4] },
    { at: 0, body: [0.3, 0.5, -0.1, 0, -0.1, 0.24], head: [-0.25, -0.45, 0], jaw: [0.2, 0, 0], hood: [-0.25, 0, 0], cape: [0.6, 0, -0.4], lamp: [-0.7, 0, 0], tail: [0, -0.35, 0], tail2: [0, -0.5, 0], 'arm.R': [-1.35, 0, 0.35], 'fore.R': [0.2, 0, 0.4], 'arm.L': [0.7, 0, 0.5] },
    { at: 0.2, body: [0.26, 0.85, -0.06, 0, -0.1, 0.2], head: [-0.2, -0.7, 0], 'arm.R': [-0.9, 0, 0.8], 'fore.R': [0.2, 0, 0.6] },
    { at: 0.6, body: [0.1, 0.3, 0, 0, -0.04, 0.06], cape: [0.2, 0, 0], lamp: [0.3, 0, 0], 'arm.R': [-0.3, 0, 0.2], 'fore.R': [0, 0, 0] },
    { at: 1, ...REST },
  ] },
  // drains into a puddle and fades, slides along the ground; rises behind your back and stabs upward
  'shade.blink': { fade: 0.06, keys: [
    { at: -1, ...REST },
    { at: -0.72, body: [-0.1, 0.4, 0, 0, 0.05, 0, 1.03], head: [-0.2, -0.3, 0.1], jaw: [0.6, 0, 0], cape: [0.4, 0, 0], ...both('arm', [-1.4, 0, 0.6]), ...both('fore', [-0.5, 0, 0]) },
    { at: -0.45, body: [0.3, 1.6, 0, 0, -0.62, 0, 0.5], head: [0.5, 0, 0], jaw: [0.1, 0, 0], cape: [-0.4, 0, 0], tail: [0, 0.4, 0, 0, 0.3, 0], ...both('arm', [0.3, 0, 0.2]), ...both('fore', [-0.6, 0, 0]) },
    { at: -0.12, body: [0.5, 5.4, 0, 0, -0.75, 0, 0.35], head: [0.6, 0, 0], 'arm.R': [0.9, 0, -0.5], 'fore.R': [0.2, 0, 0] },
    { at: 0, body: [0.28, 6.4832, 0, 0, 0.05, 0.3, 1.06], head: [-0.3, -0.2, 0], jaw: [0.85, 0, 0], hood: [-0.25, 0, 0], cape: [0.7, 0, 0], lamp: [-0.6, 0, 0], tail: [0, 0, 0], 'arm.R': [-1.55, 0, 0.1], 'fore.R': [0.1, 0, 0], 'arm.L': [0.8, 0, 0.5], 'fore.L': [0, 0, 0] },
    { at: 0.3, body: [0.22, 6.4, 0, 0, -0.02, 0.22], jaw: [0.4, 0, 0], 'arm.R': [-1.3, 0, 0.2] },
    { at: 1, ...REST, body: [0, 6.2832, 0] },
  ] },
  // roll: settles into a blot, flies as a ball, rises again
  roll: { fade: 0.03, keys: [
    { at: -1, body: [0.5, 0, 0, 0, -0.4, 0.1, 0.85], head: [0.4, 0, 0], ...both('arm', [-0.7, 0, -0.2]) },
    { at: -0.55, body: [2.2, 0, 0, 0, -0.3, 0.1, 0.72], head: [0.7, 0, 0], cape: [0.8, 0, 0], tail: [-1, 0, 0, 0, 0.3, 0], ...both('arm', [-1.2, 0, -0.4]), ...both('fore', [-1.2, 0, 0]) },
    { at: -0.1, body: [4.6, 0, 0, 0, -0.25, 0.1, 0.75], cape: [0.8, 0, 0], tail: [-1.2, 0, 0, 0, 0.3, 0] },
    { at: 0.3, body: [6.2832, 0, 0, 0, -0.2, 0, 0.95], head: [-0.2, 0, 0], tail: [0, 0, 0, 0, 0.1, 0], cape: [0.4, 0, 0], ...both('arm', [-0.4, 0, 0.3]) },
    { at: 1, ...REST, body: [6.2832, 0, 0] },
  ] },
  // caught light: covers with a sleeve and shrinks
  fade: { fade: 0.05, keys: [
    { at: -1, ...REST },
    { at: -0.4, body: [-0.3, 0.3, 0, 0, -0.08, -0.15], head: [-0.2, -0.5, 0.2], jaw: [0.8, 0, 0], 'arm.L': [-1.9, 0, -0.5], 'fore.L': [-1.0, 0, -0.5], 'arm.R': [0.4, 0, -0.4] },
    { at: 0.2, body: [0.1, 0.35, 0.05, 0, -0.26, -0.1, 0.93], head: [0.2, -0.4, 0.2], jaw: [0.4, 0, 0] },
    { at: 1, ...REST },
  ] },
};
export const shadeKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), TEN, { stride: 2.4, breath: 2.8 });
