// Marsh plants: sedge, cattail, lily pad patch, duckweed, iris, tussock, snail, sundew. All grows by and on water.
import { at, bez, define, disp, fell, hex, M, mix, noise3, rng, TAU, tube, U, V, type Part, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { Bunch, lathe, ribbon, shade } from '../common/lib.ts';

const UP: V3 = [0, 1, 0];
const plant = (size: V3, tris: number, lods: number, parts: (lod: number) => Part[]): Defined => define({ kind: 'prop', size, slack: 0.45, tris, lods, options: { ground: -0.5 }, parts });
/** Sedge: long arching leaves, ends lying down. */
export const sedge = (k: number): Defined => plant([0.62, 0.55, 0.62], 140, 3, (lod) => {
  const R = rng(k + 31), b = new Bunch(), n = [20, 12, 8][lod], lo = hex(['#2b5148', '#4c5638'][k]), hi = hex(['#7da67e', '#a3ae6a'][k]);
  for (let i = 0; i < n; i++) { const a = i * 2.39996 + R.r(-0.3, 0.3), h = R.r(0.34, 0.66), l = R.r(0.08, 0.3), c = Math.cos(a), s = Math.sin(a), P = bez([[c * 0.03, -0.04, s * 0.03], [c * l * 0.15, h * 0.9, s * l * 0.15], [c * l, h * 0.92, s * l]], [3, 2, 1][lod]); b.add(ribbon(P, [0.027, 0.036, 0.06][lod], [c, 0.35, s], { nor: UP, nk: 0.75, ao: 0.5, prof: (t) => (t > 0.98 ? 0.05 : 0.7 + 0.4 * Math.sin(t * Math.PI)) }), lo, shade(hi, R.r(0.8, 1.15))); }
  return [b.part({ name: 'sedge' })];
});
/** Cattail: a wall of stems with velvet spikes, taller than the hero. */
export const cattail = (k: number): Defined => plant([1.15, 2.1, 1.15], 700, 3, (lod) => {
  const R = rng(k + 61), b = new Bunch(), cat = new Bunch(), n = [20, 11, 6][lod], heads = [7, 4, 3][lod];
  for (let i = 0; i < n; i++) { const a = i * 2.39996, r = 0.34 * Math.sqrt((i + 0.5) / n), h = R.r(0.95, 1.6), l = R.r(0.06, 0.34), c = Math.cos(a), s = Math.sin(a), x = c * r, z = s * r, P: V3[] = [[x, -0.5, z], [x + c * l * 0.15, h * 0.5, z + s * l * 0.15], [x + c * l * 0.45, h * 0.86, z + s * l * 0.45], [x + c * l, h * (i % 3 ? 1 : 0.8), z + s * l]]; b.add(ribbon(lod > 1 ? [P[0], P[1], P[3]] : P, [0.036, 0.055, 0.1][lod], [c, 0.25, s], { nor: [c * 0.4, 0.8, s * 0.4], nk: 0.6, ao: 0.45, prof: (t) => (t > 0.98 ? 0.05 : mix(1, 0.55, t)) }), hex('#2a5236'), shade(hex(k ? '#a9a84e' : '#7fa652'), R.r(0.8, 1.15))); }
  for (let i = 0; i < heads; i++) { const a = i * 2.4 + 1, r = 0.08 + 0.035 * i, h = R.r(1.15, 1.7), X = M.euler([Math.cos(a) * r, 0, Math.sin(a) * r], [R.r(-0.09, 0.09), 0, R.r(-0.09, 0.09)]), q = lod ? 4 : 6; cat.add(lathe([[0.012, -0.5, 0.5], [0.008, h]], 3, X), hex('#6d8747')); cat.add(lathe(lod ? [[0.004, h - 0.27], [0.042, h - 0.22], [0.042, h - 0.04], [0.002, h + 0.1]] : [[0.006, h - 0.28], [0.038, h - 0.26, 1, 0.4], [0.043, h - 0.14], [0.038, h - 0.03, 1, 0.4], [0.007, h, 1, 0.5], [0.002, h + 0.13]], q, X), hex('#4a2a1c'), hex('#8d5532')); }
  return [b.part({ name: 'cattail leaves', sway: (_x, y) => Math.max(0, y) * 0.05 }), cat.part({ name: 'spikes', mat: 'plain', sway: (_x, y) => Math.max(0, y) * 0.05 })];
});
/** Notched lily pad, edges slightly raised. */
function pad(b: Bunch, x: number, z: number, r: number, turn: number, c: V3, n: number, y = 0.02): void {
  const m = ribbon([[0, 0, 0], [0, 0, 0.01]], 0, UP);
  m.pos = [x, y, z]; m.nor = [0, 1, 0]; m.paint = [0, 0.42, 0]; m.ao = [1]; m.edge = [0.1]; m.gap = [0]; m.idx = [];
  for (let i = 0; i <= n; i++) { const a = turn + 0.24 + (i / n) * (TAU - 0.48), e = r * (1 + 0.04 * Math.sin(i * 2.1)); m.pos.push(x + Math.cos(a) * e, y + r * 0.075, z + Math.sin(a) * e); m.nor.push(...V.norm([-Math.cos(a) * 0.22, 1, -Math.sin(a) * 0.22])); m.paint.push(a * 0.05, 0.6, 0); m.ao.push(1); m.edge.push(0.55); m.gap.push(0); if (i) m.idx.push(0, i + 1, i); }
  b.add(m, shade(c, 0.72), shade(c, 1.2));
}
/** Lily pad patch: five or six leaves of different size, a flower. One copy instead of six. */
export const lilies = (k: number): Defined => plant([[2, 0.2, 1.8], [1.7, 0.1, 1.5]][k] as V3, 330, 2, (lod) => {
  const R = rng(k + 17), b = new Bunch(), bloom = new Bunch(), at2: V3[] = k ? [[0, 0, 0.42], [0.62, 0.2, 0.3], [-0.55, 0.3, 0.34], [0.12, -0.62, 0.24], [0.5, -0.42, 0.16]] : [[0, 0, 0.5], [0.76, 0.12, 0.34], [-0.66, 0.36, 0.38], [-0.3, -0.62, 0.28], [0.38, -0.6, 0.22], [0.2, 0.66, 0.2]];
  at2.forEach(([x, z, r], i) => pad(b, x, z, r, R.r(0, 6), hex(['#3f7d49', '#5d9244', '#4a8a55', '#7a9a45', '#a0703f'][(i + k) % 5]), lod ? 6 : 11, 0.012 + 0.006 * i));
  if (!k) for (let q = 0; q < (lod ? 1 : 3); q++) for (let i = 0; i < 7; i++) { const a = i * 0.8976 + q * 0.45, l = 0.3 - q * 0.06, y = 0.05 + q * 0.016, x = -0.18, z = 0.36; bloom.add(ribbon([[x, y, z], [x + Math.cos(a) * l * 0.6, y + 0.03 + q * 0.035, z + Math.sin(a) * l * 0.6], [x + Math.cos(a) * l, y + 0.075 + q * 0.05, z + Math.sin(a) * l]], 0.082, UP, { prof: (t) => [0.4, 1, 0.05][Math.round(t * 2)], ao: 0.8 }), hex('#e0488c'), hex('#ffb4d2')); }
  if (!k) bloom.add(lathe([[0.045, 0.05, 1], [0.03, 0.13, 1, 0.5], [0.001, 0.14, 1]], 6, M.euler([-0.18, 0, 0.36])), hex('#f2b73a'));
  return [b.part({ name: 'leaves', sway: undefined }), ...(k ? [] : [bloom.part({ name: 'flower', mat: 'plain', sway: undefined })])];
});
/** Duckweed: a scatter of small discs on water. */
export const duckweed: Defined = plant([1.5, 0.05, 1.5], 260, 2, (lod) => {
  const R = rng(88), b = new Bunch();
  for (let i = 0; i < (lod ? 16 : 40); i++) { const a = i * 2.39996, r = 0.68 * Math.sqrt((i + 0.5) / (lod ? 16 : 40)) * R.r(0.8, 1.1), s = R.r(0.028, 0.06) * (lod ? 1.5 : 1); b.add(lathe([[s, 0.008, 1, 0.3], [0.001, 0.016, 1]], 5, M.euler([Math.cos(a) * r, 0, Math.sin(a) * r])), hex(R.pick(['#7fa83f', '#5f9440', '#9dba4c']))); }
  return [b.part({ name: 'duckweed', sway: undefined })];
});
/** Marsh iris: sword leaves and a large flower. 0 yellow, 1 violet. */
export const iris = (k: number): Defined => plant([0.5, 0.75, 0.5], 330, 2, (lod) => {
  const R = rng(k + 45), b = new Bunch(), f = new Bunch(), col = hex(['#f0c23e', '#9a7cf0'][k]);
  for (let i = 0; i < (lod ? 4 : 9); i++) { const a = i * 2.4, l = R.r(0.05, 0.2), h = R.r(0.35, 0.62), c = Math.cos(a), s = Math.sin(a); b.add(ribbon([[c * 0.03, -0.1, s * 0.03], [c * l * 0.5, h * 0.6, s * l * 0.5], [c * l, h, s * l]], lod ? 0.055 : 0.034, [c, 0.3, s], { nor: UP, nk: 0.6, ao: 0.5, prof: (t) => [0.8, 1, 0.05][Math.round(t * 2)] }), hex('#2d5f43'), hex('#86ad58')); }
  for (const [x, z, h] of [[0.04, 0.03, 0.68], [-0.09, 0.05, 0.54]]) { b.add(ribbon([[x * 0.4, 0, z * 0.4], [x, h, z]], 0.014, [0, 0.2, 1], { prof: () => 1 }), hex('#3d6a3c')); for (let i = 0; i < 6; i += lod ? 2 : 1) { const a = i * 1.047, up = lod ? 0 : i % 2, e: V3 = [x + Math.cos(a) * (up ? 0.045 : 0.11), h + (up ? 0.11 : -0.035), z + Math.sin(a) * (up ? 0.045 : 0.11)]; f.add(ribbon([[x, h, z], [x + Math.cos(a) * 0.07, h + (up ? 0.06 : 0.03), z + Math.sin(a) * 0.07], e], 0.042, up ? [Math.cos(a), 0.2, Math.sin(a)] : UP, { prof: (t) => [0.3, 1, 0.3][Math.round(t * 2)], ao: 0.7 }), shade(col, 0.65), col); } }
  return [b.part({ name: 'leaves' }), f.part({ name: 'blossoms', mat: 'plain' })];
});
/** Tussock: a peat cushion with a beard of grass, sticks out of water and mud. */
export const hummock = (k: number): Defined => define({ kind: 'prop', size: [1.35, 0.7, 1.25], slack: 0.5, tris: 520, lods: 3, options: { ground: -0.35 }, parts(lod) {
  const R = rng(k + 23), b = new Bunch(), n = [54, 26, 12][lod];
  for (let i = 0; i < n; i++) { const q = Math.sqrt((i + 0.5) / n), a = i * 2.39996, c = Math.cos(a), s = Math.sin(a), r = 0.44 * q, y = 0.24 * Math.sqrt(1 - q * q * 0.8), h = R.r(0.18, 0.36), l = R.r(0.12, 0.26) + 0.14 * q; b.add(ribbon([[c * r, y - 0.03, s * r], [c * (r + l * 0.5), y + h * 0.8, s * (r + l * 0.5)], [c * (r + l), y + h * (0.8 - q), s * (r + l)]], [0.05, 0.08, 0.13][lod], [c, 0.7, s], { nor: UP, nk: 0.7, ao: 0.6, prof: (t) => [0.8, 1, 0.05][Math.round(t * 2)] }), hex('#35603a'), shade(hex(k ? '#a5a34e' : '#7ea24e'), R.r(0.8, 1.15))); }
  return [{ name: 'peat', n: disp(at(fell(0.52, 0.25, 0.48, 16, 0.08, k + 3, 0.4), [0, 0.02, 0]), (x, y, z) => 0.02 * noise3(x * 7, y * 7, z * 7), 0.02), mat: 'moss', col: '#4d6a34', h: [0.045, 0.06, 0.08][lod], tris: [170, 80, 36][lod], wear: 0.04, loose: true }, b.part({ name: 'grass', sway: (_x, y) => Math.max(0, y - 0.2) * 0.08 })];
} });
/** Snail: a shell curl, little horns. Crawls on stones and boardwalks. */
export const snail = (k: number): Defined => define({ kind: 'prop', size: [0.2, 0.26, 0.46], slack: 0.2, tris: 620, options: { ground: 0 }, parts() {
  const turns = 2.6, P: V3[] = [], S: number[] = [];
  for (let i = 0; i <= 22; i++) { const t = i / 22, a = t * turns * TAU, r = 0.095 * (1 - t * 0.9); P.push([0.055 * (t - 0.3), 0.155 + Math.cos(a + 2.6) * r, -0.05 + Math.sin(a + 2.6) * r]); S.push(0.062 * (1 - t * 0.78)); }
  const c = ['#c97b45', '#8a86c4'][k];
  return [{ name: 'seashell', n: tube(P, S, 0), mat: 'horn', col: (x, y, z) => (Math.sin(Math.atan2(y - 0.155, z + 0.05) * 9) > 0.55 ? hex('#5a3428') : hex(c)) as unknown as V3, h: 0.0125, tris: 380, wear: 0.012, loose: true },
    { name: 'snail', n: U(0.03, tube([[0, 0.02, -0.22], [0, 0.035, -0.06], [0, 0.04, 0.1], [0, 0.1, 0.18]], [0.014, 0.045, 0.045, 0.034], 0.012), ...[-1, 1].map((s) => tube([[s * 0.014, 0.12, 0.19], [s * 0.034, 0.2, 0.23]], [0.011, 0.012], 0))), mat: 'plain', col: '#c9b98a', h: 0.0115, tris: 220, wear: 0.012, loose: true }];
} });
/** Sundew: spoon leaves with red drops on the lashes. */
export const sundew: Defined = plant([0.62, 0.3, 0.62], 420, 2, (lod) => {
  const R = rng(97), b = new Bunch(), drop = new Bunch();
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + R.r(-0.2, 0.2), l = R.r(0.16, 0.26), h = R.r(0.08, 0.22), c = Math.cos(a), s = Math.sin(a), e: V3 = [c * (l + 0.06), h, s * (l + 0.06)]; b.add(ribbon([[0, 0, 0], [c * l * 0.6, h * 0.9, s * l * 0.6], [c * l, h, s * l], [c * (l + 0.1), h * 0.95, s * (l + 0.1)]], lod ? 0.06 : 0.05, UP, { prof: (t) => [0.15, 0.25, 1, 0.3][Math.round(t * 3)], ao: 0.6, nor: UP, nk: 0.5 }), hex('#4d8440'), hex('#c2583f')); for (let j = 0; j < (lod ? 2 : 5); j++) { const w = j * 1.26, q: V3 = [e[0] + Math.cos(w) * 0.055, h + 0.045, e[2] + Math.sin(w) * 0.055]; drop.add(lathe([[0.001, -0.015, 1], [0.014, 0, 1], [0.001, 0.017, 1]], 4, M.euler(q)), hex('#ff5a4a')); } }
  return [b.part({ name: 'sundew' }), drop.part({ name: 'drops', mat: 'gem', sway: undefined })];
});
/** Corduroy road: log cuts flush with the peat. Light ends keep the road visible. */
export const rounds = (k: number): Defined => define({ kind: 'prop', size: [1.4, 0.2, 1.2], slack: 0.6, tris: 420, lods: 2, options: { ground: -0.3 }, parts(lod) {
  const R = rng(k + 141), b = new Bunch();
  for (let i = 0; i < (k ? 4 : 5); i++) { const q = i * 2.3 + k, d = i ? R.r(0.42, 0.56) : 0.04, r = R.r(0.19, 0.3), y = R.r(0.04, 0.075); b.add(lathe([[r, -0.1, 0.5], [r, y - 0.02, 0.9, 0.7], [r * 0.9, y, 1, 0.5], [r * 0.5, y + 0.003, 0.8], [0.001, y + 0.004, 1]], lod ? 6 : 9, M.euler([Math.cos(q) * d, 0, Math.sin(q) * d * 0.85], [R.r(-0.04, 0.04), R.r(0, 3), R.r(-0.04, 0.04)])), hex('#4a3628'), hex(['#d2b888', '#bfa274', '#e0c99a'][i % 3])); }
  return [b.part({ name: 'saw cut', mat: 'wood', group: 'solid', sway: undefined })];
} });
/** Marsh bellflowers: arched stems, glowing cups hang on each. */
export const bells = (k: number): Defined => plant([1.1, 0.95, 1.1], 620, 3, (lod) => {
  const R = rng(k + 151), b = new Bunch(), cup = new Bunch(), n = [5, 4, 3][lod];
  for (let i = 0; i < n; i++) { const a = i * (TAU / n) + R.r(-0.4, 0.4), h = R.r(0.6, 0.95), l = R.r(0.28, 0.46), c = Math.cos(a), s = Math.sin(a), P = bez([[c * 0.04, -0.05, s * 0.04], [c * l * 0.1, h * 1.15, s * l * 0.1], [c * l * 0.8, h * 1.12, s * l * 0.8], [c * l * 1.15, h * 0.66, s * l * 1.15]], [7, 5, 3][lod]); b.add(ribbon(P, lod ? 0.03 : 0.018, [s, 0.3, -c], { prof: (t) => 1 - 0.6 * t, nor: UP, nk: 0.5 }), hex('#2c5244'), hex('#7fa36a')); for (let j = 0; j < (lod > 1 ? 1 : 3); j++) { const p = P[P.length - 1 - j * (lod ? 1 : 1)], r = 0.062 - j * 0.012; cup.add(lathe([[r * 1.25, -0.13, 1], [r, -0.09, 1], [r * 0.8, -0.035, 1], [0.001, -0.005, 1]], lod ? 5 : 7, M.euler([p[0], p[1], p[2]], [R.r(-0.2, 0.2), 0, R.r(-0.2, 0.2)])), hex(['#ff5aa0', '#4fc8a8'][k]), hex(['#6a1a58', '#1c5a5a'][k])); } }
  for (let i = 0; i < [7, 4, 0][lod]; i++) { const a = i * 2.4, c = Math.cos(a), s = Math.sin(a), l = R.r(0.16, 0.3); b.add(ribbon([[0, 0, 0], [c * l * 0.6, 0.16, s * l * 0.6], [c * l * 1.2, 0.06, s * l * 1.2]], 0.075, UP, { prof: (t) => [0.4, 1, 0.05][Math.round(t * 2)], nor: UP, nk: 0.6 }), hex('#24503c'), hex('#5f9a5a')); }
  return [b.part({ name: 'stems' }), cup.part({ name: 'cupules', glow: 'eye', group: 'solid', sway: undefined })];
});
/** Moss carpet: flat cushions of varying height, feet go over them. */
export const carpet = (k: number): Defined => define({ kind: 'prop', size: [[2.4, 0.2, 2], [1.7, 0.18, 1.5]][k] as V3, slack: 0.7, tris: 330, lods: 2, options: { ground: -0.4 }, parts(lod) {
  const R = rng(k + 161), pads = Array.from({ length: k ? 4 : 6 }, (_, i) => { const q = i * 2.3, d = i ? R.r(0.42, 0.8) * (k ? 0.75 : 1) : 0, r = R.r(0.36, 0.6) * (k ? 0.8 : 1); return at(fell(r, 0.09 + R.r(0, 0.04), r * R.r(0.75, 1), 14, 0.05, i + k * 9, 0.3), [Math.cos(q) * d, 0, Math.sin(q) * d * 0.8]); });
  return [{ name: 'moss', n: U(0.08, pads), mat: 'moss', col: k ? '#7d9440' : '#4f8a4a', h: [0.045, 0.07][lod], tris: [250, 90][lod], wear: 0.04, loose: true }];
} });
