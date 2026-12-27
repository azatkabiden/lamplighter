// Mannequin: under a gaze it doesn't breathe. Look away and it hops on its tripod, arms dangling on hinges. Hits with both palms from above.
import { mobKind, type Bend, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, general, type Clips } from '../common/moves.ts';

const NAMES = ['body', 'head', 'jaw', 'knob', 'arm.L', 'arm.R', 'fore.L', 'fore.R', 'hand.L', 'hand.R', 'leg.L', 'leg.R', 'back', 'tag'], REST = calm('body', 'head', 'jaw', 'knob', 'back', 'tag', 'arm*', 'fore*', 'hand*', 'leg*');
/** Shop pose: one arm out, the other at the belt. */
const POSE: Record<string, Bend> = { body: [0, 0, 0], head: [0, 0.12, 0.03], jaw: [0, 0, 0], knob: [0, 0, 0], 'arm.L': [-0.5, 0, 0.35], 'fore.L': [-0.7, 0, 0.2], 'hand.L': [0.5, 0, 0.3], 'arm.R': [0.1, 0, -0.1], 'fore.R': [-0.35, 0, 0.5], 'hand.R': [0, 0, 0.3], back: [0, 0, 0], ...both('leg', [0, 0, 0]), tag: [0, 0, 0] };
const base = general(NAMES, { low: 0.12, far: 0.7, heavy: true });
export const MANNEQUIN: Clips = {
  ...base,
  // switched off: folded in half, like in the back room
  sleep: { loop: true, keys: [0, 0.5].map((at, i) => ({ at, body: [0, 0, 0] as Bend, head: [0.75, 0, 0.06] as Bend, jaw: [i ? 0.12 : 0.04, 0, 0] as Bend, knob: [0.2, 0, 0.1] as Bend, tag: [-0.6, 0, i ? 0.1 : -0.1] as Bend, ...both('arm', [-0.75, 0, -0.1]), ...both('fore', [0.05, 0, 0]), ...both('hand', [0.1, 0, 0]) })) },
  // almost still: only the price tag spins, and once a cycle the head creaks
  idle: { loop: true, keys: [{ at: 0, ...POSE, tag: [0, -0.3, 0.05] }, { at: 0.5, tag: [0, 0.4, -0.05] }, { at: 0.8, head: [0, 0.12, 0.03] }, { at: 0.84, head: [0, -0.1, -0.05], knob: [0, 0.4, 0] }, { at: 0.95, head: [0, -0.1, -0.05], knob: [0, 0, 0] }] },
  // hops: the tripod folds and springs out
  run: { loop: true, keys: [
    { at: 0, body: [0.2, 0.05, 0.05, 0, -0.1, 0, 0.96], head: [0.12, -0.08, 0], jaw: [0.1, 0, 0], knob: [0.15, 0, 0.1], tag: [0.3, 0, 0], ...both('arm', [0.2, 0, 0.1]), ...both('fore', [-0.3, 0, 0]), ...both('hand', [0.3, 0, 0]), ...both('leg', [-0.15, 0, 0.16]), back: [0.15, 0, 0] },
    { at: 0.22, body: [0.34, 0, 0, 0, 0.3, 0.05, 1.03], head: [-0.05, 0, 0], jaw: [0.45, 0, 0], knob: [-0.2, 0, -0.1], tag: [-0.7, 0, 0], ...both('arm', [-0.5, 0, 0.35]), ...both('fore', [-0.8, 0, 0]), ...both('hand', [-0.4, 0, 0]), ...both('leg', [0.35, 0, -0.18]), back: [-0.4, 0, 0] },
    { at: 0.42, body: [0.1, -0.05, -0.05, 0, 0.12, 0], head: [0.1, 0.08, 0], ...both('arm', [-0.9, 0, 0.2]), ...both('fore', [-0.5, 0, 0]), ...both('leg', [-0.35, 0, 0.12]), back: [0.25, 0, 0] },
    { at: 0.5, body: [0.2, -0.05, -0.05, 0, -0.1, 0, 0.96], head: [0.12, 0.08, 0], jaw: [0.1, 0, 0], knob: [0.15, 0, -0.1], tag: [0.3, 0, 0], ...both('arm', [0.2, 0, 0.1]), ...both('fore', [-0.3, 0, 0]), ...both('hand', [0.3, 0, 0]), ...both('leg', [-0.15, 0, 0.16]), back: [0.15, 0, 0] },
    { at: 0.72, body: [0.34, 0, 0, 0, 0.3, 0.05, 1.03], head: [-0.05, 0, 0], jaw: [0.45, 0, 0], knob: [-0.2, 0, 0.1], tag: [-0.7, 0, 0], ...both('arm', [-0.5, 0, 0.35]), ...both('fore', [-0.8, 0, 0]), ...both('hand', [-0.4, 0, 0]), ...both('leg', [0.35, 0, -0.18]), back: [-0.4, 0, 0] },
    { at: 0.92, body: [0.1, 0.05, 0.05, 0, 0.12, 0], head: [0.1, -0.08, 0], ...both('arm', [-0.9, 0, 0.2]), ...both('fore', [-0.5, 0, 0]), ...both('leg', [-0.35, 0, 0.12]), back: [0.25, 0, 0] },
  ] },
  // arms go behind the back above the head, mouth rips the seam; both palms fall
  'mannequin.slam': { fade: 0.08, keys: [
    { at: -1, ...REST },
    { at: -0.6, body: [0.05, 0, 0, 0, -0.06, 0], head: [-0.16, 0, 0], jaw: [0.35, 0, 0], ...both('arm', [-1.7, 0, 0.5]), ...both('fore', [-0.5, 0, 0]), ...both('hand', [-0.3, 0, 0]) },
    { at: -0.14, body: [-0.16, 0, 0, 0, 0.08, -0.12, 1.03], head: [-0.34, 0, 0], jaw: [0.95, 0, 0], knob: [-0.2, 0, 0], ...both('arm', [-2.5, 0, 0.4]), ...both('fore', [-0.75, 0, -0.1]), ...both('hand', [-0.6, 0, 0]), ...both('leg', [0.15, 0, 0]) },
    { at: 0, body: [0.34, 0, 0, 0, -0.1, 0.16, 0.97], head: [0.5, 0, 0], jaw: [0.2, 0, 0], knob: [0.35, 0, 0], tag: [-0.8, 0, 0], ...both('arm', [-1.5, 0, -0.12]), ...both('fore', [0.1, 0, 0]), ...both('hand', [-0.9, 0, 0]), ...both('leg', [-0.34, 0, 0.1]), back: [-0.3, 0, 0] },
    { at: 0.4, body: [0.32, 0, 0.03, 0, -0.1, 0.14], head: [0.46, 0, -0.04], jaw: [0.4, 0, 0], knob: [0, 0, 0], tag: [0, 0, 0] },
    { at: 1, ...REST },
  ] },
  // twists like a spring, arms tucked; unwinds as a top, arms crossed
  'mannequin.spin': { fade: 0.08, keys: [
    { at: -1, ...REST },
    { at: -0.6, body: [0.05, -0.8, 0, 0, -0.08, 0, 0.97], head: [0, 0.9, 0], jaw: [0.3, 0, 0], knob: [0, 0.5, 0], tag: [0, 0.4, 0], ...both('arm', [-0.5, 0, -0.3]), ...both('fore', [-1.5, 0, -0.5]), ...both('hand', [-0.4, 0, 0]) },
    { at: -0.15, body: [0.1, -1.5, 0, 0, -0.16, 0, 0.93], head: [0.05, 1.5, 0], jaw: [0.9, 0, 0], knob: [0, 1.2, 0], ...both('arm', [-0.7, 0, -0.4]), ...both('fore', [-1.8, 0, -0.6]) },
    { at: 0, body: [0, 0.9, 0.05, 0, 0.06, 0, 1.03], head: [-0.1, -0.4, 0], jaw: [0.5, 0, 0], tag: [-0.9, 0, 0], ...both('arm', [0.05, 0, 1.45]), ...both('fore', [0, 0, 0.1]), ...both('hand', [0, 0, 0.1]) },
    { at: 0.18, body: [0, 4.2, -0.05, 0, 0.08, 0, 1.03], head: [-0.1, -0.5, 0], ...both('arm', [0.05, 0, 1.45]), ...both('fore', [0, 0, 0.1]), ...both('hand', [0, 0, 0.1]) }, { at: 0.36, body: [0, 7.6, 0.06, 0, 0.05, 0], head: [-0.1, -0.5, 0], ...both('arm', [0.05, 0, 1.45]), ...both('fore', [0, 0, 0.1]), ...both('hand', [0, 0, 0.1]) },
    { at: 0.6, body: [0.05, 11.2, -0.08, 0, 0, 0], head: [0.1, 0.4, 0.1], jaw: [0.3, 0, 0], tag: [0.4, 0, 0], ...both('arm', [0.1, 0, 0.8]) },
    { at: 0.8, body: [0.03, 12.75, 0.06], head: [0.05, -0.2, -0.05], ...both('arm', [0.1, 0, 0.2]) },
    { at: 1, ...REST, body: [0, 12.5664, 0] },
  ] },
  // caught by a gaze: jerked and struck a pose
  freeze: { fade: 0.04, keys: [{ at: -1, ...POSE, body: [0.12, 0, 0, 0, 0.06, 0] }, { at: -0.5, ...POSE, body: [-0.06, 0, 0.04], knob: [0, 0, 0.12] }, { at: -0.1, ...POSE, knob: [0, 0, -0.06], body: [0.02, 0, -0.02] }, { at: 1, ...POSE }] },
  // looked away: head finishes turning, arms drop
  wake: { fade: 0.05, keys: [{ at: -1, ...POSE }, { at: -0.4, ...POSE, head: [0, -0.4, 0.12], jaw: [0.3, 0, 0], knob: [0, 0.6, 0] }, { at: 0, body: [0.12, 0, 0], head: [0.1, 0, 0], jaw: [0.7, 0, 0], knob: [0, 0, 0], ...both('arm', [0.15, 0, 0.1]), ...both('fore', [-0.2, 0, 0]), ...both('hand', [0.4, 0, 0]) }, { at: 1, ...REST }] },
  // tripod buckles, torso falls face first, arms unclip
  death: { fade: 0.06, keys: [
    { at: -1, body: [-0.12, 0, 0, 0, 0.05, -0.05], head: [-0.4, 0, 0], jaw: [0.9, 0, 0], ...both('arm', [-1.4, 0, 0.8]) },
    { at: -0.2, body: [-0.1, 0.3, 0.12, 0, -0.1, 0], head: [-0.2, 0.3, 0.2], jaw: [0.7, 0, 0], knob: [-0.3, 0, 0.4, 0, 0.15, 0], 'arm.L': [-1.2, 0, 1.4, 0.2, 0.1, 0], 'arm.R': [-0.6, 0, -1.2, -0.2, 0, 0], ...both('leg', [-0.3, 0, 0.5]), back: [0.5, 0, 0] },
    { at: 0.25, body: [0.9, 0.35, 0.1, 0, -0.42, 0.3], head: [0.35, 0, 0], jaw: [0.3, 0, 0], knob: [0.4, 0, 0.6, 0.1, 0.1, 0.2], 'arm.L': [-0.4, 0, 1.5, 0.35, -0.2, 0], 'arm.R': [-0.3, 0, -1.5, -0.35, -0.2, 0], ...both('leg', [0.4, 0, 1.1]), back: [1.1, 0, 0] },
    { at: 0.5, body: [1.15, 0.35, 0.1, 0, -0.5, 0.36], head: [0.3, 0, 0] },
    { at: 1, body: [1.2, 0.35, 0.1, 0, -0.52, 0.36, 0.92], jaw: [0.1, 0, 0] },
  ] },
};
export const mannequinKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), MANNEQUIN, { stride: 3.4, breath: 9 });
