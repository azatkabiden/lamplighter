// Toad King motions. Jellylike and heavy: swells or crouches before each action, wobbles after. Eyes and lids act in every key.
import type { ClipKey, MobKind } from '../../anim/clips.ts';
import { mobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, paws, type Clips } from '../../mobs/common/moves.ts';

/** Eyes. lid: 0 open, 1 closed; angry: lids toward the nose bridge; sink: eyes sink into the head, how toads swallow. */
const look = (lid: number, angry = 0.25, sink = 0) => ({ ...both('lid', [2.15 * lid, 0, 0.4 * angry * (1 - lid)]), ...both('eye', [0, 0, 0, 0, -0.5 * sink, 0]) }) as const;
/** Maw: 0 closed, 1 wide. */
const maw = (k: number, up = 0.6) => ({ head: [-up * k, 0, 0, 0, 0.06 * k, -0.05 * k], jaw: [0.13 * k, 0, 0, 0, -0.08 * k, 0.1 * k], sac: [0.08 * k, 0, 0, 0, -0.16 * k, -0.06 * k] }) as const;
/** Inflate the throat. */
const puffed = (k: number) => ({ sac: [0, 0, 0, 0, 0.12 * k, 0.16 * k, 1 + 0.2 * k] }) as const;
const LIMBS = ['arm*', 'fore*', 'hand*', 'thigh*', 'shin*', 'foot*'];
const STAND = { ...calm('base', 'body', 'head', 'jaw', 'sac', 'crown', ...LIMBS), ...look(0.12) } as const;
/** Crouched: belly to ground, elbows out, knees above back. */
const crouch = (k: number) => ({ body: [0.06 * k, 0, 0, 0, -0.34 * k, -0.1 * k, 1 - 0.12 * k], head: [-0.05 * k, 0, 0, 0, -0.1 * k, 0], ...both('arm', [0, 0, 0.42 * k, 0.08 * k, 0, 0]), ...both('fore', [0, 0, -0.5 * k]), ...both('thigh', [-0.18 * k, 0, 0.22 * k]), ...both('shin', [0.2 * k, 0, -0.2 * k]) }) as const;
/** In flight: legs back and down, body stretched. */
const FLY = { body: [-0.24, 0, 0, 0, 0.1, 0, 1.12], head: [0.1, 0, 0], jaw: [0.05, 0, 0], ...puffed(0.4), crown: [-0.12, 0, 0], ...both('arm', [-0.5, 0, 0.3]), ...both('fore', [0.4, 0, 0.1]), ...both('hand', [0.7, 0, 0]), ...both('thigh', [1.0, 0, -0.1]), ...both('shin', [0.9, 0, 0]), ...both('foot', [0.9, 0, 0]) } as const;
/** Sleeps: spread like a pancake, lids closed. k: inhale. */
const asleep = (k: number) => ({ base: [0, 0, 0], ...crouch(1.1), body: [0.02, 0, 0, 0, -0.42 + 0.03 * k, -0.1, 0.84 + 0.05 * k], head: [0.1 - 0.05 * k, 0, 0.04, 0, -0.14, 0], jaw: [0.03 * k, 0, 0], ...look(1, -0.2, 0.2), sac: [0, 0, 0, 0, 0.1 * k, 0.12 * k, 0.96 + 0.2 * k], crown: [0.05, 0, 0.05 - 0.03 * k], ...both('hand', [0, 0, 0]), ...both('foot', [0, 0, 0]) }) as const;
const shake = (from: number, to: number, n: number, f: (s: number, i: number) => Omit<ClipKey, 'at'>): ClipKey[] => Array.from({ length: n }, (_, i) => ({ at: from + ((to - from) * i) / (n - 1), ...f(i % 2 ? 1 : -1, i) }) as ClipKey);
/** Jelly after a hit: ever weaker. */
const jelly = (from: number, to: number, n: number, k = 1): ClipKey[] => shake(from, to, n, (s, i) => { const a = k * (1 - i / n); return { body: [0.03 * s * a, 0, 0, 0, -0.08 * a * s, 0, 1 + 0.09 * s * a], sac: [0, 0, 0, 0, -0.05 * s * a, 0, 1 - 0.14 * s * a], crown: [0.14 * s * a, 0, 0.1 * s * a], head: [-0.05 * s * a, 0, 0] }; });

