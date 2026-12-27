// Hero motions: keys with exact contact. A new motion is a new entry in KEYS, see docs/MODELS.md.
import { skeleton } from '../anim/skeleton.ts';
import { BONES } from './rig.ts';
import { C, track, type Key, type State, type Track } from './track.ts';

export type Move = { track: Track; /** Transition time from the previous pose, s. */ fade?: number; /** Same for arms, if they need to be faster than usual: a long shaft is tucked before the body rolls. */ arms?: number; /** Hands have no time for the lantern: it stays where it was, in palm or on hook. */ keep?: boolean; /** Motion drives only the right arm and torso: the left stays in the family stance, lantern where it was. */ solo?: boolean; /** Left hand is busy: a gesture waits or yields. */ busy?: boolean; /** A hit cut off at full speed: the body burns out and sits ahead of time. The hammer doesn't need it, it comes into the stance itself. */ quick?: boolean };
export type Spec = { fade?: number; arms?: number; keep?: boolean; solo?: boolean; keys: readonly Key[] };

const LAMP = { at: [0.62, 0.97, 0.34], dir: [-0.97, 0, 0.26] } as const;
/** Rest F2: hammer on the shoulder, lantern in bent fingers. */
export const CALM: Key = {
  at: 0, hips: [0, 0, 0], hipTurn: [0, 0.02, -0.01], lean: [0.02, 0.04, -0.02], head: [-0.08, 0.16, 0.05],
  right: { at: [-0.3, 1.09, 0.285], dir: [-0.29, 0.67, -0.7], face: [0, -0.7, -0.67] }, left: LAMP,
  stand: { L: [0.15, 0.03, 0.3], R: [-0.15, -0.03, -0.35] },
  tuck: { L: [0.13, 0.25, 0.1, 0.3], R: [-0.13, 0.25, 0.1, 0.3] }, free: 0, second: 0, hook: 0, hit: 0, roll: 0, blink: 0, fling: 0,
};
const WIDE = { L: [0.2, 0.2, 0.2], R: [-0.24, -0.22, -0.6] } as const, LOW = { L: [0.26, 0.16, 0.35], R: [-0.28, -0.14, -0.5] } as const;

