// Лепка функциями расстояния: примитивы, построение сетки с острыми рёбрами, адаптивное упрощение до крупных граней.
import { V } from './core.js';
import * as THREE from 'three';

// ---------- примитивы ----------
export const ell = (c, r) => { const [cx, cy, cz] = c, [a, b, d] = Array.isArray(r) ? r : [r, r, r], m = Math.min(a, b, d); return (x, y, z) => { const X = (x - cx) / a, Y = (y - cy) / b, Z = (z - cz) / d, k = Math.sqrt(X * X + Y * Y + Z * Z); if (k < 1e-6) return -m; const k2 = Math.sqrt(X * X / (a * a) + Y * Y / (b * b) + Z * Z / (d * d)); return k * (k - 1) / k2; }; };
export const cap = (a, b, r1, r2 = r1) => { const [ax, ay, az] = a, dx = b[0] - ax, dy = b[1] - ay, dz = b[2] - az, L = dx * dx + dy * dy + dz * dz || 1e-9; return (x, y, z) => { const px = x - ax, py = y - ay, pz = z - az; let t = (px * dx + py * dy + pz * dz) / L; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = px - dx * t, v = py - dy * t, w = pz - dz * t; return Math.sqrt(u * u + v * v + w * w) - (r1 + (r2 - r1) * t); }; };
export const chain = (P, R, k = 0.02) => su(k, ...P.slice(1).map((p, i) => cap(P[i], p, R[i], R[i + 1])));
export const plane = (n, d) => { const [a, b, c] = V.norm(n); return (x, y, z) => a * x + b * y + c * z - d; };
// пересечение полупространств с мягкостью k: огранённое тело
export const poly = (c, planes, k = 0) => { const P = planes.map(([a, b, e, d]) => { const l = Math.hypot(a, b, e); return [a / l, b / l, e / l, d]; }), n = P.length; return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; let m = -1e9; for (let i = 0; i < n; i++) { const p = P[i], d = p[0] * x + p[1] * y + p[2] * z - p[3]; if (k) { const h = Math.max(k - Math.abs(m - d), 0) / k; m = Math.max(m, d) + h * h * k * 0.25; } else if (d > m) m = d; } return m; }; };
export const box = (c, h, r = 0) => (x, y, z) => { const X = Math.abs(x - c[0]) - h[0] + r, Y = Math.abs(y - c[1]) - h[1] + r, Z = Math.abs(z - c[2]) - h[2] + r; return Math.min(Math.max(X, Y, Z), 0) + Math.hypot(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) - r; };
export const torus = (c, R, r, ez = 1) => (x, y, z) => { const X = x - c[0], Z = (z - c[2]) / ez, q = Math.hypot(X, Z) - R; return Math.hypot(q, y - c[1]) - r; };
// ---------- действия ----------
export const un = (...f) => (x, y, z) => { let m = 1e9; for (let i = 0; i < f.length; i++) { const d = f[i](x, y, z); if (d < m) m = d; } return m; };
export const su = (k, ...f) => (x, y, z) => { let m = f[0](x, y, z); for (let i = 1; i < f.length; i++) { const d = f[i](x, y, z), h = Math.max(k - Math.abs(m - d), 0) / k; m = Math.min(m, d) - h * h * k * 0.25; } return m; };
export const sub = (k, a, ...c) => (x, y, z) => { let m = a(x, y, z); for (let i = 0; i < c.length; i++) { const d = -c[i](x, y, z); if (k) { const h = Math.max(k - Math.abs(m - d), 0) / k; m = Math.max(m, d) + h * h * k * 0.25; } else if (d > m) m = d; } return m; };
export const isect = (k, ...f) => (x, y, z) => { let m = f[0](x, y, z); for (let i = 1; i < f.length; i++) { const d = f[i](x, y, z); if (k) { const h = Math.max(k - Math.abs(m - d), 0) / k; m = Math.max(m, d) + h * h * k * 0.25; } else if (d > m) m = d; } return m; };
export const off = (f, r) => (x, y, z) => f(x, y, z) - r;
export const disp = (f, g) => (x, y, z) => { const d = f(x, y, z); return Math.abs(d) < 0.3 ? d + g(x, y, z) : d; };
export const mir = (f) => (x, y, z) => f(Math.abs(x), y, z);
export const xf = (p, r, f, s = 1) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)).invert(), e = new THREE.Matrix4().makeRotationFromQuaternion(q).elements; return (x, y, z) => { x = (x - p[0]) / s; y = (y - p[1]) / s; z = (z - p[2]) / s; return s * f(e[0] * x + e[4] * y + e[8] * z, e[1] * x + e[5] * y + e[9] * z, e[2] * x + e[6] * y + e[10] * z); }; };
export const byM = (M, f) => { const e = M.clone().invert().elements; return (x, y, z) => f(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); };
export const grad = (f, p, e = 0.002) => { const a = f(p[0] + e, p[1] - e, p[2] - e), b = f(p[0] - e, p[1] - e, p[2] + e), c = f(p[0] - e, p[1] + e, p[2] - e), d = f(p[0] + e, p[1] + e, p[2] + e); return V.norm([a - b - c + d, -a - b + c + d, -a + b - c + d]); };
// открытость точки: 1 чисто, 0 глубоко в складке
export const occl = (f, p, n, h = 0.12) => { let s = 0, w = 0; for (const k of [0.35, 0.7, 1.2]) { const d = h * k, v = Math.max(0, Math.min(1, f(p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d) / d)); s += v; w++; } return s / w; };

