// What sprouts during the fight and what it digs with: crystals on the back, a mound with a helmet, rocks from the ceiling, a crack in the floor, and after the fight a canary. Attachments sit in the mole's axes.
import { at, bez, cone, define, ell, fell, hex, M, poly, rng, ss, tm, U, V, type Part, type V3 } from '../../kit/index.ts';
import { join, strip } from '../../kit/sheet.ts';
import { gem, slab } from '../../mobs/mines/rocks.ts';
import { helmet, lone, seat } from './old.ts';

const wrap = (tris: number, parts: () => Part[]) => define({ kind: 'prop', size: [3, 2, 3], slack: 3, tris, options: { ao: 1 }, parts });
/** Clusters on the back: [x, y, z, length, tilt]. */
const SPOTS = [[0, 2.2, -0.55, 0.95, 0], [0.5, 2.0, -0.95, 0.75, 0.3], [-0.55, 2.0, -0.85, 0.8, -0.3], [0.1, 1.9, -1.45, 0.8, 0.1], [-0.95, 1.6, -0.3, 0.6, -0.5], [0.98, 1.6, -0.2, 0.62, 0.5], [-0.8, 1.5, -1.5, 0.6, -0.4], [0.85, 1.5, -1.6, 0.58, 0.4], [0.3, 2.1, 0.0, 0.5, 0.2], [-0.35, 2.1, -0.1, 0.55, -0.2]] as const;
const shards = (k: number, list: readonly (readonly [number, number, number, number, number])[]) => list.flatMap(([x, y, z, l, lean], i) => { const { p, n } = seat(x, y, z), up = V.norm([n[0] + lean * 0.5, n[1] + 0.5, n[2] - 0.5]); return [0, 1, 2].map((j) => { const a = j * 2.1 + i, d = V.norm([up[0] + (j ? Math.sin(a) * 0.5 : 0), up[1], up[2] + (j ? Math.cos(a) * 0.5 : 0)]); return gem(V.add(p, V.mul(d, -0.06)), d, l * k * (j ? 0.55 : 1), l * k * (j ? 0.13 : 0.17)); }); });
const druse = (k: number, low: string, high: string, o: Partial<Part>, list: typeof SPOTS | readonly (readonly [number, number, number, number, number])[] = SPOTS): Part => ({ name: 'druses', n: U(0.012, shards(k, list)), asym: true, loose: true, mat: 'gem', h: 0.026, tris: 2400, wear: 0.02, cull: false, col: (_x, y) => V.mix(hex(low), hex(high), ss(1.5, 2.9, y)), ...o });
/** Phase 2: crystals push out of the back. */
export const gems = wrap(3200, () => [druse(1.05, '#7a4ff0', '#e2d0ff', { shine: 0.5, h: 0.02, tris: 2900 })]);
/** Phase 3: they have grown and glow, veins shine between them. */
export const shine = wrap(4400, () => [
  druse(1.25, '#b45cff', '#fff0ff', { shine: 1.1, noAO: true, h: 0.02, tris: 3400 }),
  { name: 'veins', mesh: join(...[[0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [1, 5], [3, 6], [3, 7], [0, 8], [0, 9]].map(([a, b]) => { const A = SPOTS[a], B = SPOTS[b], q = [0, 0.33, 0.66, 1].map((t) => { const { p, n } = seat(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); return { p: V.add(p, V.mul(n, 0.13)), n }; }); return strip(q.map((o) => o.p), 0.08, q[1].n, { prof: (t) => 0.5 + 0.5 * Math.sin(t * 3.14), fold: 0.25 }); })), asym: true, loose: true, mat: 'plain', glow: 'magic', noAO: true, col: '#e08aff' },
]);
/** Helmet in the mole's axes. */
export const cap = define({ kind: 'prop', size: [1.8, 0.8, 2.2], slack: 0.5, tris: 2600, options: {}, parts: lone });
/** Canary on the helmet: in a mine face it is guarded above all. */
export const bird = wrap(1400, () => { const X = M.euler([0.02, 2.38, 1.26], [0, 0.5, 0]), T = (n: ReturnType<typeof ell>) => tm(n, X), yellow = (_x: number, y: number): V3 => V.mix(hex('#f0a020'), hex('#ffe45a'), ss(2.4, 2.75, y)); return [
  { name: 'bird', n: T(U(0.05, at(ell(0.17, 0.16, 0.23), [0, 0.16, 0], [-0.35, 0, 0]), at(ell(0.125, 0.12, 0.125), [0, 0.38, 0.12]), at(fell(0.07, 0.03, 0.18, 9, 0.02, 3), [0, 0.1, -0.3], [0.3, 0, 0]))), asym: true, loose: true, mat: 'plain', h: 0.02, tris: 460, col: yellow },
  { name: 'wings', n: T(U(0, at(ell(0.05, 0.1, 0.17), [0.15, 0.18, -0.04], [-0.3, 0, 0.2]), at(ell(0.05, 0.1, 0.17), [-0.15, 0.18, -0.04], [-0.3, 0, -0.2]))), asym: true, loose: true, mat: 'plain', h: 0.02, tris: 220, col: '#f2b52c' },
  { name: 'beak', n: T(U(0, cone([0, 0.37, 0.22], [0, 0.35, 0.34], 0.045, 0.006), at(ell(0.02, 0.05, 0.02), [0.05, 0.02, 0.02]), at(ell(0.02, 0.05, 0.02), [-0.05, 0.02, 0.02]))), asym: true, loose: true, mat: 'horn', h: 0.0125, tris: 110, col: '#e8782a' },
  { name: 'beady eyes', n: T(U(0, at(ell(0.022, 0.026, 0.022), [0.09, 0.42, 0.2]), at(ell(0.022, 0.026, 0.022), [-0.09, 0.42, 0.2]))), asym: true, loose: true, mat: 'eye', noAO: true, h: 0.0095, tris: 70, col: '#120a18' },
]; });

/** Floor slabs heaved up around the middle. */
const heap = (seed: number, count: number, r0: number, r1: number, tilt: number): Part => { const R = rng(seed); return { name: 'slabs', n: U(0.015, Array.from({ length: count }, (_, i) => { const a = (i / count) * 6.283 * 1.0 + R.r(-0.12, 0.12) + (i % 2) * 0.1, r = i % 2 ? r0 : r1, s = R.r(0.34, 0.5); return tm(slab([0, 0, 0], [s, s * 0.34, s * 0.8], [0, 0, 0], i + seed, 13), M.mul(M.euler([Math.sin(a) * r, i % 2 ? 0.5 : 0.2, Math.cos(a) * r], [0, a, 0]), M.euler([0, 0, 0], [tilt * R.r(0.7, 1.2), R.r(-0.4, 0.4), 0]))); })), asym: true, mat: 'stone', moss: 0, h: 0.036, facets: 240, bev: 0.022, cull: 0.04, col: (x, _y, z) => V.mix(hex('#6e6884'), hex('#9a92aa'), 0.5 + 0.5 * Math.sin(x * 5 + z * 7)) }; };
const soil = (s: number): Part => ({ name: 'ground', n: U(0.12, at(fell(1.02 * s, 0.56, 1.0 * s, 20, 0.08, 3), [0, 0.1, 0]), at(fell(0.6 * s, 0.4, 0.62 * s, 14, 0.06, 5), [0.1, 0.5, -0.1])), asym: true, mat: 'plain', h: 0.045, tris: 700, wear: 0.03, col: (_x, y) => V.mix(hex('#3a2c3e'), hex('#6d5560'), ss(0, 0.8, y)) });
/** Mound: moves under the floor. Decoys look the same but have no helmet. */
export const mound = define({ kind: 'prop', size: [2.9, 1.5, 2.9], slack: 0.5, tris: 4600, options: { ground: 0 }, parts: () => [soil(1), heap(4, 12, 0.72, 1.12, 0.55)] });
/** The helmet sticks out of the mound and shines forward: it marks the real one even in total darkness. */
export const peek = define({ kind: 'prop', size: [1.7, 0.8, 1.9], slack: 0.5, tris: 2600, options: {}, parts: () => helmet(M.euler([0, 0.72, 0.15], [-0.12, 0, 0.06])) });
/** Pit where it dived or surfaced. */
export const pit = define({ kind: 'prop', size: [4, 0.6, 4], slack: 0.6, tris: 4200, options: { ground: 0 }, parts: () => { const R = rng(8); return [
  { name: 'edge', n: U(0.02, Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * 6.283 + R.r(-0.1, 0.1), s = R.r(0.34, 0.52), r = 1.5 + R.r(-0.1, 0.16); return tm(slab([0, 0, 0], [s, s * 0.32, s * 0.8], [0, 0, 0], i + 2, 13), M.mul(M.euler([Math.sin(a) * r, 0.14, Math.cos(a) * r], [0, a, 0]), M.euler([0, 0, 0], [-0.5 * R.r(0.6, 1.3), R.r(-0.4, 0.4), 0]))); })), asym: true, mat: 'stone', moss: 0, h: 0.038, facets: 260, bev: 0.022, cull: 0.04, col: '#827b96' },
  { name: 'ground', n: at(ell(1.4, 0.13, 1.4), [0, 0, 0]), asym: true, loose: true, mat: 'plain', h: 0.06, tris: 260, col: (x, _y, z) => V.mix(hex('#120b1a'), hex('#5a4652'), ss(0.7, 1.35, Math.hypot(x, z))) },
]; } });
/** Rock from the ceiling: a stalactite, point down. */
export const rock = define({ kind: 'prop', size: [1.3, 1.9, 1.3], slack: 0.5, tris: 1500, options: {}, parts: () => [
  { name: 'stone', n: U(0.05, poly([[0, 1, 0, 0.55], [0.9, -0.42, 0, 0.42], [-0.8, -0.42, 0.3, 0.4], [0.1, -0.4, 0.9, 0.42], [-0.2, -0.42, -0.9, 0.42], [0.7, -0.4, -0.7, 0.44], [0.6, -0.4, 0.7, 0.46]], 0.04, 1.6), at(fell(0.36, 0.3, 0.34, 12, 0.05, 4), [0.3, 0.42, 0.2])), asym: true, mat: 'stone', moss: 0, h: 0.04, facets: 60, bev: 0.03, col: (_x, y) => V.mix(hex('#5f5876'), hex('#a29ab2'), ss(-1.2, 0.5, y)) },
  { name: 'druse', n: U(0, gem([-0.25, 0.4, 0.2], [-0.5, 0.8, 0.4], 0.5), gem([-0.1, 0.45, 0.3], [0.1, 0.9, 0.5], 0.36)), asym: true, loose: true, mat: 'gem', shine: 0.25, h: 0.022, tris: 160, col: '#b48cff' },
] });
/** Piece of a floor crack, 2.5 m along +Z: a slit, raised edges, crystals glow from below. */
export const fault = define({ kind: 'prop', size: [1.7, 0.75, 2.8], slack: 0.6, tris: 2400, options: {}, parts: () => { const R = rng(3), line = bez([[0.1, 0.03, -1.3], [-0.35, 0.03, -0.5], [0.35, 0.03, 0.4], [-0.05, 0.03, 1.3]], 9); return [
  { name: 'slit', mesh: strip(line, 0.24, [0, 1, 0], { prof: (t) => 0.55 + 0.45 * Math.sin(t * 9), fold: -0.1 }), asym: true, loose: true, mat: 'plain', glow: 'magic', noAO: true, col: '#d07aff' },
  { name: 'edges', n: U(0.01, [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const p = line[1 + i], s = i % 2 ? 1 : -1, k = R.r(0.24, 0.38); return at(slab([0, 0, 0], [k, k * 0.36, k * 0.8], [0, i, s * 0.3], i + 2, 12), [p[0] + s * (0.32 + k * 0.5), 0.04, p[2]]); })), asym: true, loose: true, mat: 'stone', moss: 0, h: 0.034, facets: 120, bev: 0.02, col: '#7b7490' },
  { name: 'crystals', n: U(0.012, [1, 3, 4, 6, 8].flatMap((k, i) => [0, 1].map((j) => gem(V.add(line[k], [(j ? 0.2 : -0.08) * (i % 2 ? 1 : -1), -0.05, 0.06 * j]), [(i % 2 ? 0.5 : -0.5) * (j + 0.4), 1, 0.2 - 0.3 * j], j ? 0.36 : 0.6)))), asym: true, loose: true, mat: 'plain', glow: 'magic', noAO: true, h: 0.018, tris: 1300, col: (_x, y) => V.mix(hex('#8a3cff'), hex('#ffe0ff'), ss(0, 0.6, y)) },
]; } });
