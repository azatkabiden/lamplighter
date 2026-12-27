// Abyss floor: black frozen glass in waves and claws, ash on top, crooked lanterns instead of trees, floating shards, cracks with stars, soul lights.
import { define, empty, hex, M, mix, rng, TAU, V, type Frame, type Mesh, type Part, type Rng, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { Bunch, ribbon } from '../common/lib.ts';

const UP: V3 = [0, 1, 0];
const GLASS = ['#2b2436', '#231d30', '#352a3e', '#1d1a2c', '#3a2c3c'].map((c) => hex(c));
const ASH = hex('#a79bb2'), PALE = hex('#c9bccb'), IRON = hex('#3a3540'), RUST = hex('#6b4438');
/** Soul light: icy in the cold, amber after the beacon, color comes from the place mood. */
const SOUL: V3 = [1, 1, 1];

/** Faceted horn along a path: flat faces, each with its own shading. r per point, the last converges to a tip. */
function horn(m: Mesh, P: readonly V3[], r: readonly number[], n: number, flat = 1, twist = 0): Mesh {
  const ring = P.map((p, i) => {
    const d = V.norm(V.sub(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)])), s = V.norm(V.cross(d, Math.abs(d[2]) > 0.9 ? UP : [0, 0, 1])), t = V.cross(s, d);
    return Array.from({ length: n }, (_, k): V3 => { const a = (k / n) * TAU + i * twist; return V.add(p, V.add(V.mul(s, Math.cos(a) * r[i]), V.mul(t, Math.sin(a) * r[i] * flat))) as unknown as V3; });
  });
  const face = (Q: V3[], mid: V3, e: number, ao: readonly number[]): void => {
    let N = V.norm(V.cross(V.sub(Q[1], Q[0]), V.sub(Q[2], Q[0]))); const c = V.mul(Q.reduce((a, b) => V.add(a, b) as unknown as V3, [0, 0, 0] as V3), 1 / Q.length), out = N[0] * (c[0] - mid[0]) + N[1] * (c[1] - mid[1]) + N[2] * (c[2] - mid[2]) > 0;
    if (!out) N = V.mul(N, -1);
    const b = m.ao.length; Q.forEach((v, i) => { m.pos.push(...v); m.nor.push(...N); m.paint.push(v[0] * 0.8, v[1] * 0.8, v[2] * 0.8); m.ao.push(ao[i]); m.edge.push(e); m.gap.push(0); });
    for (let i = 2; i < Q.length; i++) m.idx.push(b, ...(out ? [b + i - 1, b + i] : [b + i, b + i - 1]));
  };
  const L = P.length - 1;
  for (let i = 0; i < L; i++) for (let k = 0; k < n; k++) {
    const q = (k + 1) % n, a = mix(0.45, 1, Math.min(1, (i / L) * 2)), b = mix(0.45, 1, Math.min(1, ((i + 1) / L) * 2)), mid = V.mul(V.add(P[i], P[i + 1]), 0.5) as unknown as V3;
    if (r[i + 1] < 0.004) face([ring[i][k], ring[i][q], P[L]], mid, 0.5, [a, a, b]); else if (r[i] < 0.004) face([P[i], ring[i + 1][k], ring[i + 1][q]], mid, 0.5, [a, b, b]); else face([ring[i][k], ring[i][q], ring[i + 1][q], ring[i + 1][k]], mid, 0.35, [a, a, b, b]);
  }
  if (r[L] >= 0.004) face([...ring[L]], P[L - 1], 0.6, Array(n).fill(1));
  return m;
}
/** Ash lies on everything facing up; near the ground the glass is dusted too. */
const dusted = (c: readonly number[], low = 0.35) => (_x: number, y: number, _z: number, up: number): number[] => { const k = Math.max(Math.min(1, Math.max(0, (up - 0.42) * 2.4)), y < low ? (1 - Math.max(0, y) / low) * 0.6 : 0); return V.mix(c as unknown as V3, ASH, k * 0.85); };
const glass = (mesh: Mesh, i: number, o: Part = {}): Part => ({ name: 'glass', mesh, mat: 'stone', moss: 0, col: dusted(GLASS[i % GLASS.length]), loose: true, ...o });
/** Claw: grows up and topples over like a wave crest. dir where it falls, k: how strongly it curls. */
function claw(m: Mesh, x: number, z: number, h: number, r: number, dir: number, curl: number, R: Rng, lod: number): void {
  const n = [7, 5, 3][lod], P: V3[] = [], q: number[] = [], sx = Math.cos(dir), sz = Math.sin(dir);
  let a = R.r(0.02, 0.2), px = x, py = -0.12, pz = z;
  for (let i = 0; i <= n; i++) { const t = i / n; P.push([px, py, pz]); q.push(i === n ? 0 : r * (1 - t) ** 0.72 * (i ? 1 : 1.12)); const s = (h * 1.18) / n; a += (curl * (0.35 + 1.5 * t)) / n; px += Math.sin(a) * s * sx; pz += Math.sin(a) * s * sz; py += Math.cos(a) * s; }
  horn(m, P, q, [6, 5, 4][lod], 0.72, 0.09);
}
/** Pile at the foot: flattened shards. */
function heap(m: Mesh, x: number, z: number, r: number, h: number, R: Rng, lod: number): void { horn(m, [[x, -0.15, z], [x + R.r(-0.05, 0.05), h * 0.5, z], [x + R.r(-0.14, 0.14), h, z + R.r(-0.1, 0.1)]], [r, r * R.r(0.88, 1), r * R.r(0.45, 0.62)], [7, 6, 5][lod], 0.86, R.r(0.1, 0.35)); }

