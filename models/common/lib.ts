// Shared by world props: hewn beam, iron, lantern on a hook, leaf ribbons, solids of revolution.
import { at, ball, box, clamp, cone, cut, disp, ell, empty, fell, hex, join, M, mix, node, noise3, poly, prism, rng, ss, TAU, tm, torus, tube, U, V, type Frame, type Mesh, type Part, type Rng, type Sdf, type V3 } from '../kit/index.ts';

export const WOOD = { dark: '#5f3b24', plain: '#7b4d30', mid: '#8a5d3b', light: '#9c6c45', old: '#6b4228' };
export const IRON = '#4a4650', GOLD = '#dba23d', BRASS = '#c98f3c', ROPE = '#a88c5c';
/** Bluish gray stone of the beacon and buildings. */
export const SLATE = ['#8a8c9c', '#757889', '#9a98a4', '#80798a', '#948b8c', '#6d7384'];

/** Hewn beam along Y, half sides: edges chopped with an axe. */
export const hewn = (hx: number, L: number, hz: number, R: Rng, k = 0.014): Sdf => {
  const j = (): number => R.r(-0.018, 0.018), P: V3[] = [[1, j(), j(), hx], [-1, j(), j(), hx], [j(), j(), 1, hz], [j(), j(), -1, hz], [R.r(-0.12, 0.12), 1, R.r(-0.12, 0.12), L], [R.r(-0.12, 0.12), -1, R.r(-0.12, 0.12), L]];
  for (let i = 0; i < 4; i++) P.push([i & 1 ? 1 : -1, R.r(-0.09, 0.09), i & 2 ? 1 : -1, (hx + hz) * R.r(0.84, 0.97)]);
  return poly(P, k, Math.hypot(hx, L, hz) * 1.08);
};
/** Part in X axes: the painting follows it. */
export const wood = (n: Sdf, X: Frame, o: Part = {}): Part => ({ name: 'wood', n: tm(n, X), X, mat: 'wood', col: WOOD.plain, h: 0.0165, tris: 110, wear: 0.022, ...o });
export const iron = (n: Sdf, X: Frame, o: Part = {}): Part => ({ name: 'iron', n: tm(n, X), X, mat: 'metal', col: IRON, h: 0.0115, tris: 90, wear: 0.014, ...o });
/** Beam from point to point. */
export const beam = (a: V3, b: V3, w: number, d: number, R: Rng, o: Part & { z?: V3 } = {}): Part => { const { z, ...rest } = o, v = V.sub(b, a); return wood(hewn(w, V.len(v) / 2, d, R), M.frame(V.mix(a, b, 0.5), v, z ?? [0, 0, 1]), rest); };
/** Rope turns around a beam: beam half sides, number of turns. */
export const lashing = (hx: number, hz: number, X: Frame, turns = 2, o: Part = {}): Part => {
  const r = 0.016, H = turns * r * 1.7;
  return { name: 'rope', n: tm(node((x, y, z) => { const a = Math.abs(x) - hx, b = Math.abs(z) - hz, d = Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(0, Math.max(a, b)), q = Math.abs(y) - H, v = ((y + H) / (r * 3.4)) % 1; return Math.max(Math.abs(d) - r * (0.55 + 0.5 * Math.sin(Math.PI * clamp(v))), q) * 0.8; }, [0, 0, 0], Math.hypot(hx, hz) + H + 0.03, 1.3), X), X, mat: 'leather', col: ROPE, h: 0.0125, tris: 150, wear: 0.012, ...o };
};
/** Bark: waves along the trunk. */
export const barked = (n: Sdf, amp = 0.013, ribs = 5): Sdf => disp(n, (x, y, z) => amp * Math.min(1, Math.hypot(x, z) / 0.15) * Math.sin(Math.atan2(x, z) * ribs + noise3(x * 3, y * 2, z * 3) * 3), amp * 1.3);

