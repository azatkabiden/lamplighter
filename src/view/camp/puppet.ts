// Townsfolk motions. The author sets where the hands and feet are and how the torso bends, and the joints are solved once at load: the wrist never breaks, the feet don't slide.
import { mobKind, type Bend, type Clip, type MobKind } from '../anim/clips.ts';
import { aim, basis, joint, toLocal } from '../anim/ik.ts';
import { euler, pose, skeleton, solve, STEP, world, type Skeleton } from '../anim/skeleton.ts';
import { copy, cross, dot, mad, norm, perp, point, put, smooth, sub, vec, type Vec } from '../anim/vec.ts';
import { ARM, REST } from '../hero/rig.ts';
import type { Bone } from '../render/model.ts';

type P3 = readonly [number, number, number];
/** Hand. at: where the middle of the fist is from the shoulder, in arm lengths: out, up, forward. y: where the thumb points, also the top of the item in the fist. elbow: where the elbow points. open: 0 fist, 1 open palm. */
export type Hold = { at: P3; y: P3; elbow?: P3; open?: number };
/** Foot: offset from rest position, m, and heel lift, rad. */
export type Step = readonly [number, number, number, number?];
/** Key. Whatever is missing is taken from the previous one. lids 0 open, 1 closed; mouth 0 closed, 1 open. The rest are bones: pitch forward, yaw left, roll, offset. */
export type Key = { at: number; R?: Hold; L?: Hold; FL?: Step; FR?: Step; lids?: number; mouth?: number; bend?: Readonly<Record<string, Bend>> };
export type Act = { keys: readonly Key[]; /** Seconds per cycle. */ time: number; /** One-shot, like a strike: keys −1…1, contact at zero, the end doesn't flow into the start. */ once?: boolean; /** Blend from the previous motion, s. */ fade?: number };

const POINTS = 60, GONE = 0.03;
/** Smooth curve through the keys with no overshoot: looped or at rest at the ends. */
function tracks(at: number[], rows: Float64Array[], u: number, out: Float64Array, once = false): void {
  const n = rows.length, end = (i: number): number => Math.max(0, Math.min(n - 1, i)), T = (i: number): number => (once ? at[end(i)] + i - end(i) : at[((i % n) + n) % n] + Math.floor(i / n)), Q = (i: number): Float64Array => rows[once ? end(i) : ((i % n) + n) % n];
  let k = 0;
  while (k < n - 1 && u >= at[k + 1]) k++;
  if (u < at[0]) k = -1;
  const h = T(k + 1) - T(k) || 1, x = (u - T(k)) / h, x2 = x * x, x3 = x2 * x, ha = T(k) - T(k - 1) || 1, hb = T(k + 2) - T(k + 1) || 1;
  const slope = (l: number, m: number, a: number, b: number): number => (l * m > 0 ? (3 * (a + b)) / ((2 * b + a) / l + (b + 2 * a) / m) : 0);
  for (let c = 0; c < out.length; c++) { const p = Q(k)[c], q = Q(k + 1)[c], d = (q - p) / h; out[c] = p * (2 * x3 - 3 * x2 + 1) + slope((p - Q(k - 1)[c]) / ha, d, ha, h) * (x3 - 2 * x2 + x) * h + q * (3 * x2 - 2 * x3) + slope(d, (Q(k + 2)[c] - q) / hb, h, hb) * (x3 - x2) * h; }
}

const mirrored = (v: ArrayLike<number>, s: number): Vec => vec(v[0] * s, v[1], v[2]);
/** Everything the solver knows about the body. */
function rigOf(s: Skeleton) {
  const at = (n: string): Vec => { const i = s.index[n]; return vec(s.rest[i * 3], s.rest[i * 3 + 1], s.rest[i * 3 + 2]); }, gap = (a: string, b: string): number => { const d = sub(vec(), at(a), at(b)); return Math.sqrt(dot(d, d)); };
  const arm = gap('fore.L', 'twist.L') / ARM.fore, sides = [1, -1].map((k) => {
    const n = k > 0 ? '.L' : '.R', i = (b: string): number => s.index[b + n], U = mirrored(REST.u, k), F = mirrored(REST.f, k), Y = mirrored(REST.Y, k), Z = mirrored(REST.Z, k), bend = norm(cross(vec(), U, F));
    const hip = at('thigh' + n), knee = at('shin' + n), ankle = at('foot' + n), th = norm(sub(vec(), knee, hip)), sh = norm(sub(vec(), ankle, knee)), kn = norm(cross(vec(), th, sh));
    return { k, arm: i('arm'), fore: i('fore'), twist: i('twist'), hand: i('hand'), fingers: [i('fingers'), i('tips'), i('thumb')], thigh: i('thigh'), shin: i('shin'), foot: i('foot'), shoulder: at('arm' + n), ankle, Y, F, Z,
      upperB: basis(U, bend), foreB: basis(F, bend), twistB: basis(F, Y), thighB: basis(th, kn), shinB: basis(sh, kn), la: gap('thigh.L', 'shin.L'), lb: gap('shin.L', 'foot.L') };
  });
  const hung = [1, -1].map((k) => s.index[k > 0 ? 'hangL' : 'hangR']);
  return { arm, hung, chest: s.index.chest, reach: (ARM.upper + ARM.fore + ARM.palm * 0.8) * arm, sides };
}
const HOLD: Hold = { at: [0.35, -0.8, 0.2], y: [0, 0.15, 1], elbow: [0.55, -0.35, -1], open: 0.55 };
const HAND = 10, FOOT = 4;
const X = vec(), Yv = vec(), Zv = vec(), P = vec(), W = vec(), E = vec(), S = vec(), f = vec(), u = vec(), n = vec(), pole = vec(), want = vec(), rot = new Float64Array(9);

