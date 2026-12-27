// Marsh banks: walls of peat and roots, wattle, a fence of piles, root ford steps, boardwalks.
import { at, bez, box, define, disp, ell, fell, hex, limb, M, mix, noise3, rng, tube, U, V, type Part, type Sdf, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { batten, board, Bunch, hewn, lathe, lashing, ribbon, shade, wood, WOOD } from '../common/lib.ts';
import { boulder, rock } from '../common/stones.ts';
import { BARK, twisted } from './trees.ts';

const Q = Math.PI / 2;
/** Wet wood: gray-brown with green. */
export const DAMP = ['#6d5a48', '#5c4d40', '#7a6650', '#54503f', '#675640'];
/** Bank bluff along X: peat, a moss cap, roots wrap the face, hanging grass. */
export const bank = (k: number): Defined => define({
  kind: 'prop', size: [[2.8, 2, 2.2], [2.7, 2.5, 2.2], [2.8, 1.7, 2.2]][k] as V3, slack: 0.7, tris: 2300, lods: 3, options: { ground: 0, ao: 1.5 },
  parts(lod) {
    const R = rng(k + 300), H = [1.55, 1.95, 1.25][k], p: Part[] = [], blobs: Sdf[] = [[-0.66, 0.84, 0.94, 0], [0.5, 1, 1, 0], [-0.1, 0.62, 0.8, 0.3], [0.95, 0.5, 0.62, 0.34]].map(([x, h, w, z], i) => at(fell(0.86 * w, H * h * 0.62, 0.8 * w, 15, 0.14, k * 5 + i, 0.4), [x, H * h * 0.36, z]));
    const peat = hex('#54433a') as unknown as V3, wet = hex('#2c2b28') as unknown as V3;
    p.push({ name: 'peat', n: U(0.16, blobs), mat: 'stone', moss: 1, col: (_x, y) => V.mix(wet, V.mul(peat, 0.85 + 0.3 * Math.sin(y * 17)), Math.min(1, Math.max(0, y / (H * 0.5)))) as unknown as V3, h: [0.05, 0.06, 0.07][lod], tris: [420, 190, 90][lod], wear: 0.06, loose: true });
    // roots: wind over the face, spread at the ground
    const face = (x: number, y: number): number => 0.62 + 0.34 * Math.sqrt(Math.max(0, 1 - (y / H) ** 2)) + (Math.abs(x + 0.1) < 0.5 ? 0.08 : 0), roots: Sdf[] = [];
    for (let i = 0; i < [8, 5, 0][lod]; i++) { const s = i % 4 === 3 ? -1 : 1, x = -1.05 + i * (lod ? 0.5 : 0.3) + R.r(-0.1, 0.1), w = R.r(0.075, 0.12), g = R.r(-0.35, 0.35), P: V3[] = Array.from({ length: 8 }, (_, j): V3 => { const t = j / 7, y = mix(H * 0.92, -0.12, t); return [x + g * t * t + 0.09 * Math.sin(t * 7 + i), y, s * (face(x, y) * mix(0.72, 1.02, Math.min(1, t * 2.2)) + (j === 7 ? 0.16 : 0))]; }); roots.push(tube(P, P.map((_, j) => w * (0.7 + 0.5 * Math.sin((j / 7) * Math.PI))), 0.03), ...(lod || i % 2 ? [] : [tube([P[4], [P[5][0] + 0.18, P[5][1], P[5][2] + 0.02 * s], [P[6][0] + 0.32, P[6][1] - 0.06, P[6][2] + 0.1 * s], [P[7][0] + 0.4, -0.12, P[7][2] + 0.05 * s]], [w * 0.8, w * 0.7, w * 0.6, w * 0.45], 0.02)])); }
    if (roots.length) p.push({ name: 'roots', n: U(0.05, roots), mat: 'wood', col: BARK, h: 0.024, tris: lod ? 340 : 860, wear: 0.03, loose: true });
    if (lod < 2) p.push({ name: 'moss', n: U(0.1, [[-0.75, H * 0.84, 0, 0.5], [-0.2, H * 0.8, 0.2, 0.44], [0.35, H * 0.95, 0.05, 0.52], [0.85, H * 0.86, 0.1, 0.46], [0.5, H * 0.94, -0.3, 0.44]].map(([x, y, z, r], i) => at(ell(r, r * 0.27, r * 0.86), [x, y, z], [0, i, 0]))), mat: 'moss', col: '#5f8038', h: 0.04, tris: lod ? 120 : 260, wear: 0.03, loose: true });
    const b = new Bunch();
    for (let i = 0; i < [34, 16, 8][lod]; i++) { const x = R.r(-1.15, 1.15), s = i % 3 ? 1 : -1, y = H * (0.72 + 0.24 * Math.sin((x + 1.1) * 1.8 + k)), L = R.r(0.25, 0.6); b.add(ribbon([[x, y, s * 0.5], [x + R.r(-0.08, 0.08), y + 0.06, s * 0.78], [x + R.r(-0.12, 0.12), y - L, s * 0.9]], [0.05, 0.08, 0.14][lod], [0, 0.5, s], { nor: [0, 0.8, s * 0.6], nk: 0.6, ao: 0.6, prof: (t) => [0.6, 1, 0.05][Math.round(t * 2)] }), hex('#6d8f45'), shade(hex('#4a7340'), R.r(0.8, 1.2))); }
    p.push(b.part({ name: 'grass', sway: () => 0.012 }));
    if (!lod && k !== 2) p.push(...[0, 1].map((i): Part => { const x = [-0.95, 1.05][i], h = R.r(1, 1.5); return wood(hewn(0.085, h * 0.6, 0.085, R), M.euler([x, h * 0.5, 0.98], [R.r(-0.12, 0.05), R.r(0, 1), R.r(-0.12, 0.12)]), { name: 'stilt', col: DAMP[i], tris: 110, h: 0.02, loose: true }); }));
    return p;
  },
});
/** Bank of a fallen trunk: a hollow giant in moss, tinder fungi glowing on its side. Along X. */
export const trunk = define({
  kind: 'prop', size: [2.8, 1.8, 2], slack: 0.8, tris: 2300, lods: 3, options: { ground: -0.3, ao: 1.5 },
  parts(lod) {
    const R = rng(351), p: Part[] = [], b = new Bunch(), glow = new Bunch(), X = M.euler([0, 0.62, 0], [0, 0.05, Q + 0.05]);
    p.push({ name: 'trunk', n: twisted(U(0.08, at(limb([0, -1.22, 0], [0, 1.22, 0], 0.8, 0.7, 11, 0.05), [0, 0.62, 0], [0, 0.05, Q + 0.05]), limb([0.5, 0.9, 0.2], [0.85, 1.75, 0.45], 0.2, 0.09, 7, 0.03), limb([-0.7, 0.8, -0.1], [-1.0, 1.5, -0.3], 0.17, 0.07, 7, 0.03), at(fell(0.6, 0.35, 0.5, 13, 0.06, 4, 0.4), [-0.6, 0.1, 0.7])), 0.03, lod > 0), X, mat: 'wood', col: BARK, h: [0.04, 0.055, 0.07][lod], tris: [900, 380, 150][lod], wear: 0.05, loose: true });
    p.push({ name: 'moss', n: U(0.1, [[-0.8, 1.3, 0, 0.52], [-0.1, 1.36, 0.1, 0.6], [0.65, 1.28, -0.1, 0.5], [0.2, 1.26, 0.34, 0.4]].map(([x, y, z, r], i) => at(ell(r, r * 0.24, r * 0.8), [x, y, z], [z > 0.3 ? 0.7 : 0, i, 0]))), mat: 'moss', col: '#6f9040', h: [0.04, 0.06, 0.08][lod], tris: [260, 130, 80][lod], wear: 0.03, loose: true });
    if (lod < 2) for (let i = 0; i < (lod ? 6 : 12); i++) { const x = R.r(-1, 1), a = R.r(-0.35, 0.75), r = R.r(0.09, 0.19), P: V3 = [x, 0.62 + Math.sin(a) * 0.76, Math.cos(a) * 0.76], F = M.euler(P, [0.15, 0, 0]); b.add(lathe([[r * 0.4, -0.05, 0.6], [r, 0, 0.9, 0.6], [r * 0.75, r * 0.3, 1], [0.001, r * 0.42, 1]], lod ? 6 : 8, F), hex('#7a5a2c'), hex('#e0c878')); glow.add(lathe([[0.001, -0.045, 1], [r * 0.35, -0.04, 1], [r * 0.92, -0.006, 1]], lod ? 6 : 8, F), hex('#a8e03a')); }
    for (let i = 0; i < [22, 10, 5][lod]; i++) { const x = R.r(-1.15, 1.15), s = i % 3 ? 1 : -1, L = R.r(0.3, 0.75); b.add(ribbon([[x, 1.3, s * 0.4], [x + R.r(-0.06, 0.06), 1.18, s * 0.76], [x + R.r(-0.1, 0.1), 1.15 - L, s * 0.84]], [0.05, 0.08, 0.14][lod], [0, 0.5, s], { nor: [0, 0.8, s * 0.6], nk: 0.6, ao: 0.6, prof: (t) => [0.6, 1, 0.05][Math.round(t * 2)] }), hex('#6d8f45'), shade(hex('#4a7340'), R.r(0.8, 1.2))); }
    p.push(b.part({ name: 'polypores', sway: undefined })); if (glow.meshes.length) p.push(glow.part({ name: 'light from below', glow: 'eye', group: 'solid', sway: undefined }));
    return p;
  },
});
/** Wattle: stakes and vine alternating. A 2.1 m low wall. */
export const wattle = (k: number): Defined => define({
  kind: 'prop', size: [2.35, 0.95, 0.4], slack: 0.35, tris: 1900, lods: 2, options: { ground: 0 },
  parts(lod) {
    const R = rng(k + 330), p: Part[] = [], n = 6, xs = Array.from({ length: n }, (_, i) => -1.02 + (i * 2.04) / (n - 1));
    xs.forEach((x, i) => { const h = R.r(0.78, 1); p.push({ name: 'stake', mesh: lathe([[0.05, -0.15, 0.5], [0.045, h - 0.07, 0.9, 0.3], [0.001, h, 1, 0.4]], lod ? 4 : 6, M.euler([x, 0, 0], [R.r(-0.06, 0.06), i, R.r(-0.05, 0.05)])), mat: 'wood', col: DAMP[i % 5], loose: true }); });
    const rows = lod ? 5 : 9, step = 0.7 / rows, w = new Bunch();
    for (let r = 0; r < rows; r++) { const y = 0.09 + r * step, gone = k && r > rows * 0.55, P: V3[] = []; for (let i = 0; i <= (lod ? 10 : 20); i++) { const x = -1.14 + (i * 2.28) / (lod ? 10 : 20); if (gone && x > 0.25) break; P.push([x, y + 0.014 * Math.sin(x * 5 + r), 0.062 * Math.cos(((x + 1.02) / 0.408) * Math.PI) * (r % 2 ? 1 : -1)]); } if (P.length < 3) continue; const c = hex(R.pick(['#8a6b48', '#77583c', '#9a7d54', '#6a6a44'])); for (const s of [1, -1]) w.add(ribbon(P, step * 0.62, [0, 0.35, s], { prof: () => 1, ao: 0.9, nor: [0, 0.4, s], nk: 0.7 }), shade(c, 0.8), c); }
    p.push(w.part({ name: 'vine', mat: 'wood', group: 'solid', sway: undefined, noAO: false }));
    return p;
  },
});
/** Boardwalk along X, 2 m: cross planks on stringers, piles at the edges go into the water. */
export const deck = (k: number): Defined => define({
  kind: 'prop', size: [2.1, 1.7, 3.5], slack: 0.6, tris: 2300, lods: 2, options: { ground: -1.2 },
  parts(lod) {
    const R = rng(k + 350), p: Part[] = [], n = 7;
    for (const z of [-1.05, 1.05]) p.push(batten([-1.02, -0.12, z], [1.02, -0.12, z], 0.08, 0.09, { name: 'span', col: '#4a3e34', b: 0.018 }));
    for (let i = 0; i < n; i++) { const x = -1 + (i + 0.5) * (2 / n), L = R.r(1.5, 1.72), bad = k && i === 4; p.push(board(1 / n - 0.012, bad ? L * 0.62 : L, 0.035, M.euler([x, -0.006 + R.r(-0.012, 0.006), bad ? -0.55 : R.r(-0.05, 0.05)], [Q + R.r(-0.012, 0.012), R.r(-0.02, 0.02), R.r(-0.03, 0.03)]), { name: 'board', col: R.pick(DAMP), R, skew: 0.014, b: 0.014 })); }
    for (const [x, z] of [[-0.62, -1.42], [0.62, 1.42]]) { const h = R.r(0.25, 0.55); p.push(wood(hewn(0.1, 0.75 + h / 2, 0.1, R), M.euler([x, -0.75 + h / 2, z], [R.r(-0.05, 0.05), R.r(0, 1), R.r(-0.05, 0.05)]), { name: 'stilt', col: '#54483c', tris: lod ? 50 : 130, h: 0.024, loose: true })); if (!lod) p.push(lashing(0.105, 0.105, M.euler([x, -0.04, z]), 2, { tris: 130, loose: true })); }
    if (!lod) p.push({ name: 'slime', n: U(0.03, [[-0.7, -1.3, 0.16], [0.35, 1.35, 0.2], [0.8, -1.2, 0.12]].map(([x, z, r], i) => at(ell(r, r * 0.2, r * 0.8), [x, 0.022, z], [0, i, 0]))), mat: 'moss', col: '#5d7d33', h: 0.025, tris: 130, loose: true });
    return p;
  },
});
/** Piles of an old pier: three posts, a rope, a plank gull weathervane on one. */
export const piles = (k: number): Defined => define({ kind: 'prop', size: [[1.9, 1.9, 1.1], [1.2, 1.5, 0.9]][k] as V3, slack: 0.6, tris: 1200, lods: 2, options: { ground: -0.6 }, parts(lod) {
  const R = rng(k + 370), p: Part[] = [], at2: V3[] = k ? [[-0.3, 1.25, 0], [0.35, 0.8, 0.2]] : [[-0.75, 1.55, 0.1], [0, 1.1, -0.25], [0.7, 1.75, 0.2]];
  at2.forEach(([x, h, z], i) => p.push(wood(limb([0, -0.7, 0], [0, h, 0], 0.16, 0.13, 8, 0.02), M.euler([x, 0, z], [R.r(-0.08, 0.08), i, R.r(-0.1, 0.1)]), { name: 'stilt', col: (_x, y) => (y > h - 0.05 ? [0.26, 0.19, 0.12] : y < 0.25 ? [0.05, 0.07, 0.03] : (hex(DAMP[i]) as unknown as V3)), tris: lod ? 90 : 190, h: 0.018, loose: true })));
  if (!lod) for (let i = 1; i < at2.length; i++) { const a = at2[i - 1], b = at2[i], y = Math.min(a[1], b[1]) - 0.28; p.push({ name: 'hawser', n: tube(bez([[a[0], y, a[2] + 0.15], [(a[0] + b[0]) / 2, y - 0.42, (a[2] + b[2]) / 2 + 0.16], [b[0], y, b[2] + 0.15]], 7), 0.024, 0), mat: 'leather', col: '#9a8a5e', h: 0.013, tris: 150, wear: 0.01, loose: true }); }
  return p;
} });
/** Ford step: a flat mossy stone. */
export const ford = (k: number): Defined => define({ kind: 'prop', size: [1.35, 0.6, 1.2], slack: 0.5, tris: 420, lods: 2, options: { ground: -0.35 }, parts: (lod) => [
  rock(at(fell(0.62, 0.3, 0.55, 15, 0.06, k + 71, 0.4), [0, -0.18, 0]), { col: ['#6f7a78', '#7d8078'][k], h: lod ? 0.06 : 0.04, tris: lod ? 60 : 170 }), ...(lod ? [] : [{ name: 'moss', n: at(ell(0.34, 0.05, 0.28), [-0.08, 0.1, -0.06]), mat: 'moss', col: '#6b8f3c', h: 0.024, tris: 90, loose: true } satisfies Part])] });
/** Gray boulder with ooze below. */
export const stoneOf = (k: number): Defined => define({ kind: 'prop', size: [1.8, [1.3, 0.95][k], 1.7], slack: 0.6, tris: 260, lods: 3, options: { ground: -0.2, ao: 1.3 }, parts: (lod) => [rock(boulder(k + 21, undefined, { size: [[1, 0.8, 0.9], [1.1, 0.5, 0.95]][k] as V3 }), { col: (_x, y) => (y < 0.12 ? [0.05, 0.09, 0.04] : (hex(['#6a7a7a', '#7a7f7c'][k]) as unknown as V3)), h: [0.04, 0.06, 0.08][lod], tris: [240, 90, 34][lod] })] });
/** Battle gate: sharpened logs with vine and a catfish skull. 2 m section. */
export const gate = define({ kind: 'prop', size: [2.05, 2.1, 0.7], slack: 0.4, tris: 3000, options: { ground: 0 }, parts() {
  const R = rng(17), p: Part[] = [];
  for (let i = 0; i < 6; i++) { const H = R.r(1.7, 2.1); p.push({ name: 'stake', mesh: lathe([[0.17, -0.15, 0.5], [0.155, H - 0.42, 0.9, 0.4], [0.12, H - 0.36, 1, 0.8], [0.001, H, 1, 0.3]], 8, M.euler([-0.85 + i * 0.34, 0, R.r(-0.02, 0.02)], [R.r(-0.02, 0.02), R.r(0, 3), R.r(-0.02, 0.02)])), mat: 'wood', col: R.pick(DAMP), loose: true }); }
  for (const y of [0.45, 1.2]) for (let r = 0; r < 3; r++) { const P: V3[] = Array.from({ length: 13 }, (_, i): V3 => [-1.02 + i * 0.17, y + r * 0.075, 0.19 * Math.cos(i * Q + r * Math.PI)]); p.push({ name: 'vine', n: tube(P, 0.034, 0), mat: 'wood', col: '#8b7348', h: 0.02, tris: 230, loose: true, wear: 0.015 }); }
  return p;
} });
/** Sluice gate: a plank board in a frame, goes up with the lever. 4 m. */
export const sluice = define({ kind: 'prop', size: [4.2, 2.6, 0.9], slack: 0.4, tris: 3600, options: { ground: 0, ao: 1.2 }, parts() {
  const R = rng(29), p: Part[] = [];
  for (const s of [-1, 1]) p.push(wood(hewn(0.2, 1.35, 0.22, R), M.euler([s * 1.8, 1.2, 0]), { name: 'rack', col: DAMP[1], tris: 240, h: 0.028, loose: true }), batten([s * 1.8, 0.95, 0.15], [s * 1.25, 0, 0.42], 0.07, 0.07, { name: 'rest', col: DAMP[3] }));
  p.push(batten([-2.05, 2.42, 0], [2.05, 2.42, 0], 0.17, 0.14, { name: 'girder', col: DAMP[0], b: 0.025 }));
  for (let i = 0; i < 5; i++) p.push(batten([-1.62, 0.18 + i * 0.385, 0], [1.62, 0.18 + i * 0.385, 0], 0.19, 0.06, { name: 'shield', col: R.pick(DAMP), R, skew: 0.012, b: 0.018 }));
  for (const s of [-1, 1]) for (const z of [-1, 1]) p.push(board(0.09, 0.98, 0.03, M.euler([s * 0.95, 0.98, z * 0.085]), { name: 'stripe', mat: 'metal', col: '#56504c' }));
  p.push({ name: 'mound', mesh: lathe([[0.001, -1.55, 1], [0.12, -1.55, 1, 0.7], [0.12, 1.55, 1, 0.7], [0.001, 1.55, 1]], 9, M.euler([0, 2.12, 0.02], [0, 0, Q])), mat: 'wood', col: DAMP[2], loose: true });
  for (const s of [-1, 1]) p.push({ name: 'chain', n: tube([[s * 0.95, 2.1, 0.13], [s * 0.95, 1.8, 0.13]], 0.035, 0), mat: 'metal', col: '#6d625a', h: 0.02, tris: 60, loose: true }, { name: 'slime', n: at(ell(0.42, 0.13, 0.05), [s * 0.8, 0.12, 0.09]), mat: 'moss', col: '#56772f', h: 0.035, tris: 60, loose: true });
  return p;
} });
/** Light door: a curtain of creeping roots with pale buds, shies from fire. 4 m. */
export const veil = define({ kind: 'prop', size: [4.4, 2.3, 1.2], slack: 0.8, tris: 6000, options: { ground: 0, ao: 1.2 }, parts() {
  const R = rng(43), p: Part[] = [], b = new Bunch();
  for (let i = 0; i < 13; i++) { const x = -1.8 + i * 0.3, d = i % 2 ? 1 : -1, H = R.r(1.7, 2.2); p.push({ name: 'root', n: (tube(bez([[x, -0.2, R.r(-0.2, 0.2)], [x + d * 0.4, H * 0.45, 0.3 * d], [x - d * 0.35, H * 0.8, -0.25 * d], [x + d * 0.55, H, 0.1]], 8), [0.15, 0.14, 0.12, 0.11, 0.1, 0.09, 0.08, 0.065, 0.045], 0.03)), mat: 'wood', col: i % 3 ? '#3f4a3c' : '#54503e', h: 0.028, tris: 230, wear: 0.03, loose: true }); for (let j = 0; j < 4; j++) { const y = R.r(0.8, 1.8), L = R.r(0.4, 0.8), z = R.r(-0.25, 0.3); b.add(ribbon([[x, y, z], [x + 0.03, y - L * 0.5, z + 0.04], [x, y - L, z]], 0.06, [0.2, 0.2, 1], { prof: (t) => [0.6, 1, 0.05][Math.round(t * 2)], ao: 0.7 }), hex('#7f8f55'), hex('#4f6a48')); } }
  for (let i = 0; i < 4; i++) { const y = 0.35 + i * 0.42, d = i % 2 ? 1 : -1; p.push({ name: 'withe', n: tube(bez([[-1.95 * d, y - 0.2, 0.12], [-0.6 * d, y + 0.45, 0.42], [0.7 * d, y - 0.3, -0.1], [1.95 * d, y + 0.2, 0.2]], 8), [0.08, 0.1, 0.1, 0.1, 0.09, 0.08, 0.075, 0.065, 0.05], 0.02), mat: 'wood', col: '#4b5240', h: 0.028, tris: 260, wear: 0.03, loose: true }); }
  for (let i = 0; i < 9; i++) p.push({ name: 'bud', n: at(ell(0.065, 0.1, 0.065), [-1.7 + i * 0.42, R.r(0.5, 1.8), (i % 2 ? 1 : -1) * 0.27]), glow: 'eye', col: '#a8e03a', h: 0.03, tris: 40, loose: true, cull: false, noAO: true });
  return [...p, b.part({ name: 'moss beard', sway: () => 0.01 })];
} });
/** Boarded breach: crisscrossed planks, dark behind. 4 m. */
export const crack = define({ kind: 'prop', size: [4.3, 2.2, 1.4], slack: 0.5, tris: 3200, options: { ground: 0, ao: 1.2 }, parts() {
  const R = rng(53), p: Part[] = [];
  for (const s of [-1, 1]) p.push({ name: 'peat', n: disp(at(fell(0.75, 1.05, 0.6, 15, 0.1, 5 + s, 0.5), [s * 1.5, 0.75, 0]), (x, y, z) => 0.05 * noise3(x * 4, y * 5, z * 4), 0.05), mat: 'stone', moss: 1, col: '#4a3b33', h: 0.06, tris: 260, loose: true });
  for (let i = 0; i < 7; i++) p.push(board(0.17, R.r(0.75, 0.98), 0.045, M.euler([-1.08 + i * 0.36, 0.85 + R.r(-0.05, 0.08), 0.02 * (i % 2)], [0, 0, R.r(-0.06, 0.06)]), { name: 'board', col: R.pick(DAMP), R, skew: 0.018, b: 0.016 }));
  p.push(batten([-1.4, 0.35, 0.13], [1.4, 1.45, 0.13], 0.12, 0.04, { name: 'board', col: WOOD.old, R, skew: 0.012 }), batten([-1.4, 1.5, 0.2], [1.4, 0.45, 0.2], 0.12, 0.04, { name: 'board', col: '#7a6650', R, skew: 0.012 }), { name: 'crack', n: at(box(1.25, 0.7, 0.02, 0.01), [0, 0.8, -0.08]), mat: 'plain', col: '#120d12', h: 0.06, tris: 20, loose: true });
  return p;
} });
