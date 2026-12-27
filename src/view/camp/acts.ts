// Resident behaviors: idle with character, own work, talk, step. Hands set from shoulder in arm lengths: out, up, forward.
import type { Bend } from '../anim/clips.ts';
import type { Act, Hold, Key } from './puppet.ts';

type P3 = readonly [number, number, number];
const h = (at: P3, y: P3, open = 0.55, elbow?: P3): Hold => ({ at, y, open, elbow });
const TAU = Math.PI * 2;
type Gait = { stride: number; time?: number; lift?: number; bob?: number; lean?: number; sway?: number; R?: Hold; L?: Hold; /** Arm swing, 0 carries the thing level. */ swing?: readonly [number, number]; extra?: (u: number) => Readonly<Record<string, Bend>> };
/** Step. The supporting foot moves back exactly at ground speed. */
export function walk(o: Gait): Act {
  const a = o.stride / 4, lift = o.lift ?? 0.09, lean = o.lean ?? 0.06, [sr, sl] = o.swing ?? [0.28, 0.28], R = o.R ?? h([0.2, -0.88, 0.1], [0, 0.1, 1]), L = o.L ?? R;
  const foot = (u: number): [number, number, number, number] => { const t = ((u % 1) + 1) % 1; return t < 0.5 ? [0, 0, a - 4 * a * t, 0] : [0, lift * Math.sin((t - 0.5) * TAU), -a + 4 * a * (t - 0.5) - a * 0.5 * Math.sin((t - 0.5) * 2 * TAU) * 0.4, 0.75 * Math.sin((t - 0.5) * TAU) * (t < 0.75 ? 1 : 0.2)]; };
  const arm = (g: Hold, k: number): Hold => ({ ...g, at: [g.at[0], g.at[1] + 0.06 * Math.abs(k), g.at[2] + k] });
  return { time: o.time ?? 1, keys: Array.from({ length: 8 }, (_, i): Key => {
    const u = i / 8, s = Math.sin(u * TAU), c = Math.cos(u * TAU), yaw = 0.09 * c, side = (o.sway ?? 0.03) * s;
    return { at: u, FL: foot(u), FR: foot(u + 0.5), L: arm(L, -sl * c), R: arm(R, sr * c), bend: { hips: [lean, yaw, side, side * 0.6, -0.022 - (o.bob ?? 0.022) * Math.cos(u * 2 * TAU), 0], chest: [lean * 0.4, -yaw * 2, -side * 0.6], head: [-lean, yaw * 1.1, -side * 0.4], ...o.extra?.(u) } };
  }) };
}
/** Breathing: chest rise. */
const puff = (k: number): Bend => [-0.03 * k, 0, 0, 0, 0, 0, 1 + 0.018 * k];