export function bake(s: Skeleton, a: Act): Clip {
  const rig = rigOf(s), N = s.count, row = new Float64Array(N * 7 + 2 * HAND + 2 * FOOT), rows: Float64Array[] = [], at: number[] = [], base = N * 7, feet = base + 2 * HAND, lids = s.index.lids, mouth = s.index.mouth;
  for (let b = 0; b < N; b++) row[b * 7 + 6] = 1;
  if (mouth !== undefined) row[mouth * 7 + 6] = GONE;
  if (lids !== undefined) row[lids * 7 + 6] = GONE;
  const setHand = (i: number, h: Hold): void => { const o = base + i * HAND; row.set([...h.at, ...h.y, ...(h.elbow ?? HOLD.elbow!), h.open ?? HOLD.open!], o); };
  setHand(0, HOLD); setHand(1, HOLD);
  for (const k of a.keys) {
    for (const [name, v] of Object.entries(k.bend ?? {})) { const b = s.index[name]; if (b === undefined) throw new Error(`the motion has bone “${name}”, but the skeleton doesn't`); for (let c = 0; c < 7; c++) row[b * 7 + c] = v[c] ?? (c === 6 ? 1 : 0); }
    if (k.lids !== undefined) row[lids * 7 + 6] = Math.max(GONE, k.lids);
    if (k.mouth !== undefined && mouth !== undefined) row[mouth * 7 + 6] = Math.max(GONE, k.mouth);
    if (k.L) setHand(0, k.L); if (k.R) setHand(1, k.R);
    if (k.FL) row.set([...k.FL.slice(0, 3), k.FL[3] ?? 0] as number[], feet); if (k.FR) row.set([...k.FR.slice(0, 3), k.FR[3] ?? 0] as number[], feet + FOOT);
    rows.push(row.slice()); at.push(k.at);
  }
  const data = new Float32Array((POINTS + 1) * N * STEP), now = new Float64Array(row.length), p = pose(s), w = world(s);
  for (let i = 0; i <= POINTS; i++) {
    tracks(at, rows, a.once ? (2 * i) / POINTS - 1 : (i % POINTS) / POINTS, now, a.once);
    for (let b = 0; b < N; b++) { const o = b * STEP, q = b * 7; euler(p, o, now[q], now[q + 1], now[q + 2]); for (let c = 0; c < 4; c++) p[o + 4 + c] = now[q + 3 + c]; }
    for (const b of [lids, mouth]) if (b !== undefined) hide(p, b);
    solve(s, p, w);
    rig.sides.forEach((d, k) => { leg(s, d, p, w, now, feet + k * FOOT); reach(s, rig, d, p, w, now, base + k * HAND); if (rig.hung[k] !== undefined) plumb(s, rig.hung[k], d, p, w); });
    data.set(p, i * N * STEP);
  }
  return { data, loop: !a.once, from: a.once ? -1 : 0, fade: a.fade ?? (a.once ? 0.1 : 0.35) };
}
/** A squeezed eyelid and a closed mouth sink inside the head: no line shows outside. */
export const hide = (p: Float32Array, b: number, deep = 0.075): void => { const o = b * STEP; p[o + 6] -= deep * (1 - smooth(GONE, 0.2, p[o + 7])); };
type Side = ReturnType<typeof rigOf>['sides'][number];
/** Leg: the foot is planted, the knee points forward and slightly out. */
function leg(s: Skeleton, d: Side, p: Float32Array, w: Float32Array, v: Float64Array, o: number): void {
  point(S, w, d.thigh, ZERO); put(P, d.ankle[0] + v[o] * d.k, d.ankle[1] + v[o + 1], d.ankle[2] + v[o + 2]);
  put(pole, 0.22 * d.k, 0.05, 1); joint(E, S, P, d.la, d.lb, pole);
  norm(sub(u, E, S)); norm(sub(f, P, E)); cross(n, u, f); if (dot(n, n) < 1e-6) put(n, -1, 0, 0); norm(n);
  aim(rot, d.thighB, u, n); toLocal(p, d.thigh * STEP, rot, w, s.parent[d.thigh]); solve(s, p, w, d.thigh, d.shin + 1);
  aim(rot, d.shinB, f, n); toLocal(p, d.shin * STEP, rot, w, s.parent[d.shin]); solve(s, p, w, d.shin, d.foot + 1);
  const c = Math.cos(v[o + 3]), q = Math.sin(v[o + 3]); rot.set([1, 0, 0, 0, c, -q, 0, q, c]); toLocal(p, d.foot * STEP, rot, w, s.parent[d.foot]); solve(s, p, w, d.foot, d.foot + 1);
}
/** Arm: the fingers continue the forearm as far as the item allows, so the wrist barely bends. */
function reach(s: Skeleton, rig: ReturnType<typeof rigOf>, d: Side, p: Float32Array, w: Float32Array, v: Float64Array, o: number): void {
  const c = rig.chest * 12, dir = (out: Vec, i: number, k = 1): Vec => { const x = v[i] * d.k * k, y = v[i + 1] * k, z = v[i + 2] * k; return put(out, w[c] * x + w[c + 1] * y + w[c + 2] * z, w[c + 4] * x + w[c + 5] * y + w[c + 6] * z, w[c + 8] * x + w[c + 9] * y + w[c + 10] * z); };
  point(S, w, d.arm, ZERO); dir(P, o, rig.reach); mad(P, P, S, 1); norm(dir(Yv, o + 3)); dir(pole, o + 6);
  norm(sub(f, P, S));
  copy(want, Yv);
  // item axis across the forearm with a 30° margin: past that the item gives way, not the wrist
  for (let i = 0; i < 9; i++) {
    const tip = Math.max(-0.5, Math.min(0.5, dot(want, f))); perp(Yv, want, f); mad(Yv, put(X, 0, 0, 0), Yv, Math.sqrt(1 - tip * tip)); mad(Yv, Yv, f, tip); norm(Yv);
    perp(X, f, Yv); cross(Zv, X, Yv); if (d.k < 0) put(Zv, -Zv[0], -Zv[1], -Zv[2]);
    mad(W, P, X, -ARM.palm * rig.arm); mad(W, W, Zv, -ARM.back * rig.arm);
    joint(E, S, W, ARM.upper * rig.arm, ARM.fore * rig.arm, pole); norm(sub(f, W, E));
  }
  norm(sub(u, E, S)); cross(n, u, f); if (dot(n, n) < 1e-6) copy(n, d.upperB[1]); norm(n);
  aim(rot, d.upperB, u, n); toLocal(p, d.arm * STEP, rot, w, s.parent[d.arm]); solve(s, p, w, d.arm, d.fore + 1);
  aim(rot, d.foreB, f, n); toLocal(p, d.fore * STEP, rot, w, s.parent[d.fore]); solve(s, p, w, d.fore, d.twist + 1);
  aim(rot, d.twistB, f, Yv); toLocal(p, d.twist * STEP, rot, w, s.parent[d.twist]); solve(s, p, w, d.twist, d.hand + 1);
  turnTo(d, rot);
  toLocal(p, d.hand * STEP, rot, w, s.parent[d.hand]);
  const open = v[o + 9], turn = [-0.95 * open, -1.05 * open, 0.55 * open];
  d.fingers.forEach((b, i) => { const a = turn[i] * d.k, q = Math.sin(a / 2) * -1, t = b * STEP; p[t] = d.Y[0] * q; p[t + 1] = d.Y[1] * q; p[t + 2] = d.Y[2] * q; p[t + 3] = Math.cos(a / 2); });
}
const ZERO = [0, 0, 0] as const;
/** An item on a bail hangs straight down however the fist turns. */
function plumb(s: Skeleton, b: number, d: Side, p: Float32Array, w: Float32Array): void {
  solve(s, p, w, d.hand, d.hand + 1);
  put(X, 0, -1, 0); Yv[1] = 0; norm(Yv); cross(Zv, X, Yv); if (d.k < 0) put(Zv, -Zv[0], -Zv[1], -Zv[2]);
  turnTo(d, rot); toLocal(p, b * STEP, rot, w, s.parent[b]);
}
/** Rest wrist rotation in X, Yv, Zv axes. */
function turnTo(d: Side, out: Float64Array): void {
  const A = [mirrored(REST.X, d.k), d.Y, d.Z], B = [X, Yv, Zv];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) out[i * 3 + j] = B[0][i] * A[0][j] + B[1][i] * A[1][j] + B[2][i] * A[2][j];
}
/** A whole townsperson. idle and run (walk) are required. */
export function puppet(bones: readonly Bone[], acts: Readonly<Record<string, Act>>, stride: number): MobKind {
  const s = skeleton(bones), stub = mobKind(s, { idle: { loop: true, keys: [{ at: 0 }] }, run: { loop: true, keys: [{ at: 0 }] } }, { stride, breath: acts.idle.time });
  return { ...stub, clips: Object.fromEntries(Object.entries(acts).map(([k, a]) => [k, bake(s, a)])) };
}
