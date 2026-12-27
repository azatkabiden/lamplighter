// Puppet motions for the pictures: walking into the wind, letting go of and raising the lantern, sitting by the fire.
import type { Bend } from '../anim/clips.ts';
import { walk } from '../camp/acts.ts';
import type { Act, Hold, Key } from '../camp/puppet.ts';

type P3 = readonly [number, number, number];
const h = (at: P3, y: P3, open = 0.5, elbow?: P3): Hold => ({ at, y, open, elbow });

// ───────────── Ignat in the blizzard
/** Lantern in a lowered hand, slightly forward and to the side. */
const carry = h([0.42, -0.62, 0.42], [-1, 0, 0.25], 0, [0.8, -0.6, -0.7]), brow = h([-0.12, 0.3, 0.42], [-0.9, 0.3, 0.1], 0.35, [1, -0.1, 0.1]), low = h([0.22, -0.88, 0.1], [0, 0.1, 1], 0.5);
/** Walks leaning in, free hand shielding the face from snow. */
export const wade: Act = walk({ stride: 1.45, time: 1.5, lift: 0.13, bob: 0.03, lean: 0.24, sway: 0.05, L: carry, R: brow, swing: [0.02, 0.05] });
/** Leaves empty-handed, head down. */
export const leave: Act = walk({ stride: 1.3, time: 1.7, lift: 0.07, bob: 0.02, lean: 0.14, sway: 0.05, L: low, R: low, swing: [0.12, 0.12], extra: () => ({ head: [0.3, 0, 0] }) });
/** Looks at the beacon. u: 0 standing, 0.5 shoulders slumped, 0.6 fingers opened. */
export const letGo: Act = { time: 1, keys: [
  { at: 0, L: carry, R: low, bend: { hips: [0, 0, 0, 0, -0.01, 0], spine: [-0.03, 0, 0], chest: [-0.03, 0, 0], head: [-0.24, 0, 0] } },
  { at: 0.3, bend: { chest: [-0.05, 0, 0], head: [-0.27, 0.05, 0] } },
  { at: 0.5, L: { ...carry, open: 0 }, bend: { hips: [0.05, 0, 0, 0, -0.03, 0], spine: [0.1, 0, 0], chest: [0.1, 0, 0], head: [0.05, 0, 0] } },
  { at: 0.58, L: { ...carry, open: 0.9 }, bend: { spine: [0.14, 0, 0], head: [0.2, 0.1, 0] } },
  { at: 0.8, L: low, bend: { spine: [0.16, 0, 0], head: [0.36, 0.05, 0] } }, { at: 0.99, bend: { head: [0.36, 0, 0] } },
] };

// ───────────── Gloved hand
const knee = h([0.16, -0.46, 0.5], [-0.6, 0.3, 0.7], 0.4, [1, -0.3, -0.3]);
const bow = (k: number, y: number, z: number, head: Bend): Key['bend'] => ({ hips: [0.42 * k, 0, 0, 0, -0.3 * y, -0.1 * z], spine: [0.34 * k, 0, 0], chest: [0.24 * k, 0, 0], head });
/** Cycle fractions: hand at the bail, fingers closed, lantern at the face. */
export const REACH = 0.36, GRAB = 0.44, HELD = 0.8;
/** The lantern lies on its side, the bail sticking up: the fist grips it from the side and turns with the lantern. */
export const pickUp: Act = { time: 1, keys: [
  { at: 0, R: knee, L: h([0.3, -0.35, 0.45], [-0.8, 0.2, 0.5], 0.7), lids: 0.25, FL: [0.02, 0, 0.12], FR: [0.03, 0, -0.16, 0.5], bend: bow(1, 1, 1, [-0.12, 0, 0]) },
  { at: 0.12, L: h([0.24, 0.05, 0.4], [-0.8, 0.2, 0.5], 0.8) },
  { at: REACH, L: h([0.12, 0.27, 0.62], [-0.05, -1, 0.1], 0.75, [0.9, 0.1, -0.4]), bend: bow(1.12, 1.05, 1, [0, 0.05, 0]) },
  { at: GRAB, L: h([0.12, 0.26, 0.64], [-0.05, -1, 0.1], 0, [0.9, 0.1, -0.4]), lids: 0.1 },
  { at: 0.5, L: h([0.12, 0.27, 0.62], [-0.05, -1, 0.1], 0, [0.9, 0.1, -0.4]) },
  { at: 0.59, L: h([0.21, 0.18, 0.64], [-0.75, -0.7, 0.18], 0, [0.9, -0.1, -0.4]) },
  { at: 0.68, L: h([0.31, 0.05, 0.66], [-1, 0, 0.25], 0, [0.85, -0.5, -0.35]) },
  { at: HELD, L: h([0.4, -0.06, 0.66], [-1, 0, 0.25], 0, [0.8, -0.7, -0.3]), R: low, FR: [0.02, 0, -0.08, 0.1], lids: 0, bend: bow(0.1, 0.1, 0.1, [0.06, 0.34, 0.03]) },
  { at: 0.99, L: h([0.4, -0.04, 0.66], [-1, 0, 0.25], 0, [0.8, -0.7, -0.3]), bend: bow(0.06, 0.08, 0.1, [0.04, 0.3, 0.05]) },
] };

