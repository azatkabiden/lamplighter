// Ready meshes: cloth panels, strands, cords, leaves. Painting coordinates in meters, without stretching.
import { clamp, M, mix, ss, TAU, V, type Frame, type V3 } from './math.ts';

/** nor normal, paint painting, ao own occlusion, edge edge, gap gap. */
export type Mesh = { pos: number[]; nor: number[]; paint: number[]; ao: number[]; edge: number[]; gap: number[]; idx: number[] };
export const empty = (): Mesh => ({ pos: [], nor: [], paint: [], ao: [], edge: [], gap: [], idx: [] });

/** Face-weighted normals with welding of identical points, convexity and concavity. */
export function finish(m: Mesh, curv = 2.4): Mesh {
  const n = m.pos.length / 3, key = new Map<string, number>(), id = new Int32Array(n);
  let count = 0;
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((q) => Math.round(m.pos[i * 3 + q] * 2e4)).join(); let g = key.get(k); if (g === undefined) key.set(k, (g = count++)); id[i] = g; }
  const N = new Float64Array(count * 3), P = (i: number): number[] => [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], C = new Float64Array(count), W = new Float64Array(count);
  for (let t = 0; t < m.idx.length; t += 3) { const a = P(m.idx[t]), q = V.cross(V.sub(P(m.idx[t + 1]), a), V.sub(P(m.idx[t + 2]), a)); for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) N[id[m.idx[t + k]] * 3 + c] += q[c]; }
  for (let g = 0; g < count; g++) N.set(V.norm([N[g * 3], N[g * 3 + 1], N[g * 3 + 2]]), g * 3);
  for (let t = 0; t < m.idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = m.idx[t + k], b = m.idx[t + ((k + 1) % 3)], d = V.sub(P(b), P(a)), l = V.len(d); if (l < 1e-6) continue; for (const [u, s] of [[id[a], 1], [id[b], -1]]) { C[u] += (s * (d[0] * N[u * 3] + d[1] * N[u * 3 + 1] + d[2] * N[u * 3 + 2])) / l; W[u]++; } }
  m.nor = []; m.edge = []; m.gap = [];
  for (let i = 0; i < n; i++) { const g = id[i], c = W[g] ? C[g] / W[g] : 0; m.nor.push(N[g * 3], N[g * 3 + 1], N[g * 3 + 2]); m.edge.push(clamp(-c * curv - 0.05)); m.gap.push(clamp(c * curv)); }
  return m;
}
const len = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Panel: fn(u, v) gives [x, y, z, shading]. Edges u = 0, u = 1 and bottom v = 1 are rolled into a hem of thickness hem. Painting: along the edge, from the bottom, from the side. */
export function sheet(fn: (u: number, v: number) => V3, nu: number, nv: number, o: { hem?: number; hemN?: number; curv?: number; closed?: boolean; lining?: number } = {}): Mesh {
  const m = empty(), W = nu + 1, G: V3[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) G.push(fn(i / nu, j / nv));
  const at = (i: number, j: number): V3 => G[i + j * W], along = [0];
  for (let i = 1; i <= nu; i++) along.push(along[i - 1] + len(at(i, nv), at(i - 1, nv)));
  for (let j = 0; j <= nv; j++) {
    const row = [0];
    for (let i = 1; i <= nu; i++) row.push(row[i - 1] + len(at(i, j), at(i - 1, j)));
    for (let i = 0; i <= nu; i++) { let dv = 0; for (let k = j; k < nv; k++) dv += len(at(i, k), at(i, k + 1)); const p = at(i, j); m.pos.push(p[0], p[1], p[2]); m.ao.push(p[3] ?? 1); m.paint.push(along[i], dv, o.closed ? 7.9 : Math.min(row[i], row[nu] - row[i])); }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = i + j * W, b = a + 1, c = a + W, d = c + 1; m.idx.push(...((i + j) & 1 ? [a, c, b, b, c, d] : [a, c, d, a, d, b])); }
  finish(m, o.curv);
  const r = o.hem ?? 0.011;
  if (!r) return m;
  const path: [number, number][] = [];
  if (!o.closed) for (let j = 0; j < nv; j++) path.push([0, j]);
  for (let i = 0; i <= nu; i++) path.push([i, nv]);
  if (!o.closed) for (let j = nv - 1; j >= 0; j--) path.push([nu, j]);
  const S = o.hemN ?? 5, b0 = m.pos.length / 3, cen = path.map(([i, j]) => at(i, j)), dist = [0];
  for (let k = 1; k < path.length; k++) dist.push(dist[k - 1] + len(cen[k], cen[k - 1]));
  path.forEach(([i, j], k) => {
    const g = i + j * W, N = [m.nor[g * 3], m.nor[g * 3 + 1], m.nor[g * 3 + 2]], T = V.norm(V.sub(cen[Math.min(k + 1, cen.length - 1)], cen[Math.max(0, k - 1)])), B = V.norm(V.cross(T, N));
    for (let q = 0; q <= S; q++) { const a = (q / S) * TAU, d = V.add(V.mul(N, Math.cos(a)), V.mul(B, Math.sin(a))); m.pos.push(...V.add(cen[k], V.mul(d, r))); m.nor.push(...d); m.paint.push(dist[k], 0.0065 + 0.004 * Math.cos(a), 7.9); m.ao.push(1); m.edge.push(0.25); m.gap.push(0); }
    if (k) for (let q = 0; q < S; q++) { const a = b0 + (k - 1) * (S + 1) + q, b = a + S + 1; m.idx.push(a, a + 1, b + 1, a, b + 1, b); }
  });
  return m;
}

