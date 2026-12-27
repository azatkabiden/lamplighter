// Marsh buildings: tiled roofs of a sunken village, belfry, chapel, stilt hut, a stump of the marsh beacon.
import { at, box, cone, cut, define, fell, finish, empty, M, node, prism, rng, stone, sub, torus, tube, U, V, type Frame, type Mesh, type Part, type Rng, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { batten, beam, board, Bunch, GOLD, hangLamp, iron, lathe, linear, ribbon, shade } from '../common/lib.ts';
import { rubble, wedge } from '../common/stones.ts';
import { DAMP } from './shores.ts';

const Q = Math.PI / 2;
/** Marsh stone: greenish gray. */
export const MOLD = ['#7c8480', '#6b7674', '#8b8d83', '#747d72', '#66706f', '#8a857c'];
const TILE = ['#96503f', '#a35c49', '#80483c', '#8c5a4a', '#6e4a42', '#66664a'];

/** Grooved tile: arched top, end with thickness. Y axis up the slope, Z outward. */
function tile(X: Frame, w: number, l: number): Mesh {
  const m = empty(), n = 4, put = (p: V3, edge: number, ao: number): number => { m.pos.push(...M.pt(X, p)); m.paint.push(p[0], p[1], 0); m.ao.push(ao); m.edge.push(edge); m.gap.push(0); return m.pos.length / 3 - 1; };
  const z = (i: number): number => 0.055 * Math.sin((i / n) * Math.PI), x = (i: number): number => -w + (2 * w * i) / n, id: number[][] = [];
  for (let i = 0; i <= n; i++) id.push([put([x(i), l, z(i) * 0.8], 0, 0.55), put([x(i), -l, z(i) + 0.012], 0.6, 1), put([x(i), -l, z(i) - 0.03], 0, 0.5)]);
  for (let i = 0; i < n; i++) { const [a, b, c] = id[i], [d, e, f] = id[i + 1]; m.idx.push(b, e, d, b, d, a, c, f, e, c, e, b); }
  return Object.assign(finish(m), { edge: m.edge.slice(), ao: m.ao });
}
/** Slope: tile rows, battens and a dark inside. X: Y axis up the slope from the eave, Z outward. hole: return true where the tiles have crumbled. */
export function slope(X: Frame, half: number, len: number, R: Rng, o: { hole?: (x: number, y: number) => boolean; w?: number; tris?: number } = {}): Part[] {
  const w = o.w ?? 0.17, l = 0.26, nx = Math.round(half / w), ny = Math.round(len / (l * 1.5)), sx = half / nx, sy = len / ny, tiles = new Bunch(), p: Part[] = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = -half + (2 * i + 1) * sx, y = (j + 0.5) * sy; if (o.hole?.(x, y)) continue; const c = linear(R.pick(TILE)); tiles.add(tile(M.mul(X, M.euler([x, y, 0.05 + R.r(0, 0.012)], [-0.09, 0, R.r(-0.035, 0.035)])), sx * 0.98, sy * 0.66), shade(c, R.r(0.8, 1.15))); }
  p.push(tiles.part({ name: 'tiles', mat: 'stone', moss: 0.8, group: 'solid', sway: undefined, noAO: false }));
  for (let j = 0; j <= Math.round(len / 0.5); j++) { const y = (j / Math.round(len / 0.5)) * len; p.push(batten(M.pt(X, [-half, y, 0]) as unknown as V3, M.pt(X, [half, y, 0]) as unknown as V3, 0.04, 0.025, { name: 'lathing', col: DAMP[1], z: M.dir(X, [0, 0, 1]) as unknown as V3 })); }
  for (let i = 0; i <= Math.round(half / 0.45); i++) { const x = -half + 0.06 + (i / Math.round(half / 0.45)) * (2 * half - 0.12); p.push(batten(M.pt(X, [x, -0.06, -0.08]) as unknown as V3, M.pt(X, [x, len, -0.08]) as unknown as V3, 0.055, 0.06, { name: 'rafter', col: DAMP[3], z: M.dir(X, [0, 0, 1]) as unknown as V3 })); }
  return p;
}
/** Two roof sides: ridge along X at height top, half sizes hx and hz (eave), rise H. */
function gable(B: Frame, hx: number, hz: number, top: number, H: number, R: Rng, hole?: (s: number) => (x: number, y: number) => boolean): Part[] {
  const len = Math.hypot(hz, H), a = Math.atan2(H, hz), p: Part[] = [];
  for (const s of [1, -1]) p.push(...slope(M.mul(B, M.mul(M.euler([0, top - H, 0], [0, s > 0 ? 0 : Math.PI, 0]), M.euler([0, 0, hz], [a - Q, 0, 0]))), hx, len, R, { hole: hole?.(s) }));
  const n = Math.round(hx / 0.24);
  for (let i = 0; i < n; i++) p.push({ name: 'ridge', mesh: lathe([[0.1, -0.27, 0.8, 0.6], [0.115, 0.25, 1, 0.8], [0.085, 0.27, 0.6]], 8, M.mul(B, M.euler([-hx + ((i + 0.5) * 2 * hx) / n, top + 0.03, 0], [0, 0, Q]))), mat: 'stone', col: R.pick(TILE), loose: true });
  return p;
}
const chimney = (B: Frame, x: number, z: number, y: number, rows: number, R: Rng): Part[] => [...Array.from({ length: rows * 2 }, (_, k): Part => { const i = k >> 1, s = k % 2 ? 1 : -1; return stone(0.27, 0.12, 0.13, M.mul(B, M.mul(M.euler([x, y + i * 0.245, z], [0, i % 2 ? Q : 0, 0]), M.euler([0, 0, s * 0.135], [0, s < 0 ? Math.PI : 0, 0]))), R, { colors: MOLD, tris: 80, loose: true }); }), stone(0.35, 0.055, 0.35, M.mul(B, M.euler([x, y + rows * 0.245 - 0.06, z])), R, { colors: MOLD, tris: 90, loose: true })];