export const KEYS: Record<string, Spec> = {
  'hammer.idle': { keys: [CALM] },
  // right to left: torso wound right, then commits, lantern goes back as a counterweight
  'hammer.0': { keys: [
    { at: -1 },
    { at: -0.42, hips: [-0.02, -0.05, -0.05], hipTurn: [0.02, -0.3, 0], lean: [0.02, -0.5, 0.05], head: [-0.05, 0.62, 0], right: { at: [-0.64, 0.95, 0.12], dir: [-0.38, 0.59, -0.71], face: [-0.63, -0.19, 0.76] }, left: { at: [0.48, 0.97, 0.59], dir: [-0.96, 0, 0.28] }, stand: WIDE },
    { at: -0.29, right: { at: [-0.79, 0.83, 0.02], dir: [-0.22, 0.96, -0.17], face: [0.41, -0.3, 0.86] } },
    { at: -0.17, hips: [0, -0.07, 0.02], hipTurn: [0.06, -0.12, 0], lean: [0.12, -0.24, 0.06], head: [-0.12, 0.34, 0], right: { at: [-0.78, 0.62, 0.14], dir: [-0.06, 0.69, 0.72], face: [0.7, -0.18, 0.69] }, hit: 1 },
    { at: 0, hips: [0.02, -0.1, 0.08], hipTurn: [0.1, 0.16, 0], lean: [0.24, 0.12, 0.03], head: [-0.24, -0.1, 0], right: { at: [-0.64, 0.55, 0.43], dir: [0.59, 0.24, 0.77], face: [0.98, 0, -0.2] }, left: { at: [0.78, 0.98, 0.19], dir: [-0.98, 0, -0.2] } },
    { at: 0.16, hips: [0.03, -0.09, 0.08], hipTurn: [0.1, 0.32, 0], lean: [0.2, 0.36, -0.02], head: [-0.2, -0.45, 0], right: { at: [-0.37, 0.57, 0.68], dir: [0.92, 0.31, 0.25], face: [0.71, 0.13, -0.7] } },
    { at: 0.45, hips: [0.02, -0.06, 0.05], lean: [0.12, 0.4, -0.04], right: { at: [-0.24, 0.8, 0.58], dir: [0.67, 0.67, 0.3], face: [0.61, 0.14, -0.78] }, hit: 0, left: { at: [0.73, 1.2, 0.32], dir: [-0.94, 0, -0.35] } },
    { at: 0.72, hips: [0.01, -0.03, 0.02], hipTurn: [0.03, 0.1, 0], lean: [0.05, 0.12, -0.03], head: [-0.1, -0.05, 0], right: { at: [-0.46, 0.9, 0.42], dir: [-0.15, 0.98, 0.15], face: [0.3, 0, -0.95] } },
    { ...CALM, at: 1 },
  ] },
  // backswing left to right
  'hammer.1': { keys: [
    { at: -1, lean: [0.1, 0.4, 0], right: { at: [0.01, 0.59, 0.69], dir: [0.59, 0.81, 0.04], face: [-0.57, -0.04, 0.82] }, left: { at: [0.67, 1.05, 0.11], dir: [-0.95, 0, -0.32] }, stand: WIDE },
    { at: -0.42, hips: [0.03, -0.06, -0.02], hipTurn: [0.02, 0.35, 0], lean: [0.06, 0.5, -0.05], head: [-0.1, -0.62, 0], right: { at: [0.01, 0.82, 0.65], dir: [0.59, 0.8, -0.12], face: [-0.3, 0, 0.95] }, hit: 1, left: { at: [0.67, 1.05, 0.06], dir: [-0.95, 0, -0.3] } },
    { at: -0.16, hips: [0.02, -0.08, 0.02], hipTurn: [0.08, 0.18, 0], lean: [0.16, 0.26, 0], head: [-0.18, -0.34, 0], right: { at: [-0.3, 0.48, 0.68], dir: [0.71, 0.57, 0.42], face: [-0.8, -0.1, 0.6] } },
    { at: 0, hips: [-0.01, -0.1, 0.06], hipTurn: [0.1, -0.08, 0], lean: [0.24, -0.08, 0.04], head: [-0.24, 0.12, 0], right: { at: [-0.65, 0.45, 0.47], dir: [0.31, 0.4, 0.86], face: [-1, 0, -0.06] }, left: { at: [0.72, 0.89, 0.39], dir: [-0.91, 0, 0.42] } },
    { at: 0.16, hips: [-0.03, -0.09, 0.05], hipTurn: [0.06, -0.28, 0], lean: [0.16, -0.32, 0.08], head: [-0.16, 0.46, 0], right: { at: [-0.77, 0.6, 0.07], dir: [-0.43, 0.54, 0.73], face: [-0.6, 0.01, -0.8] } },
    { at: 0.45, hips: [-0.02, -0.06, 0.02], lean: [0.08, -0.34, 0.06], right: { at: [-0.83, 0.62, 0.23], dir: [-0.41, 0.91, 0.03], face: [-0.34, -0.02, -0.94] }, hit: 0, left: { at: [0.62, 1.18, 0.49], dir: [-0.91, 0, 0.41] } },
    { ...CALM, at: 1 },
  ] },
  // two-handed from above into the ground: left hangs the lantern on the belt and catches the handle, returns for it after the hit
  'hammer.2': { keys: [
    { at: -1, hook: 1 },
    { at: -0.7, hips: [-0.02, -0.02, -0.03], hipTurn: [0, -0.18, 0], lean: [0, -0.28, 0.05], head: [-0.05, 0.38, 0], right: { at: [-0.18, 1.17, 0.47], dir: [-0.62, 0.73, -0.3], face: [-0.09, 0.42, 0.9] }, stand: WIDE },
    { at: -0.33, hips: [-0.02, 0.01, -0.05], hipTurn: [-0.05, -0.2, 0], lean: [-0.06, -0.35, 0.04], head: [-0.02, 0.45, 0], right: { at: [-0.27, 1.16, 0.56], dir: [0.31, 0.95, -0.09], face: [0.35, 0, 0.94] }, second: 1, hit: 1 },
    { at: -0.17, hips: [0, -0.03, 0.02], hipTurn: [0.12, -0.12, 0], lean: [0.18, -0.2, 0.02], head: [-0.12, 0.28, 0], right: { at: [-0.25, 0.74, 0.53], dir: [0.42, 0.74, 0.53], face: [0.04, -0.59, 0.81] } },
    { at: 0, hips: [0, -0.08, 0], hipTurn: [0.2, 0, 0], lean: [0.76, -0.08, 0], head: [-0.6, 0.05, 0], right: { at: [-0.27, 0.42, 0.38], dir: [0.34, 0.15, 0.93], face: [-0.02, -0.99, 0.13] }, stand: LOW },
    { at: 0.28, hips: [0, -0.08, 0], lean: [0.78, -0.08, 0], head: [-0.54, 0.05, 0], right: { at: [-0.35, 0.52, 0.27], dir: [0.24, 0.02, 0.97], face: [0, -0.99, -0.13] } },
    { at: 0.44, hook: 0.6, hips: [0, -0.08, 0.01], hipTurn: [0.13, -0.05, 0], lean: [0.43, -0.14, 0], head: [-0.32, 0.12, 0], right: { at: [-0.28, 0.54, 0.46], dir: [0.38, 0.55, 0.74], face: [0.1, -0.93, 0.36] } },
    { at: 0.6, hips: [0, -0.06, 0.02], hipTurn: [0.06, -0.1, 0], lean: [0.12, -0.2, 0], head: [-0.1, 0.2, 0], right: { at: [-0.33, 0.88, 0.6], dir: [0.61, 0.69, 0.38], face: [0.41, -0.49, 0.77] }, second: 0, hook: 0, hit: 0 },
    { at: 0.72, right: { at: [-0.29, 1.01, 0.64], dir: [-0.33, 0.94, -0.07], face: [0.12, 0.18, 0.98] }, stand: CALM.stand },
    { ...CALM, at: 1 },
  ] },
  // roll forward: items held aside, so they don't hit the ground
  dodge: { fade: 0.07, keep: true, keys: [
    { at: -1, hips: [0, -0.12, 0.04], lean: [0.5, 0, 0], head: [0.2, 0, 0], roll: 0.15, fling: 0.9, right: { at: [-0.34, 0.87, 0.36], dir: [-0.46, 0.87, -0.19], face: [0, 0.26, 0.97] }, left: { at: [0.7, 1.01, 0.18], dir: [-0.2, 0.23, 0.95] } },
    { at: -0.5, hips: [0, -0.2, 0], hipTurn: [0.1, 0, 0], lean: [0.95, 0, 0], head: [0.5, 0, 0], right: { at: [-0.36, 0.41, 0.45], dir: [-0.86, 0.37, -0.35], face: [-0.06, -0.93, 0.36] }, left: { at: [0.78, 0.6, -0.12], dir: [0.75, 0.38, 0.54] }, tuck: { L: [0.13, 0.36, 0.26, 0.5], R: [-0.13, 0.36, 0.26, 0.5] }, free: 1, fling: 1, blink: 1, roll: 1.05 },
    { at: -0.15, roll: 2.3 },
    { at: 0.35, roll: 4.4 },
    { at: 0.75, hips: [0, -0.16, 0], lean: [0.5, 0, 0], head: [0, 0, 0], roll: 5.9, free: 0.6, blink: 0, fling: 0.5, tuck: { L: [0.13, 0.2, 0.12, 0], R: [-0.13, 0.22, 0.1, 0] }, right: { at: [-0.27, 0.83, 0.49], dir: [-0.91, 0.39, -0.13], face: [0.99, 0.11, -0.03] }, left: { at: [0.7, 0.86, 0.43], dir: [-0.85, 0.2, 0.48] } },
    { ...CALM, at: 1, hips: [0, -0.1, 0.03], lean: [0.3, 0, 0], roll: Math.PI * 2, stand: WIDE },
  ] },
  // knocked down from the front: flies onto the back, legs up, kept the lantern
  down: { fade: 0.16, keep: true, keys: [
    { at: -1, hips: [0, -0.12, -0.06], hipTurn: [-0.35, 0, 0], lean: [-0.25, 0, 0], head: [0.3, 0, 0], blink: 1, right: { at: [-0.49, 0.94, 0.21], dir: [-0.66, 0.69, -0.3], face: [-0.01, 0.24, 0.97] }, left: { at: [0.7, 1.02, 0.25], dir: [-0.91, 0, 0.41] } },
    { at: -0.4, hips: [0, -0.38, -0.28], hipTurn: [-0.92, 0, 0.06], lean: [0.05, 0, 0], head: [0.45, 0, 0], right: { at: [-0.54, 0.41, -0.21], dir: [-0.77, 0.29, -0.57], face: [-0.04, 0.24, 0.97] }, left: { at: [0.6, 0.86, -0.3], dir: [-0.9, 0, 0.42] }, tuck: { L: [0.17, 0.3, 0.42, -0.3], R: [-0.17, 0.24, 0.32, -0.3] }, free: 1 },
    { at: 0.05, hipTurn: [-0.85, 0, 0.04], lean: [0.2, 0, 0], tuck: { L: [0.18, 0.22, 0.3, 0], R: [-0.17, 0.2, 0.42, 0] } },
    { at: 0.6, hips: [0, -0.24, -0.05], hipTurn: [0.1, 0, 0], lean: [0.4, 0, 0], head: [-0.1, 0, 0], free: 0.1, blink: 0, stand: LOW, right: { at: [-0.14, 0.66, 0.45], dir: [-0.77, 0.54, 0.33], face: [0.03, 0.4, 0.92] }, left: { at: [0.81, 0.96, 0.54], dir: [-0.61, 0, 0.79] } },
    { ...CALM, at: 1 },
  ] },
  // knocked from behind: falls forward onto knees and hand
  fall: { fade: 0.16, keep: true, keys: [
    { at: -1, hips: [0, -0.1, 0.08], hipTurn: [0.35, 0, 0], lean: [0.1, 0, 0], head: [-0.4, 0, 0], blink: 1, right: { at: [-0.44, 0.81, 0.51], dir: [-0.59, 0.81, -0.04], face: [0, 0.3, 0.95] }, left: { at: [0.68, 1.02, 0.4], dir: [-0.91, 0, 0.41] } },
    { at: -0.4, hips: [0, -0.29, 0.02], hipTurn: [0.68, 0, 0.05], lean: [0.2, 0, 0], head: [-0.35, 0, 0.1], right: { at: [-0.4, 0.29, 0.61], dir: [-0.94, 0.3, -0.14], face: [0, 0.3, 0.95] }, left: { at: [0.62, 0.84, 0.62], dir: [-0.9, 0, 0.42] }, tuck: { L: [0.15, 0.27, -0.15, 0.8], R: [-0.15, 0.24, -0.2, 0.8] }, free: 1 },
    { at: 0.05, hipTurn: [0.68, 0, 0.03], lean: [0.24, 0, 0] },
    { at: 0.6, hips: [0, -0.24, -0.02], hipTurn: [0.2, 0, 0], lean: [0.45, 0, 0], head: [-0.15, 0, 0], free: 0.1, blink: 0, stand: LOW, right: { at: [-0.14, 0.66, 0.45], dir: [-0.77, 0.54, 0.33], face: [0.03, 0.4, 0.92] }, left: { at: [0.81, 0.96, 0.54], dir: [-0.61, 0, 0.79] } },
    { ...CALM, at: 1 },
  ] },
  // death: sinks to the knees leaning on the hammer and sets the lantern beside
  death: { fade: 0.16, keep: true, keys: [
    { at: -1, hips: [0, -0.06, -0.03], lean: [-0.15, 0.1, 0.05], head: [0.15, 0, 0.1], right: { at: [0.03, 0.91, 0.39], dir: [-0.62, 0.7, 0.34], face: [0.02, 0.32, 0.95] }, left: { at: [0.64, 1.11, 0.33], dir: [-0.96, 0, 0.27] } },
    { at: -0.35, hips: [0, -0.26, -0.05], hipTurn: [0.05, 0, 0], lean: [0.3, 0, 0.05], head: [0.3, 0, 0.08], right: { at: [-0.01, 0.46, 0.42], dir: [-0.75, 0.07, 0.66], face: [0.02, 0.96, 0.29] }, left: { at: [0.59, 0.88, 0.35], dir: [-0.98, 0, 0.22] }, tuck: { L: [0.13, 0.2, -0.05, 0], R: [-0.13, 0.2, -0.05, 0] }, free: 0.9, blink: 0.4 },
    { at: 0, hips: [0, -0.36, -0.08], hipTurn: [0.12, 0, 0], lean: [0.42, 0, 0.02], head: [0.42, 0, 0.05], free: 1, blink: 0.8, right: { at: [0.08, 0.5, 0.27], dir: [-0.54, 0.05, 0.84], face: [0.07, 0.92, 0.38] }, left: { at: [0.57, 0.92, 0.38], dir: [-0.97, 0, 0.26] }, tuck: { L: [0.13, 0.36, -0.06, 0], R: [-0.13, 0.36, -0.06, 0] } },
    { at: 0.6, hips: [0, -0.37, -0.1], hipTurn: [0.16, 0, 0], lean: [0.56, 0, 0.04], head: [0.52, 0, 0.1], right: { at: [0.06, 0.45, 0.32], dir: [-0.62, -0.04, 0.78], face: [0.06, 0.95, 0.3] }, left: { at: [0.51, 0.91, 0.5], dir: [-0.97, 0, 0.25] }, blink: 1 },
    { at: 1 },
  ] },
  // getting up for a retry: from the knees, leaning on the weapon, head rises first
  rise: { fade: 0.02, keep: true, keys: [
    { at: -1, hips: [0, -0.37, -0.1], hipTurn: [0.16, 0, 0], lean: [0.56, 0, 0.04], head: [0.52, 0, 0.1], right: { at: [0.06, 0.45, 0.32], dir: [-0.62, -0.04, 0.78], face: [0.06, 0.95, 0.3] }, left: { at: [0.51, 0.91, 0.5], dir: [-0.97, 0, 0.25] }, tuck: { L: [0.13, 0.36, -0.06, 0], R: [-0.13, 0.36, -0.06, 0] }, free: 1, blink: 1 },
    { at: -0.35, lean: [0.45, 0, 0], head: [-0.2, 0.1, 0], blink: 0 },
    { at: 0.1, hips: [0, -0.24, 0], hipTurn: [0.1, 0, 0], lean: [0.4, 0, 0], head: [-0.25, 0.1, 0], free: 0.1, stand: LOW, right: { at: [-0.1, 0.62, 0.45], dir: [-0.72, 0.4, 0.55], face: [0.03, 0.6, 0.8] }, left: { at: [0.72, 0.96, 0.5], dir: [-0.8, 0, 0.6] } },
    { at: 0.55, hips: [0, -0.02, 0.01], hipTurn: [0, 0, 0], lean: [-0.04, 0.05, 0], head: [-0.12, 0.1, 0] },
    { ...CALM, at: 1 },
  ] },
  // rest at the campfire: on one knee facing the fire, weapon at the shoulder; holds until the player moves
  rest: { fade: 0.3, keep: true, keys: [
    { ...CALM, at: -1 },
    { at: 0, hips: [0, -0.27, -0.02], hipTurn: [0.08, 0.05, 0], lean: [0.14, 0, 0.02], head: [0.02, 0.06, 0.06], tuck: { L: [0.16, 0.4, 0.3, 0], R: [-0.14, 0.4, -0.22, 0.9] }, free: 1, left: { at: [0.62, 0.86, 0.4], dir: [-0.97, 0, 0.26] }, right: { at: [-0.3, 0.84, 0.31], dir: [-0.29, 0.67, -0.7], face: [0, -0.7, -0.67] } },
    { at: 1 },
  ] },
  // shot: stub for ranged weapons without their own motions. Projectile already launched, arm thrown forward and returning
  shoot: { fade: 0.04, solo: true, keys: [
    { at: -1, lean: [0.06, 0.2, 0], head: [-0.08, -0.1, 0], right: { at: [-0.42, 1.01, 0.62], dir: [0.19, 0.91, 0.36], face: [1, 0, 0] } },
    { at: 0, hips: [0, -0.03, -0.02], lean: [-0.02, 0.3, 0], head: [-0.02, -0.2, 0], right: { at: [-0.34, 1.11, 0.66], dir: [0.15, 0.99, 0.09], face: [1, 0, 0] } },
    { at: 0.35, hips: [0, -0.02, 0], lean: [0.04, 0.16, 0], right: { at: [-0.42, 0.96, 0.52], dir: [0.1, 0.94, 0.3], face: [1, 0, 0] } },
    { ...CALM, at: 1 },
  ] },
};
type Source = Spec & { base: Key };
const RIG = skeleton(BONES), built = new Map<string, Move>(), added = new Map<string, Source>();
/** All motions including added ones: '<family>.<number>' and shared without a dot. */
export const movesOf = (family: string): string[] => [...Object.keys(KEYS), ...added.keys()].filter((id) => !id.includes('.') || (id.startsWith(family + '.') && /\.\d+$/.test(id)));
/** Motion keys and the stance they inherit from: for tuning. */
export const sourceOf = (id: string): Source | undefined => added.get(id) ?? (KEYS[id] && { base: CALM, ...KEYS[id] });
function made(base: Key, m: Spec, second = 0.3): Move { const t = track(RIG, base, m.keys, second); return { track: t, fade: m.fade, arms: m.arms, keep: m.keep, solo: m.solo, busy: !!m.keep || t.states.some((s) => s[C.second] > 0.5 || s[C.hook] > 0.5) }; }
/** Finished motion; built once. A family may have its own take on a shared one: 'sword.dodge' instead of 'dodge'. */
export function moveOf(id: string, family = ''): Move {
  if (family && added.has(`${family}.${id}`)) id = `${family}.${id}`;
  let m = built.get(id);
  if (!m) { const k = KEYS[id]; if (!k) throw new Error(`no motion “${id}”`); built.set(id, (m = made(CALM, k))); }
  return m;
}
/** Shared motion without a family version: its left arm assumes a lantern in the palm. */
export const common = (id: string, family: string): boolean => !id.includes('.') && !added.has(`${family}.${id}`);
/** Arms free in front: far transitions go through this pose. */
export const OPEN: State = track(RIG, CALM, [{ ...CALM, at: 0, right: { at: [-0.5, 0.86, 0.36], dir: [-0.1, 0.8, 0.6], face: [1, 0, 0] }, left: { at: [0.62, 0.97, 0.36], dir: [-0.97, 0, 0.26] } }]).states[0];
/** Add family motions: base is its stance, all keys inherit from it. */
export function addMoves(base: Key, moves: Record<string, Spec>, second = 0.3): void { for (const [id, m] of Object.entries(moves)) { added.set(id, { base, ...m }); built.set(id, { ...made(base, m, second), quick: /\.\d+$/.test(id) }); } }
/** Shared motion (roll, fall) with the family's own arms: hands by key number. Same body, arms in stance at the end. */
export function like(id: string, base: Key, hands: Readonly<Record<number, Partial<Key>>>, more: Partial<Spec> = {}): Spec {
  const { keys, ...how } = KEYS[id], last = keys.length - 1, { second, hook } = base;
  return { ...how, ...more, keys: keys.map((k, i): Key => {
    if (i < last || id === 'death' || id === 'rest') { const { right: _r, left: _l, ...body } = k; return { ...body, second, hook, ...hands[i] }; }
    return id === 'dodge' ? { ...base, at: 1, hips: k.hips, roll: k.roll, stand: k.stand, ...hands[i] } : { ...base, at: 1, ...hands[i] };
  }) };
}
