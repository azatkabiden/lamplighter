// The Snuffer's tower and roofs: masonry, parapet, wall going down, the city far below, gate, pillar with stairs, hall ribs and floor, dovecote, skylight, clockwork.
import { define, hex, mix, rng, TAU, V, type Frame, type Part, type Rng, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { batten, BRASS, GOLD, lathe, WOOD } from '../common/lib.ts';
import { cloth2, lampAt, mul, Q, X } from '../camp/kit.ts';
import { free, IRONY, kitOf, partsOf, pane, sconce, tiled, TILES, type Kit } from './street.ts';

const STONE = ['#6f7392', '#7b7f9c', '#636783', '#858aa4', '#5a5e78'], TRIM = '#a7a3b8', WARM = '#ffb964';
const tone = (c: string, q: number): V3 => V.mul(hex(c), q) as unknown as V3;
/** Masonry along X: through stones, the same face on both sides. */
function courses(k: Kit, F: Frame, hx: number, y0: number, y1: number, hz: number, rows: number, cols: number, R: Rng, dark = 1): void {
  const h = (y1 - y0) / rows, w = (2 * hx) / cols;
  for (let r = 0; r < rows; r++) for (let i = 0; i <= cols; i++) {
    const a = Math.max(-hx, -hx + (i - (r % 2 ? 0.5 : 0)) * w), b = Math.min(hx, -hx + (i + 1 - (r % 2 ? 0.5 : 0)) * w);
    if (b - a > 0.08) k.wall.add(mul(F, X([(a + b) / 2, y0 + (r + 0.5) * h, 0])), (b - a) / 2 - 0.012, h / 2 - 0.012, hz + R.r(-0.025, 0.025), tone(R.pick(STONE), dark * R.r(0.9, 1.12)), 0.7);
  }
}
/** Narrow slit window on face F. lit is always on. */
function slit(k: Kit, F: Frame, h: number, lit: boolean): void {
  (lit ? k.lamp : k.glass).add(mul(F, X([0, 0, 0.02])), 0.1, h, 0.02, lit ? WARM : pane(F));
  for (const s of [-1, 1]) k.wall.add(mul(F, X([s * 0.17, 0, 0.03])), 0.07, h + 0.05, 0.05, TRIM);
  k.wall.add(mul(F, X([0, h + 0.09, 0.03])), 0.24, 0.07, 0.06, TRIM).add(mul(F, X([0, -h - 0.08, 0.05])), 0.27, 0.05, 0.09, TRIM);
}
/** Round tower with masonry and a pointed cap. */
function drum(k: Kit, x: number, z: number, r: number, H: number, cap: number, R: Rng, N = 14): void {
  const rows = Math.round(H / 0.42), h = H / rows, at = X([x, 0, z]);
  k.wall.mesh(lathe([[r * 0.95, 0, 0.5], [r * 0.95, H, 0.8]], N, at), STONE[4]);
  for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) { const a = ((i + (j % 2) / 2) / N) * TAU; k.wall.add(mul(at, X([Math.sin(a) * r * 0.95, (j + 0.5) * h, Math.cos(a) * r * 0.95], [0, a, 0])), Math.tan(Math.PI / N) * r - 0.012, h / 2 - 0.012, r * 0.09 + R.r(-0.012, 0.012), tone(R.pick(STONE), R.r(0.9, 1.12)), 0.7); }
  k.wall.mesh(lathe([[r, H - 0.2, 0.6, 0.6], [r * 1.18, H, 0.9, 0.8], [r * 1.18, H + 0.16, 1, 0.8], [0.001, H + 0.17, 0.9]], N, at), TRIM);
  if (!cap) return;
  const top = H + cap;
  k.tile.mesh(lathe([[r * 1.2, H + 0.12, 0.5], [0.02, top, 1]], 12, at), '#22384a');
  for (let q = 0; q < 8; q++) { const t = (q + 0.5) / 8, m = Math.max(5, Math.round(15 * (1 - t))), rr = r * 1.26 * (1 - t) + 0.03, a = Math.atan2(cap, r * 1.26); for (let i = 0; i < m; i++) { const w = ((i + (q % 2) * 0.5) / m) * TAU; k.tile.add(mul(at, X([Math.sin(w) * rr, mix(H + 0.12, top, t), Math.cos(w) * rr], [0, w, 0]), X([0, 0, 0], [a - 0.1, 0, 0])), Math.tan(Math.PI / m) * (rr + 0.13), 0.022, cap / 13 + 0.09, tone(R.pick(TILES[2]), R.r(0.86, 1.12))); } }
  k.metal.mesh(lathe([[0.04, top - 0.1, 1], [0.1, top + 0.06, 1], [0.03, top + 0.16, 1], [0.001, top + 0.55, 1]], 6, at), GOLD);
}