// ───────────── Zahar: heavy and careful. Speaks in a whisper, leaning to the guest.
const Zr = h([0.32, -0.78, 0.3], [-0.12, 0.42, 1], 0), Zl = h([0.3, -0.74, 0.34], [-0.15, -0.3, 1], 0);
export type Acts = Readonly<Record<'idle' | 'work' | 'talk' | 'run', Act> & { heat?: Act }>;
const zahar: Acts = {
  idle: { time: 5.2, keys: [
    { at: 0, R: Zr, L: Zl, bend: { hips: [0, 0, 0.02, 0.02, -0.02, 0], spine: [0.04, 0, 0], chest: puff(0), head: [0.02, 0, 0], beard: [0, 0, 0] } },
    { at: 0.22, R: h([0.34, -0.75, 0.31], [-0.12, 0.45, 1], 0), bend: { chest: puff(1.4), head: [-0.04, 0.1, 0] } },
    { at: 0.45, bend: { hips: [0, 0.05, -0.02, -0.03, -0.025, 0], chest: puff(0), head: [0.08, 0.45, 0.06], beard: [0.05, 0, 0] } },
    { at: 0.62, R: Zr, bend: { chest: puff(1.2), head: [0.12, 0.42, 0.1] } },
    { at: 0.8, bend: { hips: [0, 0, 0.01, 0.01, -0.02, 0], chest: puff(0.2), head: [0.03, -0.15, 0] } },
  ] },
  // forges: raised, struck, hammer bounced; turns the workpiece with tongs
  work: { time: 1.5, keys: [
    { at: 0, FL: [0.05, 0, 0.12], FR: [0.05, 0, -0.1], R: h([0.5, 0.12, 0.34], [-0.15, 0.85, -0.3], 0, [1, -0.4, -0.3]), L: h([-0.3, -0.42, 0.68], [-0.75, -0.16, 0.5], 0), lids: 0, bend: { hips: [0.1, -0.12, 0, 0, -0.05, -0.05], spine: [0.08, -0.16, 0], chest: [0.02, -0.22, 0.02], head: [0.22, 0.32, 0], beard: [-0.1, 0, 0] } },
    { at: 0.2, R: h([0.5, 0.26, 0.3], [-0.1, 0.8, -0.5], 0, [1, -0.2, -0.3]), bend: { hips: [0.06, -0.16, 0, 0, -0.03, -0.06], spine: [0.02, -0.2, 0], chest: [-0.06, -0.26, 0.02], head: [0.24, 0.4, 0] } },
    { at: 0.36, lids: 0.35, R: h([-0.14, -0.4, 0.66], [-0.42, -0.02, 0.9], 0, [1, -0.2, -0.4]), bend: { hips: [0.16, 0.06, 0, 0, -0.09, -0.03], spine: [0.18, 0.08, 0], chest: [0.14, 0.14, 0], head: [0.12, -0.14, 0], beard: [0.18, 0, 0] } },
    { at: 0.43, lids: 0, R: h([-0.1, -0.32, 0.64], [-0.4, 0.16, 0.9], 0, [1, -0.2, -0.4]), bend: { hips: [0.15, 0.05, 0, 0, -0.08, -0.03], beard: [-0.06, 0, 0] } },
    { at: 0.52, R: h([-0.13, -0.39, 0.65], [-0.42, 0, 0.9], 0, [1, -0.2, -0.4]) },
    { at: 0.7, L: h([-0.27, -0.38, 0.68], [-0.72, -0.05, 0.55], 0), R: h([0.05, -0.05, 0.42], [-0.2, 0.6, 0.5], 0, [1, -0.1, -0.4]), bend: { hips: [0.12, -0.04, 0, 0, -0.06, -0.04], spine: [0.12, -0.05, 0], chest: [0.06, -0.06, 0], head: [0.2, 0.12, 0], beard: [0, 0, 0] } },
  ] },
  // no forge yet: heats the workpiece in the fire, turns, pulls out and examines
  heat: { time: 9, keys: [
    { at: 0, FL: [0.05, 0, 0.14], R: Zr, L: h([0.02, -0.52, 0.8], [0.1, -0.35, 1], 0), lids: 0.25, bend: { hips: [0.14, 0.05, 0, 0, -0.06, 0], spine: [0.14, 0.05, 0], chest: puff(0), head: [0.16, 0, 0], beard: [0.05, 0, 0] } },
    { at: 0.18, L: h([0.02, -0.5, 0.82], [0.45, -0.3, 0.9], 0), bend: { chest: puff(1.4), head: [0.2, 0.06, 0.04] } },
    { at: 0.34, L: h([0.02, -0.52, 0.8], [-0.25, -0.35, 1], 0), bend: { chest: puff(0), head: [0.16, -0.05, -0.03] } },
    { at: 0.5, L: h([0, -0.5, 0.8], [0.1, -0.35, 1], 0), bend: { chest: puff(1.2) } },
    { at: 0.6, lids: 0, L: h([-0.05, -0.12, 0.62], [-0.45, 0.5, 0.7], 0), bend: { hips: [0.02, 0, 0, 0, -0.02, 0], spine: [0.03, 0, 0], chest: puff(0), head: [0.06, -0.08, 0.08], beard: [0, 0, 0] } },
    { at: 0.76, L: h([-0.05, -0.08, 0.62], [-0.1, 0.55, 0.8], 0), bend: { chest: puff(1.3), head: [0.02, -0.06, -0.08], beard: [0.05, 0, 0] } },
    { at: 0.9, L: h([0.02, -0.4, 0.76], [0.1, -0.2, 1], 0), lids: 0.2, bend: { hips: [0.1, 0.04, 0, 0, -0.05, 0], spine: [0.1, 0, 0], head: [0.14, 0, 0] } },
  ] },
  talk: { time: 4.4, keys: [
    { at: 0, R: Zr, L: Zl, mouth: 0, bend: { hips: [0.05, 0, 0, 0, -0.03, 0], spine: [0.12, 0, 0], chest: [0.08, 0, 0], head: [0.06, 0, 0.05], beard: [0, 0, 0] } },
    { at: 0.1, mouth: 0.5, bend: { beard: [0.12, 0, 0] } }, { at: 0.17, mouth: 0.1, bend: { beard: [0, 0, 0] } }, { at: 0.24, mouth: 0.6, bend: { beard: [0.14, 0, 0], head: [0.1, 0.08, -0.03] } }, { at: 0.32, mouth: 0.1, bend: { beard: [0, 0, 0] } },
    { at: 0.42, L: h([0.05, -0.4, 0.5], [-0.3, 0.3, 1], 0), mouth: 0.45, bend: { spine: [0.18, 0.05, 0], beard: [0.1, 0, 0], head: [0.1, 0.12, 0.06] } }, { at: 0.5, mouth: 0, bend: { beard: [0, 0, 0] } },
    { at: 0.66, L: h([0.02, -0.38, 0.5], [-0.3, 0.35, 1], 0), lids: 0, bend: { head: [0.02, -0.3, 0], spine: [0.1, -0.06, 0] } },
    { at: 0.85, L: Zl, bend: { head: [0.06, 0, 0.05], spine: [0.12, 0, 0] } },
  ] },
  run: walk({ stride: 1.55, time: 1.3, lift: 0.08, bob: 0.03, lean: 0.07, sway: 0.06, R: Zr, L: Zl, swing: [0.1, 0.1] }),
};
/** Mouth speaks: syllable by syllable from a to b. */
const speak = (a: number, b: number, n: number, more: (i: number) => Partial<Key> = () => ({})): Key[] => Array.from({ length: n * 2 }, (_, i) => ({ at: a + ((b - a) * i) / (n * 2 - 1), mouth: i % 2 ? 0.12 : 0.45 + 0.3 * Math.sin(i * 2.7), ...more(i) }));
const talking = (time: number, base: Key, words: Key[], end: Key[]): Act => ({ time, keys: [{ mouth: 0, ...base }, ...words, ...end.map((k) => ({ mouth: 0, ...k }))] });