/** Hexagonal lantern: base at zero, height h. Panes broken, a soul may smolder inside. */
export function lantern(X: Frame, h: number, o: { glow?: boolean; lod?: number; seed?: number } = {}): Part[] {
  const R = rng(o.seed ?? 5), r = h * 0.3, iron = empty(), light = empty(), put = (P: V3[], q: number[], n = 4): void => { horn(iron, P.map((p) => M.pt(X, p) as unknown as V3), q, n, 1, 0); };
  const S = o.lod ?? 0, disc = (y0: number, y1: number, a: number, b: number): void => put([[0, y0, 0], [0, y1, 0]], [a, b], 6);
  disc(0, h * 0.09, r * 1.18, r * 1.1); disc(h * 0.64, h * 0.7, r * 1.12, r * 1.28); put([[0, h * 0.7, 0], [0, h * 0.8, 0], [0, h * 0.93, 0]], [r * 1.22, r * 0.62, r * 0.18], 6);
  for (let i = 0; i < 6; i += S > 1 ? 2 : 1) { const a = (i / 6) * TAU, c = Math.cos(a) * r, s = Math.sin(a) * r, broken = i === 2; put([[c, h * 0.06, s], [c * 1.02, h * (broken ? 0.36 : 0.67), s * 1.02]], [r * 0.09, r * 0.08], S ? 3 : 4); }
  if (!S) put([[0, h * 0.92, 0], [r * 0.24, h * 0.97, 0], [r * 0.2, h * 1.07, 0], [-r * 0.12, h * 1.07, 0], [-r * 0.2, h * 0.97, 0]], [r * 0.07, r * 0.07, r * 0.07, r * 0.07, r * 0.07]);
  const p: Part[] = [{ name: 'lantern', mesh: iron, mat: 'metal', col: (x, y, z, up) => V.mix(V.mix(IRON, RUST, 0.35 + 0.35 * Math.sin(x * 9 + y * 7 + z * 8)), ASH, Math.max(0, up - 0.5) * 1.1), loose: true }];
  if (o.glow) { horn(light, [[0, h * 0.1, 0], [R.r(-0.02, 0.02) * h, h * 0.24, 0], [0.02 * h, h * 0.36, 0], [-0.01 * h, h * 0.55, 0]].map((v) => M.pt(X, v as V3) as unknown as V3), [r * 0.22, r * 0.42, r * 0.3, 0], S ? 4 : 6, 1, 0.2); p.push({ name: 'soul', mesh: light, glow: 'spot', col: SOUL, noAO: true, loose: true }); }
  return p;
}
/** Glass wall: wave crest along X. 0 and 1 claws, 2 with a frozen-in lantern. */
export const wall = (k: number): Defined => define({
  kind: 'prop', size: [[2.9, 2.2, 2.1], [2.9, 2.7, 2.1], [2.9, 2.2, 2.1]][k] as V3, slack: 1, tris: 1900, lods: 3, options: { ground: -0.2, ao: 1.4 },
  parts(lod) {
    const R = rng(k + 1201), a = empty(), b = empty(), n = [10, 9, 8][k];
    for (let i = 0; i < 4; i++) heap(i % 2 ? a : b, -0.93 + i * 0.62, R.r(-0.12, 0.12), R.r(0.5, 0.62), R.r(0.34, 0.6), R, lod);
    for (let i = 0; i < n; i++) { const t = i / (n - 1), x = mix(-0.92, 0.72, t), back = [-0.42, 0.16, -0.1, 0.4][i % 4]; claw(i % 3 === 1 ? b : a, x, back + R.r(-0.08, 0.08), [1.95, 2.45, 1.75][k] * R.r(0.82, 1.12) * [1, 0.72, 0.95, 0.5][i % 4], R.r(0.24, 0.34), R.r(-0.35, 0.35) + (i % 2 ? 0.25 : -0.2), R.r(0.95, 1.7), R, lod); }
    if (lod < 2) for (let i = 0; i < 5; i++) claw(b, -0.9 + i * 0.45, 0.72 + R.r(-0.08, 0.06), R.r(0.35, 0.75), 0.13, 1.2 + R.r(-0.6, 0.6), 0.9, R, lod + 1);
    return [glass(a, k), glass(b, k + 2), ...(k === 2 ? lantern(M.euler([0.12, 0.72, 0.42], [0.35, 0.4, -0.3]), 0.95, { glow: true, lod, seed: 9 }) : [])];
  },
});
/** Broken crest: you can see and shoot over it. */
export const low = (k: number): Defined => define({
  kind: 'prop', size: [2.6, 0.85, 1.1], slack: 0.7, tris: 700, lods: 2, options: { ground: -0.2, ao: 1.2 },
  parts(lod) { const R = rng(k + 1221), a = empty(), b = empty(); for (let i = 0; i < 6; i++) { const x = -0.95 + i * 0.38; if (i % 2) { claw(b, x, R.r(-0.1, 0.1), R.r(0.6, 0.9), 0.19, R.r(-0.4, 0.4), 1.2, R, lod && 2); if (!lod) claw(b, x + 0.12, 0.25, R.r(0.35, 0.5), 0.12, 0.6, 1.4, R, 1); } else heap(a, x, 0, R.r(0.28, 0.36), R.r(0.24, 0.42), R, lod); } return [glass(a, k), glass(b, k + 2)]; },
});
/** Round support: a huge lantern grown into the floor. */
export const post = (k: number): Defined => define({
  kind: 'prop', size: [2.6, 2.6, 2.6], slack: 1.1, tris: 1500, lods: 3, options: { ground: -0.3, ao: 1.4 },
  parts(lod) { const R = rng(k + 1231), a = empty(); for (let i = 0; i < 7; i++) { const q = i * 0.9; (i % 2 ? claw : heap)(a, Math.cos(q) * 0.86, Math.sin(q) * 0.86, ...((i % 2 ? [R.r(0.8, 1.3), 0.2, q + 2.2, 1, R, lod] : [0.34, R.r(0.3, 0.5), R, lod]) as [never, never, never, never, never, never])); } return [...lantern(M.euler([0, -0.25, 0], k ? [-0.22, 0.5, 0.2] : [0.12, 0, -0.16]), 2.75, { glow: true, lod, seed: k + 3 }), glass(a, k + 1)]; },
});
/** Crooked lamppost three heights tall: the tree of these parts. k 2 is broken and empty. */
export const crook = (k: number): Defined => define({
  kind: 'tree', size: [[2.2, 5.8, 1.5], [1.9, 4.9, 1.6], [1.5, 3.7, 1.4]][k] as V3, slack: 1.4, tris: 1300, lods: 3, options: { ground: -0.3, ao: 1.5 },
  parts(lod) {
    const R = rng(k + 1241), a = empty(), n = [15, 9, 6][lod], H = [4.6, 3.6, 3.6][k], P: V3[] = [], r: number[] = [], bend = [1, -1, 1][k];
    let x = 0, y = -0.2, w = -0.12 * bend;
    for (let i = 0; i <= n; i++) { const t = i / n; P.push([x + 0.2 * Math.sin(t * 8.5 + k * 2) * (1 - t), y, 0.24 * Math.sin(t * 7 + k)]); r.push(k === 2 && i === n ? 0 : mix(0.3, 0.06, t ** 0.7) * (i ? 1 : 1.5)); const s = (H * 1.55) / n, late = Math.max(0, t - 0.55) / 0.45; w += k === 2 ? 0.02 : (bend * (0.1 + late * 5.6)) / n * 1.05; if (k < 2 || i < n) { x += Math.sin(w) * s * (late ? 0.72 : 1); y += Math.cos(w) * s * (late ? 0.72 : 1) * (k === 2 ? 0.62 : 1); } }
    horn(a, P, r, [6, 5, 4][lod], 1, 0.22);
    for (let i = 0; i < (lod > 1 ? 3 : 5); i++) { const q = i * 1.257 + 0.4; claw(a, Math.cos(q) * 0.2, Math.sin(q) * 0.2, R.r(0.7, 1.3), 0.16, q, 2.1, R, Math.min(2, lod + 1)); }
    if (k === 2) { if (lod < 2) claw(a, 0.05, 0, 0.1, 0.02, 0, 1, R, 2); return [glass(a, 1)]; }
    // lantern hangs under the end of the hook
    const e = P[n], h = 0.95, chain = empty(); horn(chain, [[e[0], e[1] + 0.03, e[2]], [e[0], e[1] - 0.42, e[2]]], [0.022, 0.022], 4);
    return [glass(a, k), { name: 'chain', mesh: chain, mat: 'metal', col: IRON, loose: true }, ...lantern(M.euler([e[0], e[1] - 0.4 - h, e[2]], [0.05, k, 0.06]), h, { glow: true, lod, seed: k + 20 })];
  },
});
/** Shard of ground hanging in the void: ash on top, needle roots below. */
export const isle = (k: number): Defined => define({
  kind: 'prop', size: [[2.6, 2.6, 2.4], [1.7, 1.9, 1.5]][k] as V3, slack: 1.1, tris: 800, lods: 3, options: { ground: -3 },
  parts(lod) {
    const R = rng(k + 1261), a = empty(), b = empty(), s = k ? 0.62 : 1;
    horn(a, [[0.1, -1.5 * s, 0], [0.05, -0.8 * s, 0.05], [0, -0.22 * s, 0], [0, 0, 0], [0, 0.1 * s, 0]], [0, 0.5 * s, 1.02 * s, 1.12 * s, 0.92 * s], [8, 7, 5][lod], 0.86, 0.12);
    for (let i = 0; i < [6, 4, 2][lod]; i++) { const q = i * 2.4, c = Math.cos(q) * 0.55 * s, z = Math.sin(q) * 0.5 * s; horn(b, [[c * 1.2, -0.2 * s, z * 1.2], [c, R.r(-1.3, -0.8) * s, z], [c * 0.8, R.r(-2, -1.5) * s, z]], [0.22 * s, 0.13 * s, 0], 5); }
    if (!k) claw(b, 0.25, 0, 1.1, 0.13, 2.6, 1.8, R, Math.min(2, lod));
    return [glass(a, k), glass(b, k + 2)];
  },
});
/** Ash feather: pale curls instead of grass. */
export const plume = (k: number): Defined => define({
  kind: 'prop', size: [0.9, [0.42, 0.3][k], 0.9], slack: 0.6, tris: 220, lods: 3, options: { ground: -0.3 },
  parts(lod) {
    const R = rng(k + 1271), b = new Bunch();
    for (let i = 0; i < [17, 9, 5][lod]; i++) { const a = i * 2.4, r = 0.36 * Math.sqrt(R()), x = Math.cos(a) * r, z = Math.sin(a) * r, h = [0.4, 0.27][k] * R.r(0.55, 1.1), q = a + R.r(-0.7, 0.7), c = Math.cos(q), s = Math.sin(q), t = k ? 0.2 : 0.13; b.add(ribbon(lod > 1 ? [[x, -0.03, z], [x + c * t, h, z + s * t]] : [[x, -0.03, z], [x + c * t * 0.4, h * 0.65, z + s * t * 0.4], [x + c * t, h, z + s * t], [x + c * t * 1.7, h * 0.97, z + s * t * 1.7], [x + c * t * 1.95, h * 0.72, z + s * t * 1.95]], lod > 1 ? 0.05 : 0.036, [c, 0.3, s], { prof: (t) => (t > 0.98 ? 0 : 0.4 + 2.2 * t * (1 - t)), nor: UP, nk: 0.7 }), hex('#5a4d66'), i % 5 ? PALE : hex('#e8d6d8')); }
    return [b.part({ name: 'feather' })];
  },
});
/** Wicks: a cluster of black candles, a soul light on each. */
export const wick = (k: number): Defined => define({
  kind: 'prop', size: [0.75, [0.7, 0.45][k], 0.75], slack: 0.6, tris: 420, lods: 3, options: { ground: -0.2 },
  parts(lod) {
    const R = rng(k + 1281), a = empty(), f = empty();
    for (let i = 0; i < [7, 5, 3][lod]; i++) { const q = i * 2.4, r = i ? R.r(0.12, 0.32) : 0, x = Math.cos(q) * r, z = Math.sin(q) * r, h = [0.46, 0.26][k] * (i ? R.r(0.4, 0.85) : 1.05), lx = x + R.r(-0.05, 0.05), w = R.r(0.028, 0.042); horn(a, [[x, -0.05, z], [mix(x, lx, 0.5), h * 0.6, z], [lx, h, z]], [w * 1.7, w, w * 1.15], lod ? 4 : 5); horn(f, [[lx, h + 0.015, z], [lx, h + 0.065, z], [lx + 0.012, h + 0.17 + R.r(0, 0.05), z]], [w * 0.6, w * 1.25, 0], 5); }
    return [glass(a, 0, { name: 'wick' }), { name: 'soul', mesh: f, glow: 'spot', col: SOUL, noAO: true, loose: true }];
  },
});
/** Crack in the floor: stars show through it. */
export const rift = (k: number): Defined => define({
  kind: 'prop', size: [[3.4, 0.2, 1.1], [2, 0.2, 0.9]][k] as V3, slack: 0.7, tris: 620, lods: 2, options: { ground: -1 },
  parts(lod) {
    const R = rng(k + 1291), b = new Bunch(), stars = empty(), edge = empty(), L = [1.6, 0.95][k], n = 14, P: V3[] = Array.from({ length: n + 1 }, (_, i): V3 => [mix(-L, L, i / n), 0.03, 0.2 * Math.sin(i * 0.62 + k * 2) + 0.05 * Math.sin(i * 1.9)]), wide = (t: number): number => 0.04 + Math.sin(t * Math.PI) ** 0.8 * [1.15, 1][k];
    b.add(ribbon(P, 0.27, UP, { prof: wide, nor: UP, nk: 1, ao: 1 }), hex('#070512'));
    for (let i = 0; i < (lod ? 8 : 26); i++) { const t = R.r(0.12, 0.88), q = P[Math.round(t * n)], w = 0.2 * wide(t), x = mix(-L, L, t), z = q[2] + R.r(-w, w), s = R.r(0.012, 0.036); horn(stars, [[x, 0.032, z], [x, 0.046, z]], [s, s * 0.7], 4); }
    if (!lod) for (let i = 0; i < 14; i++) { const t = R.r(0.06, 0.94), q = P[Math.round(t * n)], s = i % 2 ? 1 : -1, w = 0.27 * wide(t) + 0.03, x = mix(-L, L, t); horn(edge, [[x, -0.05, q[2] + s * (w + 0.03)], [x + R.r(-0.02, 0.02), 0.03, q[2] + s * (w + 0.03)], [x, R.r(0.05, 0.08), q[2] + s * (w + 0.07)]], [0.1, 0.085, 0.04], 5, 0.8, 0.3); }
    return [b.part({ name: 'void', mat: 'plain', group: 'solid', sway: undefined }), { name: 'stars', mesh: stars, glow: 'spot', col: (_x, _y, _z, _u, i) => { const q = 0.35 + 0.65 * ((i * 7919) % 97) / 97; return [q, q, q]; }, noAO: true, loose: true }, ...(lod ? [] : [glass(edge, 2)])];
  },
});
/** Road slabs: even pieces of glass flush with the ash, worn by feet. */
export const slabs = (k: number): Defined => define({ kind: 'prop', size: [1.5, 0.14, 1.3], slack: 0.6, tris: 260, lods: 2, options: { ground: -0.2 }, parts(lod) { const R = rng(k + 1351), a = empty(), b = empty(); for (let i = 0; i < (k ? 3 : 4); i++) { const q = i * 2.1 + k, r = i ? 0.5 : 0.08, x = Math.cos(q) * r, z = Math.sin(q) * r * 0.85, s = R.r(0.27, 0.4), y = R.r(0.035, 0.06); horn(i % 2 ? a : b, [[x, -0.1, z], [x, y - 0.03, z], [x, y, z]], [s, s, s * 0.9], lod ? 5 : 7, 0.8, 0.02); } const worn = (c: V3) => (_x: number, _y: number, _z: number, up: number): number[] => V.mix(c, PALE, up > 0.7 ? 0.5 : 0.1); return [glass(a, 1, { name: 'slab', col: worn(GLASS[2] as unknown as V3) }), glass(b, 3, { name: 'slab', col: worn(GLASS[4] as unknown as V3) })]; } });
/** Glass shards underfoot. */
export const chips = (k: number): Defined => define({ kind: 'prop', size: [0.9, 0.16, 0.9], slack: 0.5, tris: 330, lods: 2, options: { ground: -0.1 }, parts(lod) { const R = rng(k + 1301), a = empty(); for (let i = 0; i < (lod ? 5 : 11); i++) { const q = i * 2.4, r = 0.42 * Math.sqrt(R()), x = Math.cos(q) * r, z = Math.sin(q) * r, s = R.r(0.03, 0.09), d = R.r(0, 6); horn(a, [[x, -0.02, z], [x + Math.cos(d) * s * 0.5, s * 0.7, z + Math.sin(d) * s * 0.5]], [s, s * 0.45], 5, 0.7, 0.3); } return [glass(a, k + 1, { col: dusted(GLASS[k + 1], 0.02) })]; } });
/** Someone's hand lantern, forgotten in the ash. */
export const lost = (k: number): Defined => define({ kind: 'prop', size: [0.7, 0.55, 0.6], slack: 0.5, tris: 700, lods: 2, options: { ground: -0.2 }, parts(lod) { const R = rng(k + 1311), a = empty(); for (let i = 0; i < 4; i++) heap(a, Math.cos(i * 1.7) * 0.24, Math.sin(i * 1.7) * 0.2, R.r(0.1, 0.17), R.r(0.05, 0.1), R, 2); return [...lantern(M.euler([k ? 0.2 : 0, 0.02, 0], k ? [0.2, 0, 1.1] : [0.25, 0.4, 0.2]), 0.52, { glow: !k, lod: lod * 2, seed: k }), glass(a, 4, { col: ASH })]; } });
/** Bridge: glass slabs with stars showing between them. Along X. */
export const deck = define({ kind: 'prop', size: [2.05, 0.5, 3.4], slack: 0.5, tris: 900, options: { ground: -0.6, ao: 1.1 }, parts() {
  const R = rng(1321), a = empty(), b = empty(), light = empty();
  const slab = (m: Mesh, x0: number, x1: number, z0: number, z1: number, y: number): void => { const c = [(x0 + x1) / 2, (z0 + z1) / 2], j = (): number => R.r(-0.025, 0.025), Q = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [x + j(), z + j()]), top = Q.map(([x, z]): V3 => [mix(x, c[0], 0.05), y, mix(z, c[1], 0.04)]), low2 = Q.map(([x, z]): V3 => [x, y - 0.05, z]), bot = Q.map(([x, z]): V3 => [mix(x, c[0], 0.12), y - 0.3, mix(z, c[1], 0.1)]);
    const f = (P: V3[], e: number, ao: number): void => { const N = V.norm(V.cross(V.sub(P[2], P[0]), V.sub(P[1], P[0]))), q = m.ao.length; P.forEach((v) => { m.pos.push(...v); m.nor.push(...N); m.paint.push(v[0], v[1], v[2]); m.ao.push(ao); m.edge.push(e); m.gap.push(0); }); m.idx.push(q, q + 2, q + 1, q, q + 3, q + 2); };
    f(top, 0.25, 1); for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; f([low2[i], low2[n], top[n], top[i]].reverse() as V3[], 0.8, 1); f([bot[i], bot[n], low2[n], low2[i]].reverse() as V3[], 0.3, 0.6); } };
  for (let i = 0; i < 2; i++) { const x0 = -1 + i, cutZ = R.r(-0.35, 0.35) + (i ? 0.35 : -0.35); slab(i ? b : a, x0 + 0.03, x0 + 0.97, -1.6, cutZ - 0.03, R.r(0.05, 0.075)); slab(i ? a : b, x0 + 0.03, x0 + 0.97, cutZ + 0.03, 1.6, R.r(0.05, 0.075)); }
  for (let i = 0; i < 14; i++) { const x = i % 2 ? R.r(-0.02, 0.02) : R.r(-1, 1), z = i % 2 ? R.r(-1.5, 1.5) : R.pick([-1, 1]) * R.r(1.52, 1.68); horn(light, [[x, 0.02, z], [x, 0.055, z]], [0.02, 0.012], 4); }
  const top = (c: readonly number[]) => (_x: number, _y: number, _z: number, up: number): number[] => V.mix(c as unknown as V3, ASH, up > 0.7 ? 0.42 : 0.1);
  return [glass(a, 2, { col: top(GLASS[2]) }), glass(b, 0, { col: top(GLASS[4]) }), { name: 'soul', mesh: light, glow: 'spot', col: SOUL, noAO: true, loose: true }];
} });
/** Cover: tall ash feathers and horns around. Radius 1 m. */
export const thicket = define({ kind: 'prop', size: [2.3, 1.5, 2.3], slack: 0.8, tris: 1900, lods: 2, options: { ground: -0.3 }, parts(lod) {
  const R = rng(1331), b = new Bunch(), a = empty();
  for (let i = 0; i < (lod ? 60 : 130); i++) { const q = i * 2.4, r = 0.88 * Math.sqrt((i + 0.5) / (lod ? 60 : 130)), x = Math.cos(q) * r, z = Math.sin(q) * r, h = mix(1.35, 0.7, r) * R.r(0.75, 1.08), c = Math.cos(q), s = Math.sin(q), t = 0.1 + r * 0.1; b.add(ribbon([[x, -0.04, z], [x + c * t * 0.3, h * 0.6, z + s * t * 0.3], [x + c * t, h, z + s * t], [x + c * t * 2, h * 0.84, z + s * t * 2]], lod ? 0.1 : 0.075, [c, 0.3, s], { prof: (t) => 0.35 + 1.1 * t * (1 - t) * 2.4 - (t > 0.95 ? 0.35 : 0), nor: V.norm([c * 0.5, 1, s * 0.5]) as unknown as V3, nk: 0.7 }), hex('#4a3e58'), i % 4 ? PALE : hex('#9a86ae')); }
  for (let i = 0; i < 6; i++) claw(a, Math.cos(i * 1.05) * 0.72, Math.sin(i * 1.05) * 0.72, R.r(0.55, 0.95), 0.12, i * 1.05 + 3.3, 1.1, R, lod + 1);
  return [b.part({ name: 'feather' }), glass(a, 1)];
} });
/** Gate: closed claws with lights between them. Width 2 m. */
export const gate = define({ kind: 'prop', size: [2.1, 2.2, 0.8], slack: 0.8, tris: 1300, options: { ground: -0.2 }, parts() {
  const R = rng(1341), a = empty(), b = empty(), f = empty();
  for (let i = 0; i < 6; i++) { const x = -0.88 + i * 0.35; claw(i % 2 ? a : b, x, i % 2 ? 0.1 : -0.1, i % 2 ? 2.05 : 1.75, 0.2, i < 3 ? 0 : Math.PI, 0.55, R, 0); }
  for (let i = 0; i < 5; i++) { const x = -0.7 + i * 0.35, y = 0.75 + 0.35 * Math.sin(i * 2.1); horn(f, [[x, y - 0.06, 0.24], [x, y, 0.24], [x, y + 0.16, 0.24]], [0, 0.05, 0], 5); }
  return [glass(a, 0), glass(b, 2), { name: 'soul', mesh: f, glow: 'spot', col: SOUL, noAO: true, loose: true }];
} });
