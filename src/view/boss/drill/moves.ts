// Blind Drill motions. Can't see, so it sniffs and listens: the nose is always alive. Heavy rear, quick paws, the helmet bounces after.
import type { ClipKey, MobKind } from '../../anim/clips.ts';
import { mobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, paws, type Clips } from '../../mobs/common/moves.ts';

const TURN = 6.28318, LIMBS = ['arm*', 'fore*', 'hand*', 'leg*', 'foot*'];
/** Nose: how many turns it wound and how far stretched. */
const spin = (turns: number, out = 0) => ({ nose: [0, 0, TURN * turns, 0, 0, 0.12 * out, 1 + 0.12 * out] }) as const;
const STAND = { ...calm('base', 'body', 'head', 'jaw', 'nose', 'cap', 'tail', ...LIMBS) } as const;
/** Reared up, shovels overhead. */
const rear = (k: number) => ({ body: [-0.55 * k, 0, 0, 0, 0.34 * k, -0.2 * k, 1 + 0.05 * k], head: [0.2 * k, 0, 0], ...both('arm', [-1.25 * k, 0, 0.5 * k]), ...both('fore', [-0.5 * k, 0, 0.2 * k]), ...both('hand', [-0.4 * k, 0, 0]), ...both('leg', [0.45 * k, 0, 0]), cap: [0.1 * k, 0, 0], tail: [-0.4 * k, 0, 0] }) as const;
/** Slams shovels into floor. */
const slam = (k: number) => ({ body: [0.24 * k, 0, 0, 0, -0.2 * k, 0.12 * k, 1 - 0.1 * k], head: [0.12 * k, 0, 0, 0, -0.08 * k, 0], ...both('arm', [0.1 * k, 0, -0.1 * k, 0, 0, 0.1 * k]), ...both('fore', [-0.1 * k, 0, 0]), ...both('hand', [0.35 * k, 0, 0]), ...both('leg', [-0.2 * k, 0, 0]), cap: [0, 0, 0, 0, 0.16 * k, 0], tail: [0.3 * k, 0, 0] }) as const;
/** Swims through rock: stretched like a string, paws rowing. side: which is in front. */
const swim = (side: number, turns: number) => ({ body: [0.02, 0.1 * side, 0.1 * side, 0, -0.12, 0.1, 0.94], head: [-0.12, -0.12 * side, 0, 0, 0, 0.1], ...spin(turns, 1.6), 'arm.L': [side > 0 ? -0.55 : 0.5, 0.35, 0.15], 'arm.R': [side > 0 ? 0.5 : -0.55, -0.35, -0.15], 'fore.L': [side > 0 ? -0.3 : 0.2, 0, 0], 'fore.R': [side > 0 ? 0.2 : -0.3, 0, 0], ...both('hand', [0.1, 0, 0]), 'leg.L': [side > 0 ? 0.6 : -0.2, 0, 0], 'leg.R': [side > 0 ? -0.2 : 0.6, 0, 0], cap: [-0.18, 0, 0.08 * side], tail: [-0.3, 0.3 * side, 0] }) as const;
/** Sleeps on belly, shovels under cheek. k: inhale. */
const asleep = (k: number) => ({ base: [0, 0, 0], body: [0.02, 0, 0.03, 0, -0.3 + 0.04 * k, 0, 0.88 + 0.07 * k], head: [0.1 - 0.05 * k, 0.1, 0.08, 0, -0.14, 0], jaw: [0.05 + 0.12 * k, 0, 0], nose: [0.3 - 0.35 * k, 0, 0, 0, 0, 0, 0.9 + 0.12 * k], cap: [0.32, 0, 0.12 - 0.04 * k, 0, -0.04, 0.05], tail: [0.1, 0.5, 0], ...both('arm', [0.1, 0.3, 0.12]), ...both('fore', [-0.1, 0.5, 0]), ...both('hand', [0.15, 0.3, 0]), ...both('leg', [0, 0, 0.15]), ...both('foot', [0, 0, 0]) }) as const;
const shake = (from: number, to: number, n: number, f: (s: number, i: number) => object): ClipKey[] => Array.from({ length: n }, (_, i) => ({ at: from + ((to - from) * i) / (n - 1), ...f(i % 2 ? 1 : -1, i) }) as ClipKey);
const SWEEP = 0.62;

