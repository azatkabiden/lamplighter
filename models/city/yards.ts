// What sets city streets apart: herringbone brick in the rows, flowerbeds and grass in the yards, candles on the doorsteps of dark houses, wet posters.
import { define, hex, M, rng, TAU, type Part, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { batten, board, BRASS, Bunch, lathe, ribbon, shade, WOOD } from '../common/lib.ts';
import { cloth2, flag, paving, X } from '../camp/kit.ts';
import { CURB, free, Pile } from './street.ts';

/** Herringbone brick patch, 2 m: market rows. */
export const brickset = (n: number): Defined => define({ kind: 'prop', size: [2.2, 0.07, 2.2], slack: 0.6, tris: 1500, lods: 2, options: { ground: -1 }, parts(lod) {
  const R = rng(571 + n), k = new Pile(), C = ['#8a6a5a', '#9a7660', '#7a5f58', '#a58468', '#74626a'], L = lod ? 0.52 : 0.35, W = L / 2;
  for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) for (const t of [0, 1]) { const x = (i + j) * W + (t ? W * 0.5 : 0), z = (i - j) * W * 1 + (t ? W * 0.5 : 0), px = x + (t ? W * 0.5 : 0), pz = z, q = Math.hypot(px, pz) * (0.92 + 0.12 * Math.sin(Math.atan2(pz, px) * 3 + n)); if (q > 1 || R() < 0.06) continue; k.add(X([px, 0.012 - 0.02 * q * q + R.r(-0.004, 0.004), pz], [R.r(-0.03, 0.03), (t ? 1 : -1) * 0.785 + R.r(-0.03, 0.03), 0]), W * 0.94, 0.02, W * 0.46, shade(hex(R.pick(C)), R.r(0.85, 1.15)) as unknown as V3, 0.5); }
  return k.part({ name: 'brick', mat: 'stone', moss: 0.1 });
} });
/** Pavement slabs: the light strip of the path. */
export const setts = (n: number): Defined => define({ kind: 'prop', size: [1.7, 0.08, 1.4], slack: 0.6, tris: 420, lods: 2, options: { ground: -1 }, parts(lod) { const R = rng(581 + n), b = new Bunch(); for (let i = 0; i < (lod ? 5 : 9); i++) { const a = i * 2.4, r = i ? 0.24 + i * 0.055 : 0; flag(Math.cos(a) * r, Math.sin(a) * r * 0.8, R.r(0.17, 0.27), 0.03, R, hex(R.pick(['#c0b2a4', '#b0a49e', '#cbbba6', '#a89c9a'])) as V3, b); } return [{ ...paving(b, 'pavement'), moss: 0 }]; } });
/** Flowerbed in a stone curb: late asters and lavender. */
export const bed = (n: number): Defined => define({ kind: 'prop', size: [[1.9, 0.6, 1.3], [1.3, 0.55, 1.3]][n] as V3, slack: 0.6, tris: 1500, lods: 2, options: { ground: -0.1 }, parts(lod) {
  const R = rng(591 + n), k = new Pile(), b = new Bunch(), rx = n ? 0.6 : 0.88, rz = 0.58, N = lod ? 10 : 16, C = [['#e87a9a', '#f4e8d2', '#c86ae0'], ['#f0b040', '#e8683a', '#f4e0a0']][n];
  for (let i = 0; i < N; i++) { const a = (i / N) * TAU; k.add(X([Math.cos(a) * rx, 0.05, Math.sin(a) * rz], [0, -Math.atan2(Math.cos(a) * rz, -Math.sin(a) * rx), R.r(-0.05, 0.05)]), 0.13 * (lod ? 1.5 : 1), 0.09, 0.055, R.pick(CURB), 0.6); }
  b.add(lathe([[1, 0.02, 0.6], [0.7, 0.09, 0.8], [0.001, 0.12, 0.8]], 10, M.mul(M.id(), X([0, 0, 0], [0, 0, 0], rz * 0.95))), hex('#2c2a2c'), hex('#3a3230'));
  for (let i = 0; i < (lod ? 26 : 70); i++) { const a = i * 2.4, q = Math.sqrt(R()) * 0.86, x = Math.cos(a) * q * rx, z = Math.sin(a) * q * rz, h = R.r(0.2, 0.42), g = hex(R.pick(['#4f8a48', '#3a7050', '#6a9a50'])); b.add(ribbon([[x, 0.05, z], [x + Math.cos(a) * 0.06, h * 0.6, z + Math.sin(a) * 0.06], [x + Math.cos(a) * 0.12, h * 0.8, z + Math.sin(a) * 0.12]], lod ? 0.07 : 0.045, [0, 1, 0]), shade(g, 0.6), g); if (i % 2 === 0) b.add(lathe([[0.02, h, 0.8], [0.06, h + 0.05, 1], [0.03, h + 0.08, 1], [0.001, h + 0.075, 1]], 6, X([x, 0, z], [R.r(-0.05, 0.05), 0, 0])), hex(C[(i / 2) % 3])); }
  return [...k.part({ name: 'curb', mat: 'stone', moss: 0.5 }), b.part({ name: 'flowers', mat: 'moss', group: undefined, sway: undefined })];
} });
/** Candles on the doorstep: they wait for windows to light again. */
export const candles = (n: number): Defined => define({ kind: 'prop', size: [[1.3, 0.55, 0.7], [0.8, 0.4, 0.7]][n] as V3, slack: 0.5, tris: 1200, options: { ground: 0 }, parts() {
  const R = rng(601 + n), wax = new Bunch(), fire = new Bunch(), p: Part[] = [];
  if (!n) { p.push(board(0.55, 0.08, 0.26, X([0, 0.08, -0.08]), { name: 'threshold', mat: 'stone', col: CURB[2] }), board(0.17, 0.13, 0.015, X([-0.05, 0.3, -0.16], [-0.18, 0.1, 0]), { name: 'small frame', col: WOOD.dark }), board(0.13, 0.095, 0.017, X([-0.05, 0.3, -0.155], [-0.18, 0.1, 0]), { name: 'portrait', mat: 'cloth', col: '#d8c49a' })); }
  for (let i = 0; i < (n ? 6 : 10); i++) { const a = i * 2.4, q = Math.sqrt((i + 0.4) / 10), x = Math.cos(a) * q * (n ? 0.32 : 0.52), z = n ? Math.sin(a) * q * 0.28 : 0.02 + Math.sin(a) * q * 0.26, y = n || z > 0.17 ? 0 : 0.16, h = R.r(0.07, 0.2), r = R.r(0.03, 0.045), F = X([x, y, z]); wax.add(lathe([[r * 1.25, 0, 0.7, 0.4], [r, 0.02, 1], [r, h, 1, 0.6], [0.001, h - 0.01, 1]], 7, F), hex('#e8d8b8'), hex('#fff0cc')); fire.add(lathe([[0.004, h + 0.01, 1], [0.019, h + 0.045, 1], [0.001, h + 0.12, 1]], 5, F), hex('#ffc060')); }
  return free([...p, wax.part({ name: 'wax', mat: 'horn', group: undefined, sway: undefined }), fire.part({ name: 'glows', glow: 'lantern', mat: undefined, group: undefined, sway: undefined }), { name: 'saucer', mesh: lathe([[0.1, 0, 0.7], [0.14, 0.03, 1, 0.8], [0.001, 0.02, 0.8]], 9, X([n ? 0.1 : 0.42, 0, 0.26])), mat: 'metal', col: BRASS }]);
} });
/** Abandoned umbrella and wet posters: the city left in a hurry. */
export const lost = (n: number): Defined => define({ kind: 'prop', size: [[1.2, 0.6, 1.1], [1.4, 0.1, 1]][n] as V3, slack: 0.6, tris: 1600, lods: 2, options: { ground: -0.1 }, parts(lod) {
  const R = rng(611 + n);
  if (n) return free(Array.from({ length: lod ? 3 : 5 }, (_, i): Part => { const x = R.r(-0.5, 0.5), z = R.r(-0.35, 0.35), a = R.r(0, 6), c = Math.cos(a), s = Math.sin(a), w = R.r(0.12, 0.2); return { name: 'poster', mesh: cloth2((u, v): V3 => { const p = (u - 0.5) * 2 * w, q = (v - 0.5) * 2.8 * w; return [x + p * c - q * s, 0.02 + 0.012 * i + 0.03 * Math.sin(u * 5 + i) * v, z + p * s + q * c]; }, 2, 2), mat: 'cloth', col: ['#e4d3ac', '#c8584a', '#d8c090', '#5a8a90', '#e8dcc0'][i], tuck: true }; }));
  const F = X([0, 0.34, 0], [0.5, 0.4, 1.15]), P: Part[] = [];
  for (let i = 0; i < 8; i++) { const a0 = (i / 8) * TAU, a1 = ((i + 1) / 8) * TAU; P.push({ name: 'dome', mesh: cloth2((u, v): V3 => { const a = a0 + (a1 - a0) * u, r = 0.62 * v * (1 - 0.07 * Math.sin(u * Math.PI) * v); return M.pt(F, [Math.cos(a) * r, 0.24 * (1 - v * v), Math.sin(a) * r]) as unknown as V3; }, 2, lod ? 1 : 3), mat: 'cloth', col: i % 2 ? '#c8483c' : '#eadcc0', tuck: true }); }
  return free([...P, batten(M.pt(F, [0, 0.28, 0]) as unknown as V3, M.pt(F, [0, -0.62, 0]) as unknown as V3, 0.014, 0.014, { name: 'cane', col: WOOD.dark })]);
} });
