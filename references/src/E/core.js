// Ядро: случайность, шум, SDF-сетки, каменные блоки, протяжка по кривой, сборка геометрии.
import * as THREE from 'three';
import { simplify } from './qem.js';
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 11;
export const reseed = (s) => { seed = s; };
export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const rr = (a, b) => a + (b - a) * rnd();
export const pick = (a) => a[Math.floor(rnd() * a.length)];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const noise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v;
};
export const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15;
const ih = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; h = Math.imul(h, 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
export const n3 = (x, y, z) => { // −1..1
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let f = x - i, g = y - j, h = z - k; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); h = h * h * (3 - 2 * h);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(ih(i, j, k), ih(i + 1, j, k), f), l(ih(i, j + 1, k), ih(i + 1, j + 1, k), f), g), l(l(ih(i, j, k + 1), ih(i + 1, j, k + 1), f), l(ih(i, j + 1, k + 1), ih(i + 1, j + 1, k + 1), f), g), h) * 2 - 1;
};
export const f3 = (x, y, z) => n3(x, y, z) * 0.6 + n3(x * 2.1 + 5, y * 2.1, z * 2.1) * 0.28 + n3(x * 4.3, y * 4.3 + 7, z * 4.3) * 0.12;

// ---------- материал как описание ----------
export const L = { plain: 0, stone: 1, rock: 2, bark: 3, wood: 4, cloth: 5, leather: 6, metal: 7, moss: 8, dirt: 9, hide: 10, hair: 11, litter: 12, tile: 13, knit: 14, skin: 15 };
const tc = new THREE.Color();
export const lin = (h) => { tc.set(h); return [tc.r, tc.g, tc.b]; };
export const mt = (hex, layer, o = {}) => ({ c: lin(hex), l: layer, b: o.b ?? 1, r: o.r ?? 0.85, m: o.m ?? 0, moss: o.moss ?? 0, tr: o.tr ?? 0, e: o.e ?? 0, s: o.s ?? 1 });
export const tint = (m, k) => ({ ...m, c: typeof k === 'number' ? m.c.map((v) => v * k) : m.c.map((v, i) => v * k[i]) });