// ───────────── By the fire
/** Sitting: hips lowered onto a log, feet in front. deep: how far to lower, out: feet forward, seed: so neighbors move out of sync. */
export function sit(o: { deep: number; out: number; seed: number; time?: number; hands?: 'knees' | 'warm' | 'mug'; beard?: boolean }): Act {
  const k = (i: number): number => Math.sin(o.seed * 7.3 + i * 2.4), feet = { FL: [0.04, 0, o.out, 0] as const, FR: [0.03, 0, o.out - 0.05, 0] as const };
  const rest = h([0.1, -0.5, 0.52], [-0.7, 0.35, 0.6], 0.35, [1, -0.4, -0.3]), warm = h([0.02, -0.28, 0.72], [-0.5, 0.85, 0], 0.95, [0.9, -0.7, -0.2]), mug = h([-0.16, -0.32, 0.5], [-0.3, 1, 0.1], 0.15, [1, -0.5, -0.2]);
  const L = o.hands === 'warm' ? warm : o.hands === 'mug' ? mug : rest, R = o.hands === 'warm' ? { ...warm, at: [0.06, -0.3, 0.7] as P3 } : L;
  return { time: o.time ?? 6, keys: [0, 0.2, 0.42, 0.62, 0.82].map((at, i): Key => ({
    at, L: { ...L, at: [L.at[0] + 0.02 * k(i), L.at[1] + 0.025 * k(i + 3), L.at[2]] }, R: { ...R, at: [R.at[0] - 0.02 * k(i + 1), R.at[1] + 0.025 * k(i + 5), R.at[2]] }, ...feet, mouth: 0, lids: 0,
    bend: { hips: [-0.06, 0, 0.02 * k(i), 0, -o.deep, -0.04], spine: [0.1 + 0.02 * k(i + 2), 0.03 * k(i), 0], chest: [0.06 + (i % 2) * 0.03, 0.05 * k(i + 1), 0, 0, 0, 0, 1 + (i % 2) * 0.015], head: [-0.02 + 0.06 * k(i + 2), 0.32 * k(i + 4), 0.05 * k(i)], ...(o.beard ? { beard: [0.03 * (i % 2), 0, 0] as const } : {}) },
  })) };
}
/** Walked up, turned and sat. u 0 standing, 1 sitting. */
export function settle(o: { deep: number; out: number }): Act {
  const end = sit({ ...o, seed: 5 }).keys[0], stand = h([0.2, -0.86, 0.1], [0, 0.1, 1], 0.5), at = (v: number, k: number, lean: number): Key => ({ at: v, FL: [0.04 * k, 0, o.out * k, 0], FR: [0.03 * k, 0, (o.out - 0.05) * k, 0], bend: { hips: [lean - 0.06 * k, 0, 0, 0, -0.01 - (o.deep - 0.01) * k, -0.04 * k], spine: [0.1 * k + lean * 0.6, 0, 0], chest: [0.06, 0, 0], head: [0.05 - lean, 0, 0] } });
  return { time: 1, keys: [{ ...at(0, 0, 0), L: stand, R: stand }, { ...at(0.3, 0.1, 0.2) }, { ...at(0.62, 0.8, 0.34), L: end.L, R: end.R }, { ...at(0.86, 1.04, 0.05) }, { ...at(0.99, 1, 0) }] };
}