// ───────────── Mint: quick, on tiptoe, head turning, loses the thought mid-word.
const Ml = h([0.42, -0.8, 0.28], [0, 0.05, 1], 0, [0.8, -0.2, -1]), Mr = h([0.42, -0.78, 0.08], [-0.2, 0.35, 1], 0.7);
const nose = h([-0.2, 0.12, 0.42], [-0.35, 0.85, 0.3], 0.15, [1, -0.5, 0]);
const mint: Acts = {
  idle: { time: 4.6, keys: [
    { at: 0, L: Ml, R: Mr, FL: [0, 0, 0], FR: [0.01, 0, -0.03], bend: { hips: [0, 0, 0.03, 0.02, -0.01, 0], chest: puff(0), head: [-0.04, 0.12, 0.08], 'braid.L': [0, 0, 0], 'braid.R': [0, 0, 0] } },
    { at: 0.14, bend: { hips: [0, 0.06, -0.03, -0.02, -0.005, 0], chest: puff(1), head: [-0.02, 0.5, -0.05], 'braid.L': [0, 0, 0.1], 'braid.R': [0, 0, 0.1] } },
    { at: 0.3, R: h([0.05, -0.2, 0.45], [-0.6, 0.7, 0.2], 0.5), bend: { head: [0.06, 0.42, 0.06], 'braid.L': [0, 0, -0.03], 'braid.R': [0, 0, -0.03] } },
    { at: 0.44, R: h([-0.08, 0.05, 0.42], [-0.6, 0.7, 0.1], 0.35), bend: { hips: [0, 0, 0.02, 0.02, -0.012, 0], chest: puff(0), head: [-0.12, -0.12, 0.16] } },
    { at: 0.64, bend: { chest: puff(1), head: [-0.15, -0.18, 0.18] } },
    { at: 0.8, R: Mr, bend: { hips: [0, -0.05, 0.03, 0.02, -0.01, 0], chest: puff(0), head: [0.05, -0.4, 0], 'braid.L': [0, 0, -0.09], 'braid.R': [0, 0, -0.09] } },
  ] },
  // gathers herbs: squatted, picked, smelled, put in basket
  work: { time: 5, keys: [
    { at: 0, L: h([0.3, -0.72, 0.42], [0, 0.05, 1], 0), R: h([0.05, -0.62, 0.62], [-0.3, 0.4, 0.8], 0.8), lids: 0, bend: { hips: [0.42, 0, 0, 0, -0.17, -0.1], spine: [0.34, 0.08, 0], chest: [0.16, 0.12, 0], head: [-0.22, 0, 0] } },
    { at: 0.09, R: h([0.04, -0.72, 0.6], [-0.3, 0.4, 0.8], 0.5), bend: { hips: [0.48, 0, 0, 0, -0.2, -0.1] } },
    { at: 0.15, R: h([0.04, -0.72, 0.6], [-0.3, 0.4, 0.8], 0.05) },
    { at: 0.22, R: h([0.04, -0.55, 0.62], [-0.3, 0.5, 0.7], 0.05), bend: { hips: [0.38, 0, 0, 0, -0.15, -0.09], spine: [0.26, 0.04, 0] } },
    { at: 0.42, R: nose, lids: 0, bend: { hips: [0.03, 0, 0, 0, -0.02, 0], spine: [0.03, 0, 0], chest: [0, 0, 0], head: [0.1, -0.05, 0.05] } },
    { at: 0.48, lids: 1, bend: { chest: puff(2.5), head: [-0.1, 0, 0.1] } }, { at: 0.6, lids: 1, bend: { chest: puff(2.5), head: [-0.12, 0, 0.12] } },
    { at: 0.66, lids: 0 },
    { at: 0.76, R: h([-0.62, -0.5, 0.42], [-0.3, 0.1, 1], 0.1), bend: { spine: [0.14, 0.3, 0], chest: [0.05, 0.3, 0], head: [0.25, 0.3, 0] } },
    { at: 0.82, R: h([-0.6, -0.52, 0.42], [-0.3, 0.1, 1], 0.9) },
  ] },
  talk: talking(3.6, { at: 0, L: Ml, R: h([0.25, -0.35, 0.5], [-0.5, 0.8, 0.2], 0.8), bend: { hips: [0, 0, 0.02, 0.02, -0.01, 0], head: [0, 0, 0.06] } },
    speak(0.05, 0.5, 5, (i) => ({ R: h([0.25 + (i % 4 < 2 ? 0.12 : -0.08), -0.3 + (i % 3) * 0.06, 0.52], [-0.5, 0.8, 0.2], 0.85), bend: { head: [i % 4 < 2 ? 0.08 : -0.05, i % 3 ? 0.14 : -0.12, 0.06] } })),
    [{ at: 0.6, R: h([0.0, 0.0, 0.45], [-0.6, 0.7, 0.1], 0.3), bend: { head: [-0.22, 0.38, 0.12] } }, { at: 0.8, bend: { head: [-0.25, 0.4, 0.14] } }]),
  run: walk({ stride: 1.15, time: 0.8, lift: 0.1, bob: 0.03, lean: 0.1, L: Ml, R: h([0.34, -0.78, 0.12], [-0.1, 0.3, 1], 0.6), swing: [0.34, 0.05], extra: (u) => ({ 'braid.L': [0.12 * Math.sin(u * 2 * TAU), 0, 0], 'braid.R': [0.12 * Math.sin(u * 2 * TAU), 0, 0] }) }),
};
// ───────────── Spark: not one extra movement, counts everything.
const Il = h([-0.02, -0.34, 0.5], [-0.1, 1, 0.12], 0), Ir = h([0.2, -0.74, 0.36], [-0.25, 0.7, 0.7], 0), eyeL = h([-0.14, 0.02, 0.62], [-0.12, 1, 0.05], 0);
const spark: Acts = {
  idle: { time: 6, keys: [
    { at: 0, L: Il, R: Ir, bend: { hips: [-0.02, 0, 0.01, 0.015, -0.005, 0], chest: puff(0), head: [0.12, 0.1, 0] } }, { at: 0.2, bend: { chest: puff(1), head: [0.12, 0.1, 0] } },
    { at: 0.36, L: eyeL, bend: { chest: puff(0), head: [-0.02, 0.06, 0.05] } }, { at: 0.5, L: h([-0.14, 0.03, 0.62], [0.35, 0.95, 0.05], 0), lids: 0.35, bend: { chest: puff(1), head: [-0.03, 0.06, 0.12] } }, { at: 0.64, L: h([-0.14, 0.02, 0.62], [-0.4, 0.92, 0.05], 0), lids: 0.35, bend: { head: [-0.03, 0.06, -0.04] } },
    { at: 0.8, L: Il, lids: 0, bend: { chest: puff(0), head: [0, -0.32, 0] } },
  ] },
  // cuts a gem: one, two, three, inspect
  work: { time: 4.2, keys: [
    { at: 0, L: h([-0.16, -0.3, 0.55], [-0.35, 0.9, 0.2], 0), R: h([0.1, -0.1, 0.55], [-0.5, 0.85, 0.1], 0, [1, -0.4, -0.2]), lids: 0.15, bend: { hips: [0.05, 0, 0, 0, -0.02, 0], spine: [0.1, 0, 0], chest: [0.06, 0, 0], head: [0.26, 0.06, 0] } },
    ...[0.1, 0.24, 0.38].flatMap((t, i): Key[] => [{ at: t, R: h([-0.02, -0.19, 0.6], [-0.98, 0.25, 0.15], 0, [1, -0.4, -0.2]), bend: { head: [0.28, 0.06, 0] } }, { at: t + 0.07, L: h([-0.16, -0.3, 0.55], [-0.35 + i * 0.14, 0.9, 0.2], 0), R: h([0.1, -0.08, 0.55], [-0.5, 0.85, 0.1], 0, [1, -0.4, -0.2]), bend: { head: [0.24, 0.06, 0] } }]),
    { at: 0.6, L: eyeL, R: Ir, lids: 0.4, bend: { hips: [0, 0, 0, 0, -0.005, 0], spine: [0, 0, 0], chest: [-0.03, 0, 0], head: [-0.04, 0.06, 0.08] } }, { at: 0.82, L: h([-0.14, 0.03, 0.62], [0.35, 0.95, 0.05], 0), bend: { head: [-0.06, 0.06, 0.1] } },
  ] },
  talk: talking(4.2, { at: 0, L: Il, R: h([0.1, -0.2, 0.55], [-0.3, 0.95, 0.1], 0, [1, -0.6, -0.2]), bend: { head: [0, 0, 0], hips: [-0.02, 0, 0, 0, -0.005, 0] } },
    speak(0.06, 0.72, 6, (i) => ({ R: h([0.1, -0.2 + (i % 4 < 2 ? 0.05 : -0.05), 0.55], [-0.3 - (i % 4 < 2 ? 0.25 : 0), 0.95, 0.1], 0, [1, -0.6, -0.2]), bend: { head: [i % 4 < 2 ? -0.03 : 0.07, 0.02 * i - 0.08, 0] } })), [{ at: 0.82, R: Ir, bend: { head: [0.1, 0, 0] } }]),
  run: walk({ stride: 1.3, time: 1.05, lift: 0.07, bob: 0.014, lean: 0.02, sway: 0.015, L: Il, R: Ir, swing: [0.1, 0.03] }),
};
// ───────────── Tikhon: leans on a staff, points at mountains, boasts at full height.
const Tr = h([0.5, -0.35, 0.42], [0.04, 1, 0.03], 0, [0.8, -0.8, -0.4]), Tl = h([0.42, -0.76, 0.2], [-0.3, 0.3, 1], 0.4), brow = h([-0.14, 0.56, 0.36], [-0.1, 0.1, -1], 0.95, [1, 0.1, 0.1]);
const tikhon: Acts = {
  idle: { time: 5.4, keys: [
    { at: 0, R: Tr, L: Tl, bend: { hips: [0.05, 0, -0.03, -0.03, -0.03, 0], spine: [0.1, 0, 0], chest: puff(0), head: [-0.12, 0, 0], beard: [0, 0, 0] } }, { at: 0.25, bend: { chest: puff(1.5), head: [-0.1, 0.2, 0.04], beard: [0.04, 0, 0] } },
    { at: 0.5, L: h([-0.18, -0.4, 0.42], [-0.8, 0.5, 0.2], 0.6), bend: { chest: puff(0), head: [-0.06, 0.1, 0.06] } }, { at: 0.62, L: h([-0.2, -0.56, 0.42], [-0.8, 0.5, 0.2], 0.4), bend: { beard: [0.08, 0, 0.05], chest: puff(1) } }, { at: 0.78, L: Tl, bend: { chest: puff(0), head: [-0.12, -0.25, 0], beard: [0, 0, 0] } },
  ] },
  // watch: hand shading eyes, peers into distance, points
  work: { time: 6.4, keys: [
    { at: 0, R: Tr, L: brow, FL: [0.02, 0, 0.12], lids: 0.3, bend: { hips: [0.02, 0.1, 0, 0, -0.03, 0.04], spine: [0.06, 0, 0], chest: puff(0), head: [-0.1, -0.35, 0], beard: [0, 0, 0] } }, { at: 0.2, bend: { head: [-0.1, 0.1, 0.03], chest: puff(1) } }, { at: 0.42, bend: { hips: [0.02, 0.18, 0, 0, -0.03, 0.05], head: [-0.12, 0.45, 0.03] } },
    { at: 0.56, L: h([0.5, 0.2, 0.75], [-0.6, 0.7, 0], 0.35), lids: 0, mouth: 0.4, bend: { hips: [0, 0.2, 0, 0, -0.02, 0.06], head: [-0.14, 0.4, 0] } }, { at: 0.74, L: h([0.52, 0.24, 0.75], [-0.6, 0.7, 0], 0.35), mouth: 0, bend: { head: [-0.14, 0.42, 0.04], beard: [0.06, 0, 0] } }, { at: 0.88, L: h([0.3, -0.2, 0.5], [-0.4, 0.6, 0.4], 0.6), bend: { head: [-0.1, 0, 0], beard: [0, 0, 0] } },
  ] },
  talk: talking(4.4, { at: 0, R: Tr, L: h([0.5, -0.3, 0.5], [-0.3, 0.9, -0.3], 0.95), bend: { hips: [-0.02, 0, 0, 0, -0.02, 0], spine: [0, 0, 0], head: [-0.1, 0, 0], beard: [0, 0, 0] } },
    speak(0.06, 0.62, 5, (i) => ({ L: h([0.5 + i * 0.03, -0.3 + i * 0.05, 0.5], [-0.3, 0.9, -0.3], 0.95), bend: { chest: [-0.02 * i, 0, 0], head: [-0.1 - (i % 2) * 0.05, i % 4 < 2 ? 0.12 : -0.12, 0.04], beard: [i % 2 ? 0.02 : 0.14, 0, 0] } })), [{ at: 0.76, L: h([0.1, -0.35, 0.3], [-0.9, 0.4, 0.1], 0.2), bend: { chest: [-0.1, 0, 0], head: [-0.16, 0, 0.05], beard: [0, 0, 0] } }, { at: 0.9, bend: { chest: [-0.1, 0, 0] } }]),
  run: walk({ stride: 1.15, time: 1.25, lift: 0.07, bob: 0.02, lean: 0.12, sway: 0.05, R: Tr, L: Tl, swing: [0.2, 0.26], extra: (u) => ({ beard: [0.06 * Math.sin(u * 2 * TAU), 0, 0.05 * Math.sin(u * TAU)] }) }),
};
// ───────────── Ignat: hand behind back, lantern level, slight bow.
const Gl = h([0.3, -0.5, 0.56], [-1, 0, 0.25], 0, [0.6, -0.8, -0.7]), back = h([-0.02, -0.62, -0.42], [0.2, 0.9, 0.1], 0.4, [1, 0, -0.8]);
const ignat: Acts = {
  idle: { time: 6.4, keys: [
    { at: 0, L: Gl, R: back, bend: { hips: [0, 0, 0.01, 0.01, -0.008, 0], chest: puff(0), head: [0.08, 0, 0] } }, { at: 0.25, bend: { chest: puff(1), head: [0.05, 0.2, 0.02] } }, { at: 0.5, bend: { hips: [0, 0, -0.01, -0.012, -0.008, 0], chest: puff(0), head: [0.08, 0.24, 0.03] } }, { at: 0.75, bend: { chest: puff(1), head: [0.06, -0.18, 0] } },
  ] },
  // looks into the drop: raised lantern, leaned, listens
  work: { time: 7, keys: [
    { at: 0, L: h([0.15, -0.1, 0.72], [-1, 0, 0.2], 0, [0.7, -0.9, 0]), R: back, FL: [0, 0, 0.14], bend: { hips: [0.1, 0, 0, 0, -0.03, 0.03], spine: [0.14, 0, 0], chest: [0.08, -0.05, 0], head: [0.24, 0, 0] } }, { at: 0.25, L: h([0.3, -0.06, 0.7], [-1, 0, 0.2], 0, [0.7, -0.9, 0]), bend: { chest: [0.1, 0.1, 0], head: [0.26, 0.2, 0] } }, { at: 0.45, L: h([0.02, -0.08, 0.72], [-1, 0, 0.2], 0, [0.7, -0.9, 0]), bend: { chest: [0.1, -0.12, 0], head: [0.26, -0.25, 0] } },
    { at: 0.62, L: Gl, R: h([0.12, 0.12, 0.28], [0, 0.3, -1], 0.9, [1, -0.2, 0]), lids: 0.5, bend: { hips: [0.08, 0, 0, 0, -0.02, 0.02], spine: [0.1, 0, 0], head: [0.12, 0.35, -0.2] } }, { at: 0.82, lids: 0.5, bend: { head: [0.12, 0.36, -0.22] } }, { at: 0.92, lids: 0, bend: { head: [0.2, 0.1, 0] } },
  ] },
  talk: talking(5, { at: 0, L: Gl, R: h([0.12, -0.36, 0.46], [-0.6, 0.7, 0.2], 0.7), bend: { hips: [0.02, 0, 0, 0, -0.01, 0], spine: [0.04, 0, 0], head: [0.06, 0, 0.03] } },
    speak(0.06, 0.6, 5, (i) => ({ R: h([0.14 + 0.02 * i, -0.36, 0.48], [-0.5, 0.75, 0.2 - i * 0.05], 0.8), bend: { head: [i % 4 < 2 ? 0.1 : 0.03, i % 5 < 2 ? 0.07 : -0.05, 0.04] } })), [{ at: 0.74, R: h([-0.24, -0.26, 0.3], [-0.6, 0.8, 0], 0.7), lids: 1, bend: { hips: [0.1, 0, 0, 0, -0.012, -0.03], spine: [0.16, 0, 0], head: [0.22, 0, 0] } }, { at: 0.84, lids: 1 }, { at: 0.92, lids: 0, bend: { hips: [0.02, 0, 0, 0, -0.01, 0], spine: [0.04, 0, 0], head: [0.04, 0, 0] } }]),
  run: walk({ stride: 1.75, time: 1.35, lift: 0.07, bob: 0.016, lean: 0.03, sway: 0.015, L: Gl, R: back, swing: [0, 0.03] }),
};
export const ACTS: Readonly<Record<string, Acts>> = { zahar, mint, spark, tikhon, ignat };