// ---------- SDF ----------
export const len = Math.hypot;
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const sph = (x, y, z, cx, cy, cz, r) => len(x - cx, y - cy, z - cz) - r;
export const ell = (x, y, z, cx, cy, cz, a, b, c) => { const X = x - cx, Y = y - cy, Z = z - cz, k0 = len(X / a, Y / b, Z / c), k1 = len(X / (a * a), Y / (b * b), Z / (c * c)); return k1 < 1e-9 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1; };
export const cap = (x, y, z, a, b, ra, rb = ra) => { // конусная капсула
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz + 1e-12));
  return len(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
};
export const rbox = (x, y, z, hx, hy, hz, r) => { const a = Math.abs(x) - hx + r, b = Math.abs(y) - hy + r, c = Math.abs(z) - hz + r; return len(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r; };
export const lines = (a, b, c) => { const n = Math.max(2, Math.ceil((b - a) / c)), o = []; for (let i = 0; i <= n; i++) o.push(a + (b - a) * i / n); return o; };
export const graded = (a, b, size) => { const o = [a]; let x = a; while (x < b) { x += size(x); o.push(x); } return o; };
const fillC = (n, m) => { const C = new Float32Array(n * 3), M = new Float32Array(n * 4), X = new Float32Array(n * 4); for (let i = 0; i < n; i++) setC(C, M, X, i, m, m.c); return { C, M, X }; };
const setC = (C, M, X, i, m, c) => { C.set(c, i * 3); M[i * 4] = m.l; M[i * 4 + 1] = m.b; M[i * 4 + 2] = m.r; M[i * 4 + 3] = m.m; X[i * 4] = m.moss; X[i * 4 + 1] = m.tr; X[i * 4 + 2] = m.e; X[i * 4 + 3] = m.s; };
export function poly(f, xs, ys, zs, shade, { lip = 1.5, proj = 3, tris = 0, w } = {}) { // surface nets на прямоугольной сетке с переменным шагом
  const nx = xs.length, ny = ys.length, nz = zs.length, V = new Float32Array(nx * ny * nz), fl = new Uint8Array(V.length), B = 5, at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz - 1; k += B) for (let j = 0; j < ny - 1; j += B) for (let i = 0; i < nx - 1; i += B) {
    const I = Math.min(i + B, nx - 1), J = Math.min(j + B, ny - 1), K = Math.min(k + B, nz - 1);
    const d = f((xs[i] + xs[I]) / 2, (ys[j] + ys[J]) / 2, (zs[k] + zs[K]) / 2), hd = len(xs[I] - xs[i], ys[J] - ys[j], zs[K] - zs[k]) / 2, far = Math.abs(d) > hd * lip;
    for (let c = k; c <= K; c++) for (let b = j; b <= J; b++) for (let a = i; a <= I; a++) { const q = at(a, b, c); if (fl[q] === 2 || (far && fl[q])) continue; V[q] = far ? d : f(xs[a], ys[b], zs[c]); fl[q] = far ? 1 : 2; }
  }
  const id = new Int32Array(V.length).fill(-1); let P = []; const g = [0, 0, 0];
  const grad = (x, y, z, e) => { g[0] = f(x + e, y, z) - f(x - e, y, z); g[1] = f(x, y + e, z) - f(x, y - e, z); g[2] = f(x, y, z + e) - f(x, y, z - e); const l = len(g[0], g[1], g[2]) || 1; g[0] /= l; g[1] /= l; g[2] /= l; return l / (2 * e); };
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let s = 0; for (let c = 0; c < 8; c++) { v[c] = V[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) s++; }
    if (s === 0 || s === 8) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += mix(a & 1, b & 1, t); y += mix((a >> 1) & 1, (b >> 1) & 1, t); z += mix(a >> 2, b >> 2, t); n++; }
    x = mix(xs[i], xs[i + 1], x / n); y = mix(ys[j], ys[j + 1], y / n); z = mix(zs[k], zs[k + 1], z / n);
    const cell = Math.min(xs[i + 1] - xs[i], ys[j + 1] - ys[j], zs[k + 1] - zs[k]);
    for (let r = 0; r < proj; r++) { const d = f(x, y, z), l = Math.max(grad(x, y, z, cell * 0.25), 0.4), q = clamp(d / l, -cell * 0.45, cell * 0.45); x -= g[0] * q; y -= g[1] * q; z -= g[2] * q; }
    id[at(i, j, k)] = P.length / 3; P.push(x, y, z);
  }
  let I = []; const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; const D = (p, q) => (P[p * 3] - P[q * 3]) ** 2 + (P[p * 3 + 1] - P[q * 3 + 1]) ** 2 + (P[p * 3 + 2] - P[q * 3 + 2]) ** 2; if (flip) [b, d] = [d, b]; if (D(a, c) < D(b, d)) I.push(a, b, c, a, c, d); else I.push(b, c, d, b, d, a); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = V[at(i, j, k)] < 0;
    if (a !== V[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !a);
    if (a !== V[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !a);
    if (a !== V[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !a);
  }
  if (tris && I.length / 3 > tris) [P, I] = simplify(P, I, tris, w);
  const n = P.length / 3, p = new Float32Array(P), N = new Float32Array(n * 3), C = new Float32Array(n * 3), M = new Float32Array(n * 4), X = new Float32Array(n * 4), e = Math.min(xs[1] - xs[0], ys[1] - ys[0], zs[1] - zs[0]) * 0.3;
  for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; grad(x, y, z, e); N.set(g, i * 3); let m = shade(x, y, z, g[0], g[1], g[2]), c = null; if (Array.isArray(m)) { c = m[1]; m = m[0]; } setC(C, M, X, i, m, c === null ? m.c : typeof c === 'number' ? m.c.map((q) => q * c) : c); }
  return { p, n: N, i: I, C, M, X };
}
export const mirror = (g) => { const p = g.p.slice(), n = g.n.slice(), i = []; for (let k = 0; k < p.length; k += 3) { p[k] *= -1; n[k] *= -1; } for (let k = 0; k < g.i.length; k += 3) i.push(g.i[k], g.i[k + 2], g.i[k + 1]); return { ...g, p, n, i }; };

