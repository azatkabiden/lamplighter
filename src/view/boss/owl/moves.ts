// Ice Owl motions. Stately and a bit funny: the head lives apart from the body, wings speak before the hit. Four bones fold and spread them.
import type { ClipKey, MobKind } from '../../anim/clips.ts';
import { mobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, paws, type Clips } from '../../mobs/common/moves.ts';

/** Eyelids: 0 open, 1 closed. angry: brows drawn to the beak. */
const look = (lid: number, angry = 0.4) => ({ ...both('lid', [-1.13 + 2.2 * lid, 0, 0]), ...both('ear', [-0.1 * angry, 0, -0.22 * angry]) }) as const;
/** Wings along the body like a cloak. k: 0 tight, more: flared. */
const fold = (k = 0) => ({ ...both('arm', [0.3, 0.05, -1.22 + 0.5 * k]), ...both('fore', [0, -0.85 + 0.3 * k, 0.05]), ...both('hand', [0, 1.75 - 0.4 * k, 0.05]), ...both('tip', [0, 0.3, 0]) }) as const;
/** Spread. up: raised or lowered; sweep: tips back; twist: leading edge up. */
const open = (up: number, sweep = 0, twist = 0) => ({ ...both('arm', [twist, 0.45 * sweep, 0.62 * up]), ...both('fore', [0, 0.15 * sweep, 0.4 * up]), ...both('hand', [0, 0.5 * sweep, 0.34 * up]), ...both('tip', [0, 0.35 * sweep, 0.24 * up]) }) as const;
/** Shield before chest: both wings forward. */
const LEGS = ['leg*', 'foot*'];
const STAND = { ...calm('base', 'body', 'head', 'jaw', 'tail', ...LEGS), ...fold(), ...look(0.12) } as const;
/** Legs tucked in flight. */
const TUCK = { ...both('leg', [0.9, 0, 0, 0, 0.12, 0]), ...both('foot', [1.07, 0, 0]) } as const;
/** Claws forward. */
const TALONS = { ...both('leg', [-0.95, 0, 0.12]), ...both('foot', [-0.35, 0, 0]) } as const;
/** Hangs in air at height y, body nearly upright. */
const hang = (y: number, lean = 0.22) => ({ base: [0, 0, 0, 0, y, 0], body: [lean, 0, 0], head: [-lean, 0, 0], tail: [-0.5, 0, 0], ...both('leg', [0.35, 0, 0.05]), ...both('foot', [0.5, 0, 0]) }) as const;
/** Dive: body like an arrow, wings back. */
const STOOP = { base: [0, 0, 0, 0, -0.15, 0], body: [1.25, 0, 0], head: [-0.95, 0, 0, 0, 0.05, 0.1], tail: [-0.15, 0, 0], ...TUCK, ...both('arm', [0, 0.95, -0.12]), ...both('fore', [0, 0.35, 0]), ...both('hand', [0, 0.35, 0]), ...both('tip', [0, 0.1, 0]) } as const;
/** Flaps: n flaps from from to to at height y(i). */
const flaps = (from: number, to: number, n: number, y: (i: number) => number, k = 1, lean = 0.22): ClipKey[] => Array.from({ length: n * 2 }, (_, i) => { const up = i % 2 === 0; return { at: from + ((to - from) * i) / (n * 2 - 1), ...hang(y(i) + (up ? -0.12 : 0.14) * k, lean + (up ? 0.06 : -0.06)), ...open(up ? 1.05 * k : -0.85 * k, up ? 0.1 : 0.35, up ? 0.1 : -0.15) } as ClipKey; });
/** Sleeps: a ball of feathers, head in collar, wings as cloak. */
const asleep = (k: number) => ({ ...STAND, body: [0.06, 0, 0, 0, -0.34 + 0.02 * k, 0, 0.94 + 0.05 * k], head: [0.3 - 0.04 * k, 0.12, 0.1, 0, -0.16, 0.02], ...fold(0.1 + 0.05 * k), ...look(1, -0.6), ...both('leg', [0, 0, 0.1, 0, 0.3, 0]), ...both('foot', [0, 0, 0]), jaw: [0.02, 0, 0] }) as const;
/** Beak in ice: tail sticks up. */
const STUCK = { base: [0, 0, 0, 0, -0.72, -0.3], body: [1.75, 0, 0], head: [-0.2, 0, 0, 0, -0.1, 0], tail: [-0.5, 0, 0], ...both('leg', [0.3, 0, 0.1]), ...both('foot', [0.6, 0, 0]) } as const;