/** Hanging lantern: suspension point at zero, flame 0.42 below. lit: always on, otherwise dark. */
export function hangLamp(X: Frame, lit: boolean, share = 1): Part[] {
  const N = 6, ph = TAU / 12, ring = (r0: number, r1: number, y0: number, y1: number, k = 0.008): Sdf => at(prism(y1 - y0, r0, r1, N, k, { ph }), [0, y0, 0]), t = (n: number): number => Math.round(n * share);
  const posts = Array.from({ length: N }, (_, i) => { const a = ph + (i / N) * TAU; return at(box(0.013, 0.14, 0.013, 0.005), [Math.cos(a) * 0.15, -0.42, Math.sin(a) * 0.15], [0, -a, 0]); });
  const metal = (n: Sdf, tris: number, o: Part = {}): Part => iron(n, X, { name: 'lantern', h: 0.0115, tris: t(tris), ...o });
  return [
    metal(U(0.004, at(node((x, y, z) => Math.hypot(Math.hypot(x, y) - 0.045, z) - 0.0115, [0, 0, 0], 0.07), [0, -0.05, 0]), at(ball(0.026), [0, -0.105, 0]), ring(0.11, 0.045, -0.18, -0.12)), 150),
    metal(U(0.006, ring(0.205, 0.105, -0.27, -0.175), ring(0.215, 0.21, -0.29, -0.265, 0.006)), 170),
    metal(U(0, posts), 170), metal(U(0.006, ring(0.17, 0.17, -0.31, -0.285, 0.006), ring(0.19, 0.17, -0.59, -0.555, 0.007)), 130, { col: lit ? GOLD : '#6b5640' }),
    { name: 'glass', n: tm(ring(0.142, 0.142, -0.56, -0.3, 0.005), X), glow: lit ? 'lantern' : 'lamp', col: '#ffb14a', group: 'glass', h: 0.016, tris: 40, noAO: true, cull: false },
    { name: 'candle', n: tm(U(0.01, at(prism(0.08, 0.05, 0.045, 7, 0.01), [0, -0.565, 0]), ...(lit ? [tube([[0, -0.47, 0], [0, -0.43, 0], [0.003, -0.34, 0]], [0.028, 0.042, 0.005], 0.012)] : [])), X), ...(lit ? { glow: 'lantern' as const, col: '#fff0b8' } : { mat: 'horn' as const, col: '#8d8674' }), h: 0.0125, tris: t(80), noAO: true, cull: false, loose: true },
  ];
}
/** Hanging lantern flame in the world of part X. */
export const lampAt = (X: Frame): V3 => M.pt(X, [0, -0.42, 0]);

/** Flame tongues from a point: height h, width w. Always burning. */
export const flames = (p: V3, w: number, h: number, seed = 1): Part[] => {
  const R = rng(seed), out: Part[] = [];
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + R.r(-0.3, 0.3), r = i ? w * 0.55 : 0, H = h * (i ? R.r(0.5, 0.75) : 1), W = w * (i ? 0.3 : 0.5), b: V3 = [p[0] + Math.cos(a) * r, p[1], p[2] + Math.sin(a) * r]; out.push({ name: 'blaze', n: tube([b, V.add(b, [0, H * 0.3, 0]), V.add(b, [-Math.cos(a) * r * 0.5 + R.r(-0.03, 0.03), H, -Math.sin(a) * r * 0.5])], [W * 0.75, W, 0.008], 0.02), glow: 'fire', col: i ? '#ff9a3a' : '#ffe08a', h: 0.022, tris: 50, noAO: true, cull: false, loose: true }); }
  return out;
};