export function normals(p, idx) {
  const n = new Float32Array(p.length);
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { n[q] += x; n[q + 1] += y; n[q + 2] += z; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = len(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return n;
}
// Блок с фаской и сколами. map: (x,y,z) → точка; координаты в пределах ±l/2.
export function block(lx, ly, lz, { r = 0.04, n = 2, amp = 0.012, chip = 0.03, map, fr = 3, lo = false } = {}) {
  r = Math.min(r, lx * 0.45, ly * 0.45, lz * 0.45);
  const sd = rnd() * 100, ax = (l) => { const h = l / 2, o = lo ? [-h, -h + r] : [-h, -h + r * 0.4, -h + r]; for (let i = 1; i <= n; i++) o.push(mix(-h + r, h - r, i / (n + 1))); lo ? o.push(h - r, h) : o.push(h - r, h - r * 0.4, h); return o; };
  const X = ax(lx), Y = ax(ly), Z = ax(lz), m = X.length - 1, ids = new Map(), Q = [], I = [];
  const vid = (i, j, k) => { const key = i + 64 * (j + 64 * k); let v = ids.get(key); if (v !== undefined) return v; v = Q.length / 3; ids.set(key, v);
    const x = X[i], y = Y[j], z = Z[k], cx = clamp(x, -lx / 2 + r, lx / 2 - r), cy = clamp(y, -ly / 2 + r, ly / 2 - r), cz = clamp(z, -lz / 2 + r, lz / 2 - r);
    let dx = x - cx, dy = y - cy, dz = z - cz; const l = len(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    const edge = (dx !== 0) + (dy !== 0) + (dz !== 0), nn = f3(x * fr + sd, y * fr, z * fr + sd * 0.7), ch = Math.max(0, n3(x * 5 + sd * 3, y * 5, z * 5) - 0.1) * chip * (edge - 1);
    const q = r + nn * amp - ch - Math.max(0, amp * 0.6); Q.push(cx + dx * q, cy + dy * q, cz + dz * q); return v; };
  const face = (fn) => { for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) { const q = [fn(a, b), fn(a + 1, b), fn(a + 1, b + 1), fn(a, b + 1)]; I.push(q[0], q[1], q[2], q[0], q[2], q[3]); } };
  for (const e of [0, m]) { face((a, b) => vid(e, a, b)); face((a, b) => vid(a, e, b)); face((a, b) => vid(a, b, e)); }
  for (let k = 0; k < I.length; k += 3) { const [a, b, c] = [I[k] * 3, I[k + 1] * 3, I[k + 2] * 3], ux = Q[b] - Q[a], uy = Q[b + 1] - Q[a + 1], uz = Q[b + 2] - Q[a + 2], vx = Q[c] - Q[a], vy = Q[c + 1] - Q[a + 1], vz = Q[c + 2] - Q[a + 2]; if ((uy * vz - uz * vy) * (Q[a] + Q[b] + Q[c]) + (uz * vx - ux * vz) * (Q[a + 1] + Q[b + 1] + Q[c + 1]) + (ux * vy - uy * vx) * (Q[a + 2] + Q[b + 2] + Q[c + 2]) < 0) [I[k + 1], I[k + 2]] = [I[k + 2], I[k + 1]]; }
  const T = new Float32Array(Q), N = normals(T, I), off = [rnd() * 9, rnd() * 9, rnd() * 9]; let p = T.slice(), nn = N;
  if (map) {
    for (let i = 0; i < p.length; i += 3) p.set(map(T[i], T[i + 1], T[i + 2]), i);
    const o = map(0, 0, 0), e = 1e-3, a = map(e, 0, 0), b = map(0, e, 0), c = map(0, 0, e), A = a.map((v, i) => v - o[i]), D = b.map((v, i) => v - o[i]), F = c.map((v, i) => v - o[i]);
    if (A[0] * (D[1] * F[2] - D[2] * F[1]) - A[1] * (D[0] * F[2] - D[2] * F[0]) + A[2] * (D[0] * F[1] - D[1] * F[0]) < 0) for (let k = 0; k < I.length; k += 3) [I[k + 1], I[k + 2]] = [I[k + 2], I[k + 1]];
    nn = normals(p, I);
  }
  for (let i = 0; i < T.length; i += 3) { T[i] += off[0]; T[i + 1] += off[1]; T[i + 2] += off[2]; }
  return { p, n: nn, i: I, T, N };
}
// Протяжка сечения по кривой. r(t) → число или [по нормали, по бинормали]; волокно текстуры идёт вдоль кривой.
export function sweep(pts, { r = 0.05, seg = 8, n = 12, up = V3(0, 1, 0), closed = false, shape, caps = true, twist = 0, straight = false } = {}) {
  const P = pts.map((p) => (p.isVector3 ? p : V3(...p))), cv = new THREE.CatmullRomCurve3(P, closed, 'centripetal'), C = [], Tn = [];
  const R = typeof r === 'function' ? r : () => r;
  if (straight) for (let j = 0; j < P.length; j++) { C.push(P[j]); Tn.push(P[Math.min(j + 1, P.length - 1)].clone().sub(P[Math.max(j - 1, 0)]).normalize()); }
  else for (let j = 0; j <= n; j++) { C.push(cv.getPoint(j / n)); Tn.push(cv.getTangent(j / n)); }
  const nn = C.length, p = [], T = [], N = [], I = []; let u = up.clone().addScaledVector(Tn[0], -up.dot(Tn[0])); if (u.lengthSq() < 1e-6) u = V3(1, 0, 0).addScaledVector(Tn[0], -Tn[0].x); u.normalize(); const u0 = u.clone();
  let l = rnd() * 7; const off = rnd() * 7, b = V3();
  for (let j = 0; j < nn; j++) {
    const t = j / (nn - 1); if (j) l += C[j].distanceTo(C[j - 1]);
    if (closed) { u = up.clone(); } u.addScaledVector(Tn[j], -u.dot(Tn[j])).normalize(); b.crossVectors(Tn[j], u);
    const q = R(t), rx = q.length ? q[0] : q, ry = q.length ? q[1] : q;
    for (let k = 0; k <= seg; k++) { const a = (k / seg) * 6.283185 + twist * t, s = shape ? shape(a - twist * t, t) : 1, ca = Math.cos(a) * rx * s, sa = Math.sin(a) * ry * s; p.push(C[j].x + u.x * ca + b.x * sa, C[j].y + u.y * ca + b.y * sa, C[j].z + u.z * ca + b.z * sa); T.push(ca + off, l, sa + off); N.push(Math.cos(a), 0, Math.sin(a)); }
  }
  const w = seg + 1; for (let j = 0; j < nn - 1; j++) for (let k = 0; k < seg; k++) { const a = j * w + k; I.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); }
  const pp = new Float32Array(p), nor = normals(pp, I); // сшить шов
  for (let j = 0; j < nn; j++) { const a = j * w * 3, c = (j * w + seg) * 3; for (let q = 0; q < 3; q++) { const s = nor[a + q] + nor[c + q]; nor[a + q] = nor[c + q] = s; } for (const e of [a, c]) { const L2 = len(nor[e], nor[e + 1], nor[e + 2]) || 1; nor[e] /= L2; nor[e + 1] /= L2; nor[e + 2] /= L2; } }
  if (closed) for (let k = 0; k <= seg; k++) { const a = k * 3, c = ((nn - 1) * w + k) * 3; for (let q = 0; q < 3; q++) nor[a + q] = nor[c + q] = (nor[a + q] + nor[c + q]) / 2; }
  let outP = p, outN = Array.from(nor);
  if (caps && !closed) for (const e of [0, nn - 1]) { const c = outP.length / 3, s = e ? 1 : -1, t = Tn[e]; outP.push(C[e].x, C[e].y, C[e].z); outN.push(t.x * s, t.y * s, t.z * s); T.push(off, 0, off); N.push(0, 1, 0);
    for (let k = 0; k <= seg; k++) { const a = (e * w + k) * 3; outP.push(outP[a], outP[a + 1], outP[a + 2]); outN.push(t.x * s, t.y * s, t.z * s); T.push(T[a], 0, T[a + 2]); N.push(0, 1, 0); } for (let k = 0; k < seg; k++) e ? I.push(c, c + 1 + k, c + 2 + k) : I.push(c, c + 2 + k, c + 1 + k); }
  return { p: new Float32Array(outP), n: new Float32Array(outN), i: I, T: new Float32Array(T), N: new Float32Array(N), u0 };
}
export function lathe(prof, seg = 24, { flat = false } = {}) { // [радиус, y], снизу вверх
  const p = [], I = [], w = seg + 1; const pr = flat ? prof.flatMap((q, i) => (i && i < prof.length - 1 ? [q, q] : [q])) : prof;
  for (const [r, y] of pr) for (let k = 0; k <= seg; k++) { const a = (k / seg) * 6.283185; p.push(Math.sin(a) * r, y, Math.cos(a) * r); }
  for (let j = 0; j < pr.length - 1; j++) { if (flat && j % 2) continue; for (let k = 0; k < seg; k++) { const a = j * w + k; I.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); } }
  const P = new Float32Array(p), n = normals(P, I); for (let j = 0; j < pr.length; j++) { const a = j * w * 3, c = a + seg * 3, s = [0, 1, 2].map((q) => n[a + q] + n[c + q]), l = len(...s) || 1; for (let q = 0; q < 3; q++) n[a + q] = n[c + q] = s[q] / l; }
  return { p: P, n, i: I };
}
export const fromThree = (g) => { const i = g.index ? Array.from(g.index.array) : Array.from({ length: g.attributes.position.count }, (_, k) => k); return { p: new Float32Array(g.attributes.position.array), n: new Float32Array(g.attributes.normal.array), i }; };
export function sheet(nu, nv, fn, thick = 0) { // двусторонняя пластина с толщиной; fn(u,v) → [x,y,z]
  const p = [], I = [], w = nu + 1; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(...fn(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; I.push(a, a + w, a + w + 1, a, a + w + 1, a + 1); }
  const P = new Float32Array(p), n = normals(P, I); if (!thick) return { p: P, n, i: I };
  const c = P.length / 3, q = new Float32Array(P.length * 2), m = new Float32Array(P.length * 2); for (let i = 0; i < P.length; i++) { q[i] = P[i] + n[i] * thick / 2; m[i] = n[i]; q[i + P.length] = P[i] - n[i] * thick / 2; m[i + P.length] = -n[i]; }
  const J = I.slice(); for (let k = 0; k < I.length; k += 3) J.push(I[k] + c, I[k + 2] + c, I[k + 1] + c);
  const rim = (a, b) => J.push(a, b, b + c, a, b + c, a + c); for (let i = 0; i < nu; i++) { rim(i + 1 , i); J.length; } for (let i = 0; i < nu; i++) rim(nv * w + i, nv * w + i + 1); for (let j = 0; j < nv; j++) { rim(j * w, (j + 1) * w); rim((j + 1) * w + nu, j * w + nu); }
  return { p: q, n: m, i: J, half: c };
}

// ---------- сборщик ----------
export const M4 = (p = [0, 0, 0], r = [0, 0, 0], s = 1) => new THREE.Matrix4().compose(V3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), Array.isArray(s) ? V3(...s) : V3(s, s, s));
export class Bag {
  constructor() { this.parts = []; this.st = [new THREE.Matrix4()]; this.tris = 0; }
  at(p, r, s, fn) { this.st.push(this.st.at(-1).clone().multiply(p.isMatrix4 ? p : M4(p, r, s))); if (p.isMatrix4) fn = r; fn(); this.st.pop(); return this; }
  add(g, mat, m = null, k = 1) {
    let W = this.st.at(-1); if (m) W = W.clone().multiply(m.isMatrix4 ? m : M4(...m)); const e = W.elements, n = g.p.length / 3, p = new Float32Array(n * 3), q = new Float32Array(n * 3);
    const nm = new THREE.Matrix3().getNormalMatrix(W).elements, det = W.determinant(), sx = len(e[0], e[1], e[2]), sy = len(e[4], e[5], e[6]), sz = len(e[8], e[9], e[10]);
    for (let i = 0; i < n * 3; i += 3) {
      const x = g.p[i], y = g.p[i + 1], z = g.p[i + 2], a = g.n[i], b = g.n[i + 1], c = g.n[i + 2]; p[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; p[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; p[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const u = nm[0] * a + nm[3] * b + nm[6] * c, v = nm[1] * a + nm[4] * b + nm[7] * c, w = nm[2] * a + nm[5] * b + nm[8] * c, l = len(u, v, w); if (l > 1e-9) { q[i] = u / l; q[i + 1] = v / l; q[i + 2] = w / l; } else q[i + 1] = 1;
    }
    let T = g.T || g.p; if (Math.abs(sx - 1) + Math.abs(sy - 1) + Math.abs(sz - 1) > 0.01) { T = T.slice(); for (let i = 0; i < T.length; i += 3) { T[i] *= sx; T[i + 1] *= sy; T[i + 2] *= sz; } }
    let c = g.C ? g : fillC(n, mat); if (k !== 1) { const C = c.C.slice(), K = typeof k === 'number' ? [k, k, k] : null; for (let i = 0; i < n; i++) { const t = K || k(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], q[i * 3 + 1], i); for (let j = 0; j < 3; j++) C[i * 3 + j] *= typeof t === 'number' ? t : t[j]; } c = { C, M: c.M, X: c.X }; }
    let I = g.i; if (det < 0) { I = I.slice(); for (let j = 0; j < I.length; j += 3) [I[j + 1], I[j + 2]] = [I[j + 2], I[j + 1]]; }
    this.parts.push({ p, n: q, T, N: g.N || g.n, C: c.C, M: c.M, X: c.X, i: I, uv: g.uv }); this.tris += I.length / 3; return this;
  }
  geo() {
    const g = new THREE.BufferGeometry(); let nv = 0, ni = 0; for (const q of this.parts) { nv += q.p.length / 3; ni += q.i.length; }
    const put = (name, key, s) => { const a = new Float32Array(nv * s); let o = 0; for (const q of this.parts) { if (q[key]) a.set(q[key], o); o += (q.p.length / 3) * s; } g.setAttribute(name, new THREE.BufferAttribute(a, s)); };
    put('position', 'p', 3); put('normal', 'n', 3); put('color', 'C', 3); put('aM', 'M', 4); put('aX', 'X', 4); put('aT', 'T', 3); put('aN', 'N', 3); if (this.parts.some((q) => q.uv)) put('uv', 'uv', 2);
    const I = new Uint32Array(ni); let o = 0, b = 0; for (const q of this.parts) { for (let j = 0; j < q.i.length; j++) I[o + j] = q.i[j] + b; o += q.i.length; b += q.p.length / 3; } g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
  }
}