export const TOAD: Clips = {
  // throat pumps, lids blink out of sync, crown slides
  idle: { loop: true, keys: [
    { at: 0, ...STAND }, { at: 0.2, ...puffed(0.8), body: [-0.02, 0, 0, 0, 0.03, 0, 1.03], head: [-0.04, 0.05, 0.02], crown: [0.02, 0, 0.05] },
    { at: 0.36, sac: [0, 0, 0], body: [0, 0, 0, 0, -0.02, 0, 0.98], 'lid.L': [0.2, 0, 0.1] }, { at: 0.41, 'lid.L': [2.15, 0, 0] }, { at: 0.46, 'lid.L': [0.2, 0, 0.1], 'lid.R': [0.2, 0, -0.1] }, { at: 0.5, 'lid.R': [2.15, 0, 0] }, { at: 0.55, 'lid.R': [0.2, 0, -0.1] },
    { at: 0.68, ...puffed(1), head: [-0.05, -0.08, -0.03], crown: [-0.02, 0, -0.05] }, { at: 0.86, sac: [0, 0, 0], head: [0.02, -0.03, 0] },
  ] },
  // crawls on its belly: paw forward, body catches up
  run: { loop: true, keys: ([[0, 1], [0.5, -1]] as const).flatMap(([at, k]): ClipKey[] => { const [A, B] = k > 0 ? ['L', 'R'] : ['R', 'L']; return [
    { at, body: [0.04, 0.1 * k, 0.03 * k, 0, -0.1, 0, 0.97], head: [0, -0.1 * k, 0.02 * k], ...look(0.2, 0.5), crown: [0.05, 0, 0.06 * k], sac: [0, 0, 0.06 * k, 0, 0, 0, 1.05], [`arm.${A}`]: [-0.4, 0, 0.1 * k], [`fore.${A}`]: [0.15, 0, 0], [`arm.${B}`]: [0.3, 0, -0.1 * k], [`thigh.${A}`]: [0.25, 0, 0], [`thigh.${B}`]: [-0.22, 0, 0], [`shin.${B}`]: [0.1, 0, 0], [`shin.${A}`]: [0, 0, 0] },
    { at: at + 0.25, body: [-0.03, 0, -0.05 * k, 0, 0.05, 0, 1.03], head: [-0.03, 0, 0.04 * k], crown: [-0.05, 0, -0.06 * k], sac: [0, 0, -0.05 * k, 0, 0, 0, 0.96], [`arm.${B}`]: [-0.15, 0, -0.3 * k, 0, 0.16, 0], [`arm.${A}`]: [-0.05, 0, 0], [`fore.${B}`]: [-0.2, 0, 0], [`thigh.${A}`]: [0, 0, 0.12 * k], [`thigh.${B}`]: [0, 0, 0] },
  ]; }) },
  // a hummock with a light opens one eye, then the other, swells and croaks across the island
  wake: { fade: 0.01, keys: [
    { at: -1, ...asleep(0), base: [0, 0, 0, 0, -1.1, 0] }, { at: -0.72, ...asleep(1), base: [0, 0, 0, 0, -0.06, 0] }, { at: -0.6, ...asleep(0) },
    { at: -0.52, 'lid.L': [0.4, 0, 0], 'eye.L': [0, 0, 0, 0, 0.08, 0] }, { at: -0.36, 'lid.L': [0.3, 0, 0], 'eye.L': [0, 0.5, 0, 0, 0.08, 0] }, { at: -0.32, 'lid.R': [0.4, 0, 0], 'eye.R': [0, 0, 0, 0, 0.08, 0] }, { at: -0.22, ...both('eye', [0, 0, 0, 0, 0.1, 0]), ...both('lid', [0, 0, 0]) },
    { at: -0.08, ...crouch(0.8), ...puffed(1.5), ...look(0.5, 0.6), jaw: [0, 0, 0], head: [0.08, 0, 0] },
    { at: 0.06, body: [-0.2, 0, 0, 0, 0.24, 0, 1.1], ...maw(1.05), ...look(0, 0.8), ...both('arm', [0.1, 0, 0]), ...both('fore', [0, 0, 0]), ...both('thigh', [0, 0, 0]), ...both('shin', [0, 0, 0]), crown: [-0.25, 0, 0] },
    ...shake(0.14, 0.42, 6, (s) => ({ body: [-0.16, 0.03 * s, 0, 0, 0.18, 0, 1.07], ...maw(0.95 + 0.06 * s), crown: [-0.1, 0, 0.14 * s] })),
    { at: 0.56, ...STAND, ...look(0.7, 0, 0.7), body: [0.04, 0, 0, 0, -0.08, 0, 0.95] }, ...jelly(0.62, 0.9, 4, 0.6), { at: 1, ...STAND },
  ] },
  rouse: { fade: 0.01, keys: [{ at: -1, ...asleep(0) }, { at: 0, ...STAND, ...puffed(1), ...look(0, 0.7), body: [-0.08, 0, 0, 0, 0.12, 0, 1.08] }, { at: 1, ...STAND }] },
  // lips pressed, throat drawn in, eyes fixed on the hero; tongue shot with the whole body
  'toad.tongue': { fade: 0.1, keys: [
    { at: -1, ...STAND }, { at: -0.45, body: [-0.08, 0, 0, 0, -0.05, -0.26, 0.97], head: [-0.26, 0, 0, 0, 0, -0.08], jaw: [-0.03, 0, 0], ...puffed(1.1), ...look(0.35, 1), ...both('arm', [0.2, 0, 0]), crown: [0.15, 0, 0] },
    { at: -0.14, body: [-0.1, 0, 0, 0, -0.08, -0.34, 0.95], head: [-0.32, 0, 0, 0, 0, -0.1], ...puffed(1.3), ...look(0.45, 1.2) },
    { at: 0, body: [0.12, 0, 0, 0, 0, 0.32, 1.02], ...maw(1, 0.72), ...look(0.05, 1), ...both('arm', [-0.25, 0, 0]), crown: [-0.3, 0, 0] },
    { at: 0.3, body: [0.06, 0, 0, 0, 0, 0.12], ...maw(0.75, 0.6), crown: [0.1, 0, 0] }, { at: 0.5, body: [-0.04, 0, 0, 0, -0.04, -0.08], ...maw(0.1), ...look(0.9, 0, 0.9), ...both('arm', [0, 0, 0]) }, { at: 0.72, head: [0, 0, 0], ...look(0.3, 0), ...puffed(0.7) }, { at: 1, ...STAND },
  ] },
  // jump: index.ts computes the arc. Crouched in the first third, then flies, lands as a pancake
  'toad.jump': { fade: 0.08, keys: [
    { at: -1, ...STAND }, { at: -0.8, ...crouch(1), ...look(0.3, 1), ...puffed(0.6), crown: [0.12, 0, 0] }, { at: -0.7, ...crouch(1.15) }, { at: -0.6, ...FLY, ...look(0, 0.6) }, { at: -0.3, ...FLY, body: [0.02, 0, 0, 0, 0.1, 0, 1.06] },
    { at: -0.06, ...FLY, body: [0.2, 0, 0, 0, 0.05, 0, 1.1], ...both('arm', [-0.9, 0, 0.5]), ...both('hand', [0.2, 0, 0]), ...both('thigh', [0.2, 0, 0.2]), ...both('shin', [0.2, 0, 0]), ...both('foot', [0.2, 0, 0]), ...look(0.2, 1) },
    { at: 0.02, ...crouch(1.5), jaw: [0.14, 0, 0], sac: [0, 0, 0, 0, -0.1, 0.1, 0.78], ...both('hand', [0, 0, 0]), ...both('foot', [0, 0, 0]), ...look(0.8, 0, 0.4), crown: [0.35, 0, 0.1] },
    { at: 0.2, ...crouch(0.4), jaw: [0, 0, 0], ...look(0.1, 0.5), crown: [-0.2, 0, -0.1] }, ...jelly(0.3, 0.85, 5), { at: 1, ...STAND },
  ] },
  // fills its cheeks, spits up with the whole throat
  'toad.spit': { fade: 0.1, keys: [
    { at: -1, ...STAND }, { at: -0.5, body: [0.05, 0, 0, 0, -0.1, -0.1], head: [0.12, 0, 0], ...puffed(1.2), ...look(0.5, 0.4), crown: [-0.1, 0, 0] }, ...shake(-0.42, -0.14, 4, (s, i) => ({ sac: [0, 0, 0.08 * s, 0, 0.16, 0.2, 1.25 + 0.04 * i], head: [0.12, 0, 0.05 * s], ...look(0.6, 0.6) })),
    { at: 0, body: [-0.16, 0, 0, 0, 0.1, 0.1, 1.06], ...maw(0.9, 0.7), sac: [0.1, 0, 0, 0, -0.1, -0.05, 0.75], ...look(0.9, 0, 0.6), crown: [-0.35, 0, 0] },
    { at: 0.3, ...maw(0.25), body: [0, 0, 0], ...look(0.1), crown: [0.12, 0, 0] }, { at: 0.5, 'lid.L': [1.8, 0, 0] }, { at: 1, ...STAND },
  ] },
  // inhale: maw wide, swells to the very end
  'toad.inhale': { fade: 0.15, keys: [
    { at: -1, ...STAND }, { at: -0.9, ...crouch(0.6), ...puffed(-0.6), ...look(0.5, 0.8) }, { at: -0.78, ...both('arm', [0.12, 0, 0.12]), ...both('fore', [0, 0, 0]), ...both('thigh', [0, 0, 0]), ...both('shin', [0, 0, 0]), body: [-0.14, 0, 0, 0, 0.12, 0, 1.05], ...maw(1.2, 0.76), ...look(0, 1), crown: [0.12, 0, 0] },
    ...shake(-0.68, -0.08, 12, (s, i) => ({ body: [-0.14 - 0.005 * i, 0.015 * s, 0, 0, 0.12 + 0.012 * i, 0, 1.05 + 0.009 * i], ...maw(1.2 + 0.05 * s, 0.76), crown: [0.16, 0, 0.09 * s] })),
    { at: 0, body: [0.04, 0, 0, 0, 0.1, 0, 1.12], head: [0.05, 0, 0], jaw: [-0.02, 0, 0], ...puffed(1.7), ...look(0.8, 0, 0.7), crown: [-0.2, 0, 0] }, { at: 0.35, body: [0, 0, 0, 0, 0.02, 0, 1.04], ...puffed(0.8), ...maw(0.25), ...look(0.2, 0) }, ...jelly(0.45, 0.85, 4, 0.7), { at: 1, ...STAND },
  ] },
  // eats brood: mouth open all the time, index.ts draws the tongue
  'toad.gulp': { fade: 0.12, keys: [{ at: -1, ...STAND }, { at: -0.4, ...crouch(0.4), ...look(0, 0.2), head: [-0.12, 0, 0], ...puffed(0.8) }, { at: 0, ...both('arm', [0, 0, 0]), ...both('fore', [0, 0, 0]), body: [-0.05, 0, 0, 0, 0.02, 0], ...maw(0.95, 0.6), ...look(0, 0.6) }, ...shake(0.1, 0.78, 7, (s) => ({ ...maw(0.8 + 0.14 * s, 0.6), sac: [0, 0, 0, 0, 0, 0, 1 - 0.1 * s], crown: [0.12 * s, 0, 0] })), { at: 0.88, ...maw(0), ...puffed(1.2), ...look(1, -0.4, 0.6) }, { at: 1, ...STAND }] },
  // choked: eyes bulge, throat twitches, smoke from nostrils
  choke: { fade: 0.06, keys: [{ at: -1, ...maw(0.9), ...look(0, -1), body: [-0.2, 0, 0, 0, 0.1, 0, 1.1] }, { at: 0, ...puffed(2), ...both('eye', [0, 0, 0, 0, 0.16, 0.04]), head: [-0.1, 0, 0], jaw: [0, 0, 0], body: [0, 0, 0, 0, 0.05, 0, 1.12] }, ...shake(0.1, 0.8, 8, (s, i) => ({ body: [0.12 * s, 0, 0.04 * s, 0, -0.05, 0, 1.02 - 0.05 * s], ...maw(i % 2 ? 0.7 : 0.05), sac: [0, 0, 0, 0, 0, 0, 1.05 + 0.18 * s], crown: [0.2 * s, 0, 0.12 * s], ...look(i % 2 ? 0.1 : 0.7, -0.8) })), { at: 1, ...STAND }] },
  // stunned by blast: tongue aside, eyes apart, crown on its side
  stun: { loop: true, fade: 0.15, keys: [0, 0.25, 0.5, 0.75].map((at) => { const s = Math.sin(at * 6.2832), c = Math.cos(at * 6.2832); return { at, ...crouch(0.75), body: [0.04 + 0.05 * c, 0.03 * s, 0.09 * s, 0.05 * s, -0.26, 0, 0.95], head: [-0.05 + 0.1 * c, 0.1 * s, 0.14 * s, 0, -0.06, 0], jaw: [0.14, 0, 0.08 * s, 0, -0.08, 0.05], sac: [0, 0, 0.12 * c, 0, 0, 0, 1 + 0.08 * s], 'lid.L': [0.9, 0, -0.3], 'lid.R': [0.35, 0, 0.3], 'eye.L': [0, 0.6 * s, 0, 0, 0.05, 0], 'eye.R': [0, -0.6 * c, 0, 0, 0.05, 0], crown: [0.12 * c, 0, -0.32 + 0.12 * s] } as ClipKey; }) },
  // calls the brood: throat a ball, three short croaks
  call: { fade: 0.12, keys: [{ at: -1, ...STAND }, { at: 0, ...puffed(1.8), head: [-0.2, 0, 0], ...look(0.7, 0) }, ...[0.15, 0.42, 0.7].flatMap((at): ClipKey[] => [{ at, ...maw(0.5), ...puffed(-0.4), crown: [-0.16, 0, 0] }, { at: at + 0.14, ...maw(0.05), ...puffed(1.7), crown: [0.1, 0, 0] }]), { at: 1, ...STAND }] },
  // form change: jumped to the middle (by −0.5), bloats there, then light bursts out
  change: { fade: 0.08, keys: [
    { at: -1, ...crouch(1.2) }, { at: -0.93, ...FLY, ...look(0.2, -0.5) }, { at: -0.58, ...FLY, body: [0.16, 0, 0, 0, 0.05, 0, 1.08], ...both('arm', [-0.9, 0, 0.5]), ...both('thigh', [0.2, 0, 0.2]), ...both('shin', [0.2, 0, 0]) },
    { at: -0.5, ...crouch(1.5), ...both('hand', [0, 0, 0]), ...both('foot', [0, 0, 0]), ...look(1, 0, 0.5), crown: [0.4, 0, 0.1], sac: [0, 0, 0, 0, -0.1, 0.1, 0.8] }, { at: -0.4, ...crouch(0.7), ...look(0.6, -1) },
    ...shake(-0.34, -0.06, 8, (s, i) => ({ body: [0.04 * s, 0, 0.05 * s, 0, -0.2 + 0.02 * i, 0, 0.95 + 0.03 * i], ...puffed(0.6 + 0.2 * i), head: [0.1, 0, 0.06 * s], crown: [0.1, 0, 0.16 * s], ...look(0.8, -1) })),
    { at: 0.02, body: [-0.22, 0, 0, 0, 0.32, 0, 1.18], ...maw(1.25, 0.76), ...both('arm', [0.1, 0, -0.1]), ...both('fore', [0, 0, 0]), ...both('thigh', [0, 0, 0]), ...both('shin', [0, 0, 0]), ...look(0, 1), crown: [-0.35, 0, 0] },
    ...shake(0.14, 0.6, 7, (s) => ({ body: [-0.18, 0.04 * s, 0, 0, 0.22, 0, 1.1], ...maw(1.1 + 0.08 * s, 0.76), crown: [-0.1, 0, 0.16 * s] })), { at: 0.76, ...STAND, ...puffed(1), ...look(0.6, 0, 0.5) }, { at: 1, ...STAND },
  ] },
  // deflated: light left the maw, hiccuped, looked around, spread out and fell asleep
  death: { fade: 0.1, keys: [
    { at: -1, ...maw(1), ...look(0, -1), body: [-0.2, 0, 0, 0, 0.1, 0, 1.12] }, { at: -0.62, body: [0, 0.1, 0.12, 0, 0, 0, 1.05], ...puffed(1.6), head: [-0.1, 0.15, 0.1], jaw: [0.05, 0, 0], ...look(0.5, -1), crown: [0, 0, 0.3] }, { at: -0.3, body: [0, -0.1, -0.12, 0, 0, 0, 1.08], ...puffed(2), head: [-0.1, -0.15, -0.1], crown: [0, 0, -0.3] },
    { at: 0, body: [-0.2, 0, 0, 0, 0.16, 0, 1.12], ...maw(1.25, 0.76), ...look(0.9, -1, 0.2), crown: [-0.3, 0, 0] }, { at: 0.16, ...maw(1.1, 0.6), body: [-0.12, 0, 0, 0, 0, 0, 1] }, { at: 0.32, ...STAND, ...crouch(0.5), sac: [0, 0, 0, 0, -0.06, 0, 0.8], ...look(0.3, -1) },
    { at: 0.42, body: [0, 0, 0, 0, 0.06, 0, 1.06], ...maw(0.3), ...look(0, -1.2) }, { at: 0.47, ...crouch(0.6), ...maw(0), ...look(0.2, -1) }, { at: 0.6, head: [0, 0.2, 0], ...both('eye', [0, 0.4, 0]) }, { at: 0.7, head: [0, -0.2, 0], ...look(0.35, -0.8) }, { at: 0.8, head: [0, 0, 0], ...look(0.8, -0.4, 0.2) }, { at: 1, ...asleep(0) },
  ] },
  /** Kindly sleep: throat inflates steadily. */
  kind: { loop: true, fade: 0.3, keys: [{ at: 0, ...asleep(0) }, { at: 0.42, ...asleep(1) }] },
};
export const toadKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), TOAD, { stride: 1.7, breath: 2.6, flinch: 'body', paws: [...paws('hand', [[1.62, 0.02, 1.5], [1.9, 0.02, 1.9], [1.3, 0.02, 1.85]], [0, 0.55]), ...paws('foot', [[1.9, 0.02, -0.6], [2.4, 0.02, -0.6], [1.6, 0.02, -0.2]])] });
