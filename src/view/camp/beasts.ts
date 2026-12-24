// Повадки котов и сороки: повороты костей по ключам.
import { mobKind, type ClipDef, type ClipKey, type MobKind } from '../anim/clips.ts';
import { skeleton, STEP } from '../anim/skeleton.ts';
import { hide } from './puppet.ts';
import type { Bone } from '../render/model.ts';

type Pose = Omit<ClipKey, 'at'> & Record<string, readonly [number, number, number, number?, number?, number?, number?]>;
const OPEN = [0, 0, 0, 0, 0, 0, 0.03] as const, SHUT = [0, 0, 0] as const, TAU = Math.PI * 2;
/** Парные кости: одно и то же слева и справа. */
const both = (n: string, a: number, y = 0, z = 0): Pose => ({ [`${n}.L`]: [a, y, z], [`${n}.R`]: [a, -y, -z] });
const loop = (time: number, base: Pose, ...keys: [number, Pose][]): { time: number; def: ClipDef } => ({ time, def: { loop: true, fade: 0.5, keys: keys.map(([at, p], i) => ({ at, ...(i ? {} : base), ...p }) as ClipKey) } });
type Loops = Readonly<Record<string, { time: number; def: ClipDef }>>;

// ───────────── Кот
const tail = (a: number, b: number, c: number, d: number, side = 0): Pose => ({ tail0: [a, side, 0], tail1: [b, side, 0], tail2: [c, side, 0], tail3: [d, side, 0] });
type V3 = readonly [number, number, number];
/** Хвост по направлениям звеньев в осях таза: минимальный поворот от покоя, разложенный на углы. */
function lay(dirs: readonly V3[]): Pose {
  const rest: V3[] = [[0, 0.37, -0.93], [0, 0.83, -0.55], [0, 1, 0], [0, 0.9, 0.42]], unit = (v: V3): number[] => { const l = Math.hypot(...v); return v.map((x) => x / l); }, mul = (A: number[], B: number[]): number[] => A.map((_, i) => { const r = Math.floor(i / 3) * 3, c = i % 3; return A[r] * B[c] + A[r + 1] * B[c + 3] + A[r + 2] * B[c + 6]; }), flip = (A: number[]): number[] => [A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]], out: Record<string, V3> = {};
  let up = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  dirs.forEach((t, i) => {
    const a = unit(rest[i]), b = unit(t), v = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], k = 1 / (1 + c), C = [c + k * v[0] * v[0], k * v[0] * v[1] - v[2], k * v[0] * v[2] + v[1], k * v[0] * v[1] + v[2], c + k * v[1] * v[1], k * v[1] * v[2] - v[0], k * v[0] * v[2] - v[1], k * v[1] * v[2] + v[0], c + k * v[2] * v[2]], R = mul(flip(up), C);
    out[`tail${i}`] = [Math.atan2(-R[5], R[8]), Math.asin(Math.max(-1, Math.min(1, R[2]))), Math.atan2(-R[1], R[0])]; up = C;
  });
  return out;
}
const STAND: Pose = { hips: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], lids: OPEN, mouth: OPEN, ...tail(0, 0, 0, 0), ...both('fl', 0), ...both('fl2', 0), ...both('bl', 0), ...both('bl2', 0), ...both('ear', 0) };
// сидит: зад на земле, спина столбиком, хвост вокруг лап
const SIT: Pose = { ...STAND, hips: [-0.62, 0, 0, 0, -0.105, 0], chest: [-0.16, 0, 0, 0, 0.0, 0.02], head: [0.74, 0, 0, 0, 0.02, 0.01], ...both('fl', 0.8), ...both('fl2', -0.02), ...both('bl', -0.62, 0.25), ...both('bl2', 1.24), ...lay([[0.55, -0.3, -0.75], [0.95, -0.12, 0.1], [0.75, -0.5, 0.75], [0.1, -0.6, 1]]) };
// калачик: спина дугой, морда к хвосту
const CURL: Pose = { ...STAND, hips: [0, -0.75, 0.12, -0.05, -0.13, 0.02], chest: [0.05, 1.15, 0, 0.0, -0.008, -0.03], head: [0.35, 1.25, 0.15, 0.03, -0.075, -0.045], lids: SHUT, ...both('fl', -1.2), ...both('fl2', 2.5), ...both('bl', -1.0), ...both('bl2', 2.3), ...lay([[0.45, -0.25, -0.85], [0.95, -0.3, -0.35], [1, -0.05, 0.35], [0.75, 0.02, 0.8]]) };
const breath = (k: number): Pose => ({ chest: [CURL.chest[0], CURL.chest[1], CURL.chest[2], 0, -0.008, -0.03, 1 + 0.05 * k] });
const CAT: Loops = {
  idle: loop(5, SIT, [0, {}], [0.18, { head: [0.7, 0.45, 0, 0, 0.02, 0.01]}], [0.32, { ...both('ear', 0.1, 0.3)}], [0.42, { ...both('ear', 0), lids: OPEN }], [0.52, { head: [0.76, -0.3, 0.1, 0, 0.02, 0.01]}], [0.64, { lids: SHUT }], [0.78, { lids: SHUT }], [0.86, { lids: OPEN, head: [0.74, 0, 0, 0, 0.02, 0.01] }]),
  sleep: loop(4.2, CURL, [0, breath(0)], [0.42, breath(1)], [0.7, { 'ear.L': [0, 0, 0] }], [0.74, { 'ear.L': [0.2, 0.4, 0] }], [0.78, { 'ear.L': [0, 0, 0] }]),
  // гладят: жмурится, подставляет голову то одной щекой, то другой и качается вместе с рукой
  pet: loop(2.8, SIT, [0, {}], [0.12, { head: [0.45, 0, 0.3, 0, 0.035, 0.02], lids: SHUT, ...both('ear', -0.25, 0.25) }], [0.3, { head: [0.5, 0.15, 0.42, 0, 0.04, 0.03], chest: [-0.24, 0, 0.07, 0, 0.005, 0.02] }], [0.48, { head: [0.45, -0.15, -0.38, 0, 0.035, 0.02], chest: [-0.2, 0, -0.06, 0, 0.003, 0.02] }], [0.66, { head: [0.5, 0.12, 0.4, 0, 0.04, 0.03], chest: [-0.24, 0, 0.06, 0, 0.005, 0.02] }], [0.84, { head: [0.55, 0, 0.1, 0, 0.03, 0.02], chest: [-0.16, 0, 0, 0, 0, 0.02] }]),
  // лижет лапу и трёт ею за ухом
  wash: loop(2.6, { ...SIT, 'fl.R': [-0.75, 0.1, 0.12], 'fl2.R': [-1.35, 0, 0], head: [1.0, -0.22, 0.1, 0, 0.01, 0.01], lids: SHUT }, [0, { mouth: SHUT }], [0.1, { head: [0.86, -0.22, 0.1, 0, 0.02, 0.01] }], [0.2, { head: [1.0, -0.22, 0.1, 0, 0.01, 0.01] }], [0.3, { head: [0.86, -0.22, 0.1, 0, 0.02, 0.01] }], [0.4, { head: [1.0, -0.22, 0.1, 0, 0.01, 0.01] }], [0.55, { mouth: OPEN, lids: SHUT, head: [0.95, -0.1, 0.35, 0, 0, 0], 'fl.R': [-1.35, 0.25, 0.1], 'fl2.R': [-1.5, 0, 0] }], [0.66, { head: [1.1, -0.1, 0.25, 0, 0, 0], 'fl.R': [-1.1, 0.25, 0.1] }], [0.77, { head: [0.95, -0.1, 0.35, 0, 0, 0], 'fl.R': [-1.35, 0.25, 0.1] }], [0.88, { head: [1.1, -0.1, 0.25, 0, 0, 0], 'fl.R': [-1.1, 0.25, 0.1] }]),
  // тянется: грудь к земле, зад вверх, зевок
  stretch: loop(4, STAND, [0, {}], [0.3, { hips: [0.36, 0, 0, 0, 0.03, -0.06], chest: [0.12, 0, 0, 0, -0.03, 0], head: [-0.75, 0, 0], ...both('fl', -1.65), ...both('fl2', 0.12), ...both('bl', -0.15), ...both('bl2', -0.12), ...tail(0.2, 0.35, 0.4, 0.4), lids: SHUT, mouth: OPEN }], [0.45, { mouth: [0.5, 0, 0], head: [-0.95, 0, 0], ...both('ear', -0.5, 0.2) }], [0.62, { mouth: OPEN, head: [-0.7, 0, 0], ...both('ear', 0) }], [0.85, { ...STAND, lids: SHUT }]),
  look: loop(3.4, STAND, [0, { tail0: [0.15, 0, 0], tail2: [0, 0.3, 0] }], [0.25, { head: [-0.15, 0.5, 0], tail2: [0, -0.3, 0], tail3: [0.2, -0.5, 0] }], [0.5, { head: [-0.2, 0, 0.12], tail2: [0, 0.3, 0], tail3: [0.2, 0.5, 0] }], [0.75, { head: [-0.1, -0.5, 0], tail2: [0, -0.3, 0], tail3: [0.2, -0.5, 0] }]),
  run: { time: 1, def: { loop: true, keys: Array.from({ length: 8 }, (_, i) => {
    const u = i / 8, S = (p: number): number => Math.sin((u + p) * TAU), C = (p: number): number => Math.max(0, Math.cos((u + p) * TAU)), leg = (n: string, p: number): Pose => ({ [n]: [0.42 * S(p), 0, 0], [n.replace('.', '2.')]: [(n[0] === 'f' ? -1 : 1) * 0.0 + 0.7 * C(p + 0.5) * (n[0] === 'f' ? 1 : 0.8), 0, 0] });
    return { at: u, ...(i ? {} : STAND), hips: [0, 0.05 * S(0), 0.03 * S(0), 0, 0.005 * Math.sin(u * 2 * TAU), 0], chest: [0, -0.09 * S(0), 0], head: [0.03 * Math.sin(u * 2 * TAU), 0.05 * S(0), 0], tail0: [0.25, 0, 0], tail1: [0.05, 0.12 * S(0), 0], tail2: [-0.15, 0.2 * S(-0.1), 0], tail3: [-0.4, 0.25 * S(-0.2), 0], ...leg('fl.L', 0), ...leg('fl.R', 0.5), ...leg('bl.L', 0.28), ...leg('bl.R', 0.78) } as ClipKey;
  }) } },
};
const PAWS = [['fl2', 0.068, 0.16], ['bl2', 0.072, -0.14]].flatMap(([b, x, z]) => [1, -1].map((k) => ({ bone: `${b}.${k > 0 ? 'L' : 'R'}`, at: [[(x as number) * k, 0, z as number], [(x as number) * k, 0, (z as number) + 0.045], [(x as number) * k, 0, (z as number) - 0.035]] as [number, number, number][] })));