// ───────────── Straight meshes
/** Ribbon: a cheap leaf or grass blade without a fold, narrow ends converge to a point. Across the ribbon the painting is at one height, as the renderer expects. */
export function ribbon(P: readonly V3[], w: number, up: V3, o: { prof?: (t: number) => number; nor?: V3; nk?: number; ao?: number } = {}): Mesh {
  const m = empty(), n = P.length;
  let prev: [number, number] | null = null;
  P.forEach((p, i) => {
    const t = i / (n - 1), d = V.norm(V.sub(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)])), s = V.norm(V.cross(d, up)), nn = V.norm(V.cross(s, d)), k = o.prof ? o.prof(t) : 1 - t, at = m.pos.length / 3, one = k < 0.12;
    for (const q of one ? [0] : [-1, 1]) {
      m.pos.push(...V.add(p, V.mul(s, q * w * k)));
      const N = V.norm(V.add(nn, V.mul(s, -q * 0.3)));
      m.nor.push(...(o.nor ? V.norm(V.mix(N, o.nor, o.nk ?? 0.6)) : N)); m.paint.push(q * w * k * 1.4, t * 0.6, 0); m.ao.push(mix(o.ao ?? 0.35, 1, ss(0, 0.6, t))); m.edge.push(0.28); m.gap.push(0);
    }
    if (prev) { const [a, x] = prev; if (x === 2 && !one) m.idx.push(a, a + 1, at + 1, a, at + 1, at); else if (x === 2) m.idx.push(a, a + 1, at); else if (!one) m.idx.push(a, at + 1, at); }
    prev = [at, one ? 1 : 2];
  });
  return m;
}
/** Solid of revolution: [radius, height, shading, edge]… bottom to top. */
export function lathe(P: readonly V3[], n: number, X: Frame = M.id()): Mesh {
  const m = empty(), k = P.length;
  P.forEach((q, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(k - 1, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
    for (let j = 0; j <= n; j++) { const w = (j / n) * TAU, c = Math.cos(w), s = Math.sin(w); m.pos.push(...M.pt(X, [q[0] * c, q[1], q[0] * s])); m.nor.push(...M.dir(X, [(ty / l) * c, -tx / l, (ty / l) * s])); m.paint.push(w * 0.1, (i / (k - 1)) * 0.6, 0); m.ao.push(q[2] ?? 1); m.edge.push(q[3] ?? 0.2); m.gap.push(0); }
    if (i) for (let j = 0; j < n; j++) { const c = i * (n + 1) + j, d = c - n - 1; if (P[i - 1][0] > 2e-3) m.idx.push(d, c + 1, d + 1); if (q[0] > 2e-3) m.idx.push(d, c, c + 1); }
  });
  return m;
}
/** Bunch of meshes colored along the length: from base a to tip b. */
export class Bunch {
  readonly meshes: Mesh[] = []; readonly col: number[][] = [];
  add(m: Mesh, a: V3, b: V3 = a): this { this.meshes.push(m); for (let i = 0; i < m.ao.length; i++) this.col.push(V.mix(a, b, clamp(m.paint[i * 3 + 1] / 0.6))); return this; }
  part(o: Part = {}): Part { return { name: 'foliage', mesh: join(...this.meshes), col: (_x, _y, _z, _u, i) => this.col[i], mat: 'leaf', group: 'leaf', noAO: true, loose: true, sway: (_x, y) => Math.max(0, y) * 0.1, ...o }; }
}
export const shade = (c: V3, k: number): number[] => V.mul(c, k);
/** Coin: an octagonal disc. */
export const coin = (X: Frame, r = 0.056): Mesh => lathe([[r, -0.009, 0.7, 0.2], [r, 0.007, 1, 0.8], [r * 0.72, 0.01, 1, 0.5], [0.001, 0.005, 0.9, 0]], 8, X);
/** Rivet. */
export const rivet = (X: Frame, r = 0.016, col = '#6a6670'): Part => iron(ell(r, r * 0.6, r), X, { name: 'rivet', h: 0.0085, tris: 24, wear: 0.01, col });
/** Slab set into the ground and stones at the post's foot. */
export const footing = (r: number, seed: number, col = SLATE[0]): Part => ({ name: 'footing', n: cut(0.02, fell(r, r * 0.75, r * 0.92, 14, 0.03, seed, 0.4), [[0, 1, 0, r * 0.45]]), mat: 'stone', col, h: 0.022, tris: 170, wear: 0.032 });
export const linear = hex;
export { cone, torus };
/** Plank as a ready mesh: 60 triangles, bevel b on each face; back: false drops the unseen backside (−Z). skew: angle spread. For shingles, rails, boards where a volumetric mesh is costly. */
export function slab(hx: number, hy: number, hz: number, X: Frame, o: { b?: number; R?: Rng; skew?: number; taper?: number; back?: boolean } = {}): Mesh {
  const m = empty(), b = Math.min(o.b ?? 0.009, hx * 0.45, hy * 0.45, hz * 0.45), S = [hx, hy, hz], k = o.skew ?? 0, C: V3[] = [];
  for (let i = 0; i < 8; i++) { const y = i & 2 ? 1 : -1, t = 1 - (o.taper ?? 0) * (y + 1) * 0.5, j = (): number => (o.R && k ? o.R.r(-k, k) : 0); C.push([(i & 1 ? hx : -hx) * t + j(), y * hy + j(), (i & 4 ? hz : -hz) + j() * 0.3]); }
  const put = (p: V3, n: V3, edge: number): number => { m.pos.push(...M.pt(X, p)); m.nor.push(...V.norm(M.dir(X, n))); m.paint.push(p[0], p[1], p[2]); m.ao.push(1); m.edge.push(edge); m.gap.push(0); return m.pos.length / 3 - 1; };
  for (let a = 0; a < 3; a++) for (const s of [0, 1]) {
    if (o.back === false && a === 2 && !s) continue;
    const u = (a + 1) % 3, v = (a + 2) % 3, bit = [1, 2, 4], N: V3 = [0, 0, 0];
    (N as number[])[a] = s ? 1 : -1;
    const ids = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => (s ? bit[a] : 0) | (i ? bit[u] : 0) | (j ? bit[v] : 0)), mid = V.mul(ids.reduce((q, i) => V.add(q, C[i]), [0, 0, 0] as number[]), 0.25);
    const inner = ids.map((i) => { const p = [...C[i]]; p[u] += (p[u] > mid[u] ? -1 : 1) * Math.min(b, S[u] * 0.6); p[v] += (p[v] > mid[v] ? -1 : 1) * Math.min(b, S[v] * 0.6); return put(p as unknown as V3, N, 0); });
    const outer = ids.map((i) => { const c = C[i], n = [Math.sign(c[0]), Math.sign(c[1]), Math.sign(c[2])]; return put(c, V.add(V.mul(n, 0.5), N) as unknown as V3, 0.7); });
    m.idx.push(inner[0], inner[1], inner[2], inner[0], inner[2], inner[3]);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; m.idx.push(outer[i], outer[j], inner[j], outer[i], inner[j], inner[i]); }
  }
  return m;
}
/** Plank as a part. */
export const board = (hx: number, hy: number, hz: number, X: Frame, o: Part & { b?: number; R?: Rng; skew?: number; taper?: number; back?: boolean } = {}): Part => { const { b, R, skew, taper, back, ...rest } = o; return { name: 'plank', mesh: slab(hx, hy, hz, X, { b, R, skew, taper, back }), mat: 'wood', col: WOOD.plain, loose: true, ...rest }; };
/** Plank from point to point. */
export const batten = (a: V3, b: V3, w: number, d: number, o: Part & { z?: V3; b?: number; R?: Rng; skew?: number; taper?: number } = {}): Part => { const { z, ...rest } = o, v = V.sub(b, a); return board(w, V.len(v) / 2, d, M.frame(V.mix(a, b, 0.5), v, z ?? [0, 0, 1]), rest); };