export const OWL: Clips = {
  // head turns before the body, tilts aside, blinks one eye at a time
  idle: { loop: true, keys: [
    { at: 0, ...STAND }, { at: 0.14, head: [0, 0, 0], body: [0, 0, 0, 0, 0.02, 0, 1.02] }, { at: 0.2, head: [0.02, 0.55, 0.05] }, { at: 0.34, head: [0.02, 0.55, 0.32] }, { at: 0.38, ...both('lid', [1.07, 0, 0]) }, { at: 0.42, ...look(0.12) },
    { at: 0.5, body: [0, 0, 0, 0, -0.01, 0, 0.99], ...fold(0.12), head: [0.02, 0.5, 0.3] }, { at: 0.56, head: [0, -0.5, -0.04] }, { at: 0.72, head: [0, -0.5, -0.3], ...fold(0) }, { at: 0.76, 'lid.L': [1.07, 0, 0] }, { at: 0.8, 'lid.L': [-0.87, 0, 0] }, { at: 0.88, head: [0, 0, 0] },
  ] },
  // waddling, wings slightly open for balance
  run: { loop: true, keys: ([[0, 1], [0.5, -1]] as const).flatMap(([at, k]): ClipKey[] => { const [A, B] = k > 0 ? ['L', 'R'] : ['R', 'L']; return [
    { at, body: [0.16, 0.1 * k, 0.12 * k, 0, -0.05, 0, 0.98], head: [-0.12, -0.1 * k, -0.12 * k], ...fold(0.45), ...look(0.15, 0.8), tail: [-0.1, 0.1 * k, 0], [`leg.${A}`]: [-0.6, 0, 0], [`foot.${A}`]: [0.4, 0, 0], [`leg.${B}`]: [0.5, 0, 0], [`foot.${B}`]: [-0.3, 0, 0] },
    { at: at + 0.25, body: [0.14, 0, -0.16 * k, 0, 0.07, 0, 1.03], head: [-0.1, 0, 0.14 * k], ...fold(0.65), [`leg.${A}`]: [0, 0, 0], [`foot.${A}`]: [0, 0, 0], [`leg.${B}`]: [-0.2, 0, 0, 0, 0.22, 0], [`foot.${B}`]: [0.5, 0, 0] },
  ]; }) },
  // flies in low, wings working fast
  flit: { loop: true, fade: 0.18, keys: [
    { at: 0, ...STAND, base: [0, 0, 0, 0, 0.35, 0], body: [0.62, 0, 0], head: [-0.5, 0, 0], ...TUCK, ...open(0.8, 0.3), ...look(0.15, 0.8) }, { at: 0.35, base: [0, 0, 0, 0, 0.7, 0], ...open(-0.6, 0.6, -0.1) }, { at: 0.7, base: [0, 0, 0, 0, 0.55, 0], ...open(0.1, 0.9) },
  ] },
  // back to the guest: head turns around, then body catches up, and wings spread wide
  wake: { fade: 0.01, keys: [
    { at: -1, ...asleep(0), base: [0, 3.14, 0] }, { at: -0.72, ...asleep(1), base: [0, 3.14, 0] }, { at: -0.6, head: [0, 0, 0, 0, 0.02, 0], ...look(1, 0) }, { at: -0.36, head: [0, 3.0, 0, 0, 0.06, 0], ...look(1, 0) }, { at: -0.3, 'lid.L': [-0.87, 0, 0] }, { at: -0.24, 'lid.R': [-0.87, 0, 0], head: [0, 3.0, 0.3, 0, 0.06, 0] }, { at: -0.12, base: [0, 3.14, 0], head: [0.05, 3.14, 0], ...fold(0.4), body: [0.1, 0, 0, 0, -0.2, 0, 0.92], ...look(0.3, 1) },
    { at: 0.04, base: [0, 0, 0, 0, 0.25, 0], head: [-0.2, 0, 0], body: [-0.16, 0, 0, 0, 0.1, 0, 1.08], ...open(0.75, -0.1, -0.2), ...look(0, 1), jaw: [0.5, 0, 0], ...both('leg', [0, 0, 0]) }, { at: 0.3, base: [0, 0, 0], body: [-0.1, 0, 0, 0, 0.04, 0, 1.04], ...open(0.6, 0, -0.15), head: [-0.12, 0.1, 0] }, { at: 0.46, head: [-0.12, -0.1, 0], ...open(0.68, 0, -0.15) },
    { at: 0.62, jaw: [0, 0, 0], ...open(0.2, 0.4) }, { at: 0.84, ...STAND, ...fold(0.2) }, { at: 1, ...STAND },
  ] },
  rouse: { fade: 0.01, keys: [{ at: -1, ...asleep(0) }, { at: 0, ...STAND, ...open(0.5, 0, -0.1), ...look(0, 1), body: [-0.1, 0, 0, 0, 0.1, 0, 1.06], jaw: [0.4, 0, 0] }, { at: 1, ...STAND }] },
  // dive: crouched, flung up wings, rose and hung like an arrow; hit moment is the lunge
  'owl.dive': { fade: 0.1, keys: [
    { at: -1, ...STAND, ...look(0.3, 1) }, { at: -0.78, body: [0.3, 0, 0, 0, -0.3, 0, 0.88], head: [-0.25, 0, 0], ...fold(0.7), ...look(0.35, 1.2) }, { at: -0.5, ...hang(0.75, -0.1), ...open(1.25, 0), ...TALONS, ...look(0.2, 1.2) }, { at: -0.32, ...hang(1.0, 0.1), ...open(-0.5, 0.2), ...look(0.25, 1.2) },
    { at: -0.14, ...hang(1.05, 0.7), ...TUCK, ...both('arm', [0, 0.5, 0.75]), ...both('fore', [0, 0.3, 0.2]), ...both('hand', [0, 0.7, 0.1]), head: [-0.75, 0, 0], ...look(0.35, 1.3) }, { at: 0.02, ...STOOP, ...look(0.3, 1.3) }, { at: 0.46, ...STOOP },
    { at: 0.58, base: [0, 0, 0, 0, 0.3, 0], body: [-0.35, 0, 0], head: [0.1, 0, 0], ...TALONS, ...open(0.9, -0.1, -0.5), tail: [-0.9, 0, 0] }, { at: 0.72, base: [0, 0, 0], ...both('leg', [0, 0, 0]), ...both('foot', [0, 0, 0]), body: [0.2, 0, 0, 0, -0.22, 0, 0.9], ...open(0.1, 0.5), tail: [0, 0, 0] }, { at: 0.88, ...STAND, ...fold(0.4) }, { at: 1, ...STAND },
  ] },
  // feathers: wrapped in wings, fluffed up and snapped them open
  'owl.feathers': { fade: 0.1, keys: [
    { at: -1, ...STAND }, { at: -0.6, body: [0.24, 0, 0, 0, -0.16, 0, 0.9], head: [0.1, 0, 0, 0, -0.1, 0], ...both('arm', [-0.35, -0.95, -0.95]), ...both('fore', [0, -0.95, 0]), ...both('hand', [0, 0.35, 0]), ...look(0.5, 1) }, { at: -0.18, body: [0.32, 0, 0, 0, -0.24, 0, 0.86], head: [0.16, 0, 0, 0, -0.12, 0], ...both('arm', [-0.4, -1.1, -0.95]), ...both('fore', [0, -1.05, 0]), ...look(0.6, 1.2) },
    { at: 0.02, body: [-0.22, 0, 0, 0, 0.14, 0, 1.1], head: [-0.05, 0, 0], ...open(0.25, -0.5, -0.9), ...look(0, 1), jaw: [0.45, 0, 0] }, { at: 0.35, body: [-0.12, 0, 0, 0, 0.05, 0, 1.03], ...open(0.1, 0, -0.6), jaw: [0.2, 0, 0] }, { at: 0.72, ...STAND, ...fold(0.5) }, { at: 1, ...STAND },
  ] },
  // wing: turned sideways, left drawn behind back, and swept everything in front with it
  'owl.wing': { fade: 0.1, keys: [
    { at: -1, ...STAND }, { at: -0.5, body: [0.1, 0.75, 0.12, 0, -0.1, 0, 0.97], head: [0, -0.75, -0.1], 'arm.L': [0, 0.6, 0.35], 'fore.L': [0, 0.35, 0.1], 'hand.L': [0, 0.5, 0.1], 'tip.L': [0, 0.3, 0], ...look(0.35, 1), 'arm.R': [0.2, -0.1, 0.9] }, { at: -0.12, body: [0.12, 1.05, 0.16, 0, -0.14, 0, 0.95], head: [0, -1.05, -0.12], 'arm.L': [0, 0.75, 0.4] },
    { at: 0.04, body: [0.28, -0.35, -0.12, 0, -0.1, 0.1, 0.96], head: [-0.2, 0.35, 0.1], 'arm.L': [0, -0.55, -0.42], 'fore.L': [0, -0.35, 0], 'hand.L': [0, -0.2, 0], 'tip.L': [0, -0.1, 0], ...look(0.1, 1) }, { at: 0.2, body: [0.24, -0.75, -0.1, 0, -0.08, 0.05], head: [-0.2, 0.7, 0], 'arm.L': [0, -0.9, -0.4] },
    { at: 0.6, body: [0.06, -0.2, 0], head: [0, 0.2, 0], ...fold(0.4) }, { at: 1, ...STAND },
  ] },
  // cross: flies sideways the first half of windup, aims from above the second; then as in the dive
  'owl.cross': { fade: 0.08, keys: [
    { at: -1, ...hang(0.35, 0.2), ...open(0.9), ...look(0.3, 1.2) }, { at: -0.78, ...hang(1.0, 0.45), ...open(-0.75, 0.4), body: [0.45, 0, 0.35] }, { at: -0.56, ...hang(1.2, 0.3), ...open(1.1, 0), body: [0.2, 0, -0.1] }, { at: -0.42, ...hang(1.25, -0.05), ...open(0.7, -0.2), ...TALONS },
    { at: -0.18, ...hang(1.2, 0.75), ...TUCK, ...both('arm', [0, 0.5, 0.8]), ...both('fore', [0, 0.3, 0.2]), ...both('hand', [0, 0.7, 0.1]), head: [-0.8, 0, 0], ...look(0.35, 1.3) }, { at: 0.02, ...STOOP }, { at: 0.84, ...STOOP }, { at: 1, ...hang(0.35, 0.2), ...open(0.5, 0.2) },
  ] },
  // snuffs braziers: soared, wings overhead, one huge flap
  'owl.snuff': { fade: 0.1, keys: [
    { at: -1, ...STAND }, { at: -0.88, body: [0.3, 0, 0, 0, -0.3, 0, 0.88], ...fold(0.8), ...look(0.2, 1) }, ...flaps(-0.76, -0.38, 2, (i) => 0.7 + 0.45 * i), { at: -0.14, ...hang(2.2, -0.3), ...open(1.75, -0.25, 0.3), head: [0.2, 0, 0], ...look(0.1, 1.2) },
    { at: 0.03, ...hang(2.35, 0.5), ...open(-1.15, -0.35, -0.2), head: [-0.3, 0, 0], jaw: [0.5, 0, 0], ...look(0, 1.2) }, { at: 0.28, ...hang(2.0, 0.2), ...open(0.6, 0.1), jaw: [0.1, 0, 0] }, { at: 0.48, ...hang(1.1, 0.1), ...open(-0.4, 0.2) }, { at: 0.64, ...hang(0.3, -0.2), ...open(0.8, 0, -0.4), ...TALONS }, { at: 0.8, ...STAND, body: [0.16, 0, 0, 0, -0.2, 0, 0.92], ...open(0, 0.6) }, { at: 1, ...STAND },
  ] },
  // beak stuck in ice: braces with wings, kicks legs, tail shivers
  stun: { loop: true, fade: 0.12, keys: [0, 0.25, 0.5, 0.75].map((at) => { const s = Math.sin(at * 6.2832), c = Math.cos(at * 6.2832); return { at, ...STUCK, body: [1.75 + 0.07 * c, 0.06 * s, 0.1 * s], tail: [-0.5 + 0.3 * c, 0.3 * s, 0], 'leg.L': [0.3 + 0.7 * s, 0, 0.1], 'leg.R': [0.3 - 0.7 * s, 0, -0.1], 'arm.L': [0, 0.2, 0.25 + 0.3 * c], 'arm.R': [0, -0.2, -0.25 - 0.3 * c], 'fore.L': [0, 0.3, 0.3 * c], 'fore.R': [0, -0.3, -0.3 * c], 'hand.L': [0, 0.2, 0.35 * c], 'hand.R': [0, -0.2, -0.35 * c], ...look(0.05, -0.8) } as ClipKey; }) },
  // form change: flew to the middle (by −0.5), gathered a storm overhead and brought it down
  change: { fade: 0.08, keys: [
    { at: -1, body: [0.3, 0, 0, 0, -0.3, 0, 0.88], ...fold(0.8), ...look(0.6, -0.5) }, ...flaps(-0.9, -0.52, 2, (i) => 0.5 + 0.3 * i, 1, 0.5), ...flaps(-0.44, -0.2, 2, (i) => 1.5 + 0.18 * i, 0.8), { at: -0.07, ...hang(2.15, -0.35), ...open(1.8, -0.3, 0.3), head: [0.1, 0, 0], ...look(0.5, 1) },
    { at: 0.05, ...hang(2.35, 0.55), ...open(-1.2, -0.4, -0.2), head: [-0.45, 0, 0], jaw: [0.6, 0, 0], ...look(0, 1.3) }, ...flaps(0.2, 0.55, 2, () => 2.0, 0.75), { at: 0.68, ...hang(0.8, 0), ...open(0.7, 0, -0.4), ...TALONS, jaw: [0, 0, 0] }, { at: 0.8, ...STAND, body: [0.2, 0, 0, 0, -0.24, 0, 0.9], ...open(0, 0.6) }, { at: 1, ...STAND },
  ] },
  // anger flew up as stars: watched them go, shook, ruffled and fell asleep
  death: { fade: 0.1, keys: [
    { at: -1, body: [-0.3, 0, 0, 0, 0.1, 0, 1.08], ...open(0.7, 0.2), head: [-0.4, 0.2, 0], jaw: [0.5, 0, 0], ...look(0.1, -1) }, { at: -0.6, base: [0, 0, 0, 0, 0.1, 0], body: [0.2, 0.2, 0.2], ...open(-0.3, 0.3), head: [0.1, -0.3, -0.2] }, { at: -0.3, ...STAND, body: [0.15, -0.1, -0.15, 0, -0.1, 0], ...open(0.4, 0.1), head: [0.1, 0.2, 0.2], ...look(0.6, -1) },
    { at: 0, base: [0, 0, 0], body: [-0.3, 0, 0, 0, 0.12, 0, 1.1], ...open(0.9, -0.2, -0.3), head: [-0.7, 0, 0], jaw: [0.5, 0, 0], ...look(0, -1) }, { at: 0.2, body: [-0.24, 0, 0, 0, 0.06, 0, 1.05], ...open(0.5, 0, -0.2), head: [-0.75, 0.15, 0] }, { at: 0.4, ...STAND, ...fold(0.3), head: [-0.6, -0.2, 0.1], ...look(0.1, -1) },
    ...[0, 1, 2, 3, 4, 5].map((i): ClipKey => ({ at: 0.5 + i * 0.022, body: [0, 0.12 * (i % 2 ? 1 : -1), 0.08 * (i % 2 ? -1 : 1), 0, 0.02, 0, 1.06], ...fold(0.6), head: [0.05, 0.25 * (i % 2 ? -1 : 1), 0], ...look(0.9, -1) })), { at: 0.7, ...STAND, head: [0, 0.2, 0.2], ...look(0.4, -1) }, { at: 1, ...asleep(0) },
  ] },
  /** Kindly sleep. */
  kind: { loop: true, fade: 0.3, keys: [{ at: 0, ...asleep(0) }, { at: 0.42, ...asleep(1) }] },
};
export const owlKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), OWL, { stride: 1.3, breath: 6, flinch: 'body', paws: paws('foot', [[0.56, 0.0, 0.6], [0.24, 0.0, 0.5], [0.86, 0.0, 0.5], [0.56, 0.0, -0.2]], [0, 0.5]) });