// ---------- сетка из функции ----------
export function meshSDF(f, lo, hi, c, o = {}) {
  const sym = !!o.sym, x0 = sym ? -c / 2 : lo[0], y0 = lo[1], z0 = lo[2];
  const nx = Math.ceil((hi[0] - x0) / c) + 1, ny = Math.ceil((hi[1] - y0) / c) + 1, nz = Math.ceil((hi[2] - z0) / c) + 1;
  const F = new Float32Array(nx * ny * nz), I = (i, j, k) => i + nx * (j + ny * k), B = 4, HD = B * c * 0.87 * 1.7;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const d = f(x0 + (i + 1.5) * c, y0 + (j + 1.5) * c, z0 + (k + 1.5) * c), far = Math.abs(d) > HD, k1 = Math.min(nz, k + B), j1 = Math.min(ny, j + B), i1 = Math.min(nx, i + B);
    for (let kk = k; kk < k1; kk++) for (let jj = j; jj < j1; jj++) for (let ii = i; ii < i1; ii++) F[I(ii, jj, kk)] = far ? Math.sign(d) * c * 2 : f(x0 + ii * c, y0 + jj * c, z0 + kk * c);
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [], fa = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v8 = new Float64Array(8), e = c * 0.05;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let s = 0; for (let q = 0; q < 8; q++) { const v = F[I(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; v8[q] = v; if (v < 0) s++; }
    if (!s || s === 8) continue;
    let mx = 0, my = 0, mz = 0, n = 0, a00 = 0, a01 = 0, a02 = 0, a11 = 0, a12 = 0, a22 = 0, b0 = 0, b1 = 0, b2 = 0; const pts = [];
    for (const [a, b] of E) {
      const va = v8[a], vb = v8[b]; if ((va < 0) === (vb < 0)) continue; const t = va / (va - vb);
      const px = (a & 1) + ((b & 1) - (a & 1)) * t, py = ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t, pz = (a >> 2) + ((b >> 2) - (a >> 2)) * t;
      mx += px; my += py; mz += pz; n++; pts.push(px, py, pz);
    }
    mx /= n; my /= n; mz /= n;
    for (let q = 0; q < pts.length; q += 3) {
      const X = x0 + (i + pts[q]) * c, Y = y0 + (j + pts[q + 1]) * c, Z = z0 + (k + pts[q + 2]) * c;
      const a = f(X + e, Y - e, Z - e), b = f(X - e, Y - e, Z + e), g = f(X - e, Y + e, Z - e), d = f(X + e, Y + e, Z + e);
      let gx = a - b - g + d, gy = -a - b + g + d, gz = -a + b - g + d; const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      const w = gx * (pts[q] - mx) + gy * (pts[q + 1] - my) + gz * (pts[q + 2] - mz);
      a00 += gx * gx; a01 += gx * gy; a02 += gx * gz; a11 += gy * gy; a12 += gy * gz; a22 += gz * gz; b0 += gx * w; b1 += gy * w; b2 += gz * w;
    }
    const L = 0.12 * n; a00 += L; a11 += L; a22 += L;
    const c0 = a11 * a22 - a12 * a12, c1 = a02 * a12 - a01 * a22, c2 = a01 * a12 - a02 * a11, det = a00 * c0 + a01 * c1 + a02 * c2;
    let dx = (c0 * b0 + c1 * b1 + c2 * b2) / det, dy = (c1 * b0 + (a00 * a22 - a02 * a02) * b1 + (a01 * a02 - a00 * a12) * b2) / det, dz = (c2 * b0 + (a01 * a02 - a00 * a12) * b1 + (a00 * a11 - a01 * a01) * b2) / det;
    const cl = (v) => Math.min(1, Math.max(0, v));
    id[I(i, j, k)] = P.length / 3; P.push(sym && i === 0 ? 0 : x0 + (i + cl(mx + dx)) * c, y0 + (j + cl(my + dy)) * c, z0 + (k + cl(mz + dz)) * c);
  }
  const quad = (a, b, g, d, r) => { if (a < 0 || b < 0 || g < 0 || d < 0) return; if (r) { const t = b; b = d; d = t; } const D = (u, v) => (P[u * 3] - P[v * 3]) ** 2 + (P[u * 3 + 1] - P[v * 3 + 1]) ** 2 + (P[u * 3 + 2] - P[v * 3 + 2]) ** 2; if (D(a, g) < D(b, d)) fa.push(a, b, g, a, g, d); else fa.push(a, b, d, b, g, d); };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = F[I(i, j, k)] < 0;
    if (j && k && v !== F[I(i + 1, j, k)] < 0) quad(id[I(i, j - 1, k - 1)], id[I(i, j, k - 1)], id[I(i, j, k)], id[I(i, j - 1, k)], !v);
    if (i && k && v !== F[I(i, j + 1, k)] < 0) quad(id[I(i - 1, j, k - 1)], id[I(i - 1, j, k)], id[I(i, j, k)], id[I(i, j, k - 1)], !v);
    if (i && j && v !== F[I(i, j, k + 1)] < 0) quad(id[I(i - 1, j - 1, k)], id[I(i, j - 1, k)], id[I(i, j, k)], id[I(i - 1, j, k)], !v);
  }
  return simplify(P, fa, { sym, tris: o.tris ?? 1500, tol: o.tol ?? c * 0.02, len: o.len });
}

