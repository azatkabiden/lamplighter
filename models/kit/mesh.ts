// Shape to mesh: grid traversal and simplification that preserves edges and shadows.
import { clamp, V } from './math.ts';
import type { Sdf } from './sdf.ts';

/** Surface mesh with step h: P points, T counterclockwise triangles. */
export function surface(n: Sdf, h: number): { P: Float64Array; T: Int32Array } {
  const F = n.f, R = n.r + h * 2, B = 6, lo = n.c.map((v) => v - R), N = lo.map(() => Math.ceil((2 * R) / h / B) * B + 1), [nx, ny, nz] = N, sy = nx, sz = nx * ny, D = new Float32Array(nx * ny * nz);
  // Cubes of 6×6×6 far from the surface are not computed
  const br = h * B * 0.866 * 1.25 + h;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = F(lo[0] + (i + B / 2) * h, lo[1] + (j + B / 2) * h, lo[2] + (k + B / 2) * h), far = Math.abs(c) > br * (n.thin ?? 1);
    for (let kk = k; kk < Math.min(k + B, nz); kk++) for (let jj = j; jj < Math.min(j + B, ny); jj++) for (let ii = i; ii < Math.min(i + B, nx); ii++) D[ii + jj * sy + kk * sz] = far ? c : F(lo[0] + ii * h, lo[1] + jj * h, lo[2] + kk * h);
  }
  const id = new Int32Array(D.length).fill(-1), P: number[] = [], T: number[] = [], e = h * 0.35, v = new Float64Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + j * sy + k * sz;
    let m = 0;
    for (let q = 0; q < 8; q++) { const d = D[o + (q & 1) + ((q >> 1) & 1) * sy + (q >> 2) * sz]; v[q] = d; if (d < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue;
    let X = 0, Y = 0, Z = 0, c = 0;
    for (let a = 0; a < 8; a++) for (let s = 1; s < 8; s <<= 1) { const b = a | s; if (b === a || ((m >> a) & 1) === ((m >> b) & 1)) continue; const t = v[a] / (v[a] - v[b]); X += (a & 1) + (s === 1 ? t : 0); Y += ((a >> 1) & 1) + (s === 2 ? t : 0); Z += (a >> 2) + (s === 4 ? t : 0); c++; }
    let x = lo[0] + (i + X / c) * h, y = lo[1] + (j + Y / c) * h, z = lo[2] + (k + Z / c) * h;
    for (let it = 0; it < 2; it++) { // more precisely onto the surface
      const d = F(x, y, z), gx = F(x + e, y, z) - F(x - e, y, z), gy = F(x, y + e, z) - F(x, y - e, z), gz = F(x, y, z + e) - F(x, y, z - e), l2 = (gx * gx + gy * gy + gz * gz) / (4 * e * e);
      if (l2 < 0.05) break;
      const s = clamp(d / l2, -h * 0.6, h * 0.6) / (2 * e);
      x -= gx * s; y -= gy * s; z -= gz * s;
    }
    id[o] = P.length / 3;
    P.push(x, y, z);
  }
  const quad = (a: number, b: number, c: number, d: number, f: boolean): void => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (f) T.push(a, b, c, a, c, d); else T.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = i + j * sy + k * sz, s = D[o] < 0;
    if (s !== D[o + 1] < 0) quad(id[o - sy - sz], id[o - sz], id[o], id[o - sy], s);
    if (s !== D[o + sy] < 0) quad(id[o - 1 - sz], id[o - 1], id[o], id[o - sz], s);
    if (s !== D[o + sz] < 0) quad(id[o - 1 - sy], id[o - sy], id[o], id[o - 1], s);
  }
  return { P: Float64Array.from(P), T: Int32Array.from(T) };
}