export const DRILL: Clips = {
  // sniffs right and left, the star twitches, taps a claw
  idle: { loop: true, keys: [
    { at: 0, ...STAND }, { at: 0.14, head: [-0.1, 0.22, 0.04], nose: [-0.15, 0.2, 0.3, 0, 0, 0.05], body: [0, 0.04, 0, 0, 0.02, 0, 1.02], cap: [0.04, 0, 0.04] }, { at: 0.2, nose: [0.1, 0.1, -0.2] }, { at: 0.26, nose: [-0.15, 0.2, 0.3, 0, 0, 0.05] },
    { at: 0.4, head: [0.02, 0, 0], nose: [0, 0, 0], body: [0, 0, 0, 0, -0.02, 0, 0.98], 'hand.L': [-0.3, 0, 0] }, { at: 0.45, 'hand.L': [0, 0, 0] }, { at: 0.5, 'hand.L': [-0.25, 0, 0] }, { at: 0.55, 'hand.L': [0, 0, 0] },
    { at: 0.66, head: [-0.12, -0.26, -0.04], nose: [-0.15, -0.2, -0.3, 0, 0, 0.05], body: [0, -0.04, 0, 0, 0.02, 0, 1.02], cap: [0.04, 0, -0.05], tail: [0, 0.3, 0] }, { at: 0.72, nose: [0.1, -0.1, 0.2] }, { at: 0.78, nose: [-0.15, -0.2, -0.3, 0, 0, 0.05] }, { at: 0.9, head: [0.02, 0, 0], nose: [0, 0, 0], tail: [0, -0.2, 0] },
  ] },
  // waddles, scooping with shovels
  run: { loop: true, keys: ([[0, 1], [0.5, -1]] as const).flatMap(([at, k]): ClipKey[] => { const [A, B] = k > 0 ? ['L', 'R'] : ['R', 'L']; return [
    { at, body: [0.03, 0.12 * k, 0.05 * k, 0, -0.06, 0, 0.98], head: [0.02, -0.16 * k, -0.03 * k], nose: [-0.1, 0, 0.3 * k], cap: [0.04, 0, 0.08 * k], tail: [0, -0.35 * k, 0], [`arm.${A}`]: [-0.45, 0.1 * k, 0.05 * k], [`arm.${B}`]: [0.35, 0, -0.05 * k], [`fore.${A}`]: [-0.05, 0, 0], [`fore.${B}`]: [0.1, 0, 0], [`leg.${A}`]: [0.35, 0, 0], [`leg.${B}`]: [-0.35, 0, 0] },
    { at: at + 0.25, body: [-0.03, 0, -0.07 * k, 0, 0.06, 0, 1.03], head: [-0.04, 0, 0.05 * k], cap: [-0.06, 0, -0.08 * k], [`arm.${B}`]: [-0.1, 0, -0.35 * k, 0, 0.16, 0], [`arm.${A}`]: [0, 0, 0], [`fore.${B}`]: [-0.35, 0, 0], [`leg.${B}`]: [0, 0, 0, 0, 0.14, 0], [`leg.${A}`]: [0, 0, 0] },
  ]; }) },
  // floor humps, bursts out waist-high, twirls its nose, freezes and puts a claw to it: "Shh!"
  wake: { fade: 0.01, keys: [
    { at: -1, ...rear(1.2) }, { at: -0.44, ...rear(1.25), ...spin(0) }, { at: -0.34, ...rear(1.05), ...spin(1.5, 1), jaw: [0.35, 0, 0], ...both('arm', [-1.1, 0, 1.0]) }, { at: -0.2, ...slam(1), ...spin(2), jaw: [0, 0, 0] }, { at: -0.12, ...STAND, ...spin(2), head: [-0.15, 0.4, 0.05], cap: [0.1, 0, 0.1] },
    { at: 0, ...spin(2), body: [-0.3, 0, 0, 0, 0.16, -0.1, 1.03], head: [-0.05, 0, 0.08], 'arm.R': [-1.15, 0.75, 0.1], 'fore.R': [-1.05, 0.9, 0], 'hand.R': [-0.5, 0, 0.1], 'arm.L': [0.1, 0, 0], ...both('leg', [0.25, 0, 0]), jaw: [0.14, 0, 0] },
    ...shake(0.1, 0.62, 5, (s) => ({ head: [-0.06, 0.05 * s, 0.06], nose: [0, 0, TURN * 2 + 0.12 * s, 0, 0, 0.06], cap: [0.02 * s, 0, 0.05] })), { at: 0.8, ...STAND, ...spin(2) }, { at: 1, ...STAND, ...spin(2) },
  ] },
  rouse: { fade: 0.01, keys: [{ at: -1, ...rear(1.1) }, { at: 0, ...slam(0.8) }, { at: 1, ...STAND }] },
  // rose, dove nose first: floor closes behind the tail
  'drill.dig': { fade: 0.08, keys: [{ at: -1, ...STAND }, { at: -0.55, ...rear(0.8), ...spin(0.6, 1) }, { at: -0.25, body: [0.5, 0, 0, 0, 0.3, 0.3], head: [0.4, 0, 0], ...spin(2, 1.4), ...both('arm', [-0.9, 0.3, 0.1]), ...both('fore', [0.2, 0, 0]), ...both('leg', [0.5, 0, 0]), tail: [-0.6, 0, 0] }, { at: 0, body: [1.15, 0, 0, 0, -0.3, 0.5], head: [0.3, 0, 0], ...spin(3.5, 1.4), ...both('arm', [0.7, 0.4, 0.2]), ...both('leg', [0.9, 0, 0]) }, { at: 1, ...spin(4) }] },
  // shoots from the floor like a candle and flops onto its paws
  'drill.surface': { fade: 0.02, keys: [
    { at: -1, ...rear(1) }, { at: -0.06, ...rear(1.3), ...spin(0) }, { at: 0, ...rear(1.35), ...spin(0.5, 1.4), jaw: [0.35, 0, 0], ...both('arm', [-1.3, 0, 1.15]) }, { at: 0.2, ...rear(0.7), ...spin(2, 1), ...both('arm', [-0.9, 0, 0.8]) },
    { at: 0.36, ...slam(1.4), ...spin(3), jaw: [0, 0, 0] }, { at: 0.5, ...slam(0.4), ...spin(3), cap: [0.25, 0, 0.1] }, ...shake(0.6, 0.8, 3, (s) => ({ ...spin(3), body: [0, 0, 0.03 * s, 0, 0, 0, 1], head: [0, 0.2 * s, 0.06 * s], cap: [0, 0, 0.12 * s] })), { at: 1, ...STAND, ...spin(3) },
  ] },
  // drew both shovels right, mows a half circle
  'drill.claws': { fade: 0.1, keys: [
    { at: -1, ...STAND }, { at: -0.4, body: [-0.12, -SWEEP * 0.7, 0.12, 0, 0.06, -0.12, 1.02], head: [0.05, 0.3, 0], nose: [0, 0, 0.6], 'arm.R': [-0.5, -0.9, -0.55], 'fore.R': [-0.5, 0, -0.2], 'arm.L': [-0.5, 0.5, 0.35], 'fore.L': [-0.4, 0.3, 0], cap: [0, 0, 0.1], jaw: [0.1, 0, 0] }, { at: -0.12, body: [-0.14, -SWEEP, 0.15, 0, 0.08, -0.16, 1.03], 'arm.R': [-0.55, -1.05, -0.65] },
    { at: 0.03, body: [0.12, SWEEP, -0.12, 0, -0.06, 0.2, 0.97], head: [0.02, -0.3, 0], jaw: [0.3, 0, 0], nose: [0, 0, -0.6], 'arm.R': [-0.35, 0.9, 0.1], 'fore.R': [0, 0.2, 0], 'hand.R': [0, 0, 0.3], 'arm.L': [-0.1, 0.7, 0.5], 'fore.L': [-0.2, 0, 0], cap: [0.05, 0, -0.2], tail: [0, -0.7, 0] },
    { at: 0.3, body: [0.08, SWEEP * 0.7, -0.05], jaw: [0.05, 0, 0] }, { at: 1, ...STAND },
  ] },
  // slams the floor with shovels twice: ceiling rains down
  'drill.rocks': { fade: 0.1, keys: [
    { at: -1, ...STAND }, { at: -0.74, ...rear(0.8), jaw: [0.1, 0, 0] }, { at: -0.56, ...slam(1) }, { at: -0.46, ...slam(0.5) }, { at: -0.18, ...rear(1.15), jaw: [0.3, 0, 0], nose: [-0.3, 0, 1.2] }, { at: 0, ...slam(1.45), jaw: [0, 0, 0], nose: [0, 0, 0] },
    ...shake(0.1, 0.4, 4, (s, i) => ({ ...slam(1 - 0.2 * i), head: [0.05, 0.08 * s, 0.05 * s], cap: [0, 0, 0.14 * s, 0, 0.05, 0] })), { at: 0.7, head: [-0.3, 0.1, 0], cap: [0.15, 0, 0], ...both('arm', [0, 0, 0]), ...both('hand', [0, 0, 0]), body: [-0.05, 0, 0] }, { at: 1, ...STAND },
  ] },
  // straight through the hall: under floor until touch
  'drill.rush': { fade: 0.02, keys: [
    { at: -1, ...swim(1, 0) }, { at: -0.02, ...swim(1, 0) }, ...Array.from({ length: 7 }, (_, i): ClipKey => ({ at: 0.02 + i * 0.075, ...swim(i % 2 ? -1 : 1, i * 0.7) }) as ClipKey), { at: 0.6, ...slam(0.9), ...spin(5), head: [-0.2, 0, 0] }, { at: 0.72, body: [-0.1, 0, 0.06, 0, 0.04, 0, 1.02], cap: [0.3, 0, 0.1], ...both('arm', [0, 0, 0]), ...both('hand', [0, 0, 0]), ...spin(5) }, { at: 1, ...STAND, ...spin(5) },
  ] },
  // perked up, clawed the floor, charged toward the ring
  'drill.bell': { fade: 0.08, keys: [
    { at: -1, ...STAND, head: [-0.35, 0, 0.15], nose: [-0.3, 0, 0, 0, 0, 0.1], cap: [0.15, 0, 0] }, { at: -0.6, body: [0.1, 0, 0, 0, -0.12, -0.2, 0.95], head: [-0.2, 0, 0], ...spin(0.5, 1), 'arm.R': [-0.5, 0, 0] }, { at: -0.45, 'arm.R': [0.5, 0, 0] }, { at: -0.32, 'arm.R': [-0.5, 0, 0], ...spin(1.2, 1) }, { at: -0.18, 'arm.R': [0.5, 0, 0], body: [0.12, 0, 0, 0, -0.16, -0.36, 0.92] },
    ...Array.from({ length: 9 }, (_, i): ClipKey => ({ at: i * 0.085, ...swim(i % 2 ? -1 : 1, 1.5 + i * 0.6) }) as ClipKey), { at: 0.8, ...slam(0.9), ...spin(7) }, { at: 1, ...STAND, ...spin(7) },
  ] },
  // head spinning from the ring: helmet on nose, paws splayed, star drooped
  stun: { loop: true, fade: 0.12, keys: [0, 0.25, 0.5, 0.75].map((at) => { const s = Math.sin(at * TURN), c = Math.cos(at * TURN); return { at, body: [-0.06 + 0.05 * c, 0.05 * s, 0.09 * s, 0.05 * s, -0.24, -0.1, 0.94], head: [0.02 + 0.12 * c, 0.2 * s, 0.2 * s], jaw: [0.3, 0, 0.1 * s], nose: [0.55, 0.2 * c, 0.3 * s, 0, 0, 0, 0.85], cap: [0.42 + 0.06 * c, 0, 0.16 * s, 0, 0, 0.1], ...both('arm', [0.15, 0, 0.4]), ...both('hand', [-0.4, 0, 0]), ...both('leg', [-0.3, 0, 0.3]), tail: [0, 0.4 * c, 0] } as ClipKey; }) },
  // calls Shards: taps the floor with a claw, three times
  call: { fade: 0.12, keys: [{ at: -1, ...STAND }, { at: 0, body: [-0.12, 0, 0, 0, 0.05, 0], head: [-0.25, 0, 0.1], jaw: [0.25, 0, 0], 'arm.R': [-0.7, 0, -0.2] }, ...[0.12, 0.34, 0.56].flatMap((at): ClipKey[] => [{ at, 'arm.R': [0.1, 0, 0], 'hand.R': [0.3, 0, 0], cap: [0, 0, 0, 0, 0.1, 0] }, { at: at + 0.1, 'arm.R': [-0.6, 0, -0.15], 'hand.R': [0, 0, 0], cap: [0, 0, 0] }]), { at: 1, ...STAND }] },
  // hunched, back bulging, crystals broke through the hide
  change: { fade: 0.12, keys: [
    { at: -1, ...STAND }, { at: -0.75, ...slam(1), head: [0.35, 0, 0], ...both('arm', [0.2, 0.5, 0]), ...both('fore', [0, 0.7, 0]) }, ...shake(-0.66, -0.12, 8, (s, i) => ({ body: [0.26, 0.03 * s, 0.05 * s, 0, -0.24, 0, 0.88 + 0.012 * i], head: [0.38, 0.06 * s, 0.05 * s], cap: [0.1, 0, 0.12 * s], nose: [0.4, 0, 0.3 * s], tail: [0.2, 0.3 * s, 0] })),
    { at: 0.02, ...rear(1.25), ...spin(0, 1.5), jaw: [0.45, 0, 0], ...both('arm', [-1.0, 0, 1.2]), ...both('fore', [-0.3, 0, 0.3]) }, ...shake(0.14, 0.56, 6, (s, i) => ({ ...rear(1.1), ...both('arm', [-0.95, 0, 1.1 + 0.08 * s]), head: [0.1, 0.12 * s, 0.05 * s], ...spin(0.5 + i, 1.4), jaw: [0.4, 0, 0], cap: [0.05, 0, 0.14 * s] })), { at: 0.72, ...slam(1.1), ...spin(6), jaw: [0, 0, 0] }, { at: 1, ...STAND, ...spin(6) },
  ] },
  // crystals crumbled off; sneezed, helmet hopped, yawned and lay down
  death: { fade: 0.1, keys: [
    { at: -1, ...rear(0.8), jaw: [0.4, 0, 0] }, { at: -0.6, body: [-0.1, 0.1, 0.14], head: [0, 0.3, 0.1], jaw: [0.2, 0, 0], ...both('arm', [-0.2, 0, 0.4]), cap: [0, 0, -0.25] }, { at: -0.25, body: [0, -0.1, -0.14], head: [0, -0.3, -0.1], cap: [0, 0, 0.25] }, { at: 0, ...slam(1.1), jaw: [0.1, 0, 0] },
    { at: 0.2, ...STAND, body: [-0.12, 0, 0, 0, 0, -0.1], head: [-0.3, 0, 0], nose: [-0.4, 0, 0, 0, 0, 0.12, 1.15] }, { at: 0.29, head: [-0.42, 0, 0], jaw: [0.25, 0, 0], body: [-0.2, 0, 0, 0, 0.05, -0.14, 1.04] }, { at: 0.33, ...slam(1.2), head: [0.4, 0, 0], jaw: [0.4, 0, 0], nose: [0.4, 0, 0.5], cap: [-0.5, 0, 0.1, 0, 0.55, 0.1] }, { at: 0.42, ...slam(0.3), jaw: [0, 0, 0], nose: [0, 0, 0], cap: [0.4, 0, 0.1] },
    { at: 0.56, ...STAND, head: [-0.3, 0.1, 0.05], jaw: [0.5, 0, 0], body: [-0.06, 0, 0, 0, 0.02, 0, 1.03], cap: [0.25, 0, 0.1] }, { at: 0.7, head: [-0.05, -0.1, 0], jaw: [0.05, 0, 0], body: [0, 0, 0, 0, -0.08, 0, 0.98] }, { at: 1, ...asleep(0) },
  ] },
  /** Kind sleep: snuffles, helmet slid onto glasses. */
  kind: { loop: true, fade: 0.3, keys: [{ at: 0, ...asleep(0) }, { at: 0.42, ...asleep(1) }] },
};
export const drillKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), DRILL, { stride: 1.5, breath: 3, flinch: 'body', paws: [...paws('hand', [[2.1, 0.02, 2.4], [2.5, 0.02, 2.2], [1.7, 0.02, 2.3], [2.0, 0.1, 1.5]], [0, 0.5]), ...paws('foot', [[1.42, 0.02, -0.9], [1.42, 0.02, -1.4]], [0, 0.5])] });
