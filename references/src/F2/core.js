// Core: distance functions of hewn planes, mesh (surface nets), mask baking, simplification.
export const rng = (seed) => {
  let s = (seed * 2654435761) >>> 0 || 1;
  const f = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.r = (a, b) => a + (b - a) * f(); f.pick = (a) => a[Math.floor(f() * a.length)]; return f;
};
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { if (k <= 0) return a < b ? a : b; const h = k - Math.abs(a - b); return (a < b ? a : b) - (h > 0 ? (h * h) / (4 * k) : 0); };
export const smax = (a, b, k) => { if (k <= 0) return a > b ? a : b; const h = k - Math.abs(a - b); return (a > b ? a : b) + (h > 0 ? (h * h) / (4 * k) : 0); };
export const hex = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); };
const hs3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export const noise3 = (x, y, z) => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = mix(mix(hs3(i, j, k), hs3(i + 1, j, k), u), mix(hs3(i, j + 1, k), hs3(i + 1, j + 1, k), u), v);
  const b = mix(mix(hs3(i, j, k + 1), hs3(i + 1, j, k + 1), u), mix(hs3(i, j + 1, k + 1), hs3(i + 1, j + 1, k + 1), u), v);
  return mix(a, b, w) * 2 - 1;
};
// ---------- vectors and coordinate systems ----------
export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: (a) => Math.hypot(...a), norm: (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix: (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)],
};
// matrix: 9 rotation numbers by rows, translation, scale
export const M = {
  id: () => ({ m: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0], s: 1 }),
  euler(p = [0, 0, 0], r = [0, 0, 0], s = 1) { // XYZ order, as in three
    const [a, b, c, d, e, f] = [Math.cos(r[0]), Math.sin(r[0]), Math.cos(r[1]), Math.sin(r[1]), Math.cos(r[2]), Math.sin(r[2])];
    return { m: [c * e, -c * f, d, a * f + b * e * d, a * e - b * f * d, -b * c, b * f - a * e * d, b * e + a * f * d, a * c], t: p, s };
  },
  frame(o, y, zh = [0, 0, 1], s = 1) { // Y axis along y, Z as close to zh as possible
    y = V.norm(y); let x = V.cross(y, zh); if (V.len(x) < 1e-4) x = V.cross(y, [1, 0, 0.01]); x = V.norm(x); const z = V.cross(x, y);
    return { m: [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]], t: o, s };
  },
  pt: (M, p) => { const m = M.m, s = M.s; return [(m[0] * p[0] + m[1] * p[1] + m[2] * p[2]) * s + M.t[0], (m[3] * p[0] + m[4] * p[1] + m[5] * p[2]) * s + M.t[1], (m[6] * p[0] + m[7] * p[1] + m[8] * p[2]) * s + M.t[2]]; },
  inv: (M, x, y, z) => { const m = M.m, i = 1 / M.s; x -= M.t[0]; y -= M.t[1]; z -= M.t[2]; return [(m[0] * x + m[3] * y + m[6] * z) * i, (m[1] * x + m[4] * y + m[7] * z) * i, (m[2] * x + m[5] * y + m[8] * z) * i]; },
  mul(A, B) { const a = A.m, b = B.m, m = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return { m, t: M.pt(A, B.t), s: A.s * B.s }; },
};
// ---------- SDF nodes: {f, c, r} ----------
export const node = (f, c, r) => ({ f, c, r });
export function at(n, p = [0, 0, 0], r = [0, 0, 0], s = 1) { return tm(n, M.euler(p, r, s)); }
export function tm(n, X) {
  const [a, b, c, d, e, f, g, h, i] = X.m, [tx, ty, tz] = X.t, s = X.s, q = 1 / s, F = n.f;
  return node((x, y, z) => { x = (x - tx) * q; y = (y - ty) * q; z = (z - tz) * q; return F(a * x + d * y + g * z, b * x + e * y + h * z, c * x + f * y + i * z) * s; }, M.pt(X, n.c), n.r * s);
}
export function mirror(n) { const F = n.f; return node((x, y, z) => F(x < 0 ? -x : x, y, z), [0, n.c[1], n.c[2]], n.r + Math.abs(n.c[0])); }
export function flip(n) { const F = n.f; return node((x, y, z) => F(-x, y, z), [-n.c[0], n.c[1], n.c[2]], n.r); }
function bound(ns) {
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const n of ns) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], n.c[i] - n.r); hi[i] = Math.max(hi[i], n.c[i] + n.r); }
  const c = lo.map((v, i) => (v + hi[i]) / 2); let r = 0; for (const n of ns) r = Math.max(r, Math.hypot(n.c[0] - c[0], n.c[1] - c[1], n.c[2] - c[2]) + n.r); return [c, r];
}
export function U(k, ...a) {
  const ns = a.flat(9).filter(Boolean); if (ns.length === 1) return ns[0]; const N = ns.length, fs = ns.map((n) => n.f), cx = ns.map((n) => n.c[0]), cy = ns.map((n) => n.c[1]), cz = ns.map((n) => n.c[2]), cr = ns.map((n) => n.r);
  const [c, r] = bound(ns);
  return node((x, y, z) => { let d = 1e6; for (let i = 0; i < N; i++) { const t = d + k + cr[i]; if (t <= 0) continue; const u = x - cx[i], v = y - cy[i], w = z - cz[i]; if (u * u + v * v + w * w > t * t) continue; d = smin(d, fs[i](x, y, z), k); } return d; }, c, r + k * 0.3);
}
export const sub = (k, a, ...bs) => { const F = a.f, G = U(0, ...bs).f; return node((x, y, z) => smax(F(x, y, z), -G(x, y, z), k), a.c, a.r); };
export const isect = (k, a, b) => { const F = a.f, G = b.f; return node((x, y, z) => smax(F(x, y, z), G(x, y, z), k), a.r < b.r ? a.c : b.c, Math.min(a.r, b.r)); };
export const cut = (k, a, planes) => { const F = a.f, P = planes; return node((x, y, z) => { let d = F(x, y, z); for (const q of P) d = smax(d, x * q[0] + y * q[1] + z * q[2] - q[3], k); return d; }, a.c, a.r); };
export const offset = (a, o) => { const F = a.f; return node((x, y, z) => F(x, y, z) - o, a.c, a.r + o); };
export const disp = (a, g, amp) => { const F = a.f; return node((x, y, z) => { const d = F(x, y, z); return d > amp * 3 || d < -amp * 3 ? d : d + g(x, y, z); }, a.c, a.r + amp); };
// ---------- primitives ----------
export const ball = (r) => node((x, y, z) => Math.sqrt(x * x + y * y + z * z) - r, [0, 0, 0], r);
export const ell = (a, b, c) => node((x, y, z) => { const k0 = Math.hypot(x / a, y / b, z / c), k1 = Math.hypot(x / (a * a), y / (b * b), z / (c * c)); return k1 < 1e-6 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1; }, [0, 0, 0], Math.max(a, b, c));
export const box = (a, b, c, k = 0.02) => node((x, y, z) => smax(smax(Math.abs(x) - a, Math.abs(y) - b, k), Math.abs(z) - c, k), [0, 0, 0], Math.hypot(a, b, c));
export const poly = (P, k, r, c = [0, 0, 0]) => { const n = P.length, a = new Float64Array(n * 4); P.forEach((p, i) => { const l = Math.hypot(p[0], p[1], p[2]); a.set([p[0] / l, p[1] / l, p[2] / l, p[3] / l], i * 4); }); return node((x, y, z) => { let d = -1e6; for (let i = 0; i < n * 4; i += 4) d = smax(d, a[i] * x + a[i + 1] * y + a[i + 2] * z - a[i + 3], k); return d; }, c, r); };
const fib = (n, R, jit) => { const o = []; for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996 + R() * jit; o.push(V.norm([Math.cos(a) * r + (R() - 0.5) * jit, y + (R() - 0.5) * jit, Math.sin(a) * r + (R() - 0.5) * jit])); } return o; };
// faceted ellipsoid: envelope of tangent planes
export const fell = (a, b, c, n = 22, k = 0.03, seed = 1, jit = 0.25, sym = false) => {
  const R = rng(seed); let D = fib(sym ? n * 2 : n, R, jit); if (sym) D = D.filter((d) => d[0] > -0.02).map((d) => (d[0] < 0.18 ? V.norm([0, d[1], d[2]]) : d));
  const p = poly(D.map((d) => [...d, Math.hypot(a * d[0], b * d[1], c * d[2]) * 0.96]), k, Math.max(a, b, c) * 1.22); return sym ? mirror(p) : p;
};
export const cone = (a, b, ra, rb) => { // capsule with different radii
  const d = V.sub(b, a), l2 = V.dot(d, d) || 1e-9, c = V.mix(a, b, 0.5), [ax, ay, az] = a, [dx, dy, dz] = d;
  return node((x, y, z) => { x -= ax; y -= ay; z -= az; const t = clamp((x * dx + y * dy + z * dz) / l2); return Math.hypot(x - dx * t, y - dy * t, z - dz * t) - (ra + (rb - ra) * t); }, c, Math.sqrt(l2) / 2 + Math.max(ra, rb));
};
export const tube = (pts, rs, flat = 1, k = 0) => { // polyline with variable radius
  const cs = []; for (let i = 0; i < pts.length - 1; i++) cs.push(cone(pts[i], pts[i + 1], Array.isArray(rs) ? rs[i] : rs, Array.isArray(rs) ? rs[i + 1] : rs)); return U(k, cs);
};
export const bez = (p, n = 8) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, q = p.length === 3 ? [(1 - t) ** 2, 2 * t * (1 - t), t * t] : [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3]; o.push([0, 1, 2].map((a) => p.reduce((s, v, j) => s + v[a] * q[j], 0))); } return o; };
// faceted prism along Y from 0 to L, r0 bottom, r1 top
export const prism = (L, r0, r1, sides = 7, k = 0.02, o = {}) => {
  const cs = [], ph = o.ph ?? 0.3, sl = (r0 - r1) / L, q = 1 / Math.hypot(1, sl), bu = o.bulge || 0, sx = o.sx || 1, sz = o.sz || 1; for (let i = 0; i < sides; i++) { const a = ph + (i / sides) * 6.28318; cs.push(Math.cos(a), Math.sin(a)); }
  return node((x, y, z) => { let d = -1e6; const X = x / sx, Z = z / sz; for (let i = 0; i < cs.length; i += 2) d = smax(d, X * cs[i] + Z * cs[i + 1], k); const t = clamp(y / L); d = (d - (r0 + (r1 - r0) * t + bu * 4 * t * (1 - t))) * q * Math.min(sx, sz, 1); return smax(smax(d, y - L, k), -y, k); }, [0, L / 2, 0], Math.hypot(L / 2, Math.max(r0, r1) * 1.12 * Math.max(sx, sz, 1) + bu));
};
export const limb = (a, b, ra, rb, sides = 7, k = 0.025, o = {}) => { const d = V.sub(b, a); return tm(prism(V.len(d), ra, rb, sides, k, o), M.frame(a, d, o.z || [0, 0, 1])); };
export const torus = (R, a, b = a, k = 0) => node((x, y, z) => { const q = Math.hypot(x, z) - R; if (k) return smax(Math.abs(q) - a, Math.abs(y) - b, k); const m = Math.hypot(q / a, y / b); return (m - 1) * Math.min(a, b); }, [0, 0, 0], R + Math.max(a, b) * 1.1);