// ---------- упрощение по квадрикам ----------
export function simplify(P, fa, { sym = false, tris = 1500, tol = 0, len = 2e-4, fixed = null, abs = 0, maxLen = null }) {
  const nv = P.length / 3, nf = fa.length / 3, p = Float64Array.from(P), f = Int32Array.from(fa), Q = new Float64Array(nv * 10), w = new Float64Array(nv);
  const live = new Uint8Array(nf).fill(1), VF = Array.from({ length: nv }, () => []), ver = new Int32Array(nv), on = new Uint8Array(nv); let alive = nf;
  if (sym) for (let i = 0; i < nv; i++) if (Math.abs(p[i * 3]) < 1e-9) on[i] = 1;
  const addQ = (i, a, b, c, d, s) => { const q = i * 10; Q[q] += s * a * a; Q[q + 1] += s * a * b; Q[q + 2] += s * a * c; Q[q + 3] += s * a * d; Q[q + 4] += s * b * b; Q[q + 5] += s * b * c; Q[q + 6] += s * b * d; Q[q + 7] += s * c * c; Q[q + 8] += s * c * d; Q[q + 9] += s * d * d; };
  const fn = (a, b, c) => { const ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2], vx = p[c * 3] - p[a * 3], vy = p[c * 3 + 1] - p[a * 3 + 1], vz = p[c * 3 + 2] - p[a * 3 + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
  const EC = new Map();
  for (let i = 0; i < nf; i++) {
    const a = f[i * 3], b = f[i * 3 + 1], c = f[i * 3 + 2], n = fn(a, b, c), l = Math.hypot(...n); VF[a].push(i); VF[b].push(i); VF[c].push(i);
    if (l < 1e-14) continue; const s = l / 6, x = n[0] / l, y = n[1] / l, z = n[2] / l, d = -(x * p[a * 3] + y * p[a * 3 + 1] + z * p[a * 3 + 2]);
    for (const v of [a, b, c]) { addQ(v, x, y, z, d, s); w[v] += s; if (on[v]) { addQ(v, -x, y, z, d, s); w[v] += s; } }
    for (const [u, v] of [[a, b], [b, c], [c, a]]) { const k = u < v ? u * nv + v : v * nv + u; EC.set(k, (EC.get(k) || 0) + 1); if (!sym) continue; }
  }
  // незамкнутый край держим на месте
  for (const [k, n] of EC) if (n === 1) { const a = Math.floor(k / nv), b = k % nv; if (on[a] && on[b]) continue; const fi = VF[a].find((q) => { const t = [f[q * 3], f[q * 3 + 1], f[q * 3 + 2]]; return t.includes(a) && t.includes(b); }); const m = fn(f[fi * 3], f[fi * 3 + 1], f[fi * 3 + 2]), e = [p[b * 3] - p[a * 3], p[b * 3 + 1] - p[a * 3 + 1], p[b * 3 + 2] - p[a * 3 + 2]], g = V.norm(V.cross(e, m)), s = V.dot(e, e) * 3, d = -(g[0] * p[a * 3] + g[1] * p[a * 3 + 1] + g[2] * p[a * 3 + 2]); addQ(a, ...g, d, s); addQ(b, ...g, d, s); }
  const H = []; // куча
  const push = (e) => { let i = H.length; H.push(e); while (i) { const q = (i - 1) >> 1; if (H[q].c <= e.c) break; H[i] = H[q]; i = q; } H[i] = e; };
  const pop = () => { const r = H[0], e = H.pop(); if (H.length) { let i = 0; const n = H.length; for (;;) { let q = 2 * i + 1; if (q >= n) break; if (q + 1 < n && H[q + 1].c < H[q].c) q++; if (H[q].c >= e.c) break; H[i] = H[q]; i = q; } H[i] = e; } return r; };
  const q = new Float64Array(10);
  const err = (x, y, z) => q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
  const edge = (a, b) => {
    if (fixed && (fixed[a] || fixed[b])) return;
    for (let i = 0; i < 10; i++) q[i] = Q[a * 10 + i] + Q[b * 10 + i]; const W = w[a] + w[b] || 1e-12;
    const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2], bx = p[b * 3], by = p[b * 3 + 1], bz = p[b * 3 + 2]; let x, y, z;
    if (on[a] !== on[b]) { const s = on[a] ? a : b; x = 0; y = p[s * 3 + 1]; z = p[s * 3 + 2]; } else {
      const mx = (ax + bx) / 2, my = (ay + by) / 2, mz = (az + bz) / 2, r = W * 0.004;
      const A = q[0] + r, B = q[1], C = q[2], D = q[4] + r, E = q[5], G = q[7] + r, u = r * mx - q[3], v = r * my - q[6], t = r * mz - q[8];
      const c0 = D * G - E * E, c1 = C * E - B * G, c2 = B * E - C * D, det = A * c0 + B * c1 + C * c2;
      x = (c0 * u + c1 * v + c2 * t) / det; y = (c1 * u + (A * G - C * C) * v + (B * C - A * E) * t) / det; z = (c2 * u + (B * C - A * E) * v + (A * D - B * B) * t) / det;
      if (on[a]) x = 0;
      const l2 = (ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2; if (!((x - mx) ** 2 + (y - my) ** 2 + (z - mz) ** 2 < l2 * 2)) { x = mx; y = my; z = mz; }
    }
    const L = (ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2;
    if (maxLen && L > maxLen(x, z) ** 2) return;
    push({ c: Math.max(0, err(x, y, z)) / (abs || W) + L * len, a, b, va: ver[a], vb: ver[b], x, y, z });
  };
  for (const k of EC.keys()) edge(Math.floor(k / nv), k % nv);
  const nb = (v) => { const s = new Set(); for (const i of VF[v]) if (live[i]) { s.add(f[i * 3]); s.add(f[i * 3 + 1]); s.add(f[i * 3 + 2]); } s.delete(v); return s; };
  const T2 = tol * tol, goal = sym ? tris / 2 : tris;
  while (H.length && alive > 8) {
    const e = pop(); if (ver[e.a] !== e.va || ver[e.b] !== e.vb) continue;
    if (alive <= goal && e.c > T2) break;
    const { a, b } = e; let sh = 0; for (const i of VF[a]) if (live[i] && (f[i * 3] === b || f[i * 3 + 1] === b || f[i * 3 + 2] === b)) sh++;
    if (!sh || (on[a] && on[b] && sh > 1)) continue;
    const na = nb(a), nbs = nb(b); let cm = 0; for (const v of na) if (nbs.has(v)) cm++; if (cm !== sh) continue;
    let ok = true;
    for (const [v, o] of [[a, b], [b, a]]) {
      for (const i of VF[v]) {
        if (!live[i]) continue; const t0 = f[i * 3], t1 = f[i * 3 + 1], t2 = f[i * 3 + 2]; if (t0 === o || t1 === o || t2 === o) continue;
        const n0 = fn(t0, t1, t2), sx = p[v * 3], sy = p[v * 3 + 1], sz = p[v * 3 + 2]; p[v * 3] = e.x; p[v * 3 + 1] = e.y; p[v * 3 + 2] = e.z; const n1 = fn(t0, t1, t2); p[v * 3] = sx; p[v * 3 + 1] = sy; p[v * 3 + 2] = sz;
        const l0 = Math.hypot(...n0), l1 = Math.hypot(...n1), d = V.dot(n0, n1); if (l0 > 1e-14 && d < 0.35 * l0 * l1) { ok = false; break; }
        const g = (u, m) => { const P1 = u === v ? [e.x, e.y, e.z] : [p[u * 3], p[u * 3 + 1], p[u * 3 + 2]], P2 = m === v ? [e.x, e.y, e.z] : [p[m * 3], p[m * 3 + 1], p[m * 3 + 2]]; return (P1[0] - P2[0]) ** 2 + (P1[1] - P2[1]) ** 2 + (P1[2] - P2[2]) ** 2; };
        const M = Math.max(g(t0, t1), g(t1, t2), g(t2, t0)); if (l1 / M < 0.09 && e.c > T2 * 0.05) { ok = false; break; } if (l1 / M < 0.004) { ok = false; break; }
      }
      if (!ok) break;
    }
    if (!ok) continue;
    p[a * 3] = e.x; p[a * 3 + 1] = e.y; p[a * 3 + 2] = e.z; for (let i = 0; i < 10; i++) Q[a * 10 + i] += Q[b * 10 + i]; w[a] += w[b]; ver[a]++; ver[b]++; on[a] |= on[b];
    for (const i of VF[b]) { if (!live[i]) continue; let has = false; for (let j = 0; j < 3; j++) if (f[i * 3 + j] === a) has = true; if (has) { live[i] = 0; alive--; continue; } for (let j = 0; j < 3; j++) if (f[i * 3 + j] === b) f[i * 3 + j] = a; VF[a].push(i); }
    VF[a] = VF[a].filter((i) => live[i]); VF[b] = [];
    for (const v of nb(a)) edge(a, v);
  }
  const v = [], F = [], id = new Int32Array(nv).fill(-1);
  for (let i = 0; i < nf; i++) if (live[i]) F.push([0, 1, 2].map((j) => { const k = f[i * 3 + j]; if (id[k] < 0) { id[k] = v.length; v.push([p[k * 3], p[k * 3 + 1], p[k * 3 + 2]]); } return id[k]; }));
  if (sym) { const n = v.length, m = F.length; for (let i = 0; i < n; i++) v.push([-v[i][0], v[i][1], v[i][2]]); for (let i = 0; i < m; i++) F.push([F[i][0] + n, F[i][2] + n, F[i][1] + n]); }
  return { v, f: F, smooth: true };
}
