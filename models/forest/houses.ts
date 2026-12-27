// Forest specials: man-sized mushrooms, Zahar's cart, Galka's wagon, spore web, watch fire, Forester's Lodge.
import { at, box, cut, define, ell, fell, limb, M, prism, rng, stone, sub, tm, torus, tube, U, V, type Frame, type Part, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { batten, beam, board, Bunch, GOLD, hangLamp, iron, lathe, linear, ribbon, SLATE, WOOD } from '../common/lib.ts';
import { rubble } from '../common/stones.ts';
import { barrelAt, crateAt, logPart, sackAt, wheelAt } from './timber.ts';

const Q = Math.PI / 2;
/** F2 mushroom: in the cold the cap glows teal, in the warm it is red. s: size, 1 is 0.6 m. */
function mushroomAt(k: number, x: number, z: number, s: number, tilt: readonly [number, number], far: boolean, only?: 'cap' | 'stem', big = false): Part[] {
  const R = rng(k + 2), X = M.euler([x, 0, z], [tilt[0], R.r(0, 6), tilt[1]], s), t = big ? 2.2 : 1, p: Part[] = [], put = (n: Part['n'], o: Part): number => p.push({ loose: true, n: tm(n!, X), X, ...o });
  if (only !== 'cap') put(U(0.02, limb([0, -0.06, 0], [0.012, 0.36, 0], 0.095, 0.06, 7, 0.016), far ? [] : at(fell(0.085, 0.024, 0.085, 12, 0.012, 4), [0.008, 0.255, 0])), { name: 'small leg', mat: 'horn', col: '#ddd3bd', h: (far ? 0.024 : 0.014) * s, tris: (far ? 50 : 130) * t, wear: 0.016 * s });
  if (only === 'stem') return p;
  put(sub(0.012, at(cut(0.016, fell(0.29, 0.23, 0.29, 24, 0.022, k + 5, 0.35), [[0, -1, 0, 0.015]]), [0.012, 0.36, 0]), at(ell(0.23, 0.09, 0.23), [0.012, 0.335, 0])), { name: 'cap', mat: 'mush', col: '#ffffff', h: (far ? 0.024 : 0.0155) * s, tris: (far ? 90 : 230) * t, wear: 0.024 * s });
  if (far) return p;
  if (s > 0.9) { const g = new Bunch(); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; g.add(ribbon([[0.012 + Math.cos(a) * 0.06, 0.345, Math.sin(a) * 0.06], [0.012 + Math.cos(a) * 0.24, 0.352, Math.sin(a) * 0.24]].map((v) => M.pt(X, v as V3) as unknown as V3), 0.024 * s, [Math.sin(a), 0, -Math.cos(a)], { prof: () => 1 }), linear('#b9ab8c')); } p.push(g.part({ name: 'platelets', mat: 'horn', group: 'solid', sway: undefined })); }
  const spots = new Bunch();
  for (const [a, e, r] of [[0.3, 1.35, 0.05], [1.2, 0.75, 0.056], [2.5, 0.85, 0.045], [3.7, 0.7, 0.06], [4.8, 0.95, 0.048], [5.7, 0.6, 0.042], [2, 0.35, 0.034], [0.5, 0.35, 0.036], [4.3, 0.32, 0.032]]) { const n: V3 = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], F = M.mul(X, M.frame([0.012 + n[0] * 0.262, 0.36 + n[1] * 0.207, n[2] * 0.262], [n[0] / 0.29, n[1] / 0.23, n[2] / 0.29])); spots.add(lathe([[r, -0.012, 0.8, 0.2], [r * 0.92, 0.014, 1, 0.5], [0.001, 0.02, 1, 0]], 8, F), linear('#ffffff')); }
  p.push(spots.part({ name: 'flecks', glow: 'spot', group: 'solid', sway: undefined }));
  return p;
}
export const mush = (k: number): Defined => define({ kind: 'prop', size: [[0.62, 0.62, 0.62], [1.05, 0.65, 0.95]][k] as V3, slack: 0.25, tris: 2400, lods: 2, options: { ground: 0 }, parts: (lod) => (k ? [...mushroomAt(1, 0, 0, 1.05, [0.04, 0.1], !!lod), ...mushroomAt(1, 0.31, 0.17, 0.66, [0.1, -0.22], !!lod), ...mushroomAt(1, -0.17, 0.3, 0.5, [0.24, 0.12], !!lod)] : mushroomAt(0, 0, 0, 1, [0.05, 0.08], !!lod)) });
/** Man-sized mushroom. The trampoline cap is separate: the view springs it. */
/** Mushroom Hollow mushroom: taller light stem, bell cap with large spots. Reads as a mushroom from above at once. Its own color, not from the world light. */
const GLOWCAP = [{ top: '#f0409c', rim: '#9a2cc0', spot: '#ffe0f0' }, { top: '#22c4cc', rim: '#2468c8', spot: '#dcfff4' }];
export function glowcapAt(k: number, x: number, z: number, s: number, tilt: readonly [number, number], turn: number, far: boolean): Part[] {
  const F = M.euler([x, -0.03, z], [tilt[0], turn, tilt[1]], s), c = GLOWCAP[k], n = far ? 9 : 16, stem = new Bunch(), cap = new Bunch(), spots = new Bunch(), hi = linear(c.top), lo = linear(c.rim);
  stem.add(lathe([[0.1, 0, 0.5], [0.07, 0.12, 0.7], [0.052, 0.34, 0.9], [0.055, 0.56, 0.8]], far ? 6 : 9, F), linear('#8f7fa6'), linear('#efe2d0'));
  if (!far) stem.add(lathe([[0.056, 0.4, 0.8], [0.125, 0.345, 1, 0.6], [0.055, 0.42, 1]], 10, F), linear('#efe2d0'));
  const P: readonly (readonly [number, number])[] = [[0.255, 0.46], [0.285, 0.475], [0.262, 0.56], [0.2, 0.655], [0.11, 0.72], [0.001, 0.742]];
  const dome = lathe(P.map(([r, y], i) => [r, y, i ? 1 : 0.7, i === 1 ? 0.8 : 0.3]), n, F);
  for (let i = 0; i < dome.ao.length; i++) cap.col.push(V.mix(lo, hi, Math.min(1, Math.max(0, (dome.pos[i * 3 + 1] / s - 0.45) / 0.14))));
  cap.meshes.push(dome);
  // tender underside: that glows, not the whole cap
  const gills = lathe([[0.05, 0.53, 0.8], [0.25, 0.462, 0.9]], n, F);
  if (!far) for (const [a, t, r] of [[0.2, 0.12, 0.062], [1.35, 0.5, 0.058], [2.5, 0.42, 0.066], [3.7, 0.55, 0.052], [4.75, 0.4, 0.06], [5.7, 0.62, 0.046], [0.75, 0.78, 0.034], [3.1, 0.8, 0.034]]) {
    const q = 0.05 + t * 0.22, e = 0.35 + t * 0.85, y = 0.752 - 0.055 * t - 0.17 * t * t; spots.add(lathe([[r, -0.014, 1, 0.2], [r * 0.9, 0.012, 1, 0.5], [0.001, 0.02, 1, 0]], 8, M.mul(F, M.frame([Math.cos(a) * q, y - 0.012, Math.sin(a) * q], [Math.cos(a) * Math.sin(e), Math.cos(e), Math.sin(a) * Math.sin(e)]))), linear(c.spot));
  }
  const o: Part = { group: 'solid', sway: undefined, loose: true };
  return [stem.part({ name: 'small leg', mat: 'horn', ...o }), cap.part({ name: 'cap', mat: 'horn', ...o }), { name: 'underside', mesh: gills, mat: 'horn', col: c.spot, loose: true }, ...(far ? [] : [spots.part({ name: 'blotches', mat: 'horn', ...o })])];
}
/** Family 1-2: k 0 crimson, 1 azure. */
export const glowcap = (k: number): Defined => define({ kind: 'prop', size: [0.95, 0.76, 0.85], slack: 0.3, tris: 1500, lods: 2, options: { ground: 0 }, parts: (lod) => [...glowcapAt(k, -0.1, -0.08, 1, [0.1, 0.08], 0, !!lod), ...glowcapAt(k, 0.28, 0.12, 0.66, [0.16, -0.26], 1.4, !!lod), ...glowcapAt(k, -0.24, 0.27, 0.5, [0.3, 0.2], 3, !!lod)] });
export const giant = (part: 'cap' | 'stem'): Defined => define({ kind: 'prop', size: part === 'cap' ? [2.35, 1.15, 2.35] : [2, 1.75, 1.6], slack: 0.6, tris: 2600, options: { ground: 0, ao: 1.4 }, parts: () => (part === 'cap' ? mushroomAt(3, 0, 0, 4, [0, 0.04], false, 'cap', true) : [...mushroomAt(3, 0, 0, 4, [0, 0.04], false, 'stem', true), ...mushroomAt(4, 0.75, 0.5, 1.15, [0.12, -0.16], false), ...mushroomAt(5, -0.62, 0.62, 0.8, [0.16, 0.14], false)].map((q) => ({ ...q }))) });
/** Wagon bed: floor, sides, rails. Length along X. */
function body(X: Frame, L: number, W: number, H: number, seed: number, cols: readonly string[]): Part[] {
  const R = rng(seed), p: Part[] = [], A = (x: number, y: number, z: number, r: V3 = [0, 0, 0]): Frame => M.mul(X, M.euler([x, y, z], r));
  for (let i = 0; i < 5; i++) p.push(board(L, 0.03, W / 5 - 0.008, A(0, 0, -W + (i + 0.5) * ((2 * W) / 5)), { name: 'riverbed', col: R.pick(cols), R, skew: 0.01, b: 0.014 }));
  for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) p.push(board(L + R.r(-0.04, 0.05), H / 3 - 0.008, 0.028, A(0, 0.03 + (i + 0.5) * ((2 * H) / 3), s * (W + 0.02 + i * 0.03), [s * 0.1, 0, 0]), { name: 'hem', col: R.pick(cols), R, skew: 0.012, b: 0.014 })); for (const x of [-0.8, 0, 0.8]) p.push(board(0.045, H + 0.06, 0.035, A(x * L, H * 0.95, s * (W + 0.1), [s * 0.1, 0, 0]), { name: 'rack', col: WOOD.old, b: 0.012 })); for (let i = 0; i < 3; i++) p.push(board(0.028, H / 3 - 0.008, W, A(s * L, 0.03 + (i + 0.5) * ((2 * H) / 3), 0), { name: 'end face', col: R.pick(cols), R, skew: 0.01, b: 0.012 })); }
  return p;
}
/** Zahar's cart: tipped on its side, the load spilled. Lies along X, 4×2 m. body: the cart alone with its axis in the middle of the floor, the view puts it on wheels; load: what stays lying. */
const cartOf = (only?: 'body' | 'load'): Defined => define({ kind: 'prop', size: only === 'body' ? [4.1, 1.2, 1.9] : only === 'load' ? [3.1, 0.65, 0.85] : [4.3, 1.75, 2.6], slack: 0.8, tris: 8000, options: only === 'body' ? { ao: 1.3 } : { ground: 0, ao: 1.3 }, parts() {
  const lying = only !== 'body', R = rng(61), X = lying ? M.euler([0, 0.78, -0.2], [1.2, 0.06, 0.05]) : M.euler([0, 0, 0]), p = only === 'load' ? [] : body(X, 1.35, 0.62, 0.24, 5, [WOOD.mid, WOOD.light, WOOD.plain]), A = (x: number, y: number, z: number, r: V3 = [0, 0, 0]): Frame => M.mul(X, M.euler([x, y, z], r));
  if (only !== 'load') {
    for (const x of [-0.8, 0.85]) { p.push(board(0.05, 0.05, 0.86, A(x, -0.12, 0), { name: 'axle', col: WOOD.old, b: 0.014 })); for (const s of [-1, 1]) if (x > 0 || s < 0 || !lying) p.push(...wheelAt(A(x, -0.12, s * 0.86, [Q, 0, 0]), 0.5)); }
    for (const s of [-1, 1]) p.push(batten(M.pt(X, [1.3, -0.05, s * 0.4]) as unknown as V3, lying ? [2.25, 0.12, 0.2 + s * 0.45] : [2.25, -0.4, s * 0.5], 0.045, 0.045, { name: 'cart shaft', col: WOOD.mid, b: 0.014 }));
  }
  if (only === 'body') return p.map((q) => ({ ...q, loose: true }));
  p.push(...crateAt(M.euler([-1.45, 0, 0.75], [0, 0.4, 0]), 0.24, R), ...sackAt(-0.6, 0, 0.95, 0.95, 2, 0.5), ...sackAt(0.15, 0, 0.85, 0.85, 5, -0.2));
  // smith's tools: anvil and tongs
  p.push(iron(U(0.02, at(box(0.2, 0.05, 0.1, 0.02), [0, 0.28, 0]), at(box(0.09, 0.12, 0.07, 0.03), [0, 0.15, 0]), at(box(0.15, 0.04, 0.1, 0.02), [0, 0.03, 0]), limb([0.18, 0.28, 0], [0.4, 0.3, 0], 0.055, 0.03, 8, 0.01)), M.euler([0.95, 0, 0.9], [0, -0.4, 0.05]), { name: 'anvil', tris: 380, h: 0.02, wear: 0.02, loose: true }));
  return [...p, ...rubble(3, 5, [-1.7, 1.7], [0.9, 1.2])];
} });
export const cart = cartOf(), cartBody = cartOf('body'), cartLoad = cartOf('load');
/** Galka's wagon: a covered cart with a colorful top, a button sign, a lantern. Along X 5×3 m including the web. */
export const wagon = define({ kind: 'house', size: [4.9, 2.95, 2.7], slack: 0.8, tris: 15000, options: { ground: 0, ao: 1.4 }, parts() {
  const X = M.euler([0, 0.85, 0], [0.05, 0, 0.03]), p = body(X, 1.75, 0.92, 0.3, 9, ['#3f6f78', '#34596a', '#4a7f80']), A = (x: number, y: number, z: number, r: V3 = [0, 0, 0]): Frame => M.mul(X, M.euler([x, y, z], r));
  for (const x of [-1.2, 1.2]) { p.push(board(0.06, 0.06, 1.12, A(x, -0.2, 0), { name: 'axle', col: WOOD.old, b: 0.014 })); for (const s of [-1, 1]) p.push(...wheelAt(M.mul(M.euler([x, 0.6, s * 1.14]), M.euler([0, 0, 0], [Q, 0, s * 0.06])), 0.6)); }
  // top: a striped sail on hoops
  const n = 9, hoop = (a: number): [number, number] => [Math.cos(a) * 1.02, 0.55 + Math.sin(a) * 1.22];
  for (let c = 0; c < 6; c++) for (let i = 0; i < n; i++) { const [z0, y0] = hoop((i / n) * Math.PI), [z1, y1] = hoop(((i + 1) / n) * Math.PI), x = -1.5 + c * 0.6, m = V.mix([x, y0, z0], [x, y1, z1], 0.5), l = Math.hypot(z1 - z0, y1 - y0) / 2; p.push(board(0.302, l + 0.012, 0.022, A(m[0], m[1], m[2], [Math.atan2(z1 - z0, y1 - y0), 0, 0]), { name: 'top', mat: 'cloth', col: c % 2 ? '#e2cfa0' : '#b8483a', tuck: true, b: 0.012 })); }
  for (const x of [-1.8, 0, 1.8]) p.push({ name: 'arc', n: tm(tube(Array.from({ length: 11 }, (_, i): V3 => { const [z, y] = hoop((i / 10) * Math.PI); return [x, (y - 0.55) * 1.02 + 0.55, z * 1.03]; }), 0.042 as never, 0.01), X), mat: 'wood', col: WOOD.mid, h: 0.022, tris: 420, wear: 0.02, loose: true });
  p.push({ name: 'dimness', mesh: lathe([[0.98, 0], [0.001, 0.01]], 14, A(1.62, 0.62, 0, [0, 0, -Q])), mat: 'plain', col: '#1b1420', loose: true, noAO: true });
  p.push(...crateAt(A(1.15, 0.03, -0.35), 0.22, rng(3)), ...barrelAt(M.euler([-1.95, 0, 0.95])), ...sackAt(-1.4, 0, 1.45, 0.85, 2));
  p.push(...hangLamp(A(1.86, 1.55, 0.35), true, 1).map((q) => ({ ...q, loose: true })));
  p.push({ name: 'signboard', mesh: lathe([[0.3, -0.03, 0.6, 0.6], [0.32, 0.02, 1, 0.8], [0.25, 0.03, 0.8, 0.3], [0.001, 0.02, 1]], 14, A(-0.4, 0.42, 1.12, [Q, 0, 0])), mat: 'metal', col: GOLD, loose: true });
  for (const [x, y] of [[-0.09, 0.09], [0.09, 0.09], [-0.09, -0.09], [0.09, -0.09]]) p.push({ name: 'small hole', mesh: lathe([[0.04, 0], [0.001, 0.004]], 8, A(-0.4 + x, 0.42 + y, 1.15, [Q, 0, 0])), mat: 'plain', col: '#2a1c22', loose: true });
  for (let i = 0; i < 3; i++) p.push(board(0.3, 0.03, 0.12, M.euler([2.05 + i * 0.12, 0.62 - i * 0.24, 0]), { name: 'step', col: WOOD.light, b: 0.012 }));
  return p;
} });
/** Spore web: a sheet of threads on two branches, spores glow on the threads. */
export const web = define({ kind: 'prop', size: [2.5, 2.25, 0.8], slack: 0.8, tris: 2200, options: { ground: 0 }, parts() {
  const p: Part[] = [], b = new Bunch(), C = linear('#e9e6ff'), c: V3 = [0, 1.15, 0], N = 11, P: V3[] = Array.from({ length: N }, (_, i) => { const a = (i / N) * 6.283 + 0.2; return [Math.cos(a) * 1.1, 1.15 + Math.sin(a) * 0.98, Math.sin(a * 2) * 0.12]; });
  for (const s of [-1, 1]) p.push({ name: 'knar', n: tube([[s * 1.05, -0.15, 0.1], [s * 1.2, 1, -0.05], [s * 0.95, 1.9, 0.05], [s * 0.45, 2.25, 0]], [0.1, 0.085, 0.065, 0.045], 0.02), mat: 'wood', col: '#4c3638', h: 0.024, tris: 260, wear: 0.03, loose: true });
  P.forEach((e, i) => { b.add(ribbon([c, V.mix(c, e, 0.5) as unknown as V3, e], 0.013, [0, 0, 1], { prof: () => 1 }), C); for (const k of [0.25, 0.42, 0.6, 0.78, 0.95]) { const f = P[(i + 1) % N], q = V.mix(c, e, k) as unknown as V3, w = V.mix(c, f, k) as unknown as V3, m = V.add(V.mix(q, w, 0.5), [0, -0.05 * k, 0]) as unknown as V3; b.add(ribbon([q, m, w], 0.01, [0, 0, 1], { prof: () => 1 }), C); } });
  p.push(b.part({ name: 'threads', mat: 'plain', group: 'leaf', shine: 0.12, sway: (_x, y) => 0.012 * y }));
  const g = new Bunch(), R = rng(4);
  for (let i = 0; i < 14; i++) { const e = P[i % N], q = V.mix(c, e, R.r(0.2, 0.95)), r = R.r(0.022, 0.05); g.add(lathe([[0.001, -r], [r, 0], [0.001, r]], 6, M.euler(q)), linear('#ffffff')); }
  p.push(g.part({ name: 'spores', glow: 'spot', group: 'solid', sway: undefined }));
  return p;
} });
/** Watch fire: a stone plinth with an iron bowl. Flame is separate, at height 1.3 m. */
export const watchfire = define({ kind: 'prop', size: [1.3, 1.5, 1.3], slack: 0.4, tris: 3600, options: { ground: 0, ao: 1.2 }, points: { fire: [0, 1.25, 0] }, parts() {
  const R = rng(67), p: Part[] = [stone(0.55, 0.12, 0.55, M.euler([0, 0.05, 0]), R, { colors: SLATE, k: 0.04 })];
  let y = 0.16;
  for (let i = 0; i < 3; i++) { const q = i % 2 ? Q : 0; for (const s of [-1, 1]) p.push(stone(0.36 - i * 0.02, 0.13, 0.17, M.mul(M.euler([0, y + 0.13, 0], [0, q, 0]), M.euler([0, 0, s * (0.18 - i * 0.01)], [0, s < 0 ? Math.PI : 0, 0])), R, { colors: SLATE, tris: 130 })); y += 0.262; }
  p.push(iron(sub(0.012, at(prism(0.26, 0.26, 0.5, 10, 0.02), [0, y - 0.01, 0]), at(prism(0.3, 0.2, 0.46, 10, 0.02), [0, y + 0.06, 0])), M.id(), { name: 'bowl', h: 0.024, tris: 420, wear: 0.025, loose: true }));
  for (let i = 0; i < 5; i++) { const a = i * 1.256; p.push(iron(U(0.004, at(box(0.03, 0.17, 0.02, 0.01), [0, 0, 0]), at(box(0.026, 0.05, 0.02, 0.01), [0, 0.18, 0.02], [0.5, 0, 0])), M.mul(M.euler([Math.sin(a) * 0.44, y + 0.17, Math.cos(a) * 0.44], [0, a, 0]), M.euler([0, 0, 0], [0.62, 0, 0])), { name: 'prong', tris: 70, h: 0.015, loose: true })); }
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; p.push(batten([Math.cos(a) * 0.36, y + 0.22, Math.sin(a) * 0.36], [-Math.cos(a) * 0.12, y + 0.34 + (i % 2) * 0.05, -Math.sin(a) * 0.12], 0.045, 0.045, { name: 'log', col: i % 2 ? '#3a2a24' : WOOD.old, b: 0.012 })); }
  return [...p, ...rubble(9, 5, [-0.6, 0.6], [0.55, 0.7])];
} });
/** Forester's Lodge: a log house on stones, shingle roof, chimney, porch. Door toward +Z, 5×4 m. */
export const hut = define({ kind: 'house', size: [5.6, 4.6, 5.2], slack: 0.9, tris: 26000, options: { ground: 0, ao: 1.7 }, points: { door: [0, 0.3, 2.2] }, parts() {
  const R = rng(73), p: Part[] = [], HX = 2.15, HZ = 1.6, r = 0.15, rows = 8, y0 = 0.42, bark: V3 = [0.2, 0.105, 0.058], end: V3 = [0.5, 0.3, 0.13];
  const round = (a: V3, b: V3): Part => { const v = V.sub(b, a), l = V.len(v), F = M.frame(a, v, [0, 1, 0]), k = R.r(0.85, 1.12); return { name: 'log frame', mesh: lathe([[0.001, 0, 0.9], [r * 0.94, 0, 1, 0.7], [r, 0.03, 0.8, 0.4], [r * 0.97, l * 0.5, 0.8, 0.3], [r, l - 0.03, 0.8, 0.4], [r * 0.94, l, 1, 0.7], [0.001, l, 0.9]], 9, F), mat: 'wood', col: (x, _y, z) => (Math.abs(x) > HX + 0.24 || Math.abs(z) > HZ + 0.24 ? end : (V.mul(bark, k) as unknown as V3)), loose: true }; };
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) p.push(stone(0.27, 0.2, 0.2, M.euler([-2.2 + i * 0.55, 0.16, s * HZ]), R, { colors: SLATE, tris: 100, loose: true }));
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) p.push(stone(0.2, 0.2, 0.32, M.euler([s * HX, 0.16, -1.3 + i * 0.65]), R, { colors: SLATE, tris: 100, loose: true }));
  for (let i = 0; i < rows; i++) {
    const y = y0 + i * 0.265, y2 = y + 0.13, open = y > 0.35 && y < 2.05;
    p.push(round([-HX - 0.3, y, -HZ], [HX + 0.3, y, -HZ]));
    if (open) p.push(round([-HX - 0.3, y, HZ], [-0.5, y, HZ]), ...(y > 1.0 && y < 1.75 ? [round([0.5, y, HZ], [0.78, y, HZ]), round([1.62, y, HZ], [HX + 0.3, y, HZ])] : [round([0.5, y, HZ], [HX + 0.3, y, HZ])])); else p.push(round([-HX - 0.3, y, HZ], [HX + 0.3, y, HZ]));
    for (const s of [-1, 1]) p.push(round([s * HX, y2, -HZ - 0.3], [s * HX, y2, HZ + 0.3]));
  }
  const top = y0 + rows * 0.265 - 0.05, H = 1.55, over = 0.42;
  p.push({ name: 'innards', n: at(box(HX - 0.02, (top - 0.2) / 2, HZ - 0.02, 0.02), [0, 0.2 + (top - 0.2) / 2, 0]), mat: 'plain', col: '#1c1418', h: 0.09, tris: 40, loose: true });
  // plank gables and a roof of six shingle rows
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const z = -1.44 + i * 0.36, h = H * (1 - Math.abs(z) / (HZ + 0.1)); p.push(board(0.03, Math.max(0.08, h / 2), 0.17, M.euler([s * (HX - 0.02), top + h / 2, z]), { name: 'pincer', col: R.pick([WOOD.mid, WOOD.light, WOOD.plain]), R, skew: 0.012, b: 0.014 })); }
  const slope = Math.atan2(H, HZ + 0.1), len = Math.hypot(H, HZ + 0.1) + over;
  for (const s of [-1, 1]) {
    p.push(board(HX + 0.4, len / 2, 0.03, M.mul(M.euler([0, top + H + 0.05, 0], [0, s > 0 ? 0 : Math.PI, 0]), M.mul(M.euler([0, 0, 0], [Q + slope - Math.PI / 2 - (Q - 0) + Math.PI / 2, 0, 0]), M.euler([0, -len / 2, -0.06]))), { name: 'pitch', col: '#3c2320' }));
    for (let l = 0; l < 7; l++) for (let i = 0; i < 13; i++) { const d = len - (l + 0.5) * (len / 7), w = (HX + 0.42) / 13; p.push(board(w - 0.008, (len / 7) * 0.68, 0.022, M.mul(M.euler([0, top + H + 0.06, 0], [0, s > 0 ? 0 : Math.PI, 0]), M.mul(M.euler([0, 0, 0], [slope - Q + 0, 0, 0]), M.euler([-HX - 0.42 + (2 * i + 1 + (l % 2) * 0.5) * w, -d, 0.02], [-0.07, 0, R.r(-0.03, 0.03)]))), { name: 'shingles', col: R.pick(['#5f7a4a', '#6b5a44', '#7a6248', '#56704a', '#805c42']), R, skew: 0.012, b: 0.014, back: false })); }
  }
  p.push({ ...logPart(HX + 0.45, 0.11, 0.11, { hollow: false, tris: 380, h: 0.026, y: top + H + 0.1 }), name: 'ridge', loose: true });
  // chimney
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) p.push(stone(0.3, 0.13, 0.15, M.mul(M.euler([-1.2, top + 0.75 + i * 0.262, -0.55], [0, i % 2 ? Q : 0, 0]), M.euler([0, 0, s * 0.15], [0, s < 0 ? Math.PI : 0, 0])), R, { colors: SLATE, tris: 90, loose: true }));
  p.push(stone(0.38, 0.06, 0.38, M.euler([-1.2, top + 2.27, -0.55]), R, { colors: SLATE, tris: 110, loose: true }));
  // door, window, porch
  for (let i = 0; i < 4; i++) p.push(board(0.112, 0.78, 0.035, M.euler([-0.345 + i * 0.23, 1.17, HZ + 0.03]), { name: 'door', col: R.pick(['#7a4b2c', '#8a5a36']), R, skew: 0.008 }));
  for (const y of [0.75, 1.6]) p.push(board(0.42, 0.045, 0.018, M.euler([0, y, HZ + 0.08]), { name: 'loop', mat: 'metal', col: '#4a4650' }));
  for (const s of [-1, 1]) p.push(board(0.07, 0.88, 0.1, M.euler([s * 0.53, 1.2, HZ + 0.06]), { name: 'jamb', col: WOOD.light }));
  p.push(board(0.66, 0.08, 0.12, M.euler([0, 2.1, HZ + 0.07]), { name: 'jamb', col: WOOD.light }), { ...iron(torus(0.06, 0.012, 0.012, 0), M.euler([0.28, 1.15, HZ + 0.08], [Q, 0, 0]), { name: 'grip', col: GOLD, tris: 80 }), loose: true });
  p.push(board(0.4, 0.34, 0.02, M.euler([1.2, 1.38, HZ + 0.02]), { name: 'window', glow: 'window', col: '#ffffff', noAO: true }));
  for (const [x, y, a, b] of [[1.2, 1.74, 0.5, 0.05], [1.2, 1.02, 0.5, 0.06], [0.77, 1.38, 0.05, 0.38], [1.63, 1.38, 0.05, 0.38], [1.2, 1.38, 0.022, 0.36], [1.2, 1.38, 0.42, 0.022]]) p.push(board(a, b, 0.06, M.euler([x, y, HZ + 0.07]), { name: 'mirror frame', col: WOOD.light }));
  for (let i = 0; i < 5; i++) p.push(board(1, 0.035, 0.12, M.euler([0, 0.3, HZ + 0.32 + i * 0.245]), { name: 'porch', col: R.pick([WOOD.mid, WOOD.light]), R, skew: 0.01 }));
  p.push(board(0.7, 0.05, 0.17, M.euler([0, 0.12, HZ + 1.62]), { name: 'step', col: WOOD.mid }));
  for (const s of [-1, 1]) p.push(beam([s * 0.9, -0.05, HZ + 1.28], [s * 0.9, 2.2, HZ + 1.28], 0.06, 0.06, R, { loose: true }), batten([s * 0.9, 2.45, HZ - 0.05], [s * 0.9, 2.12, HZ + 1.45], 0.045, 0.05, { z: [1, 0, 0] }));
  for (let i = 0; i < 6; i++) p.push(board(1.12, 0.02, 0.15, M.mul(M.euler([0, 2.36 - i * 0.053, HZ + 0.1 + i * 0.25]), M.euler([0, 0.05, 0], [0.26, 0, 0])), { name: 'awning', col: R.pick(['#6b5a44', '#7a6248', '#805c42']), R, skew: 0.012 }));
  p.push(...hangLamp(M.euler([0.9, 2.1, HZ + 1.42]), true, 0.8).map((q) => ({ ...q, loose: true })));
  return [...p, ...rubble(31, 8, [-2.6, 2.6], [1.8, 2.3])];
} });