// ---------- mesh ----------
export function surface(n, h) {
  const F = n.f, R = n.r + h * 2, B = 6, lo = n.lo || n.c.map((v) => v - R), hi = n.hi || n.c.map((v) => v + R);
  const N = lo.map((v, i) => Math.ceil((hi[i] - v) / h / B) * B + 1), [nx, ny, nz] = N, sy = nx, sz = nx * ny, D = new Float32Array(nx * ny * nz);
  const br = h * B * 0.866 * 1.25 + h;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = F(lo[0] + (i + B / 2) * h, lo[1] + (j + B / 2) * h, lo[2] + (k + B / 2) * h), far = Math.abs(c) > br * (n.lip || 1);
    for (let kk = k; kk < Math.min(k + B, nz); kk++) for (let jj = j; jj < Math.min(j + B, ny); jj++) for (let ii = i; ii < Math.min(i + B, nx); ii++) D[ii + jj * sy + kk * sz] = far ? c : F(lo[0] + ii * h, lo[1] + jj * h, lo[2] + kk * h);
  }
  const id = new Int32Array(D.length).fill(-1), P = [], T = [], e = h * 0.35;
  const grad = (x, y, z) => [F(x + e, y, z) - F(x - e, y, z), F(x, y + e, z) - F(x, y - e, z), F(x, y, z + e) - F(x, y, z - e)];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + j * sy + k * sz; let m = 0; const v = [];
    for (let q = 0; q < 8; q++) { const d = D[o + (q & 1) + ((q >> 1) & 1) * sy + (q >> 2) * sz]; v.push(d); if (d < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue; let X = 0, Y = 0, Z = 0, c = 0;
    for (let a = 0; a < 8; a++) for (const s of [1, 2, 4]) { const b = a | s; if (b === a || ((m >> a) & 1) === ((m >> b) & 1)) continue; const t = v[a] / (v[a] - v[b]); X += (a & 1) + (s === 1 ? t : 0); Y += ((a >> 1) & 1) + (s === 2 ? t : 0); Z += (a >> 2) + (s === 4 ? t : 0); c++; }
    let p = [lo[0] + (i + X / c) * h, lo[1] + (j + Y / c) * h, lo[2] + (k + Z / c) * h];
    for (let it = 0; it < 2; it++) { const d = F(...p), g = grad(...p), l2 = V.dot(g, g) / (4 * e * e); if (l2 < 0.05) break; const s = clamp(d / l2, -h * 0.6, h * 0.6) / (2 * e); p = [p[0] - g[0] * s, p[1] - g[1] * s, p[2] - g[2] * s]; }
    id[o] = P.length / 3; P.push(...p);
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? T.push(a, b, c, a, c, d) : T.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = i + j * sy + k * sz, s = D[o] < 0;
    if (s !== D[o + 1] < 0) quad(id[o - sy - sz], id[o - sz], id[o], id[o - sy], s);
    if (s !== D[o + sy] < 0) quad(id[o - 1 - sz], id[o - 1], id[o], id[o - sz], s);
    if (s !== D[o + sz] < 0) quad(id[o - 1 - sy], id[o - sy], id[o], id[o - 1], s);
  }
  return { P: Float64Array.from(P), T: Int32Array.from(T) };
}