/** Tower wall instead of houses: 2.4 m, matching faces. Slits go out and light up with the city windows. */
export const keep = (n: number): Defined => define({ kind: 'prop', size: [2.5, 3.1, 2.1], slack: 0.5, tris: 2200, lods: 2, options: { ground: 0, ao: 1.3 }, parts(lod) {
  const k = kitOf(), R = rng(901 + n), I = X([0, 0, 0]);
  k.wall.add(X([0, 1.2, 0]), 1.17, 1.2, 0.84, STONE[4]);
  courses(k, I, 1.2, 0, 2.45, 0.92, lod ? 3 : 6, lod ? 2 : 4, R);
  k.wall.add(X([0, 2.52, 0]), 1.2, 0.08, 1.0, TRIM).add(X([0, 0.12, 0]), 1.2, 0.14, 0.99, STONE[2]);
  for (const x of [-0.72, 0.48]) for (const z of [-0.78, 0.78]) k.wall.add(X([x, 2.8, z]), 0.34, 0.22, 0.16, tone(STONE[1], R.r(0.95, 1.08))).add(X([x, 3.04, z]), 0.39, 0.04, 0.21, TRIM);
  for (let i = 0; i < 3; i++) k.wall.add(X([-0.8 + i * 0.8, 2.61, 0]), 0.385, 0.02, 0.6, tone(STONE[4], R.r(0.85, 1.05)));
  for (const s of [0, Math.PI]) slit(k, mul(X([0, 0, 0], [0, s, 0]), X([n ? 0 : 0.5, 1.4, 0.93])), 0.42, false);
  return free(partsOf(k));
} });
/** Stone tower pillar instead of an advertising column: r 0.75, a fire bowl on top. */
export const column = define({ kind: 'prop', size: [1.8, 2.9, 1.8], slack: 0.4, tris: 1600, options: { ground: 0, ao: 1.2 }, parts() {
  const k = kitOf(), R = rng(906); drum(k, 0, 0, 0.68, 2.0, 0, R, 8); k.wall.add(X([0, 0.12, 0]), 0.85, 0.14, 0.85, STONE[2]);
  return free([...partsOf(k), { name: 'bowl', mesh: lathe([[0.2, 2.14, 0.6], [0.16, 2.25, 1], [0.48, 2.5, 1, 0.8], [0.4, 2.52, 0.8], [0.001, 2.42, 0.7]], 10), mat: 'metal', col: BRASS }, { name: 'fire', mesh: lathe([[0.26, 2.46, 1], [0.28, 2.6, 1], [0.1, 2.82, 1], [0.001, 2.98, 1]], 6), glow: 'fire', col: '#ff9a3c', noAO: true }]);
} });
/** Parapet along the tower edge: 2.4 m, waist-high merlons. */
export const parapet = (n: number): Defined => define({ kind: 'prop', size: [2.5, 1.15, 0.8], slack: 0.5, tris: 900, lods: 2, options: { ground: 0, ao: 1.1 }, parts(lod) {
  const k = kitOf(), R = rng(911 + n);
  courses(k, X([0, 0, 0]), 1.2, -0.1, 0.56, 0.3, 2, lod ? 2 : 4, R);
  k.wall.add(X([0, 0.61, 0]), 1.21, 0.055, 0.37, TRIM);
  for (const x of n ? [-0.6, 0.6] : [0]) k.wall.add(X([x, 0.86, 0]), 0.33, 0.21, 0.29, tone(STONE[1], R.r(0.92, 1.1))).add(X([x, 1.09, 0]), 0.38, 0.045, 0.35, TRIM);
  return free(partsOf(k));
} });
/** Tower face below the edge: top at zero, face toward +Z, 7.5 m down, stacked one under another. 2: with a buttress. */
export const skirt = (n: number): Defined => define({ kind: 'prop', size: [2.5, 7.5, 1.2], slack: 0.6, tris: 1500, lods: 2, options: { ground: -9 }, parts(lod) {
  const k = kitOf(), R = rng(921 + n), I = X([0, 0, 0]);
  k.wall.add(X([0, -3.75, -0.1]), 1.2, 3.7, 0.32, tone(STONE[4], 0.6));
  courses(k, I, 1.2, -7.5, -0.1, 0.36, lod ? 5 : 12, lod ? 2 : 3, R, 0.9);
  for (const y of [-0.1, -3.9]) k.wall.add(X([0, y, 0.08]), 1.21, 0.1, 0.42, TRIM);
  for (const x of [-0.9, -0.3, 0.3, 0.9]) k.wall.add(X([x, -0.38, 0.3]), 0.12, 0.2, 0.2, TRIM);
  if (n < 2) slit(k, X([n ? 0.4 : -0.35, n ? -2.6 : -4.1, 0.38]), 0.5, false);
  if (n === 1) slit(k, X([-0.4, -6, 0.38]), 0.5, false);
  if (n === 2) k.wall.add(X([0, -3.8, 0.45]), 0.34, 3.7, 0.3, tone(STONE[0], 0.85)).add(X([0, -0.7, 0.4]), 0.42, 0.18, 0.36, TRIM);
  return free(partsOf(k));
} });
/** City far below, 7×7 m: roofs and window lights. Seen only from above. */
export const below = (n: number): Defined => define({ kind: 'prop', size: [7, 3.2, 7], slack: 0.9, tris: 3600, lods: 2, options: { ground: 0, ao: 1.6 }, parts(lod) {
  const k = kitOf(), R = rng(931 + n);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
    if (i === 1 && j === n) { k.metal.add(X([0, 0.7, (j - 1) * 2.3]), 0.04, 0.7, 0.04, IRONY); k.lamp.mesh(lathe([[0.05, 1.35, 1], [0.17, 1.5, 1], [0.12, 1.72, 1], [0.001, 1.8, 1]], 6, X([0, 0, (j - 1) * 2.3])), WARM); continue; }
    const w = R.r(0.75, 0.98), d = R.r(0.66, 0.85), h = R.r(0.9, 1.9), top = h + R.r(0.7, 1), F = X([(i - 1) * 2.3 + R.r(-0.16, 0.16), 0, (j - 1) * 2.3 + R.r(-0.16, 0.16)], [0, (R() < 0.5 ? 0 : Q) + R.r(-0.1, 0.1), 0]), T = TILES[Math.floor(R() * 4)];
    k.wall.add(mul(F, X([0, h / 2, 0])), w, h / 2, d, R.pick(['#8a7f94', '#7c86a0', '#9a8a86']));
    tiled(k, F, w + 0.12, d + 0.16, top, h - 0.08, 3, 4, T, R, lod ? 2 : 0);
    k.wall.add(mul(F, X([w * 0.5, top, 0.2])), 0.13, 0.32, 0.13, '#7a5450');
    for (const s of [0, Math.PI]) for (const x of [-0.42, 0.1, 0.5]) { const W = mul(F, X([0, 0, 0], [0, s, 0]), X([x, h * 0.62, d + 0.01])); k.glass.add(W, 0.12, 0.17, 0.02, pane(W)); }
  }
  return free(partsOf(k));
} });
/** Tower gate: two round towers on the sides, a 4.4 m passage along Z, a raised portcullis above and a burning lantern sign. */
export const gatehouse = define({ kind: 'house', size: [10.6, 7.8, 3.4], slack: 1, tris: 14000, options: { ground: 0, ao: 1.8 }, parts() {
  const k = kitOf(), R = rng(941), p: Part[] = [];
  for (const s of [-1, 1]) { drum(k, s * 3.75, 0, 1.4, 5.0, 2.2, R); for (const f of [0, Math.PI]) { slit(k, mul(X([s * 3.75, 0, 0], [0, f, 0]), X([0, 3.7, 1.36])), 0.45, true); p.push(...lampAt(mul(X([0, 0, 0], [0, f, 0]), X([s * 2.35, 2.75, 1.25])), 1)); k.metal.add(mul(X([0, 0, 0], [0, f, 0]), X([s * 2.35, 2.8, 0.95])), 0.03, 0.03, 0.32, IRONY); } }
  for (let i = 0; i < 13; i++) { const a = ((i + 0.5) / 13) * Math.PI; k.wall.add(X([Math.cos(a) * 2.45, 2.55 + Math.sin(a) * 1.35, 0], [0, 0, a - Q]), 0.32, 0.26, 0.82, i % 2 ? TRIM : STONE[3]); }
  for (const s of [-1, 1]) k.wall.add(X([s * 2.45, 1.25, 0]), 0.26, 1.3, 0.8, STONE[1]);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const x = -2.4 + i * 0.6 + (r % 2 ? 0.15 : 0), y = 3.35 + r * 0.46; if (y - 0.2 > 2.75 + 1.3 * Math.sqrt(Math.max(0, 1 - (x / 2.6) ** 2)) || r > 1) k.wall.add(X([x, y, 0]), 0.29, 0.22, 0.68 + R.r(-0.02, 0.02), tone(R.pick(STONE), R.r(0.9, 1.1)), 0.7); }
  k.wall.add(X([0, 5.05, 0]), 2.7, 0.09, 0.82, TRIM); for (const x of [-1.9, -0.65, 0.65, 1.9]) k.wall.add(X([x, 5.4, 0]), 0.36, 0.27, 0.72, STONE[1]).add(X([x, 5.7, 0]), 0.42, 0.05, 0.8, TRIM);
  for (let i = -4; i <= 4; i++) { k.metal.add(X([i * 0.45, 3.35, 0]), 0.045, 0.62, 0.045, IRONY); k.metal.mesh(lathe([[0.07, 2.72, 1], [0.001, 2.48, 1]].reverse() as V3[], 4, X([i * 0.45, 0, 0])), IRONY); } for (const y of [3.0, 3.5]) k.metal.add(X([0, y, 0]), 2.0, 0.04, 0.05, IRONY);
  for (const f of [0, Math.PI]) { const F = mul(X([0, 0, 0], [0, f, 0]), X([0, 4.42, 0.74])); k.metal.mesh(lathe([[0.62, -0.04, 0.8, 0.6], [0.62, 0.06, 1, 0.8], [0.48, 0.06, 1, 0.8], [0.48, -0.02, 0.8]], 18, mul(F, X([0, 0, 0], [Q, 0, 0]))), GOLD); k.lamp.add(mul(F, X([0, 0, 0.02])), 0.17, 0.25, 0.03, WARM); for (const y of [-0.3, 0.3]) k.metal.add(mul(F, X([0, y, 0.03])), 0.23, 0.045, 0.05, GOLD); for (const x of [-0.19, 0.19]) k.metal.add(mul(F, X([x, 0, 0.04])), 0.025, 0.28, 0.03, GOLD); }
  return free([...p, ...partsOf(k)]);
} });
/** Tower pillar r 2.1 with an outer stair (to r 3): one and a half turns, windows lit, a deck with a fire on top. */
export const core = define({ kind: 'house', size: [6.2, 7.8, 6.2], slack: 1, tris: 16000, options: { ground: 0, ao: 1.8 }, parts() {
  const k = kitOf(), R = rng(951), n = 32, H = 5.4, p: Part[] = [];
  drum(k, 0, 0, 2.1, H + 0.3, 0, R, 18);
  for (let i = 0; i < n; i++) { const a = -0.5 + i * 0.277, y = 0.12 + (i / (n - 1)) * H, S = X([0, y, 0], [0, a, 0]); k.wall.add(mul(S, X([0, 0, 2.5])), 0.4, 0.09, 0.52, tone(R.pick([TRIM, '#b5b0c4', '#9895ac']), 1)).add(mul(S, X([0, -0.24, 2.4])), 0.38, 0.16, 0.36, STONE[2]); if (i % 2 === 0) k.metal.add(mul(S, X([0, 0.5, 2.94])), 0.028, 0.45, 0.028, IRONY); k.metal.add(mul(S, X([0, 0.95, 2.94], [0, 0, Math.atan2(H / n, 0.8)])), 0.42, 0.035, 0.045, GOLD); }
  for (const [a, y] of [[0.9, 1.5], [2.4, 1.2], [3.8, 1.4], [5.3, 3.4], [0.6, 4.4], [2.6, 4.6], [4.2, 4.9]]) slit(k, X([Math.sin(a) * 2.2, y, Math.cos(a) * 2.2], [0, a, 0]), 0.42, true);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; k.wall.add(X([Math.sin(a) * 2.2, H + 0.72, Math.cos(a) * 2.2], [0, a, 0]), 0.42, 0.26, 0.17, STONE[1]).add(X([Math.sin(a) * 2.2, H + 1.0, Math.cos(a) * 2.2], [0, a, 0]), 0.47, 0.045, 0.23, TRIM); }
  p.push({ name: 'bowl', mesh: lathe([[0.3, H + 0.45, 0.6], [0.2, H + 0.9, 1], [0.75, H + 1.25, 1, 0.8], [0.62, H + 1.28, 0.8], [0.001, H + 1.15, 0.7]], 12), mat: 'metal', col: BRASS }, { name: 'fire', mesh: lathe([[0.45, H + 1.2, 1], [0.5, H + 1.45, 1], [0.2, H + 1.95, 1], [0.001, H + 2.3, 1]], 7), glow: 'fire', col: '#ff9a3c', noAO: true });
  return free([...p, ...partsOf(k)]);
} });
/** Lantern room rib: stands at the edge, curves toward +Z, window framing of 6.2 m between ribs. low: a stub on the side nearer the camera. */
export const rib = (low: boolean): Defined => define({ kind: 'house', size: low ? [1.2, 1.6, 1.2] : [6.4, 8, 5.6], slack: 1, tris: low ? 1400 : 3200, options: { ground: 0, ao: 1.5 }, parts() {
  const k = kitOf(), H = low ? 1.3 : 4.2, W = 3.12;
  k.wall.add(X([0, 0.5, 0]), 0.52, 0.6, 0.52, STONE[1]).add(X([0, 1.14, 0]), 0.6, 0.07, 0.6, TRIM);
  if (low) { k.metal.mesh(lathe([[0.2, 1.2, 1], [0.13, 1.4, 1], [0.24, 1.52, 1, 0.8], [0.001, 1.6, 1]], 8), GOLD); return free(partsOf(k)); }
  const P: V3[] = [[0, 1.1, 0], [0, 2.6, 0], [0, H, 0.05], [0, 5.5, 0.5], [0, 6.6, 1.4], [0, 7.3, 2.8], [0, 7.7, 4.4]], p: Part[] = [];
  for (let i = 1; i < P.length; i++) { p.push(batten(P[i - 1], P[i], 0.2 - i * 0.012, 0.3 - i * 0.02, { name: 'rib', mat: 'metal', col: '#7484a4', z: [1, 0, 0], b: 0.04 }), batten(V.add(P[i - 1], [0, 0, 0.27 - i * 0.018]) as V3, V.add(P[i], [0, 0, 0.27 - i * 0.018]) as V3, 0.06, 0.05, { name: 'stripe', mat: 'metal', col: GOLD, z: [1, 0, 0] })); }
  // post with a little lantern and stained glass below: in the dark they read the hall wall
  k.wall.mesh(lathe([[0.36, 1.2, 0.8], [0.3, 1.4, 1], [0.29, 3.7, 1], [0.42, 3.95, 0.9, 0.7], [0.42, 4.1, 1, 0.8]], 10), TRIM); k.metal.mesh(lathe([[0.33, 2.45, 1], [0.37, 2.5, 1, 0.8], [0.37, 2.6, 1, 0.8], [0.33, 2.65, 1]], 10), GOLD); sconce(k, X([0, 3.1, 0.26]));
  const glass = kitOf().tile, C = ['#5a62c8', '#8a4a9c', '#d0843c', '#3f86a8', '#b84a6a']; for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) glass.add(X([[-2.58, -1.55, -0.72, 0.72, 1.55, 2.58][i], 1.6 + j * 0.5, 0]), i === 2 || i === 3 ? 0.29 : 0.49, 0.235, 0.015, C[(i * 2 + j * 3) % 5]); p.push(...glass.part({ name: 'stained glass', mat: 'gem', shine: 0.42, noAO: true }));
  for (const y of [1.15, H]) k.metal.add(X([0, y, 0.02]), W, y > 2 ? 0.13 : 0.07, y > 2 ? 0.16 : 0.1, y > 2 ? BRASS : '#4c5a72');
  for (const y of [2.15, 3.15]) k.metal.add(X([0, y + 0.2, 0]), W, 0.03, 0.03, '#4c5a72');
  for (const x of [-3.1, -2.07, -1.03, 1.03, 2.07, 3.1]) k.metal.add(X([x, (H + 1.1) / 2, 0]), 0.03, (H - 1.1) / 2, 0.03, '#4c5a72');
  k.metal.mesh(lathe([[0.3, H - 0.25, 0.8], [0.34, H, 1, 0.8], [0.2, H + 0.25, 1]], 8), GOLD);
  return free([...p, ...partsOf(k)]);
} });
/** Hall floor at half size (the scene places it ×2, r 14.8): slab rings, brass hoops and eight rays to the lamps. */
export const hallFloor = define({ kind: 'house', size: [14.9, 0.08, 14.9], slack: 0.6, tris: 9000, options: { ground: -1 }, parts() {
  const k = kitOf(), R = rng(961), C = [['#4d4a6c', '#575478', '#46435f'], ['#5f6284', '#6a6d90', '#565978']], rings = [1.6, 2.45, 3.3, 4.15, 5, 5.85, 6.7, 7.4];
  for (let i = 1; i < rings.length; i++) { const a0 = rings[i - 1], a1 = rings[i], r = (a0 + a1) / 2, n = 8 * Math.round((TAU * r) / 8 / 0.85); for (let j = 0; j < n; j++) { const a = ((j + 0.5) / n) * TAU; k.wall.add(X([Math.sin(a) * r, 0.012 + R.r(-0.002, 0.002), Math.cos(a) * r], [0, a, 0]), Math.tan(Math.PI / n) * r - 0.006, 0.015, (a1 - a0) / 2 - 0.022, tone(R.pick(C[i % 2]), R.r(0.92, 1.1)), 0.6); } }
  for (const r of [1.6, 4.15, 6.7]) { const n = Math.round(r * 10); for (let j = 0; j < n; j++) { const a = ((j + 0.5) / n) * TAU; k.metal.add(X([Math.sin(a) * r, 0.022, Math.cos(a) * r], [0, a, 0]), Math.tan(Math.PI / n) * r, 0.012, 0.03, GOLD); } }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.62; for (const s of [-1, 1]) k.metal.add(X([Math.sin(a) * 2.875, 0.026, Math.cos(a) * 2.875], [0, a + s * 0.035, 0]), 0.022, 0.01, 1.25, BRASS); }
  return free(partsOf(k));
} });
/** Round skirt under the hall: one tower wall over the whole arc, r 7.98 and 7.9 m down (the scene places it twice as large). Downward the stone fades into the night haze color. */
export const hallSkirt = define({ kind: 'house', size: [16, 7.95, 16], slack: 0.3, tris: 9000, options: { ground: -99 }, parts() {
  const k = kitOf(), R = rng(951), N = 72, rows = 17, H = 7.8, h = H / rows, da = TAU / N, haze = hex('#232650') as V3, r0 = 7.86;
  k.wall.mesh(lathe([[7.8, -H, 0.4], [7.8, -0.05, 0.6]], N), '#2c2d3e');
  const slab = (a: number, y: number, hw: number, hh: number, r: number, col: V3): void => { const s = Math.sin(a), c = Math.cos(a), P = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]]; k.wall.b.add({ pos: P.flatMap(([u, v]) => [s * r + c * u, y + v, c * r - s * u]), nor: P.flatMap(() => [s, 0, c]), paint: P.flatMap(([u, v]) => [((a * r) % 4) + u, y + v, 0]), ao: [1, 1, 1, 1], edge: [0.6, 0.6, 0.6, 0.6], gap: [0, 0, 0, 0], idx: [0, 1, 2, 0, 2, 3] }, col); k.wall.n++; };
  for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) { const y = -(j + 0.5) * h - 0.05, t = Math.min(1, (j / rows) ** 1.3 * 1.15); slab((i + (j % 2) / 2) * da, y, Math.tan(da / 2) * r0 - 0.012, h / 2 - 0.012, r0 + R.r(-0.02, 0.02), V.mix(tone(R.pick(STONE), R.r(0.72, 0.95)), haze, t) as unknown as V3); }
  k.wall.mesh(lathe([[7.86, -0.42, 0.6], [7.98, -0.32, 0.9, 0.8], [7.98, -0.05, 1, 0.8], [7.5, -0.045, 0.9]], N), TRIM);
  k.wall.mesh(lathe([[7.86, -3.2, 0.6], [7.95, -3.12, 0.9, 0.8], [7.95, -2.98, 1, 0.8], [7.86, -2.92, 0.9]], N), '#5c5c80');
  for (let i = 0; i < 24; i++) { const a = ((i + 0.5) / 24) * TAU, F = X([0, 0, 0], [0, a, 0]); for (const u of [-0.75, 0, 0.75]) k.wall.add(mul(F, X([u, -0.56, 7.86])), 0.075, 0.13, 0.1, TRIM); for (const y of i % 2 ? [-1.75] : [-2.2, -4.4]) { const W = mul(F, X([0, y, 7.89])); k.glass.add(W, 0.07, 0.24, 0.012, pane(W)); k.wall.add(mul(W, X([0, 0.29, 0.02])), 0.13, 0.035, 0.035, TRIM).add(mul(W, X([0, -0.28, 0.02])), 0.13, 0.03, 0.045, TRIM); } }
  return free(partsOf(k));
} });
/** Dovecote 3.6×3.2, 5.6 m: plank house on stilts, three rows of entrance holes, perches, a ladder, a lit round window. */
export const loft = define({ kind: 'house', size: [4.9, 6.2, 5.2], slack: 1, tris: 15000, options: { ground: 0, ao: 1.7 }, parts() {
  const k = kitOf(), R = rng(971), w = 1.7, d = 1.45, y0 = 1.35, h = 3.7, top = 5.3, p: Part[] = [];
  for (const x of [-1, 1]) for (const z of [-1, 1]) { k.wood.add(X([x * (w - 0.12), y0 / 2, z * (d - 0.12)]), 0.13, y0 / 2 + 0.03, 0.13, WOOD.dark); k.wood.add(X([x * (w - 0.45), y0 - 0.32, z * (d - 0.12)], [0, 0, x * 0.8]), 0.05, 0.42, 0.06, WOOD.dark); k.wall.add(X([x * (w - 0.12), 0.08, z * (d - 0.12)]), 0.24, 0.1, 0.24, TRIM); }
  k.wood.add(X([0, y0, 0]), w + 0.42, 0.07, d + 0.42, WOOD.mid).add(X([0, (y0 + h) / 2, 0]), w - 0.05, (h - y0) / 2, d - 0.05, '#3a2a30');
  for (const f of [0, 1, 2, 3]) {
    const S = X([0, 0, 0], [0, f * Q, 0]), W = f % 2 ? d : w, D = f % 2 ? w : d, m = Math.round(W * 6);
    for (let i = 0; i < m; i++) { const x = -W + ((i + 0.5) / m) * 2 * W, gab = f % 2 ? (1 - Math.abs(x) / (W + 0.35)) * (top - h) : 0, hh = (h - y0 + gab) / 2; k.wood.add(mul(S, X([x, y0 + hh, D])), W / m - 0.008, hh, 0.045, R.pick(['#c9b79a', '#bda98c', '#d6c6a8', '#b49f86'])); }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) { const x = (i - 1.5) * W * 0.46, F = mul(S, X([x, y0 + 0.5 + r * 0.66, D + 0.045])); if (f === 0 && r < 2 && (i === 1 || i === 2)) continue; k.tile.mesh(lathe([[0.15, 0, 1], [0.001, 0.012, 1]], 10, mul(F, X([0, 0, 0], [Q, 0, 0]))), '#1d1a2a'); k.wood.add(mul(F, X([0, 0.19, 0.03])), 0.19, 0.03, 0.05, '#7a4630').add(mul(F, X([0, -0.19, 0.1])), 0.21, 0.025, 0.12, '#7a4630'); }
    for (const x of [-W, W]) k.wood.add(mul(S, X([x, (y0 + h) / 2, D])), 0.08, (h - y0) / 2, 0.08, '#7a4630');
  }
  const F = X([0, y0 + 0.86, d + 0.05]); k.wood.add(F, 0.42, 0.72, 0.03, '#3f7f7c').add(mul(F, X([0, 0.76, 0.03])), 0.5, 0.06, 0.08, '#7a4630');
  for (const s of [-1, 1]) { const E = mul(X([0, 0, 0], [0, s * Q, 0]), X([0, h + 0.55, w + 0.07])); k.lamp.mesh(lathe([[0.27, 0, 1], [0.001, 0.02, 1]], 14, mul(E, X([0, 0, 0], [Q, 0, 0]))), WARM); k.metal.mesh(lathe([[0.25, -0.02, 1], [0.35, 0.02, 1, 0.8], [0.35, 0.07, 1, 0.8], [0.26, 0.07, 1]], 14, mul(E, X([0, 0, 0], [Q, 0, 0]))), BRASS); k.wood.add(mul(X([s * (w + 0.95), 2.9, 0]), X([0, 0, 0], [Q, 0, 0])), 0.035, 1.1, 0.035, WOOD.light).add(X([s * (w + 0.5), 2.86, 0.9]), 0.48, 0.035, 0.035, WOOD.dark).add(X([s * (w + 0.5), 2.86, -0.9]), 0.48, 0.035, 0.035, WOOD.dark); }
  tiled(k, X([0, 0, 0]), w + 0.36, d + 0.45, top + 0.05, h - 0.28, 7, 9, TILES[2], R);
  for (const s of [-1, 1]) k.wood.add(X([s * 0.36, y0 / 2 - 0.02, d + 0.85], [-0.62, 0, 0]), 0.045, 0.9, 0.05, WOOD.light); for (let i = 0; i < 5; i++) k.wood.add(X([0, 0.18 + i * 0.27, d + 1.3 - i * 0.19]), 0.36, 0.03, 0.05, WOOD.light);
  k.metal.add(X([0, top + 0.5, 0]), 0.025, 0.45, 0.025, IRONY).add(X([0, top + 0.72, 0]), 0.42, 0.02, 0.02, GOLD).add(X([-0.3, top + 0.82, 0], [0, 0, 0.5]), 0.16, 0.1, 0.015, GOLD);
  p.push(...lampAt(X([0.75, y0 + 1.75, d + 0.42]), 0.9)); k.metal.add(X([0.75, y0 + 1.8, d + 0.2]), 0.025, 0.025, 0.24, IRONY);
  return free([...p, ...partsOf(k)]);
} });
/** Roof skylight 4×3: a glass house over someone's workshop, a light on inside. */
export const skylight = define({ kind: 'prop', size: [4.2, 2.8, 3.2], slack: 0.6, tris: 4200, options: { ground: 0, ao: 1.3 }, parts() {
  const k = kitOf(), R = rng(981), w = 1.95, d = 1.42, h = 0.95, top = 2.2;
  courses(k, X([0, 0, d - 0.12]), w, 0, 0.5, 0.14, 2, 7, R); courses(k, X([0, 0, -d + 0.12]), w, 0, 0.5, 0.14, 2, 7, R); for (const s of [-1, 1]) courses(k, X([s * (w - 0.12), 0, 0], [0, Q, 0]), d - 0.2, 0, 0.5, 0.14, 2, 5, R);
  k.wall.add(X([0, 0.54, 0]), w + 0.08, 0.05, d + 0.08, TRIM); k.tile.add(X([0, 0.76, 0]), w - 0.1, 0.18, d - 0.1, '#c87a2c');
  const L = Math.hypot(d, top - h), a = Math.atan2(top - h, d); for (const s of [0, Math.PI]) { const B = mul(X([0, top, 0], [0, s, 0]), X([0, 0, 0], [a, 0, 0])); k.tile.add(mul(B, X([0, -0.03, L / 2])), w - 0.06, 0.01, L / 2, '#d08a38'); for (let i = 0; i <= 6; i++) k.metal.add(mul(B, X([-w + (i / 6) * 2 * w, 0.01, L / 2])), i % 6 ? 0.035 : 0.07, 0.045, L / 2 + 0.05, i % 6 ? '#3c5a66' : '#4c7078'); for (const t of [0.34, 0.68]) k.metal.add(mul(B, X([0, 0.01, L * t])), w, 0.03, 0.025, '#3c5a66'); k.metal.add(mul(B, X([0, 0, L])), w + 0.06, 0.07, 0.07, '#4c7078'); }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const q = i / 5 + 0.1, H = (top - h) * q; for (const z of [-1, 1]) { k.tile.add(X([s * (w - 0.04), h + H / 2 - 0.05, z * d * (1 - q)]), 0.01, H / 2 + 0.05, d * 0.1, '#b86e2a'); k.metal.add(X([s * w, h + H / 2, z * d * (1 - q + 0.1)]), 0.03, H / 2 + 0.05, 0.025, '#3c5a66'); } }
  k.metal.add(X([0, top + 0.05, 0]), w + 0.12, 0.07, 0.08, '#5fae98'); for (const s of [-1, 0, 1]) k.metal.mesh(lathe([[0.06, top + 0.08, 1], [0.1, top + 0.2, 1], [0.03, top + 0.3, 1], [0.001, top + 0.52, 1]], 6, X([s * w * 0.95, 0, 0])), GOLD);
  return free([...partsOf(k).filter((q) => q.name !== 'tiles'), ...k.tile.part({ name: 'glass', mat: 'gem', shine: 0.32, noAO: true })]);
} });
/** Gear: axis along Z. */
const gear = (k: Kit, F: Frame, r: number, teeth: number, col: string): void => { k.metal.mesh(lathe([[r * 0.72, -0.1, 0.8, 0.6], [r, -0.1, 1, 0.8], [r, 0.1, 1, 0.8], [r * 0.72, 0.1, 1, 0.8], [r * 0.72, -0.1, 0.8]], Math.max(16, teeth), mul(F, X([0, 0, 0], [Q, 0, 0]))), col); for (let i = 0; i < teeth; i++) { const a = (i / teeth) * TAU; k.metal.add(mul(F, X([Math.sin(a) * r * 1.05, Math.cos(a) * r * 1.05, 0], [0, 0, -a])), r * 1.6 / teeth, r * 0.09, 0.09, col); } for (let i = 0; i < 3; i++) k.metal.add(mul(F, X([0, 0, 0], [0, 0, (i / 3) * Math.PI])), r * 0.06, r * 0.75, 0.05, col); k.metal.mesh(lathe([[r * 0.2, -0.14, 1, 0.8], [r * 0.2, 0.16, 1, 0.8], [0.001, 0.18, 1]], 10, mul(F, X([0, 0, 0], [Q, 0, 0]))), GOLD); };
/** Tower clockwork 5×4: steel frame, gears on two sides, weights. Instead of houses inside the tower. */
export const works = define({ kind: 'house', size: [5.2, 4.4, 4.2], slack: 1, tris: 9000, options: { ground: 0, ao: 1.6 }, parts() {
  const k = kitOf(), R = rng(991), p: Part[] = [];
  courses(k, X([0, 0, 0]), 2.45, 0, 0.62, 1.9, 2, 5, R); k.wall.add(X([0, 0.66, 0]), 2.52, 0.06, 1.97, TRIM);
  for (const x of [-2.2, 2.2]) for (const z of [-1.6, 1.6]) { k.metal.add(X([x, 2.2, z]), 0.11, 1.55, 0.11, '#4c5a72'); k.metal.mesh(lathe([[0.17, 3.72, 1], [0.24, 3.86, 1, 0.8], [0.001, 4.15, 1]], 8, X([x, 0, z])), GOLD); } for (const z of [-1.6, 1.6]) for (const y of [0.85, 3.65]) k.metal.add(X([0, y, z]), 2.2, 0.09, 0.09, '#4c5a72'); for (const x of [-2.2, 2.2]) k.metal.add(X([x, 3.65, 0]), 0.09, 0.09, 1.6, '#4c5a72');
  for (const s of [0, Math.PI]) { const S = X([0, 0, 0], [0, s, 0]); gear(k, mul(S, X([-0.75, 2.2, 1.35])), 1.2, 22, BRASS); gear(k, mul(S, X([1.02, 2.78, 1.35])), 0.62, 12, '#9a6a3a'); gear(k, mul(S, X([1.15, 1.55, 1.2])), 0.52, 10, '#7f8aa4'); }
  k.metal.add(X([-0.75, 2.2, 0]), 0.09, 0.09, 1.4, IRONY); for (const x of [0.2, 0.9]) { k.metal.add(X([x, 3.0, 0]), 0.02, 0.65, 0.02, GOLD); k.metal.mesh(lathe([[0.001, 1.3, 1], [0.24, 1.4, 1, 0.8], [0.24, 2.25, 1, 0.8], [0.001, 2.36, 1]], 12, X([x, 0, 0])), GOLD); } for (const s of [-1, 1]) sconce(k, mul(X([0, 0, 0], [0, s * Q, 0]), X([0, 3.35, 2.2])));
  return free([...p, ...partsOf(k)]);
} });
/** Banners on a 5 m rope, top at zero: blue cloth with a golden lantern. Instead of laundry inside the tower. */
export const banners = define({ kind: 'prop', size: [4.2, 1.9, 0.4], slack: 0.6, tris: 1700, options: { ground: -3 }, parts() {
  const k = kitOf(), p: Part[] = [];
  [-1.45, 0, 1.45].forEach((x, i) => { const L = i === 1 ? 1.8 : 1.45; p.push({ name: 'banner', mesh: cloth2((u, v): V3 => [x + (u - 0.5) * 1.05, -v * (L - 0.3 * Math.abs(u - 0.5) * 2 * v), 0.05 * Math.sin(u * 6 + v * 3 + i)], 5, 6), mat: 'cloth', col: i === 1 ? '#7a3a5c' : '#3a4a82', tuck: true }); for (const s of [-1, 1]) { k.lamp.add(X([x, -0.72, s * 0.085]), 0.11, 0.17, 0.01, '#e8a848'); for (const y of [-0.5, -0.94]) k.metal.add(X([x, y, s * 0.085]), 0.17, 0.03, 0.015, GOLD); } k.wood.add(X([x, 0, 0]), 0.56, 0.035, 0.035, WOOD.dark); });
  return free([...p, ...partsOf(k)]);
} });
