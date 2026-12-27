// The Choir: singers float showing no legs and sway in time. A hit is a note: inhale, pipes fan, whole body sings.
import { mobKind, type Bend, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, type Clips } from '../common/moves.ts';

const REST = calm('body', 'chest', 'head', 'jaw', 'pipes', 'book', 'hem', 'arm*', 'fore*');
/** Mouth: 1 round at full force, 0 closed. */
const sing = (k: number): Record<string, Bend> => ({ jaw: [0.15 * k, 0, 0, 0, -0.02 * k, 0.03 * k, 0.6 + 0.75 * k] });
/** Note: inhale grows the whole windup, sings from contact. */
const note = { fade: 0.1, keys: [
  { at: -1, ...REST },
  { at: -0.5, body: [-0.08, 0, 0, 0, 0.02, -0.06], chest: [-0.2, 0, 0, 0, 0.04, 0, 1.06], head: [-0.2, 0, 0], ...sing(0.2), pipes: [-0.15, 0, 0, 0, -0.05, 0, 0.9], book: [0.2, 0, 0, 0, 0.06, -0.08], ...both('arm', [-0.15, 0, 0.1]), hem: [0, 0, 0, 0, 0, 0, 0.96] },
  { at: -0.13, body: [-0.12, 0, 0, 0, 0.06, -0.1, 1.05], chest: [-0.3, 0, 0, 0, 0.07, 0, 1.12], head: [-0.32, 0, 0], ...sing(0), pipes: [-0.25, 0, 0, 0, -0.1, 0, 0.82], book: [0.3, 0, 0, 0, 0.1, -0.12], ...both('arm', [-0.25, 0, 0.18]) },
  { at: 0, body: [0.12, 0, 0, 0, -0.06, 0.1, 0.94], chest: [0.22, 0, 0, 0, -0.02, 0, 0.95], head: [-0.02, 0, 0], ...sing(1.15), pipes: [0.12, 0, 0, 0, 0.12, 0, 1.22], book: [-0.25, 0, 0, 0, -0.04, 0.1], ...both('arm', [-0.1, 0, 0.45]), ...both('fore', [-0.1, 0, 0.35]), hem: [0, 0, 0, 0, 0, 0, 1.05] },
  ...[0.12, 0.24, 0.36, 0.48].map((at, i) => ({ at, pipes: [0.05, 0, i % 2 ? 0.05 : -0.05, 0, 0.08, 0, i % 2 ? 1.14 : 1.06] as Bend, ...sing(i % 2 ? 1.05 : 0.8), head: [-0.05, 0, i % 2 ? 0.05 : -0.05] as Bend })),
  { at: 0.72, body: [0.03, 0, 0], chest: [0.05, 0, 0], ...sing(0.2), pipes: [0, 0, 0], book: [0, 0, 0], ...both('arm', [0, 0, 0.1]), ...both('fore', [0, 0, 0.05]), hem: [0, 0, 0] },
  { at: 1, ...REST },
] } satisfies Clips[string];
export const HOR: Clips = {
  // sway in time, mouth opens on every beat
  idle: { loop: true, keys: [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875].map((at, i) => { const s = Math.sin(at * 6.2832); return { at, body: [0, 0.05 * s, 0.07 * s, 0.03 * s, i % 2 ? 0.02 : 0, 0], chest: [i % 2 ? -0.03 : 0.02, 0, 0.03 * s], head: [i % 2 ? -0.06 : 0.02, 0.06 * s, 0.08 * s], ...sing(i % 2 ? 0.65 : 0.15), pipes: [0, 0, -0.05 * s, 0, 0, 0, i % 2 ? 1.04 : 1], book: [0, 0, 0.03 * s], hem: [0, 0.06 * s, 0, 0, 0, 0, i % 2 ? 0.97 : 1.01], ...both('arm', [0, 0, i % 2 ? 0.06 : 0]) }; }) },
  // scurries under the cassock: torso level, hem rippling
  run: { loop: true, keys: [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875].map((at, i) => { const a = at * 6.2832, s = Math.sin(a); return { at, body: [0.16, 0.05 * s, 0.05 * s, 0, 0.03 * Math.abs(s), 0], chest: [0.04, -0.06 * s, 0], head: [-0.14, 0, -0.05 * s], ...sing(i % 2 ? 0.7 : 0.3), pipes: [-0.12, 0, 0.06 * s], book: [0.05, 0, 0, 0, 0.02 * Math.cos(a * 2), 0], hem: [-0.1 + 0.08 * Math.cos(a * 2), 0.16 * s, 0, 0.03 * s, 0, 0], ...both('arm', [0.05 * s, 0, 0.05]) }; }) },
  stun: { loop: true, keys: [0, 0.25, 0.5, 0.75].map((at) => { const s = Math.sin(at * 6.2832), c = Math.cos(at * 6.2832); return { at, body: [0.1 * c, 0.1 * s, 0.14 * s], chest: [0.14, 0, 0.1 * s], head: [0.2 + 0.12 * s, 0.2 * c, 0.3 * c], ...sing(0.4), pipes: [0.2, 0, 0.2 * s, 0, -0.05, 0, 0.92], book: [0.5, 0, 0.3, 0, -0.2, 0.02], ...both('arm', [0.3, 0, 0.2]) }; }) },
  sleep: { loop: true, keys: [0, 0.45].map((at, i) => ({ at, body: [0.05, 0, 0, 0, -0.18, 0, i ? 0.98 : 0.94], chest: [0.25, 0, 0, 0, -0.04, 0], head: [0.5, 0.05, 0.12], ...sing(i ? 0.5 : 0.1), pipes: [0.1, 0, 0, 0, -0.1, 0, i ? 0.92 : 0.88], book: [0.4, 0, 0, 0, -0.05, -0.06], ...both('arm', [0.1, 0, 0]) })) },
  spawn: { fade: 0.01, keys: [{ at: -1, body: [0, 0.8, 0, 0, -1.9, 0, 0.8] }, { at: -0.1, body: [-0.06, 0, 0, 0, 0.12, 0, 1.08], ...sing(1), pipes: [0, 0, 0, 0, 0.1, 0, 1.2], ...both('arm', [-0.1, 0, 0.5]) }, { at: 1, ...REST }] },
  'choir.beat': note, beat: note,
  // lunge: pecks forward with notes
  'shard.lunge': { fade: 0.08, keys: [
    { at: -1, ...REST },
    { at: -0.45, body: [-0.12, 0, 0, 0, -0.03, -0.16], chest: [-0.12, 0, 0], head: [0.05, 0, 0], ...sing(0.1), pipes: [-0.2, 0, 0, 0, -0.05, 0, 0.92], book: [-0.2, 0, 0, 0, -0.05, -0.05], ...both('arm', [0.3, 0, 0.15]) },
    { at: -0.14, body: [-0.18, 0, 0, 0, -0.05, -0.24, 0.96], chest: [-0.18, 0, 0], head: [0.08, 0, 0], book: [-0.3, 0, 0, 0, -0.06, -0.06] },
    { at: 0, body: [0.34, 0, 0, 0, 0, 0.26, 1.02], chest: [0.26, 0, 0], head: [-0.3, 0, 0], ...sing(1), pipes: [0.45, 0, 0, 0, 0.05, 0, 1.12], book: [0.6, 0, 0, 0, 0.32, 0.1], ...both('arm', [-0.75, 0, 0]), hem: [-0.2, 0, 0] },
    { at: 0.35, body: [0.22, 0, 0, 0, -0.02, 0.14], chest: [0.14, 0, 0], pipes: [0.1, 0, 0], book: [0.3, 0, 0, 0, 0.14, 0.05], ...sing(0.4) },
    { at: 1, ...REST },
  ] },
  // backhand slam of the book
  'guard.swing': { fade: 0.1, keys: [
    { at: -1, ...REST },
    { at: -0.45, body: [-0.04, -0.4, 0.05], chest: [-0.06, -0.45, 0], head: [0, 0.4, 0], ...sing(0.3), pipes: [0, 0, 0.12], book: [0, 0.2, 0.3, -0.15, 0.1, -0.05], ...both('arm', [-0.2, 0, 0]) },
    { at: -0.14, body: [-0.05, -0.55, 0.06], chest: [-0.08, -0.6, 0], head: [0, 0.55, 0], ...sing(0.6), book: [0, 0.3, 0.45, -0.2, 0.14, -0.05] },
    { at: 0, body: [0.1, 0.25, 0, 0, -0.03, 0.12], chest: [0.12, 0.4, 0], head: [0, -0.25, 0], ...sing(1), pipes: [0.1, 0, -0.2], book: [0.3, -0.1, -0.2, 0.02, 0.28, 0.08], ...both('arm', [-0.6, 0, 0]), hem: [0, -0.2, 0] },
    { at: 0.25, body: [0.1, 0.45, 0, 0, -0.03, 0.12], chest: [0.12, 0.65, 0], head: [0, -0.4, 0], ...sing(0.5) },
    { at: 1, ...REST },
  ] },
  // last note breaks, singer folds into the cassock, pipes scatter
  death: { fade: 0.08, keys: [
    { at: -1, body: [-0.1, 0, 0, 0, 0.04, 0], head: [-0.35, 0, 0], ...sing(1.3), pipes: [-0.1, 0, 0, 0, 0.05, 0, 1.2] },
    { at: -0.3, body: [-0.2, 0.2, 0.1, 0, 0.06, -0.1, 1.06], chest: [-0.15, 0, 0], head: [-0.4, 0.1, 0.2], ...sing(1.4), pipes: [-0.4, 0, 0.1, 0, 0.1, -0.05, 1.25], book: [0.3, 0, 0.5, 0.1, 0.3, 0.25], ...both('arm', [-0.8, 0, 0.7]) },
    { at: 0.1, body: [0.1, 0.4, 0, 0, -0.1, 0, 0.7], chest: [0.3, 0, 0, 0, -0.25, 0, 0.8], head: [0.3, 0, 0.1, 0, -0.1, 0], ...sing(0.6), pipes: [-1.0, 0, 0.2, 0, -0.3, -0.2], book: [0.9, 0.3, 0.2, 0.2, -0.6, 0.45], ...both('arm', [-0.2, 0, 0.6]) },
    { at: 0.4, body: [0.15, 0.5, 0, 0, -0.2, 0, 0.42], chest: [0.45, 0, 0, 0, -0.32, 0.05, 0.7], head: [0.4, 0.2, 0.2, 0, -0.18, 0.05], ...sing(0.2), pipes: [-1.45, 0, 0.1, 0, -0.45, -0.3], book: [1.0, 0.3, 0.1, 0.2, -0.62, 0.5] },
    { at: 1, body: [0.15, 0.5, 0, 0, -0.22, 0, 0.36] },
  ] },
};
export const choirKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), HOR, { stride: 1.1, breath: 2, flinch: 'chest' });