// ---------- simplification: quadrics in 5 dimensions (position, wear, occlusion) ----------
export function decimate(P, T, A, target, free = 1e-10, flipK = 0.35) {
  const n = P.length / 3, m = T.length / 3, K = 5, X = new Float64Array(n * K), QN = 21, Q = new Float64Array(n * QN);
  for (let i = 0; i < n; i++) { X[i * K] = P[i * 3]; X[i * K + 1] = P[i * 3 + 1]; X[i * K + 2] = P[i * 3 + 2]; X[i * K + 3] = A[i * 2]; X[i * K + 4] = A[i * 2 + 1]; }
  const tri = Int32Array.from(T), dead = new Uint8Array(m), vt = Array.from({ length: n }, () => []); for (let t = 0; t < m; t++) for (let c = 0; c < 3; c++) vt[tri[t * 3 + c]].push(t);
  const e1 = new Float64Array(K), e2 = new Float64Array(K), q = new Float64Array(QN);
  const addQ = (v, w) => { for (let i = 0, o = v * QN; i < QN; i++) Q[o + i] += q[i] * w; };
  const nrm = (a, b, c) => { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
  const edges = new Map();
  for (let t = 0; t < m; t++) {
    const a = tri[t * 3], b = tri[t * 3 + 1], c = tri[t * 3 + 2]; let l = 0, dt = 0;
    for (let i = 0; i < K; i++) { e1[i] = X[b * K + i] - X[a * K + i]; l += e1[i] * e1[i]; } l = Math.sqrt(l) || 1; for (let i = 0; i < K; i++) { e1[i] /= l; dt += e1[i] * (X[c * K + i] - X[a * K + i]); }
    l = 0; for (let i = 0; i < K; i++) { e2[i] = X[c * K + i] - X[a * K + i] - e1[i] * dt; l += e2[i] * e2[i]; } l = Math.sqrt(l) || 1; let p1 = 0, p2 = 0, pp = 0; for (let i = 0; i < K; i++) { e2[i] /= l; const x = X[a * K + i]; p1 += x * e1[i]; p2 += x * e2[i]; pp += x * x; }
    let o = 0; for (let i = 0; i < K; i++) for (let j = i; j < K; j++) q[o++] = (i === j ? 1 : 0) - e1[i] * e1[j] - e2[i] * e2[j]; for (let i = 0; i < K; i++) q[o++] = p1 * e1[i] + p2 * e2[i] - X[a * K + i]; q[o] = pp - p1 * p1 - p2 * p2;
    const w = Math.hypot(...nrm(a, b, c)) / 6; addQ(a, w); addQ(b, w); addQ(c, w);
    for (const [u, v] of [[a, b], [b, c], [c, a]]) { const k = u < v ? u * n + v : v * n + u; const g = edges.get(k); edges.set(k, g === undefined ? t : -1); }
  }
  for (const [k, t] of edges) if (t >= 0) { // hold the open edge with a plane
    const v = k % n, u = (k - v) / n, N = V.norm(nrm(tri[t * 3], tri[t * 3 + 1], tri[t * 3 + 2])), d = [P[v * 3] - P[u * 3], P[v * 3 + 1] - P[u * 3 + 1], P[v * 3 + 2] - P[u * 3 + 2]], l = V.len(d), b = V.norm(V.cross(d, N)), D = -(b[0] * P[u * 3] + b[1] * P[u * 3 + 1] + b[2] * P[u * 3 + 2]), z = [...b, 0, 0];
    let o = 0; for (let i = 0; i < K; i++) for (let j = i; j < K; j++) q[o++] = z[i] * z[j]; for (let i = 0; i < K; i++) q[o++] = z[i] * D; q[o] = D * D; addQ(u, l * l); addQ(v, l * l);
  }
  const ev = (a, b, x) => { const oa = a * QN, ob = b * QN, ox = x * K; let s = 0, o = 0; for (let i = 0; i < K; i++) for (let j = i; j < K; j++, o++) s += (Q[oa + o] + Q[ob + o]) * X[ox + i] * X[ox + j] * (i === j ? 1 : 2); for (let i = 0; i < K; i++, o++) s += 2 * (Q[oa + o] + Q[ob + o]) * X[ox + i]; return s + Q[oa + o] + Q[ob + o]; };
  // heap
  let hc = new Float64Array(edges.size * 4 + 64), ha = new Int32Array(hc.length), hb = new Int32Array(hc.length), hv = new Int32Array(hc.length), hn = 0; const ver = new Int32Array(n);
  const grow = () => { const g = (A, C) => { const z = new C(A.length * 2); z.set(A); return z; }; hc = g(hc, Float64Array); ha = g(ha, Int32Array); hb = g(hb, Int32Array); hv = g(hv, Int32Array); };
  const put = (i, c, a, b, v) => { hc[i] = c; ha[i] = a; hb[i] = b; hv[i] = v; };
  const push = (a, b, rev) => { const c1 = ev(a, b, b), c2 = ev(a, b, a); let c = Math.max(0, c1); if (rev ? c2 >= c1 : c2 < c1) { [a, b] = [b, a]; c = Math.max(0, c2); } const L = (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2; c += L * 1e-9; if (hn >= hc.length) grow(); let i = hn++; const v = ver[a] + ver[b]; while (i > 0) { const p = (i - 1) >> 1; if (hc[p] <= c) break; put(i, hc[p], ha[p], hb[p], hv[p]); i = p; } put(i, c, a, b, v); };
  const pop = () => { const r = [hc[0], ha[0], hb[0], hv[0]]; hn--; if (hn > 0) { const c = hc[hn], a = ha[hn], b = hb[hn], v = hv[hn]; let i = 0; for (;;) { let j = i * 2 + 1; if (j >= hn) break; if (j + 1 < hn && hc[j + 1] < hc[j]) j++; if (hc[j] >= c) break; put(i, hc[j], ha[j], hb[j], hv[j]); i = j; } put(i, c, a, b, v); } return r; };
  for (const k of edges.keys()) { const v = k % n; push((k - v) / n, v); }
  let live = m; const gone = new Uint8Array(n), mark = new Int32Array(n); let mk = 0;
  for (let pass = 0; pass < 7; pass++) { const was = live; if (pass) { if (live <= target * 1.03) break; hn = 0; flipK = Math.max(-0.3, flipK - 0.12); const sn = new Set(); for (let t = 0; t < m; t++) if (!dead[t]) for (let c = 0; c < 3; c++) { let u = tri[t * 3 + c], v = tri[t * 3 + (c + 1) % 3]; if (u > v) [u, v] = [v, u]; const k = u * n + v; if (!sn.has(k)) { sn.add(k); push(u, v); push(v, u, true); } } }
  while (hn > 0 && (live > target || hc[0] < free)) {
    const [, a, b, v] = pop(); if (gone[a] || gone[b] || v !== ver[a] + ver[b]) continue;
    mk++; for (const t of vt[a]) if (!dead[t]) for (let c = 0; c < 3; c++) mark[tri[t * 3 + c]] = mk; let com = 0; const seen = new Set(); for (const t of vt[b]) if (!dead[t]) for (let c = 0; c < 3; c++) { const x = tri[t * 3 + c]; if (x !== a && x !== b && mark[x] === mk && !seen.has(x)) { seen.add(x); com++; } } if (com > 2) continue; { let ca = 0, cb = 0; for (const t of vt[a]) if (!dead[t]) ca++; for (const t of vt[b]) if (!dead[t]) cb++; if (ca <= 3 && cb <= 4 || ca <= 4 && cb <= 3) continue; }
    let ok = true; for (const t of vt[a]) { if (dead[t]) continue; const i = tri[t * 3], j = tri[t * 3 + 1], k = tri[t * 3 + 2]; if (i === b || j === b || k === b) continue; const o = nrm(i, j, k), w = nrm(i === a ? b : i, j === a ? b : j, k === a ? b : k), lo = V.len(o), lw = V.len(w); if (lw < 1e-12 || V.dot(o, w) < flipK * lo * lw) { ok = false; break; } }
    if (!ok) continue;
    for (const t of vt[a]) { if (dead[t]) continue; const o = t * 3; if (tri[o] === b || tri[o + 1] === b || tri[o + 2] === b) { dead[t] = 1; live--; continue; } for (let c = 0; c < 3; c++) if (tri[o + c] === a) tri[o + c] = b; vt[b].push(t); }
    gone[a] = 1; for (let i = 0; i < QN; i++) Q[b * QN + i] += Q[a * QN + i]; ver[b]++; vt[a] = null; vt[b] = vt[b].filter((t) => !dead[t]);
    mk++; for (const t of vt[b]) for (let c = 0; c < 3; c++) { const x = tri[t * 3 + c]; if (x !== b && mark[x] !== mk) { mark[x] = mk; push(b, x); } }
  }
  if (pass && live === was) break; }
  const map = new Int32Array(n).fill(-1), keep = [], out = []; for (let t = 0; t < m; t++) if (!dead[t]) for (let c = 0; c < 3; c++) { const x = tri[t * 3 + c]; if (map[x] < 0) { map[x] = keep.length; keep.push(x); } out.push(map[x]); }
  return { keep, T: out };
}

// ---------- model build ----------
// part: {n: SDF, mat, col, h, tris, uvw, wear, layer, hide}
export const MAT = { stone: 0, wood: 1, cloth: 2, leather: 3, metal: 4, skin: 5, leaf: 6, fur: 7, horn: 8, moss: 9, hair: 10, eye: 11, plain: 12, gem: 13, mush: 14, hood: 15, cyl: 16, knit: 17, engr: 18, lstitch: 19, bcuff: 22, gcuff: 23 };
export function build(parts, opt = {}) {
  const out = {}, aoS = opt.ao || 1, ground = opt.ground ?? -1e9;
  parts = parts.flat(9).filter(Boolean);
  for (const p of parts) if (p.mesh && !p.n) { const q = p.mesh.pos, c = [0, 0, 0], m = q.length / 3; for (let i = 0; i < q.length; i++) c[i % 3] += q[i] / m; let r = 0; for (let i = 0; i < m; i++) r = Math.max(r, Math.hypot(q[i * 3] - c[0], q[i * 3 + 1] - c[1], q[i * 3 + 2] - c[2])); p.n = node(() => 1e6, c, r); p.nof = 1; }
  const solid = parts.filter((p) => !p.noAO && !p.nof);
  const stat = []; for (const p of parts) {
    const before = Object.values(out).reduce((a, g) => a + g.idx.length / 3, 0); p.done = () => stat.push([p.name || p.mat, Object.values(out).reduce((a, g) => a + g.idx.length / 3, 0) - before]);
    const h = p.h || opt.h || 0.02, F = p.n.f, reach = 0.35 * aoS;
    if (p.ghost) continue;
    const near = solid.filter((q) => q !== p && !(q.ghost && q.tag === p.tag) && Math.hypot(q.n.c[0] - p.n.c[0], q.n.c[1] - p.n.c[1], q.n.c[2] - p.n.c[2]) < q.n.r + p.n.r + reach), others = near.length ? U(0, near.map((q) => q.n)).f : () => 1e6, hard = near.filter((q) => !q.ghost), othersC = hard.length ? U(0, hard.map((q) => q.n)).f : () => 1e6;
    if (p.mesh) { // ready mesh: cloth, strands, knit. Occlusion from neighbors plus its own
      const m = p.mesh, n = m.pos.length / 3, g = (out[p.layer || 'main'] ??= { pos: [], nor: [], col: [], bake: [], uvw: [], idx: [] }), b0 = g.pos.length / 3, cf = typeof p.col === 'function' ? p.col : null, cc = cf ? null : hex(p.col);
      for (let i = 0; i < n; i++) { const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2], g0 = [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]]; let oc = 0; const HS = [0.03, 0.07, 0.14, 0.26]; for (const l0 of HS) { const l = l0 * aoS, X = x + g0[0] * l, Y = y + g0[1] * l, Z = z + g0[2] * l; oc += 0.25 * clamp(1 - Math.min(others(X, Y, Z), Y - ground) / l, 0, 1.2); }
        const c = cf ? cf(x, y, z, g0[1], i) : cc; g.pos.push(x, y, z); g.nor.push(...g0); g.col.push(c[0], c[1], c[2]); g.bake.push(clamp((1 - oc * 1.05) * (m.ao ? m.ao[i] : 1)), m.ed[i], m.cv[i], p.id ?? MAT[p.mat] ?? 12); g.uvw.push(m.uvw[i * 3], m.uvw[i * 3 + 1], m.uvw[i * 3 + 2]); }
      const at0 = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]; // match vertex winding with normals, otherwise a one-sided material does not show the face
      for (let t = 0; t < m.idx.length; t += 3) { let [i, j, k] = [m.idx[t], m.idx[t + 1], m.idx[t + 2]]; if (p.layer !== 'cloth') { const c = V.cross(V.sub(at0(m.pos, j), at0(m.pos, i)), V.sub(at0(m.pos, k), at0(m.pos, i))), q = V.add(V.add(at0(m.nor, i), at0(m.nor, j)), at0(m.nor, k)); if (V.dot(c, q) < 0) [j, k] = [k, j]; } g.idx.push(b0 + i, b0 + j, b0 + k); } p.done(); continue; }
    let { P, T } = surface(p.n, h); if (!T.length) continue; const n = P.length / 3;
    if (p.cull !== false && near.length) { const ins = new Uint8Array(n); for (let i = 0; i < n; i++) ins[i] = othersC(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) < -(p.cull ?? h * 0.8) ? 1 : 0; const Q = []; for (let t = 0; t < T.length; t += 3) if (!(ins[T[t]] && ins[T[t + 1]] && ins[T[t + 2]])) Q.push(T[t], T[t + 1], T[t + 2]); T = Q; if (!T.length) continue; }
    if (opt.cutY !== undefined) { const Q = []; for (let t = 0; t < T.length; t += 3) if (P[T[t] * 3 + 1] > opt.cutY || P[T[t + 1] * 3 + 1] > opt.cutY || P[T[t + 2] * 3 + 1] > opt.cutY) Q.push(T[t], T[t + 1], T[t + 2]); T = Q; if (!T.length) continue; }
    const N = new Float32Array(n * 3), A = new Float64Array(n * 2), B = new Float32Array(n * 3), e = h * 0.4, w = p.wear || 0.035;
    const D = (x, y, z) => { const a = F(x, y, z), b = others(x, y, z), g = y - ground; return a < b ? (a < g ? a : g) : b < g ? b : g; };
    const HS = [0.02, 0.05, 0.11, 0.2, 0.34], WS = [0.16, 0.22, 0.24, 0.22, 0.16];
    const occ = (x, y, z, g) => { let oc = 0; for (let q = 0; q < 5; q++) { const l = HS[q] * aoS + h * 0.3; oc += WS[q] * clamp(1 - D(x + g[0] * l, y + g[1] * l, z + g[2] * l) / l, 0, 1.25); } return clamp(1 - oc * 1.15); };
    for (let i = 0; i < n; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let g = V.norm([F(x + e, y, z) - F(x - e, y, z), F(x, y + e, z) - F(x, y - e, z), F(x, y, z + e) - F(x, y, z - e)]); if (p.nsm) { const E2 = p.nsm, G2 = V.norm([F(x + E2, y, z) - F(x - E2, y, z), F(x, y + E2, z) - F(x, y - E2, z), F(x, y, z + E2) - F(x, y, z - E2)]); g = V.norm(V.mix(g, G2, p.nk ?? 0.7)); } N.set(g, i * 3); if (p.facets) continue;
      const t = V.norm(V.cross(g, Math.abs(g[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0])), b = V.cross(g, t); let c = 0;
      for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c += F(x + (t[0] * u + b[0] * v) * w, y + (t[1] * u + b[1] * v) * w, z + (t[2] * u + b[2] * v) * w);
      c = c / (4 * w); B[i * 3] = occ(x, y, z, g); B[i * 3 + 1] = clamp((c - 0.045) * 5.5); B[i * 3 + 2] = clamp(-c * 6);
      A[i * 2] = B[i * 3 + 1] * w * 0.55; A[i * 2 + 1] = B[i * 3] * w * 0.8;
    }
    const q0 = opt.q || 1, d = decimate(P, T, A, Math.round((p.facets || p.tris || 1e9) * q0), p.free ?? (p.facets ? 0 : 2e-11), p.facets ? 0.05 : 0.35), g = (out[p.layer || 'main'] ??= { pos: [], nor: [], col: [], bake: [], uvw: [], idx: [] }), base = g.pos.length / 3, sd = p.seed ?? parts.indexOf(p) * 1.37;
    const cf = typeof p.col === 'function' ? p.col : null, cc = cf ? null : Array.isArray(p.col) ? p.col : hex(p.col), X = p.X;
    let uRef = null; const wrapU = (u) => { if (p.wrap && uRef !== null) { while (u[0] - uRef > p.wrap / 2) u[0] -= p.wrap; while (u[0] - uRef < -p.wrap / 2) u[0] += p.wrap; } return u; };
    const emit = (x, y, z, n0, bk, cp = [x, y, z]) => {
      g.pos.push(x, y, z); g.nor.push(...n0); const c = cf ? cf(...cp, n0[1]) : cc; g.col.push(c[0], c[1], c[2]);
      g.bake.push(bk[0], bk[1], bk[2], p.id ?? MAT[p.mat] ?? 12); const u = p.uvw ? wrapU(p.uvw(...cp)) : X ? M.inv(X, x, y, z) : [x, y, z]; g.uvw.push(u[0] + (p.uvw || p.loc ? 0 : sd * 3.1), u[1] + (p.uvw || p.loc ? 0 : sd * 1.7), u[2]); return g.pos.length / 3 - 1;
    };
    if (p.facets) { // each face: a flat middle and a bevel toward neighbors
      const Vt = d.keep.map((v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]), m = d.T.length / 3, fn = [], ct = [], ar = [], em = new Map(), nv = Vt.length;
      for (let t = 0; t < m; t++) { const [i, j, k] = [d.T[t * 3], d.T[t * 3 + 1], d.T[t * 3 + 2]], c = V.cross(V.sub(Vt[j], Vt[i]), V.sub(Vt[k], Vt[i])); ar.push(V.len(c) / 2); fn.push(V.norm(c)); ct.push(V.mul(V.add(V.add(Vt[i], Vt[j]), Vt[k]), 1 / 3)); for (const [u, v] of [[i, j], [j, k], [k, i]]) { const q = u < v ? u * nv + v : v * nv + u; (em.get(q) || em.set(q, []).get(q)).push(t); } }
      const bw = p.bev || 0.012, ao = new Map(), soft = p.soft ?? 0.0, vn = d.keep.map((v) => [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]]);
      for (let t = 0; t < m; t++) {
        if (ar[t] < 1e-9) continue; const id = [d.T[t * 3], d.T[t * 3 + 1], d.T[t * 3 + 2]], C3 = id.map((i) => Vt[i]), n0 = fn[t], L = [0, 1, 2].map((i) => V.len(V.sub(C3[(i + 1) % 3], C3[(i + 2) % 3]))), inr = (2 * ar[t]) / (L[0] + L[1] + L[2]), w1 = Math.min(bw, inr * 0.6), bc = L.map((l) => (w1 * l) / (2 * ar[t]));
        if (p.wrap) { uRef = null; uRef = p.uvw(...ct[t])[0]; }
        const inn = [0, 1, 2].map((i) => { const j = (i + 1) % 3, k = (i + 2) % 3, a = 1 - bc[j] - bc[k]; return V.add(V.add(V.mul(C3[i], a), V.mul(C3[j], bc[j])), V.mul(C3[k], bc[k])); });
        const iv = inn.map((q, i) => { const nn = soft ? V.norm(V.mix(n0, vn[id[i]], soft)) : n0; return emit(...q, nn, [occ(...q, n0), 0, 0]); }); g.idx.push(...iv);
        for (let k = 0; k < 3; k++) { // edge opposite k: vertices i, j
          const i = (k + 1) % 3, j = (k + 2) % 3, u = id[i], v = id[j], q = u < v ? u * nv + v : v * nv + u, o = em.get(q).find((z) => z !== t); let ne = n0, ed = 0.6, cv = 0;
          if (o !== undefined) { ne = V.norm(V.add(n0, fn[o])); const an = Math.acos(clamp(V.dot(n0, fn[o]), -1, 1)), cx = V.dot(n0, V.sub(ct[o], ct[t])) < 0; ed = cx ? clamp((an - 0.12) * 1.5) : 0; cv = cx ? 0 : clamp(an * 1.2); if (an < 0.05) { ne = n0; } }
          const mk = (c) => { const key = q * 4 + (c === u ? 0 : 1); let a = ao.get(key); if (a === undefined) ao.set(key, (a = occ(...Vt[c], vn[c]))); return emit(...Vt[c], ne, [a, ed, cv]); }; const a = mk(u), b = mk(v); g.idx.push(a, b, iv[j], a, iv[j], iv[i]);
        }
      }
      p.done(); continue;
    }
    for (const v of d.keep) emit(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]], [B[v * 3], B[v * 3 + 1], B[v * 3 + 2]]);
    for (const t of d.T) g.idx.push(base + t); p.done();
  }
  if (process.env.STAT) { const m = {}; for (const [k, v] of stat) m[k] = (m[k] || 0) + v; console.log(JSON.stringify(m)); }
  return out;
}
// ---------- format: JSON header and arrays ----------
export function pack(groups) {
  const head = {}, bufs = []; let off = 0;
  for (const [k, g] of Object.entries(groups)) { const h = (head[k] = {}); for (const [a, v] of Object.entries(g)) { const arr = a === 'idx' ? Uint32Array.from(v) : Float32Array.from(v); h[a] = [off, arr.length]; bufs.push(arr); off += arr.byteLength; } }
  const js = new TextEncoder().encode(JSON.stringify(head).padEnd(Math.ceil(JSON.stringify(head).length / 4) * 4)), o = new Uint8Array(4 + js.length + off); new DataView(o.buffer).setUint32(0, js.length, true); o.set(js, 4); let q = 4 + js.length; for (const b of bufs) { o.set(new Uint8Array(b.buffer), q); q += b.byteLength; } return o;
}
export function unpack(buf) {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = {}; for (const [k, h] of Object.entries(head)) { o[k] = {}; for (const [a, [off, l]] of Object.entries(h)) o[k][a] = a === 'idx' ? new Uint32Array(buf, 4 + n + off, l) : new Float32Array(buf, 4 + n + off, l); } return o;
}