/** Cord along points: sec(length share, angle) gives the section [sideways, up, shading]. up is where the section top faces. u0, v0, z shift the painting. */
export function rope(P: readonly V3[], S: number, sec: (t: number, a: number, i: number) => V3, o: { closed?: boolean; up?: V3 | ((t: number, p: V3) => V3); u0?: number; v0?: number; z?: number; curv?: number } = {}): Mesh {
  const n = P.length, m = empty(), L = [0];
  for (let i = 1; i < n; i++) L.push(L[i - 1] + len(P[i], P[i - 1]));
  for (let i = 0; i < n; i++) {
    const t = L[i] / L[n - 1], a = o.closed ? P[(i - 1 + n - 1) % (n - 1)] : P[Math.max(0, i - 1)], b = o.closed ? P[(i + 1) % (n - 1)] : P[Math.min(n - 1, i + 1)], T = V.norm(V.sub(b, a)), up = typeof o.up === 'function' ? o.up(t, P[i]) : (o.up ?? [0, 1, 0]), s = V.norm(V.cross(T, up)), u = V.cross(s, T);
    let w = 0, prev: V3 | null = null;
    for (let j = 0; j <= S; j++) { const [x, y, sh] = sec(t, (j / S) * TAU, i), p: V3 = V.add(P[i], V.add(V.mul(s, x), V.mul(u, y))); if (prev) w += len(p, prev); prev = p; m.pos.push(...p); m.paint.push(w + (o.u0 ?? 0), L[i] + (o.v0 ?? 0), o.z ?? 0); m.ao.push(sh ?? 1); }
    if (i) for (let j = 0; j < S; j++) { const a0 = (i - 1) * (S + 1) + j, b0 = a0 + S + 1; m.idx.push(a0, b0 + 1, a0 + 1, a0, b0, b0 + 1); }
  }
  return finish(m, o.curv ?? 1.2);
}

/** Leaf or grass blade with a center fold. w half width, prof its course along the length, up where the face looks. For group leaf. */
export function strip(P: readonly V3[], w: number, up: V3, o: { prof?: (t: number) => number; fold?: number; ao?: number } = {}): Mesh {
  const m = empty(), n = P.length;
  P.forEach((p, i) => {
    const t = i / (n - 1), d = V.norm(V.sub(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)])), s = V.norm(V.cross(d, up)), nn = V.norm(V.cross(s, d)), ww = w * (o.prof ? o.prof(t) : 1 - t * 0.95);
    for (const k of [-1, 0, 1]) { m.pos.push(...V.add(V.add(p, V.mul(s, k * ww)), V.mul(nn, k ? (o.fold ?? 0.35) * ww : 0))); m.nor.push(...V.norm(V.add(nn, V.mul(s, -k * 0.5)))); m.paint.push(k * ww * 1.4, t * 0.6, 0); m.ao.push(mix(o.ao ?? 0.35, 1, ss(0, 0.6, t))); m.edge.push(k ? 0.12 : 0.45); m.gap.push(0); }
    if (i < n - 1) { const a = i * 3; m.idx.push(a, a + 1, a + 4, a, a + 4, a + 3, a + 1, a + 2, a + 5, a + 1, a + 5, a + 4); }
  });
  return m;
}
/** Hewn conifer strand: a sharp ridge and two flat sides. */
export function needle(P: readonly V3[], w: number, up: V3, ao: [number, number]): Mesh {
  const m = empty(), n = P.length;
  P.forEach((p, i) => {
    const t = i / (n - 1), d = V.norm(V.sub(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)])), s = V.norm(V.cross(d, up)), nn = V.norm(V.cross(s, d)), ww = w * [0.62, 1, 0.78, 0.04][Math.round(t * 3)], top = V.add(p, V.mul(nn, ww * 0.62));
    for (const k of [-1, 1]) { const e = V.add(p, V.mul(s, k * ww)), N = V.norm(V.add(V.mul(nn, 0.86), V.mul(s, k * 0.52))); for (const q of k < 0 ? [e, top] : [top, e]) { const tp = q === top; m.pos.push(...q); m.nor.push(...N); m.ao.push(mix(ao[0], ao[1], t) * (tp ? 1 : 0.72)); m.edge.push(tp ? 0.62 : 0.3 + 0.35 * t); m.gap.push(0); m.paint.push(k * (tp ? 0.02 : ww) * 1.6, t * 0.7, 0); } }
    if (i < n - 1) { const a = i * 4; m.idx.push(a, a + 1, a + 5, a, a + 5, a + 4, a + 2, a + 3, a + 7, a + 2, a + 7, a + 6); }
  });
  return m;
}

export const join = (...ms: Mesh[]): Mesh => { const o = empty(); for (const m of ms) { const b = o.pos.length / 3; for (const k of ['pos', 'nor', 'paint', 'ao', 'edge', 'gap'] as const) for (const v of m[k]) o[k].push(v); for (const t of m.idx) o.idx.push(b + t); } return o; };
/** Copy in a new spot. */
export const placed = (m: Mesh, X: Frame): Mesh => { const o: Mesh = { ...m, pos: [], nor: [] }; for (let i = 0; i < m.pos.length; i += 3) { o.pos.push(...M.pt(X, [m.pos[i], m.pos[i + 1], m.pos[i + 2]])); o.nor.push(...M.dir(X, [m.nor[i], m.nor[i + 1], m.nor[i + 2]])); } return o; };
export const mirrored = (m: Mesh): Mesh => { const o: Mesh = { ...m, pos: m.pos.map((v, i) => (i % 3 ? v : -v)), nor: m.nor.map((v, i) => (i % 3 ? v : -v)), idx: [] }; for (let t = 0; t < m.idx.length; t += 3) o.idx.push(m.idx[t], m.idx[t + 2], m.idx[t + 1]); return o; };