// ───────────── Галка
const wings = (up: number, out: number, tip: number): Pose => ({ 'wing.L': [0, -up, out], 'wing.R': [0, up, -out], 'tip.L': [0, 0, tip], 'tip.R': [0, 0, -tip] });
const PERCH: Pose = { hips: [0, 0, 0], head: [0, 0, 0], lids: OPEN, mouth: [0, 0, 0], tail: [0, 0, 0], ...wings(0, 0, 0), ...both('leg', 0) };
const coin: Pose = { 'wing.R': [-1.0, -0.35, -0.12], 'tip.R': [-0.7, 0, 0.35] };
const MAGPIE: Loops = {
  idle: loop(4.4, { ...PERCH, ...coin }, [0, {}], [0.08, { head: [0, 0.6, 0.15] }], [0.28, { head: [0, 0.62, 0.18], tail: [0.25, 0, 0] }], [0.33, { head: [0.12, -0.35, -0.2], tail: [0, 0, 0] }], [0.5, { head: [0.16, -0.35, -0.24], hips: [0.04, 0, 0] }], [0.56, { head: [0.3, -0.1, 0.05] }], [0.7, { lids: OPEN, tail: [0.2, 0, 0] }], [0.74, { lids: SHUT }], [0.78, { lids: OPEN, tail: [0, 0, 0] }], [0.9, { head: [0, 0, 0] }]),
  // начищает монету о шарф и любуется
  work: loop(3.6, { ...PERCH, ...coin }, [0, { head: [0.42, -0.25, 0] }], ...[0.08, 0.24, 0.4].flatMap((t): [number, Pose][] => [[t, { 'wing.R': [-0.95, -0.7, 0.05], head: [0.46, -0.2, 0] }], [t + 0.08, { 'wing.R': [-1.15, -0.45, 0.02], head: [0.4, -0.25, 0] }]]), [0.62, { 'wing.R': [-1.75, -0.35, -0.15], head: [-0.12, -0.3, -0.2], hips: [-0.08, 0, 0] }], [0.7, { lids: [0, 0, 0, 0, 0, 0, 0.5] }], [0.84, { lids: OPEN, 'wing.R': [-1.75, -0.3, -0.25], tail: [0.35, 0, 0], head: [-0.12, -0.3, 0.15] }]),
  talk: loop(3, PERCH, [0, wings(0.2, 0.7, 0.4)], ...Array.from({ length: 6 }, (_, i): [number, Pose] => [0.06 + i * 0.1, { mouth: [i % 2 ? 0 : 0.42, 0, 0], head: [i % 2 ? 0.06 : -0.1, i % 4 < 2 ? 0.2 : -0.2, i % 3 ? 0.1 : -0.1], ...wings(0.25, i % 2 ? 0.85 : 1.25, i % 2 ? 0.4 : 0.6), hips: [0, 0, 0, 0, i % 2 ? 0 : 0.012, 0] }]), [0.72, { mouth: [0, 0, 0], ...wings(0.1, 0.5, 0.3), hips: [0.22, 0, 0], head: [0.1, 0, 0.2], tail: [0.35, 0, 0] }], [0.9, { hips: [0, 0, 0], tail: [0, 0, 0] }]),
  // скок
  run: { time: 1, def: { loop: true, keys: [{ at: 0, ...PERCH, hips: [0.1, 0, 0, 0, 0, 0, 0.94] }, { at: 0.25, hips: [0.2, 0, 0, 0, 0.09, 0], ...both('leg', 0.6), ...wings(0, 0.6, 0.3), tail: [0.3, 0, 0] }, { at: 0.55, hips: [0.02, 0, 0, 0, 0.08, 0], ...both('leg', -0.4), ...wings(0, 0.35, 0.2) }, { at: 0.75, hips: [0.12, 0, 0, 0, -0.01, 0, 0.92], ...both('leg', 0), ...wings(0, 0, 0), tail: [-0.1, 0, 0] }] as unknown as ClipKey[] } },
};
export const TIMES: Readonly<Record<string, Readonly<Record<string, number>>>> = { cat: Object.fromEntries(Object.entries(CAT).map(([k, v]) => [k, v.time])), galka: Object.fromEntries(Object.entries(MAGPIE).map(([k, v]) => [k, v.time])) };
export function beast(bones: readonly Bone[], cat: boolean): MobKind {
  const s = skeleton(bones), list = cat ? CAT : MAGPIE, k = mobKind(s, Object.fromEntries(Object.entries(list).map(([n, v]) => [n, v.def])), { stride: cat ? 0.42 : 0.5, breath: list.idle.time, ...(cat ? { paws: PAWS } : {}) }), size = s.count * STEP;
  for (const c of Object.values(k.clips)) for (let o = 0; o < c.data.length; o += size) for (const b of cat ? [s.index.lids, s.index.mouth] : [s.index.lids]) hide(c.data.subarray(o, o + size), b, cat ? 0.028 : 0.03);
  return k;
}
