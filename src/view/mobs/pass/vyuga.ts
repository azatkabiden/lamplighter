// Вьюга: висит и кружится, воронка гуляет под ней, рукава плывут следом. Раскрывая поле, сжимается и распахивает руки.
import { mobKind, type Bend, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, general, type Clips } from '../common/moves.ts';

const NAMES = ['body', 'head', 'jaw', 'crown', 'hair', 'swirl', 'tail', 'ring', 'arm.L', 'arm.R', 'fore.L', 'fore.R'], REST = calm('body', 'head', 'jaw', 'crown', 'hair', 'swirl', 'tail', 'ring', 'arm*', 'fore*'), base = general(NAMES, { low: 0.2, far: 0.5 });
/** Воронка качается вокруг оси: a это угол круга, k размах. */
const sway = (a: number, k: number): Record<string, Bend> => ({ swirl: [k * Math.cos(a), 0, k * Math.sin(a)], tail: [k * 1.8 * Math.cos(a - 0.9), 0, k * 1.8 * Math.sin(a - 0.9)] });
/** Кольцо позёмки за круг оборачивается один раз. */
const spin = (at: number): Bend => [0.06 * Math.sin(at * 6.2832), at * 6.2832, 0.06 * Math.cos(at * 6.2832)];
const round = (n: number, f: (at: number, a: number) => Record<string, Bend>) => Array.from({ length: n }, (_, i) => ({ at: i / n, ...f(i / n, (i / n) * 6.2832) }));
export const VYUGA: Clips = {
  ...base,
  sleep: { loop: true, keys: round(4, (at, a) => ({ body: [0.12, 0.1 * Math.sin(a), 0, 0, -0.12 + 0.03 * Math.sin(a), 0], head: [0.5, 0, 0.1], jaw: [0.08 + 0.08 * Math.sin(a), 0, 0], hair: [0.35, 0, 0], ring: [0, at * 6.2832, 0, 0, -0.1, 0, 0.7], ...sway(a, 0.06), ...both('arm', [-0.3, 0, -0.75]), ...both('fore', [-0.8, 0, -0.7]) })) },
  idle: { loop: true, keys: round(6, (at, a) => ({ body: [0.03 * Math.cos(a), 0.14 * Math.sin(a), 0.05 * Math.sin(a), 0, 0.05 * Math.sin(a), 0], head: [-0.03, -0.18 * Math.sin(a), 0.06 * Math.cos(a)], jaw: [0.06 + 0.06 * Math.sin(a * 2), 0, 0], hair: [0.1 * Math.sin(a), 0, 0.12 * Math.cos(a)], crown: [0, 0, 0, 0, 0.015 * Math.sin(a * 2), 0], ring: spin(at), ...sway(a, 0.13), 'arm.L': [-0.1 * Math.cos(a), 0, 0.14 * Math.sin(a)], 'arm.R': [0.1 * Math.cos(a), 0, -0.14 * Math.sin(a + 1)], ...both('fore', [-0.15 + 0.1 * Math.sin(a), 0, 0.1 * Math.cos(a)]) })) },
  run: { loop: true, keys: round(6, (at, a) => ({ body: [0.3 + 0.04 * Math.cos(a), 0.1 * Math.sin(a), 0.08 * Math.sin(a), 0, 0.04 * Math.sin(a), 0], head: [-0.34, 0, 0.05 * Math.cos(a)], jaw: [0.14 + 0.06 * Math.sin(a), 0, 0], hair: [-0.25 + 0.12 * Math.sin(a), 0, 0.14 * Math.cos(a)], crown: [0, 0, 0], ring: spin(at), swirl: [0.32 + 0.1 * Math.cos(a), 0, 0.12 * Math.sin(a)], tail: [0.45 + 0.16 * Math.cos(a - 0.9), 0, 0.24 * Math.sin(a - 0.9)], ...both('arm', [0.35 + 0.1 * Math.sin(a), 0, 0.1]), ...both('fore', [0.1, 0, 0.12 * Math.cos(a)]) })) },
  'vyuga.field': { fade: 0.08, keys: [
    { at: -1, ...REST },
    { at: -0.5, body: [0.3, -0.5, 0, 0, -0.16, 0, 0.92], head: [0.35, 0, 0], jaw: [0.05, 0, 0], crown: [0, 0, 0, 0, 0.02, 0], hair: [0.3, 0, 0], ring: [0, -1.2, 0, 0, 0.05, 0, 0.75], swirl: [-0.2, 0, 0], tail: [-0.4, 0, 0], ...both('arm', [-1.0, 0, -0.7]), ...both('fore', [-1.1, 0, -0.6]) },
    { at: -0.12, body: [0.36, -0.9, 0, 0, -0.2, 0, 0.88], head: [0.42, 0, 0], ring: [0, -1.8, 0, 0, 0.1, 0, 0.6], swirl: [-0.24, 0, 0, 0, 0, 0, 1.06], tail: [-0.5, 0, 0], ...both('arm', [-1.15, 0, -0.8]), ...both('fore', [-1.3, 0, -0.7]) },
    { at: 0, body: [-0.24, 0.2, 0, 0, 0.18, 0, 1.12], head: [-0.4, 0, 0], jaw: [0.9, 0, 0], crown: [0, 0, 0, 0, 0.09, 0, 1.15], hair: [-0.5, 0, 0], ring: [0, 1.2, 0, 0, -0.05, 0, 1.7], swirl: [0.1, 0, 0, 0, 0, 0, 1.12], tail: [0.2, 0, 0], ...both('arm', [-0.6, 0, 0.75]), ...both('fore', [0, 0, 0.35]) },
    { at: 0.4, body: [-0.16, 0.35, 0, 0, 0.12, 0, 1.06], head: [-0.25, 0, 0], jaw: [0.6, 0, 0], crown: [0, 0, 0, 0, 0.04, 0], ring: [0, 2.6, 0, 0, 0, 0, 1.45], ...both('arm', [-0.45, 0, 0.6]) },
    { at: 1, ...REST, ring: [0, 6.2832, 0] },
  ] },
  // руки тянутся в небо, кольцо поднимается над головой; резко роняет их, и сосульки сыплются одна за другой
  'vyuga.icicles': { fade: 0.08, keys: [
    { at: -1, ...REST },
    { at: -0.45, body: [-0.2, 0.2, 0, 0, 0.1, -0.05, 1.04], head: [-0.45, 0, 0], jaw: [0.4, 0, 0], crown: [0, 0, 0, 0, 0.05, 0], hair: [-0.2, 0, 0], ring: [0, 1.4, 0, 0, 0.7, 0, 0.9], ...both('arm', [-2.5, 0, 0.35]), ...both('fore', [-0.4, 0, 0.1]) },
    { at: -0.12, body: [-0.28, 0.3, 0, 0, 0.2, -0.1, 1.08], head: [-0.6, 0, 0], jaw: [0.75, 0, 0], crown: [0, 0, 0, 0, 0.1, 0, 1.12], ring: [0, 2.4, 0, 0, 1.0, 0, 0.8], ...both('arm', [-2.9, 0, 0.2]), ...both('fore', [-0.6, 0, -0.1]) },
    { at: 0, body: [0.3, 0.1, 0, 0, -0.1, 0.1, 0.95], head: [0.1, 0, 0], jaw: [0.2, 0, 0], crown: [0, 0, 0], hair: [0.4, 0, 0], ring: [0, 3.2, 0, 0, 0.3, 0, 1.1], ...both('arm', [-0.9, 0, 0.3]), ...both('fore', [0.2, 0, 0.1]) },
    { at: 0.18, body: [0, 0.3, 0.1, 0, 0.05, 0], 'arm.L': [-2.0, 0, 0.3], 'arm.R': [-0.7, 0, -0.3], ring: [0, 3.9, 0, 0, 0.4, 0, 1] },
    { at: 0.32, body: [0.24, -0.25, -0.05, 0, -0.06, 0.06], 'arm.L': [-0.6, 0, 0.3], 'arm.R': [-1.9, 0, -0.3], ring: [0, 4.6, 0, 0, 0.2, 0, 1.1] },
    { at: 0.5, body: [0.2, -0.3, -0.08, 0, -0.06, 0.05], 'arm.R': [-0.6, 0, -0.3], head: [0.15, 0, 0], jaw: [0.3, 0, 0] },
    { at: 1, ...REST, ring: [0, 6.2832, 0] },
  ] },
  // рассыпается сверху вниз: венец падает, воронка опадает последней
  death: { fade: 0.05, keys: [
    { at: -1, body: [-0.2, 0, 0, 0, 0.05, -0.05], head: [-0.4, 0, 0], jaw: [0.7, 0, 0], ...both('arm', [-0.9, 0, 0.6]) },
    { at: -0.3, body: [-0.35, 1.5, 0.15, 0, 0.18, -0.15, 1.05], head: [-0.6, 0, 0.2], jaw: [0.9, 0, 0], crown: [0.3, 0, 0.3, 0, 0.12, 0], hair: [-0.6, 0, 0], ring: [0, 3, 0, 0, 0, 0, 1.5], ...both('arm', [-1.6, 0, 0.8]) },
    { at: 0.1, body: [0.2, 3.2, 0.3, 0, -0.45, -0.1, 0.8], head: [0.6, 0, 0.3], jaw: [0.4, 0, 0], crown: [0.9, 0, 0.7, 0.1, -0.1, 0.25], ring: [0, 5, 0, 0, -0.3, 0, 1.2], swirl: [0.5, 0, 0.3, 0, 0, 0, 0.8], tail: [0.8, 0, 0.4], ...both('arm', [-0.4, 0, 0.2]) },
    { at: 0.5, body: [0.5, 3.6, 0.4, 0, -0.72, 0, 0.55], ring: [0, 6, 0, 0, -0.2, 0, 1.6] },
    { at: 1, body: [0.6, 3.7, 0.45, 0, -0.82, 0, 0.35], ring: [0, 6.4, 0, 0, -0.1, 0, 1.9] },
  ] },
};
export const vyugaKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), VYUGA, { stride: 2.2, breath: 3.4 });