/** Simplification to target triangles. Error is computed over five numbers at once: position, wear and occlusion (A), so edges and gaps stay. free: what can be removed for nothing, flipK: how much faces may turn. */
export function decimate(P: Float64Array, T: Int32Array, A: Float64Array, target: number, free = 1e-10, flipK = 0.35, /** Whether a point is hidden under a neighbor: a cut edge must stay under it. */ hidden: (x: number, y: number, z: number) => boolean = () => true): { keep: number[]; T: number[] } {
  const n = P.length / 3, m = T.length / 3, K = 5, X = new Float64Array(n * K), QN = 21, Q = new Float64Array(n * QN);
  for (let i = 0; i < n; i++) { X[i * K] = P[i * 3]; X[i * K + 1] = P[i * 3 + 1]; X[i * K + 2] = P[i * 3 + 2]; X[i * K + 3] = A[i * 2]; X[i * K + 4] = A[i * 2 + 1]; }
  const tri = Int32Array.from(T), dead = new Uint8Array(m), vt: number[][] = Array.from({ length: n }, () => []);
  for (let t = 0; t < m; t++) for (let c = 0; c < 3; c++) vt[tri[t * 3 + c]].push(t);
  const e1 = new Float64Array(K), e2 = new Float64Array(K), q = new Float64Array(QN);
  const addQ = (v: number, w: number): void => { for (let i = 0, o = v * QN; i < QN; i++) Q[o + i] += q[i] * w; };
  const nrm = (a: number, b: number, c: number): number[] => { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
  const edges = new Map<number, number>();
  for (let t = 0; t < m; t++) {
    const a = tri[t * 3], b = tri[t * 3 + 1], c = tri[t * 3 + 2];
    let l = 0, dt = 0;
    for (let i = 0; i < K; i++) { e1[i] = X[b * K + i] - X[a * K + i]; l += e1[i] * e1[i]; }
    l = Math.sqrt(l) || 1;
    for (let i = 0; i < K; i++) { e1[i] /= l; dt += e1[i] * (X[c * K + i] - X[a * K + i]); }
    l = 0;
    for (let i = 0; i < K; i++) { e2[i] = X[c * K + i] - X[a * K + i] - e1[i] * dt; l += e2[i] * e2[i]; }
    l = Math.sqrt(l) || 1;
    let p1 = 0, p2 = 0, pp = 0;
    for (let i = 0; i < K; i++) { e2[i] /= l; const x = X[a * K + i]; p1 += x * e1[i]; p2 += x * e2[i]; pp += x * x; }
    let o = 0;
    for (let i = 0; i < K; i++) for (let j = i; j < K; j++) q[o++] = (i === j ? 1 : 0) - e1[i] * e1[j] - e2[i] * e2[j];
    for (let i = 0; i < K; i++) q[o++] = p1 * e1[i] + p2 * e2[i] - X[a * K + i];
    q[o] = pp - p1 * p1 - p2 * p2;
    const w = V.len(nrm(a, b, c)) / 6;
    addQ(a, w); addQ(b, w); addQ(c, w);
    for (const [u, v] of [[a, b], [b, c], [c, a]]) { const k = u < v ? u * n + v : v * n + u; edges.set(k, edges.has(k) ? -1 : t); }
  }
  // cut edge is hidden under a neighbor: its vertices move only along the edge, otherwise it pokes out as a hole
  const rim = new Uint8Array(n);
  for (const [k, t] of edges) if (t >= 0) { // hold the open edge with a plane
    const v = k % n, u = (k - v) / n; rim[u] = rim[v] = 1;
    const N = V.norm(nrm(tri[t * 3], tri[t * 3 + 1], tri[t * 3 + 2])), d = [P[v * 3] - P[u * 3], P[v * 3 + 1] - P[u * 3 + 1], P[v * 3 + 2] - P[u * 3 + 2]], l = V.len(d), b = V.norm(V.cross(d, N)), D = -(b[0] * P[u * 3] + b[1] * P[u * 3 + 1] + b[2] * P[u * 3 + 2]), z = [...b, 0, 0];
    let o = 0;
    for (let i = 0; i < K; i++) for (let j = i; j < K; j++) q[o++] = z[i] * z[j];
    for (let i = 0; i < K; i++) q[o++] = z[i] * D;
    q[o] = D * D;
    addQ(u, l * l); addQ(v, l * l);
  }
  const ev = (a: number, b: number, x: number): number => { const oa = a * QN, ob = b * QN, ox = x * K; let s = 0, o = 0; for (let i = 0; i < K; i++) for (let j = i; j < K; j++, o++) s += (Q[oa + o] + Q[ob + o]) * X[ox + i] * X[ox + j] * (i === j ? 1 : 2); for (let i = 0; i < K; i++, o++) s += 2 * (Q[oa + o] + Q[ob + o]) * X[ox + i]; return s + Q[oa + o] + Q[ob + o]; };
  // queue of collapses, cheap ones first
  let hc = new Float64Array(edges.size * 4 + 64), ha = new Int32Array(hc.length), hb = new Int32Array(hc.length), hv = new Int32Array(hc.length), hn = 0;
  const ver = new Int32Array(n);
  const grow = (): void => { const a = new Float64Array(hc.length * 2); a.set(hc); hc = a; const g = (s: Int32Array): Int32Array<ArrayBuffer> => { const z = new Int32Array(s.length * 2); z.set(s); return z; }; ha = g(ha); hb = g(hb); hv = g(hv); };
  const put = (i: number, c: number, a: number, b: number, v: number): void => { hc[i] = c; ha[i] = a; hb[i] = b; hv[i] = v; };
  const push = (a: number, b: number, rev = false): void => {
    const c1 = ev(a, b, b), c2 = ev(a, b, a);
    let c = Math.max(0, c1);
    if (rim[a] !== rim[b] ? rim[a] : rev ? c2 >= c1 : c2 < c1) { [a, b] = [b, a]; c = Math.max(0, c2); }
    c += ((P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2) * 1e-9;
    if (hn >= hc.length) grow();
    let i = hn++;
    const v = ver[a] + ver[b];
    while (i > 0) { const p = (i - 1) >> 1; if (hc[p] <= c) break; put(i, hc[p], ha[p], hb[p], hv[p]); i = p; }
    put(i, c, a, b, v);
  };
  const pop = (): [number, number, number] => {
    const r: [number, number, number] = [ha[0], hb[0], hv[0]];
    if (--hn > 0) { const c = hc[hn], a = ha[hn], b = hb[hn], v = hv[hn]; let i = 0; for (;;) { let j = i * 2 + 1; if (j >= hn) break; if (j + 1 < hn && hc[j + 1] < hc[j]) j++; if (hc[j] >= c) break; put(i, hc[j], ha[j], hb[j], hv[j]); i = j; } put(i, c, a, b, v); }
    return r;
  };
  for (const k of edges.keys()) { const v = k % n; push((k - v) / n, v); }
  let live = m, mk = 0;
  const gone = new Uint8Array(n), mark = new Int32Array(n);
  for (let pass = 0; pass < 7; pass++) {
    const was = live;
    if (pass) {
      if (live <= target * 1.03) break;
      hn = 0;
      flipK = Math.min(flipK, Math.max(0.1, flipK - 0.06));
      const sn = new Set<number>();
      for (let t = 0; t < m; t++) if (!dead[t]) for (let c = 0; c < 3; c++) { let u = tri[t * 3 + c], v = tri[t * 3 + ((c + 1) % 3)]; if (u > v) [u, v] = [v, u]; const k = u * n + v; if (!sn.has(k)) { sn.add(k); push(u, v); push(v, u, true); } }
    }
    while (hn > 0 && (live > target || hc[0] < free)) {
      const [a, b, v] = pop();
      if (gone[a] || gone[b] || v !== ver[a] + ver[b]) continue;
      mk++;
      for (const t of vt[a]) if (!dead[t]) for (let c = 0; c < 3; c++) mark[tri[t * 3 + c]] = mk;
      let com = 0, ca = 0, cb = 0;
      const seen = new Set<number>();
      for (const t of vt[b]) if (!dead[t]) for (let c = 0; c < 3; c++) { const x = tri[t * 3 + c]; if (x !== a && x !== b && mark[x] === mk && !seen.has(x)) { seen.add(x); com++; } }
      if (com > 2 || (com > 1 && rim[a] && rim[b])) continue;
      if (rim[a]) { // the new edge from b to a former neighbor of vertex a does not come outside
        let far = -1, bare = false;
        for (const t of vt[a]) if (!dead[t]) for (let c = 0; c < 3; c++) { const x = tri[t * 3 + c]; if (x === a || x === b || !rim[x]) continue; let on = 0; for (const s of vt[a]) if (!dead[s] && (tri[s * 3] === x || tri[s * 3 + 1] === x || tri[s * 3 + 2] === x)) on++; if (on === 1) far = x; }
        if (far >= 0) for (const k of [0.25, 0.5, 0.75]) if (!hidden(P[b * 3] + (P[far * 3] - P[b * 3]) * k, P[b * 3 + 1] + (P[far * 3 + 1] - P[b * 3 + 1]) * k, P[b * 3 + 2] + (P[far * 3 + 2] - P[b * 3 + 2]) * k)) { bare = true; break; }
        if (bare) continue;
      }
      for (const t of vt[a]) if (!dead[t]) ca++;
      for (const t of vt[b]) if (!dead[t]) cb++;
      if ((ca <= 3 && cb <= 4) || (ca <= 4 && cb <= 3)) continue;
      let ok = true;
      for (const t of vt[a]) { if (dead[t]) continue; const i = tri[t * 3], j = tri[t * 3 + 1], k = tri[t * 3 + 2]; if (i === b || j === b || k === b) continue; const o = nrm(i, j, k), w = nrm(i === a ? b : i, j === a ? b : j, k === a ? b : k), lw = V.len(w); if (lw < 1e-12 || V.dot(o, w) < flipK * V.len(o) * lw) { ok = false; break; } }
      if (!ok) continue;
      for (const t of vt[a]) { if (dead[t]) continue; const o = t * 3; if (tri[o] === b || tri[o + 1] === b || tri[o + 2] === b) { dead[t] = 1; live--; continue; } for (let c = 0; c < 3; c++) if (tri[o + c] === a) tri[o + c] = b; vt[b].push(t); }
      gone[a] = 1;
      for (let i = 0; i < QN; i++) Q[b * QN + i] += Q[a * QN + i];
      ver[b]++;
      vt[a] = [];
      vt[b] = vt[b].filter((t) => !dead[t]);
      mk++;
      for (const t of vt[b]) for (let c = 0; c < 3; c++) { const x = tri[t * 3 + c]; if (x !== b && mark[x] !== mk) { mark[x] = mk; push(b, x); } }
    }
    if (pass && live === was) break;
  }
  const map = new Int32Array(n).fill(-1), keep: number[] = [], out: number[] = [];
  for (let t = 0; t < m; t++) if (!dead[t]) for (let c = 0; c < 3; c++) { const x = tri[t * 3 + c]; if (map[x] < 0) { map[x] = keep.length; keep.push(x); } out.push(map[x]); }
  return { keep, T: out };
}