/** Sunken house: roof and wall tops stick out of the water. Lies along X, 5×3.6 m, settled at an angle. k 1: roof broken through, rafters and light show. */
export const roof = (k: number): Defined => define({ kind: 'house', size: [5.6, 3.3, 4.6], slack: 0.9, tris: 16000, options: { ground: -0.4, ao: 1.5 }, parts() {
  const R = rng(k + 401), p: Part[] = [], B = M.euler([0, -0.15, 0], [0.05, 0, k ? -0.09 : 0.11]), HX = 2.2, HZ = 1.35, top = 2.15, H = 1.45, A = (x: number, y: number, z: number, r: V3 = [0, 0, 0]): Frame => M.mul(B, M.euler([x, y, z], r));
  const wall = top - H + 0.15;
  // walls: posts and planks, not needed below water
  for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) p.push(batten(M.pt(B, [-HX, -0.75 + i * 0.36, s * HZ]) as unknown as V3, M.pt(B, [HX, -0.75 + i * 0.36, s * HZ]) as unknown as V3, 0.17, 0.045, { name: 'log frame', col: R.pick(DAMP), R, skew: 0.012, b: 0.016 })); for (const x of [-HX, 0.2, HX]) p.push(board(0.1, 0.85, 0.1, A(x, -0.05, s * (HZ + 0.03)), { name: 'post', col: DAMP[1], b: 0.02 })); }
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const z = -HZ + 0.15 + i * ((2 * HZ - 0.3) / 8), h = wall + H * (1 - Math.abs(z) / (HZ + 0.25)) - 0.1, attic = Math.abs(z) < 0.3; if (attic) { p.push(board(0.03, 0.42, 0.16, A(s * HX, 0.3, z), { name: 'pincer', col: R.pick(DAMP) }), board(0.03, Math.max(0.05, (h - 1.4) / 2), 0.16, A(s * HX, (h + 1.4) / 2, z), { name: 'pincer', col: R.pick(DAMP) })); continue; } p.push(board(0.03, (h + 0.7) / 2, 0.16, A(s * HX, (h - 0.7) / 2, z), { name: 'pincer', col: R.pick(DAMP), R, skew: 0.012, b: 0.014 })); }
  for (const s of [-1, 1]) { p.push(board(0.012, 0.34, 0.3, A(s * (HX - 0.03), 1.06, 0), { name: 'window', glow: k ? undefined : 'window', col: k ? '#17131a' : '#ffffff', mat: 'plain', noAO: true })); for (const [y, z, a, b] of [[1.4, 0, 0.05, 0.42], [0.72, 0, 0.06, 0.45], [1.06, -0.36, 0.36, 0.05], [1.06, 0.36, 0.36, 0.05], [1.06, 0, 0.36, 0.025]]) p.push(board(0.05, a, b, A(s * (HX + 0.03), y, z), { name: 'mirror frame', col: DAMP[2] })); }
  p.push({ name: 'innards', n: at(box(HX - 0.08, 0.5, HZ - 0.08, 0.02), [0, -0.2, 0], [0.05, 0, k ? -0.09 : 0.11]), mat: 'plain', col: '#181418', h: 0.12, tris: 24, loose: true });
  const gone = (s: number) => (x: number, y: number): boolean => (k ? (s > 0 && Math.hypot((x - 0.55) / 0.85, (y - 1.0) / 0.62) < 1) || (s > 0 && x < -1.9 && y < 0.6) : s > 0 && Math.hypot((x + 1.5) / 0.42, (y - 0.5) / 0.4) < 1) || R() < 0.015;
  p.push(...gable(B, HX + 0.3, HZ + 0.4, top, H + 0.2, R, gone), ...chimney(B, k ? -1.35 : 1.3, -0.45, 1.5, 4, R));
  // floor beams show through the breach
  if (k) for (const x of [-0.4, 0.5, 1.4]) p.push(batten(M.pt(B, [x, 0.6, -HZ]) as unknown as V3, M.pt(B, [x, 0.6, HZ]) as unknown as V3, 0.06, 0.07, { name: 'beam', col: DAMP[0] }));
  return p;
} });
/** Belfry waist-deep in water: gray stone, arched openings, a bell, tiled tent roof, a rooster. */
export const belfry = define({ kind: 'house', size: [4.3, 7.4, 4.3], slack: 1, tris: 30000, options: { ground: -0.4, ao: 1.7 }, points: { bell: [0, 3.55, 0] }, parts() {
  const R = rng(431), p: Part[] = [], B = M.euler([0, -0.2, 0], [0.03, 0.05, 0.055]), HW = 1.35, A = (x: number, y: number, z: number, r: V3 = [0, 0, 0]): Frame => M.mul(B, M.euler([x, y, z], r)), rows = 7, h = 0.31;
  // shaft: stone rows on four sides, openings above
  for (let s = 0; s < 4; s++) {
    const S = M.mul(B, M.euler([0, 0, 0], [0, s * Q, 0])), P = (x: number, y: number, r: V3 = [0, 0, 0]): Frame => M.mul(S, M.euler([x, y, HW], r));
    for (let j = 0; j < rows; j++) { let x = -HW + (j % 2 ? 0.14 : -0.14); while (x < HW - 0.15) { const w = Math.min(R.r(0.42, 0.66), HW + (j % 2 ? 0.14 : -0.14) - x); if (w < 0.2) break; p.push(stone(w / 2 - 0.012, h / 2 - 0.012, 0.2, P(x + w / 2, -0.35 + j * h), R, { colors: MOLD, tris: 70, h: 0.028, loose: true, moss: 1 })); x += w; } }
    const y0 = -0.35 + rows * h - h / 2;
    p.push(stone(HW + 0.12, 0.09, 0.3, P(0, y0 + 0.07), R, { colors: MOLD, tris: 110, h: 0.035, loose: true }));
    // corner pillars and the opening arch
    for (let j = 0; j < 5; j++) p.push(stone(0.27, 0.155, 0.27, M.mul(S, M.euler([-HW + 0.06, y0 + 0.32 + j * 0.325, HW - 0.06])), R, { colors: MOLD, tris: 80, h: 0.03, loose: true }));
    const N = 9, rc = 0.92, w = Math.PI / N / 2;
    for (let j = 0; j < N; j++) { const a = -Q + (j + 0.5) * (Math.PI / N); p.push({ name: 'wedge', n: at(wedge(w, rc, 0.16, 0.22, R), [0, 0, 0]), mat: 'stone', col: MOLD[j % 6], h: 0.03, tris: 80, loose: true }); const q = p[p.length - 1], F = M.mul(P(0, y0 + 1.12), M.mul(M.euler([0, 0, 0], [0, 0, -a]), M.euler([0, rc, 0]))); q.n = tmAt(q.n!, F); q.X = F; }
    p.push(stone(HW + 0.2, 0.12, 0.3, P(0, y0 + 2.28), R, { colors: MOLD, tris: 130, h: 0.035, loose: true }));
    for (const sx of [-1, 1]) p.push(stone(0.24, 0.13, 0.2, P(sx * 0.98, y0 + 2.04), R, { colors: MOLD, tris: 70, loose: true }));
  }
  const y1 = -0.35 + rows * h - h / 2 + 2.4;
  p.push({ name: 'flooring', n: tmAt(box(HW - 0.05, 0.08, HW - 0.05, 0.02), A(0, 1.72, 0)), mat: 'wood', col: DAMP[1], h: 0.1, tris: 24, loose: true });
  // tent roof: four triangular slopes
  const top = 2.1, hz = HW + 0.3, a = Math.atan2(top, hz), len = Math.hypot(top, hz);
  for (let s = 0; s < 4; s++) { const X = M.mul(B, M.mul(M.euler([0, y1, 0], [0, s * Q, 0]), M.euler([0, 0, hz], [a - Q, 0, 0]))); p.push(...slope(X, hz, len, R, { hole: (x, y) => Math.abs(x) > hz * (1 - y / len) + 0.1 || (s === 0 && Math.hypot((x - 0.5) / 0.5, (y - 0.9) / 0.4) < 1) || R() < 0.02 }).filter((q) => q.name === 'tiles')); p.push(batten(M.pt(X, [-hz, 0, 0.06]) as unknown as V3, M.pt(X, [0, len, 0.06]) as unknown as V3, 0.09, 0.06, { name: 'rib', col: '#6f4038', b: 0.02 })); }
  p.push({ name: 'tent', n: tmAt(cone([0, 0, 0], [0, top - 0.12, 0], hz * 1.06, 0.03), A(0, y1 - 0.02, 0)), mat: 'wood', col: '#30242a', h: 0.07, tris: 90, loose: true });
  p.push(iron(tube([[0, 0, 0], [0, 0.75, 0]], 0.028, 0), A(0, y1 + top - 0.1, 0), { name: 'spire', tris: 50, loose: true }), ...cock(A(0, y1 + top + 0.62, 0, [0, 0.6, 0])));
  p.push(...bellAt(A(0, y1 - 0.95, 0.42), 1), batten(M.pt(B, [-HW, y1 - 0.88, 0.42]) as unknown as V3, M.pt(B, [HW, y1 - 0.88, 0.42]) as unknown as V3, 0.09, 0.09, { name: 'beam', col: DAMP[1] }));
  return p;
} });
const tmAt = (n: NonNullable<Part['n']>, X: Frame): NonNullable<Part['n']> => { const F = n.f; return node((x, y, z) => { const q = M.inv(X, x, y, z); return F(q[0], q[1], q[2]) * X.s; }, M.pt(X, n.c) as unknown as V3, n.r * X.s, n.thin); };
/** Metal sheet by outline: two sides and an edge. The outline goes counterclockwise around the shape. */
export function plate(P: readonly (readonly [number, number])[], d: number, X: Frame): Mesh {
  const m = empty(), n = P.length, put = (x: number, y: number, z: number, N: V3, edge: number): number => { m.pos.push(...M.pt(X, [x, y, z])); m.nor.push(...M.dir(X, N)); m.paint.push(x, y, 0); m.ao.push(1); m.edge.push(edge); m.gap.push(0); return m.pos.length / 3 - 1; };
  const area = (a: readonly number[], b: readonly number[], c: readonly number[]): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const f = P.map(([x, y]) => put(x, y, d, [0, 0, 1], 0.4)), g = P.map(([x, y]) => put(x, y, -d, [0, 0, -1], 0.4)), left = P.map((_, i) => i);
  for (let guard = 0; left.length > 2 && guard < 999; guard++) { const k = guard % left.length, [i, j, l] = [left[(k + left.length - 1) % left.length], left[k], left[(k + 1) % left.length]]; if (area(P[i], P[j], P[l]) <= 0 || left.some((q) => q !== i && q !== j && q !== l && area(P[i], P[j], P[q]) >= 0 && area(P[j], P[l], P[q]) >= 0 && area(P[l], P[i], P[q]) >= 0)) continue; m.idx.push(f[i], f[j], f[l], g[i], g[l], g[j]); left.splice(k, 1); }
  for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n], N = V.norm([q[1] - p[1], p[0] - q[0], 0]) as unknown as V3, a = put(p[0], p[1], d, N, 0.9), b = put(q[0], q[1], d, N, 0.9), c = put(p[0], p[1], -d, N, 0.9), e = put(q[0], q[1], -d, N, 0.9); m.idx.push(a, c, e, a, e, b); }
  return m;
}
const COCK: [number, number][] = [[-0.06, 0], [0.06, 0], [0.08, 0.07], [0.2, 0.12], [0.24, 0.24], [0.25, 0.33], [0.33, 0.32], [0.26, 0.38], [0.24, 0.47], [0.19, 0.42], [0.15, 0.47], [0.12, 0.4], [0.1, 0.28], [0, 0.22], [-0.09, 0.27], [-0.13, 0.42], [-0.26, 0.5], [-0.4, 0.44], [-0.27, 0.42], [-0.24, 0.34], [-0.39, 0.32], [-0.26, 0.26], [-0.34, 0.16], [-0.2, 0.18], [-0.16, 0.08], [-0.07, 0.06]];
/** Rooster weathervane of sheet copper. */
export const cock = (X: Frame): Part[] => [{ name: 'rooster', mesh: plate(COCK, 0.016, X), mat: 'metal', col: '#5f9a86', loose: true }, iron(tube([[-0.3, 0, 0], [0.3, 0, 0]], 0.022, 0), X, { name: 'boom', tris: 90, h: 0.01, loose: true })];
/** Bell: suspension point at zero, lip 0.95 below. */
export function bellAt(X: Frame, s: number): Part[] {
  const F = M.mul(X, M.euler([0, 0, 0], [0, 0, 0], s));
  return [{ name: 'bell', mesh: lathe([[0.3, -0.86, 0.3], [0.4, -0.9, 0.6], [0.47, -0.92, 1, 0.8], [0.46, -0.86, 1, 0.5], [0.37, -0.68, 0.85], [0.3, -0.42, 0.9], [0.27, -0.24, 0.95, 0.3], [0.19, -0.12, 1, 0.5], [0.001, -0.08, 1]], 16, F), mat: 'metal', col: '#a8783a', loose: true }, { name: 'belt', mesh: lathe([[0.345, -0.57, 0.6], [0.362, -0.545, 1, 0.9], [0.33, -0.51, 0.7]], 16, F), mat: 'metal', col: GOLD, loose: true },
    iron(U(0.01, torus(0.08, 0.026, 0.026, 0)), M.mul(F, M.euler([0, -0.03, 0], [Q, 0, 0])), { name: 'eyelet', tris: 120, h: 0.014, loose: true }), iron(U(0.02, tube([[0, -0.2, 0], [0, -0.86, 0]], 0.022, 0), at(fell(0.075, 0.09, 0.075, 12, 0.02, 3, 0.2), [0, -0.92, 0])), F, { name: 'tongue', tris: 130, h: 0.018, loose: true })];
}
/** Chapel wall with a rose window: a 4.4 m ruin. k 0 window whole, 1 collapsed to the waist. */
export const chapel = (k: number): Defined => define({ kind: 'prop', size: [[4.6, 3.6, 1.1], [4.4, 1.9, 1.2]][k] as V3, slack: 0.7, tris: 8000, options: { ground: -0.3, ao: 1.4 }, parts() {
  const R = rng(k + 451), p: Part[] = [], h = 0.32, rows = k ? 6 : 10, cy = 1.95, r = 0.62;
  for (let j = 0; j < rows; j++) { const y = -0.2 + (j + 0.5) * h, lim = k ? 2.15 - Math.max(0, j - 2) * R.r(0.35, 0.5) : Math.min(2.15, 2.15 - (y - 1.7) * 0.95), lo = k ? -2.15 + Math.max(0, j - 3) * 0.3 : -lim; let x = lo + (j % 2 ? 0 : -0.14); while (x < lim - 0.1) { const w = Math.min(R.r(0.42, 0.68), lim - x + 0.1); if (w < 0.18) break; const m = x + w / 2, near = !k && Math.hypot(m, y - cy) < r + 0.3; if (!near) p.push(stone(w / 2 - 0.012, h / 2 - 0.012, 0.25, M.euler([m, y, 0], [0, R.r(-0.015, 0.015), 0]), R, { colors: MOLD, tris: 90, h: 0.026, loose: true, moss: 1 })); x += w; } }
  if (!k) {
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; p.push({ name: 'wedge', n: tmAt(wedge(Math.PI / 12, r + 0.16, 0.17, 0.3, R), M.mul(M.euler([0, cy, 0], [0, 0, a]), M.euler([0, r + 0.16, 0]))), mat: 'stone', col: MOLD[i % 6], h: 0.028, tris: 90, loose: true }); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.2832, X = M.mul(M.euler([0, cy, 0], [0, 0, a]), M.euler([0, r / 2, 0])); p.push(board(0.03, r / 2, 0.05, X, { name: 'muntins', mat: 'metal', col: '#4d4a4e' }), { name: 'stained glass', mesh: lathe([[0.17, -0.012, 1], [0.17, 0.012, 1], [0.001, 0.014, 1]], 7, M.mul(M.euler([0, cy, 0], [0, 0, a + 0.52]), M.euler([0, r * 0.62, 0], [Q, 0, 0]))), glow: 'window', col: '#ffffff', noAO: true, loose: true }); }
    for (const s of [-1, 1]) p.push(stone(0.26, 1.3, 0.2, M.euler([s * 1.95, 1.05, 0.36]), R, { colors: MOLD, tris: 170, h: 0.04, loose: true }));
  }
  return [...p, ...rubble(k + 9, 6, [-2, 2], [0.5, 0.9], [0.08, 0.18], { h: 0.03 })];
} });
/** Stilt hut: deck, plank walls, reed roof, lantern, drying herbs. Door toward +Z, 4×3.6 m. */
/** F: deck above ground, m. */
export const hutOn = (F: number) => define({ kind: 'house', size: [5, F + 3.95, 4.9], slack: 0.9, tris: 22000, options: { ground: -0.6, ao: 1.6 }, parts() {
  const R = rng(471), p: Part[] = [], HX = 1.55, HZ = 1.15, steps = Math.round(F / 0.26), run = 0.6 / steps;
  for (const x of [-1.8, -0.6, 0.6, 1.8]) for (const z of [-1.35, 0.2, 1.75]) p.push(beam([x + R.r(-0.08, 0.08), -0.9, z], [x, F - 0.06, z], 0.09, 0.09, R, { name: 'stilt', col: DAMP[1], loose: true, tris: 80, h: 0.026 }));
  for (const z of [-1.35, 0.2, 1.75]) p.push(batten([-2.05, F - 0.1, z], [2.05, F - 0.1, z], 0.08, 0.08, { name: 'span', col: DAMP[3] }));
  for (let i = 0; i < 13; i++) p.push(batten([-1.98 + i * 0.33, F, -1.6], [-1.98 + i * 0.33, F, 2.05 + R.r(-0.1, 0.12)], 0.155, 0.035, { name: 'decking', col: R.pick(DAMP), R, skew: 0.012, z: [0, 1, 0], b: 0.014 }));
  const H = 1.75, wallBoard = (x: number, z: number, turn: number, h: number, y = 0): Part => board(0.155, h / 2, 0.04, M.euler([x, F + y + h / 2, z], [0, turn, R.r(-0.012, 0.012)]), { name: 'wall', col: R.pick(DAMP), R, skew: 0.012, b: 0.014 });
  for (let i = 0; i < 10; i++) { const x = -HX + 0.155 + i * 0.31; p.push(wallBoard(x, -HZ, 0, H)); if (i > 4 || i < 2) { if (i > 5 && i < 9) { p.push(wallBoard(x, HZ, 0, 0.7), wallBoard(x, HZ, 0, 0.42, 1.33)); } else p.push(wallBoard(x, HZ, 0, H)); } }
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const z = -HZ + 0.17 + i * 0.33, t = H + 0.95 * (1 - Math.abs(z) / HZ); p.push(wallBoard(s * HX, z, Q, t)); }
  for (const x of [-HX, -0.98, -0.02, HX]) p.push(board(0.07, H / 2 + 0.03, 0.07, M.euler([x, F + H / 2, HZ + 0.03]), { name: 'jamb', col: DAMP[2] }));
  p.push(board(0.5, 0.07, 0.08, M.euler([-0.5, F + 1.68, HZ + 0.04]), { name: 'jamb', col: DAMP[2] }), board(0.44, 0.8, 0.03, M.euler([-0.5, F + 0.82, HZ - 0.02]), { name: 'door', col: '#5d6f58' }), board(0.47, 0.32, 0.015, M.euler([0.93, F + 1.0, HZ - 0.01]), { name: 'window', glow: 'window', col: '#ffffff', noAO: true }));
  for (const [x, y, a, b] of [[0.93, 1.34, 0.52, 0.05], [0.93, 0.68, 0.52, 0.06], [0.93, 1.0, 0.025, 0.32], [0.45, 1, 0.05, 0.36], [1.41, 1, 0.05, 0.36]]) p.push(board(a, b, 0.06, M.euler([x, F + y, HZ + 0.05]), { name: 'mirror frame', col: DAMP[2] }));
  p.push({ name: 'innards', n: at(box(HX - 0.06, H / 2, HZ - 0.08, 0.02), [0, F + H / 2 + 0.03, 0]), mat: 'plain', col: '#1a151a', h: 0.12, tris: 24, loose: true });
  // reed roofing: sheaves in rows
  const reed = new Bunch(), rise = 1.25, hz = HZ + 0.55, len = Math.hypot(rise, hz), a = Math.atan2(rise, hz), y0 = F + H - 0.12;
  for (const s of [1, -1]) { const X = M.mul(M.euler([0, y0, 0], [0, s > 0 ? 0 : Math.PI, 0]), M.euler([0, 0, hz], [a - Q, 0, 0])); p.push(board(HX + 0.38, len / 2, 0.05, M.mul(X, M.euler([0, len / 2, 0])), { name: 'pitch', col: '#4a4030' })); for (let j = 0; j < 5; j++) for (let i = 0; i < 15; i++) { const x = -HX - 0.4 + (i + 0.5) * ((2 * HX + 0.8) / 15), y = (j + 0.9) * (len / 5), l = len / 5 + 0.24, c = linear(R.pick(['#a08a58', '#8c7a4c', '#b39a62', '#77703f'])), q = R.r(-0.05, 0.05); reed.add(ribbon([M.pt(X, [x, y, 0.07 + 0.012 * j]), M.pt(X, [x + q, y - l * 0.5, 0.115 + 0.01 * j]), M.pt(X, [x + q * 1.5, y - l, 0.09 + 0.01 * j])] as unknown as V3[], 0.15, M.dir(X, [0, 0, 1]) as unknown as V3, { prof: (t) => [0.8, 1, 0.62][Math.round(t * 2)], ao: 0.55 }), shade(c, 1.1), shade(c, 0.72)); } }
  p.push(reed.part({ name: 'reeds', group: 'solid', sway: undefined, mat: 'fur' }), { name: 'ridge', mesh: lathe([[0.001, -HX - 0.45, 1], [0.13, -HX - 0.43, 1, 0.5], [0.14, 0, 1], [0.13, HX + 0.43, 1, 0.5], [0.001, HX + 0.45, 1]], 8, M.euler([0, y0 + rise + 0.06, 0], [0, 0, Q])), mat: 'fur', col: '#8c7a4c', loose: true });
  for (const x of [-1, 0, 1]) p.push(batten([x, y0 + rise - 0.25, 0.42], [x + 0.05, y0 + rise + 0.36, -0.2], 0.035, 0.035, { name: 'weight stone', col: DAMP[3] }), batten([x, y0 + rise - 0.25, -0.42], [x - 0.05, y0 + rise + 0.36, 0.2], 0.035, 0.035, { name: 'weight stone', col: DAMP[3] }));
  // ladder, rails, lantern, herb bunches
  for (let i = 0; i < steps; i++) p.push(batten([-0.95, F - 0.2 - i * 0.26, 2.2 + i * run], [-0.05, F - 0.2 - i * 0.26, 2.2 + i * run], 0.1, 0.03, { name: 'step', col: DAMP[0], z: [0, 1, 0] }));
  for (const x of [-0.98, -0.02]) p.push(batten([x, F + 0.02, 2.02], [x, -0.25, 2.8], 0.05, 0.05, { name: 'bowstring', col: DAMP[3] }));
  for (const [x, z] of [[1.9, 1.9], [0.2, 1.9], [-1.9, 1.9]]) p.push(beam([x, F - 0.05, z], [x, F + 0.85, z], 0.05, 0.05, R, { loose: true, tris: 60, name: 'rack', col: DAMP[2] }));
  p.push(batten([0.15, F + 0.75, 1.9], [1.95, F + 0.78, 1.9], 0.045, 0.04, { name: 'railing', col: DAMP[2] }), batten([1.9, F + 0.76, 1.95], [1.9, F + 0.76, -1.3], 0.045, 0.04, { name: 'railing', col: DAMP[2] }), beam([1.9, F - 0.05, -1.3], [1.9, F + 0.85, -1.3], 0.05, 0.05, R, { loose: true, tris: 60, name: 'rack', col: DAMP[2] }));
  p.push(batten([-1.15, F + 1.95, HZ + 0.05], [-1.15, F + 1.9, HZ + 0.62], 0.035, 0.035, { name: 'bracket', col: DAMP[2] }), ...hangLamp(M.euler([-1.15, F + 1.87, HZ + 0.52]), true, 0.7).map((q) => ({ ...q, loose: true })), ...herbs([0.35, F + 1.62, HZ + 0.13], [1.5, F + 1.62, HZ + 0.13], 5, 3));
  // tall stilts: cross braces, water and a net show under the floor
  if (F > 0.8) { for (const z of [-1.35, 1.75]) for (const s of [-1, 1]) p.push(batten([s * 1.8, F - 0.2, z + 0.08], [s * 0.6, 0.02, z + 0.08], 0.045, 0.035, { name: 'brace', col: DAMP[3] })); for (const s of [-1, 1]) p.push(batten([s * 1.88, F - 0.2, 1.75], [s * 1.88, 0.02, 0.2], 0.045, 0.035, { name: 'brace', col: DAMP[3] })); }
  return p;
} });
export const hut = hutOn(0.75);
/** Herb bunches under a pole from a to b. */
export function herbs(a: V3, b: V3, n: number, seed: number): Part[] {
  const R = rng(seed), g = new Bunch();
  for (let i = 0; i < n; i++) { const o = V.mix(a, b, (i + 0.5) / n) as unknown as V3, c = linear(R.pick(['#6f8f45', '#8f7fb8', '#b8a04a', '#4f7f56', '#b86a72'])); for (let j = 0; j < 7; j++) { const w = j * 0.9, l = R.r(0.24, 0.34); g.add(ribbon([[o[0], o[1], o[2]], [o[0] + Math.cos(w) * 0.03, o[1] - l * 0.5, o[2] + Math.sin(w) * 0.03], [o[0] + Math.cos(w) * 0.08, o[1] - l, o[2] + Math.sin(w) * 0.05]], 0.035, [Math.cos(w), 0.2, Math.sin(w)], { prof: (t) => [0.35, 0.8, 1][Math.round(t * 2)], ao: 0.8 }), shade(c, 0.7), shade(c, 1.2)); } }
  return [batten(a, b, 0.018, 0.018, { name: 'long pole', col: DAMP[2] }), g.part({ name: 'herbs', group: 'solid', sway: undefined })];
}
/** Stump of the marsh beacon: the Toad King bit off the top. Tooth marks, fallen stones, a broken lens. */
export const bitten = define({ kind: 'house', size: [3.9, 3.7, 3.9], slack: 0.9, tris: 14000, options: { ground: 0, ao: 1.6 }, parts() {
  const R = rng(491), p: Part[] = [], h = 0.34, n = 17, lip = (a: number): number => 2.15 + 1.15 * Math.cos(a - 2.6) + 0.22 * Math.sin(a * 5), door = (a: number): boolean => Math.abs(Math.atan2(Math.sin(a - Q), Math.cos(a - Q))) < 0.34;
  for (let j = 0; j < 10; j++) { const r = 1.42 - j * 0.02; for (let i = 0; i < n; i++) { const a = ((i + (j % 2) * 0.5) / n) * 6.2832, w = R.r(0.9, 1.0); if (j * h > lip(a) || (j < 5 && door(a))) continue; p.push(stone(((r * Math.PI) / n) * w, h / 2 - 0.008, 0.2, M.mul(M.euler([0, j * h + h / 2 - 0.05, 0], [0, Q - a, 0]), M.euler([0, 0, r])), R, { colors: MOLD, tris: 64, h: 0.03, loose: true, moss: 1 })); } }
  // mortar behind the stones: a ring along the same edge, a gap at the door
  const ring: V3[] = Array.from({ length: 40 }, (_, i): V3 => { const a = Q + 0.36 + (i / 39) * (6.2832 - 0.72); return [Math.cos(a), lip(a) - 0.1, Math.sin(a)]; });
  for (const [r0, y0, r1, y1] of [[1.5, -0.1, 1.46, 0], [1.46, 0, 1.24, 0], [1.24, 0, 1.24, -0.1]] as const) { const m = empty(); ring.forEach(([c, y, s], i) => { m.pos.push(c * r0, y0 < 0 ? y0 : y, s * r0, c * r1, y1 < 0 ? y1 : y, s * r1); for (const e of [0, 1]) { m.paint.push(i * 0.2, e ? y : 0, 0); m.ao.push(0.6); } if (i) { const q = i * 2; m.idx.push(q - 2, q - 1, q + 1, q - 2, q + 1, q); } }); p.push({ name: 'mortar', mesh: finish(m), mat: 'stone', col: '#4f4d52', loose: true }); }
  p.push({ name: 'flooring', n: at(prism(0.1, 1.25, 1.25, 12, 0.02), [0, 0.02, 0]), mat: 'stone', col: '#4a4a4e', h: 0.09, tris: 40, loose: true }, stone(0.62, 0.1, 0.3, M.euler([0, 1.72, 1.35]), R, { colors: MOLD, tris: 110, loose: true }), stone(0.6, 0.09, 0.42, M.euler([0, 0.04, 1.62]), R, { colors: MOLD, tris: 110, loose: true }));
  for (let i = 0; i < 6; i++) { const a = i * 1.7 + 0.4, r = R.r(1.6, 2); p.push(stone(0.24, 0.15, 0.2, M.euler([Math.cos(a) * r, 0.1, Math.sin(a) * r], [R.r(-0.4, 0.4), R.r(0, 6), R.r(-0.4, 0.4)]), R, { colors: MOLD, tris: 80, loose: true })); }
  p.push(iron(sub(0.01, torus(0.42, 0.05, 0.05, 0), at(box(0.3, 0.2, 0.3, 0.01), [0.3, 0, 0.3])), M.euler([-1.5, 0.3, 1.15], [1.1, 0, 0.3]), { name: 'lens rim', col: GOLD, tris: 230, h: 0.022, loose: true }), ...[0, 1, 2].map((i): Part => ({ name: 'shard', n: at(cut(0.004, fell(0.16, 0.2, 0.05, 10, 0.01, i + 3, 0.5), []), [-1.35 + i * 0.22, 0.14, 1.35 + (i % 2) * 0.15], [0.3, i, 0.4]), mat: 'gem', col: '#cfeee0', h: 0.022, tris: 50, loose: true })));
  return p;
} });
