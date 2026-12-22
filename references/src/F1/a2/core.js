// Ядро: векторы, шум, сборщик граней, выпуклые тела с фасками, лофты.
import * as THREE from 'three';

// ---------- случайность и шум ----------
let seed = 7;
export const reseed = (s) => { seed = s; };
export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const rr = (a, b) => a + (b - a) * rnd();
export const pick = (a) => a[Math.floor(rnd() * a.length)];
export const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export const noise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v;
};
export const noise3 = (x, y, z) => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h), L = (a, b, t) => a + (b - a) * t;
  const q = (dk) => L(L(h3(i, j, k + dk), h3(i + 1, j, k + dk), u), L(h3(i, j + 1, k + dk), h3(i + 1, j + 1, k + dk), u), v);
  return L(q(0), q(1), w);
};
export const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15;
export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// ---------- векторы ----------
export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]), norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)],
  mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
};
export const TAU = Math.PI * 2;
export const catmull = (P, t) => { // точка на гладкой кривой через P, t в 0..1
  const n = P.length - 1, u = clamp(t) * n, i = Math.min(n - 1, Math.floor(u)), f = u - i;
  const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)];
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f));
};

// ---------- цвет ----------
const _c = new THREE.Color();
const cache = new Map();
export const rgb = (h) => { if (Array.isArray(h)) return h; let v = cache.get(h); if (!v) { _c.set(h); cache.set(h, v = [_c.r, _c.g, _c.b]); } return v; };
export const cmix = (a, b, t) => { a = rgb(a); b = rgb(b); return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; };
export const cmul = (a, k) => { a = rgb(a); return [a[0] * k, a[1] * k, a[2] * k]; };

// ---------- модель: набор граней по материалам ----------
// Сетка: { v: [[x,y,z]..], f: [[i,j,k,..]..], t: [метка грани] }
let PART = 0;
export class Model {
  constructor() { this.b = {}; this.S = [new THREE.Matrix4()]; }
  at(p, r, s, fn) {
    if (typeof r === 'function') { fn = r; r = [0, 0, 0]; s = 1; } else if (typeof s === 'function') { fn = s; s = 1; }
    this.S.push(this.S.at(-1).clone().multiply(mtx(p, r, s))); fn(); this.S.pop(); return this;
  }
  by(m, fn) { this.S.push(this.S.at(-1).clone().multiply(m)); fn(); this.S.pop(); return this; }
  // o: b материал, p/r/s, v разброс тона по граням, e осветление фасок, up сила верхнего оттенка, glow множитель
  add(m, color, o = {}) {
    if (!m || !m.f.length) return this;
    let M = this.S.at(-1); if (o.p || o.r || o.s) M = M.clone().multiply(mtx(o.p, o.r, o.s));
    if (o.m) M = M.clone().multiply(o.m);
    const e = M.elements, flip = M.determinant() < 0, name = o.glow ? 'glow' : o.b || 'base';
    const B = this.b[name] ??= { p: [], n: [], c: [], face: [], part: [] }; const part = ++PART;
    const T = m.v.map(([x, y, z]) => [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]);
    const va = o.v ?? 0.07, up = o.up ?? 1, ed = o.e ?? 1.16, fn = typeof color === 'function' ? color : null;
    for (let fi = 0; fi < m.f.length; fi++) {
      const f = m.f[fi], k = f.length; let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0;
      let lx = 0, ly = 0, lz = 0;
      for (let i = 0; i < k; i++) {
        const a = T[f[i]], b = T[f[(i + 1) % k]], q = m.v[f[i]];
        nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]);
        cx += a[0]; cy += a[1]; cz += a[2]; lx += q[0]; ly += q[1]; lz += q[2];
      }
      const l = Math.hypot(nx, ny, nz); if (l < 1e-9) continue;
      const s = flip ? -1 : 1; nx *= s / l; ny *= s / l; nz *= s / l;
      const tag = m.t ? m.t[fi] : 0;
      let c = fn ? fn([lx / k, ly / k, lz / k], [nx, ny, nz], tag, fi) : rgb(color); c = rgb(c);
      let g = o.glow || 1;
      if (!o.glow) {
        const q = va ? (m.smooth ? Math.sin(nx * 7.3 + ny * 5.1 + 1) * Math.sin(nz * 6.7 - ny * 3.3) * 0.5 : h3(fi * 0.37 + cx, cy, cz) - 0.5) * 2 * va : 0;
        g *= 1 + q + 0.06 * up * ny; if (tag === 'e') g *= ed;
      }
      const wr = o.glow ? 1 : 1 + 0.035 * up * ny, wb = o.glow ? 1 : 1 - 0.06 * up * ny;
      const R = c[0] * g * wr, G = c[1] * g, Bl = c[2] * g * wb;
      const N = o.up3 ? [0, 1, 0] : null;
      for (let i = 1; i < k - 1; i++) {
        B.face.push(part * 65536 + fi); B.part.push(part);
        const ids = flip ? [f[0], f[i + 1], f[i]] : [f[0], f[i], f[i + 1]];
        for (const j of ids) {
          const a = T[j]; B.p.push(a[0], a[1], a[2]); N ? B.n.push(...N) : B.n.push(nx, ny, nz);
          if (o.vc) { const w = o.vc(m.v[j], j); B.c.push(R * w[0], G * w[1], Bl * w[2]); } else B.c.push(R, G, Bl);
        }
      }
    }
    return this;
  }
  // вклеить другую модель
  put(md, p, r, s) {
    const M = this.S.at(-1).clone().multiply(mtx(p, r, s)), e = M.elements, N = new THREE.Matrix3().getNormalMatrix(M).elements, flip = M.determinant() < 0;
    for (const [k, S] of Object.entries(md.b)) {
      const B = this.b[k] ??= { p: [], n: [], c: [] }, n = S.p.length;
      for (let t = 0; t < n; t += 9) for (const o of flip ? [0, 6, 3] : [0, 3, 6]) {
        const i = t + o, x = S.p[i], y = S.p[i + 1], z = S.p[i + 2], a = S.n[i], b = S.n[i + 1], c = S.n[i + 2];
        B.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
        const u = N[0] * a + N[3] * b + N[6] * c, v = N[1] * a + N[4] * b + N[7] * c, w = N[2] * a + N[5] * b + N[8] * c, l = Math.hypot(u, v, w) || 1;
        B.n.push(u / l, v / l, w / l); B.c.push(S.c[i], S.c[i + 1], S.c[i + 2]);
      }
    }
    return this;
  }
  get tris() { let n = 0; for (const B of Object.values(this.b)) n += B.p.length / 9; return n; }
  geos() {
    const out = {};
    for (const [k, B] of Object.entries(this.b)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B.p), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(B.n), 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(B.c), 3)); out[k] = g;
    }
    return out;
  }
}
export function mtx(p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  const q = r.isQuaternion ? r : new THREE.Quaternion().setFromEuler(new THREE.Euler(...r));
  return new THREE.Matrix4().compose(new THREE.Vector3(...p), q, Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
}
// матрица, у которой ось Y смотрит вдоль d, а Z ближе к z
export function basisY(o, d, z = [0, 0, 1]) {
  const y = V.norm(d); let x = V.cross(y, z); if (V.len(x) < 1e-4) x = V.cross(y, [1, 0, 0]); x = V.norm(x); const w = V.cross(x, y);
  return new THREE.Matrix4().set(x[0], y[0], w[0], o[0], x[1], y[1], w[1], o[1], x[2], y[2], w[2], o[2], 0, 0, 0, 1);
}
export const applyM = (M, p) => { const e = M.elements; return [e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]]; };

// ---------- выпуклое тело как пересечение полупространств ----------
// plane: [nx,ny,nz,d, метка], точка внутри, если n·p <= d
export function convex(planes, R = 50) {
  let faces = [];
  const q = [[-R, -R, -R], [R, -R, -R], [R, R, -R], [-R, R, -R], [-R, -R, R], [R, -R, R], [R, R, R], [-R, R, R]];
  for (const f of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]]) faces.push({ p: f.map((i) => q[i]), t: 'big', k: -1 });
  for (let pi = 0; pi < planes.length; pi++) {
    const P = planes[pi], E = 1e-7, out = [], cut = [];
    let any = false;
    for (const F of faces) {
      const n = F.p.length, D = F.p.map((a) => a[0] * P[0] + a[1] * P[1] + a[2] * P[2] - P[3]);
      if (D.every((d) => d <= E)) { out.push(F); for (let i = 0; i < n; i++) if (Math.abs(D[i]) <= E) cut.push(F.p[i]); continue; }
      any = true; const r = [];
      for (let i = 0; i < n; i++) {
        const a = F.p[i], b = F.p[(i + 1) % n], da = D[i], db = D[(i + 1) % n];
        if (da <= E) { r.push(a); if (da > -E) cut.push(a); }
        if ((da < -E && db > E) || (da > E && db < -E)) { const t = da / (da - db), c = V.lerp(a, b, t); r.push(c); cut.push(c); }
      }
      if (r.length > 2) out.push({ p: r, t: F.t, k: F.k });
    }
    if (any) {
      const u = []; for (const c of cut) if (!u.some((w) => Math.abs(w[0] - c[0]) + Math.abs(w[1] - c[1]) + Math.abs(w[2] - c[2]) < 1e-6)) u.push(c);
      if (u.length > 2) {
        const c = V.mul(u.reduce(V.add), 1 / u.length), n = [P[0], P[1], P[2]], a = V.norm(V.sub(u[0], c)), b = V.cross(n, a);
        u.sort((s, t) => { const x = V.sub(s, c), y = V.sub(t, c); return Math.atan2(V.dot(x, b), V.dot(x, a)) - Math.atan2(V.dot(y, b), V.dot(y, a)); });
        out.push({ p: u, t: P[4] ?? 0, k: pi });
      }
      if (!out.length) return { v: [], f: [], t: [], k: [] };
    }
    faces = out;
  }
  const v = [], f = [], t = [], k = [], map = new Map();
  for (const F of faces) {
    if (F.k < 0) continue;
    const ids = [];
    for (const p of F.p) { const key = `${Math.round(p[0] * 1e5)},${Math.round(p[1] * 1e5)},${Math.round(p[2] * 1e5)}`; let i = map.get(key); if (i === undefined) { i = v.length; v.push(p); map.set(key, i); } if (!ids.includes(i)) ids.push(i); }
    if (ids.length > 2) { f.push(ids); t.push(F.t); k.push(F.k); }
  }
  return { v, f, t, k };
}
// фаски на всех рёбрах, сколы на углах
export function chamfer(planes, ch = 0.02, o = {}) {
  const base = convex(planes); if (!base.f.length) return base;
  const E = new Map(), add = [];
  base.f.forEach((f, fi) => f.forEach((a, i) => { const b = f[(i + 1) % f.length], k = a < b ? a * 4096 + b : b * 4096 + a; (E.get(k) ?? E.set(k, []).get(k)).push(fi); }));
  for (const [key, fs] of E) {
    if (fs.length !== 2) continue;
    const A = planes[base.k[fs[0]]], B = planes[base.k[fs[1]]], n1 = A, n2 = B, c = n1[0] * n2[0] + n1[1] * n2[1] + n1[2] * n2[2];
    if (c > 0.93) continue;
    const p = base.v[key % 4096], w = ch * (o.rough ? rr(1 - o.rough, 1 + o.rough) : 1), s = o.rough ? rr(0.75, 1.3) : 1;
    const n = V.norm([n1[0] * s + n2[0], n1[1] * s + n2[1], n1[2] * s + n2[2]]);
    add.push([...n, V.dot(n, p) - w, 'e']);
  }
  const c0 = V.mul(base.v.reduce(V.add), 1 / base.v.length);
  for (let i = 0; i < (o.chips || 0); i++) {
    const p = pick(base.v), d = V.sub(p, c0); const n = V.norm([d[0] * rr(0.4, 1.5), d[1] * rr(0.4, 1.5), d[2] * rr(0.4, 1.5)]);
    add.push([...n, V.dot(n, p) - (o.chip || ch * 2.6) * rr(0.6, 1.5), i % 2 ? 0 : 'e']);
  }
  return convex([...planes, ...add]);
}
export const boxPlanes = (w, h, d, c = [0, 0, 0]) => [[1, 0, 0, c[0] + w / 2], [-1, 0, 0, w / 2 - c[0]], [0, 1, 0, c[1] + h / 2, 'top'], [0, -1, 0, h / 2 - c[1]], [0, 0, 1, c[2] + d / 2], [0, 0, -1, d / 2 - c[2]]];
export const block = (w, h, d, ch = 0.02, o) => chamfer(boxPlanes(w, h, d), ch, o);
// призма: выпуклый контур в XZ между y0 и y1
export const prismPlanes = (poly, y0, y1) => {
  const P = [[0, 1, 0, y1, 'top'], [0, -1, 0, -y0]], n = poly.length; let ar = 0;
  for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; ar += a[0] * b[1] - b[0] * a[1]; }
  for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n], q = V.norm(ar > 0 ? [b[1] - a[1], 0, a[0] - b[0]] : [a[1] - b[1], 0, b[0] - a[0]]); P.push([...q, q[0] * a[0] + q[2] * a[1]]); }
  return P;
};
export const ngon = (n, r, a0 = 0, rz = r) => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * TAU; return [Math.cos(a) * r, Math.sin(a) * rz]; });
export const disc = (n, r, h, ch = 0.01, a0 = 0) => chamfer(prismPlanes(ngon(n, r, a0), 0, h), ch);
// колотый камень
export function stone(rx, ry, rz, n = 15, rough = 0.16) {
  const P = [], g = Math.PI * (3 - Math.sqrt(5)), o = rnd() * TAU;
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2, r = Math.sqrt(1 - y * y), a = i * g + o;
    const d = V.norm([Math.cos(a) * r + rr(-0.22, 0.22), y + rr(-0.22, 0.22), Math.sin(a) * r + rr(-0.22, 0.22)]);
    const k = Math.hypot(d[0] * rx, d[1] * ry, d[2] * rz) * rr(1 - rough, 1);
    P.push([...d, k]);
  }
  return P;
}

// ---------- лофт: одинаковые по числу точек сечения ----------
// Сечения идут по кругу против часовой, если смотреть навстречу ходу.
export function loft(R, o = {}) {
  const v = [], f = [], t = [], n = R[0].length, close = o.ring;
  for (const r of R) for (const p of r) v.push(p);
  const m = R.length, L = close ? m : m - 1;
  for (let i = 0; i < L; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + (j + 1) % n, c = ((i + 1) % m) * n + (j + 1) % n, d = ((i + 1) % m) * n + j;
    if ((i + j) % 2 || o.straight) { f.push([a, b, c], [a, c, d]); } else { f.push([a, b, d], [b, c, d]); }
    const g = o.tag ? o.tag(j, i) : 0; t.push(g, g);
  }
  if (!close) {
    if (o.cap0 !== false) { f.push(Array.from({ length: n }, (_, j) => n - 1 - j)); t.push('cap'); }
    if (o.cap1 !== false) { f.push(Array.from({ length: n }, (_, j) => (m - 1) * n + j)); t.push('cap'); }
  }
  return { v, f, t };
}
// трубка вдоль ломаной: r(t) радиус, сечение sec(t, угол)
export function tube(path, r, n = 6, o = {}) {
  const m = path.length, R = []; let N = null;
  for (let i = 0; i < m; i++) {
    const a = path[o.ring ? (i - 1 + m) % m : Math.max(0, i - 1)], b = path[o.ring ? (i + 1) % m : Math.min(m - 1, i + 1)], T = V.norm(V.sub(b, a));
    if (!N) { N = o.up ? V.norm(V.cross(V.cross(T, o.up), T)) : V.norm(V.cross(T, Math.abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])); } else N = V.norm(V.sub(N, V.mul(T, V.dot(N, T))));
    const B = V.cross(T, N), t = i / (m - 1), rad = typeof r === 'function' ? r(t, i) : r, row = [];
    for (let j = 0; j < n; j++) {
      const an = (j / n) * TAU + (o.twist || 0) * t + (o.a0 || 0); let q = rad * (o.sec ? o.sec(an, t, i, j) : 1);
      if (o.rough) q *= 1 + (h3(i * 3.1 + (o.sd || 0), j * 1.7, 5) - 0.5) * 2 * o.rough;
      const cu = Math.cos(an) * q * (o.w || 1), cv = Math.sin(an) * q * (o.h || 1);
      row.push([path[i][0] + N[0] * cu + B[0] * cv, path[i][1] + N[1] * cu + B[1] * cv, path[i][2] + N[2] * cu + B[2] * cv]);
    }
    R.push(row);
  }
  return loft(R, o);
}
// тёсаный брус вдоль Y: фаски по длине, лёгкая неровность, трещина от торца
export function hewn(w, d, len, o = {}) {
  const c = o.c ?? Math.min(w, d) * 0.16, n = o.n ?? Math.max(2, Math.round(len / 0.5) + 1), R = [], a = o.rough ?? 0.035, k = Math.min(w, d);
  const sd = rnd() * 99, crack = o.crack ?? 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n, y = (t - 0.5) * len, tp = mix(o.t0 ?? 1, o.t1 ?? 1, t), x = (w / 2) * tp, z = (d / 2) * tp;
    const q = (j, s) => (h3(i * 1.3 + sd, j, s) - 0.5) * 2 * a * k, end = i === 0 || i === n;
    const cr = crack * (t < 0.5 ? ss(0.45, 0, t) * (o.c0 ?? 1) : ss(0.7, 1, t));
    const P = [[-x + c, z], [-0.012 - cr * 0.02 * w * 6 + x * 0.15, z], [x * 0.15, z - cr * d * 0.45], [x * 0.15 + 0.012 + cr * 0.02 * w * 6, z], [x - c, z], [x, z - c], [x, -z + c], [x - c, -z], [-x + c, -z], [-x, -z + c], [-x, z - c]];
    if (!crack) P.splice(1, 3, [0, z + a * k * 0.8]);
    const ty = (o.slant || 0) * (end ? 1 : 0);
    R.push(P.map(([px, pz], j) => [px + q(j, 1), y + (end ? px * ty + (o.jag ? (h3(j, i, sd) - 0.5) * o.jag : 0) : 0), pz + q(j, 2)]));
  }
  const F = R[0], m = F.length;
  return loft(R, { tag: (j) => { const p = F[j], q = F[(j + 1) % m]; return Math.abs(p[0] - q[0]) < c * 1.6 && Math.abs(p[2] - q[2]) < c * 1.6 && Math.min(Math.abs(p[0] - q[0]), Math.abs(p[2] - q[2])) > c * 0.4 ? 'e' : 0; } });
}
// лист ткани с толщиной: fn(u,v) -> точка; край закрыт
export function cloth(fn, nu, nv, th, o = {}) {
  const P = [], v = [], f = [], t = [], W = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(fn(i / nu, j / nv));
  const at = (i, j) => P[clamp(j, 0, nv) * W + clamp(i, 0, nu)];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const n = V.norm(V.cross(V.sub(at(i + 1, j), at(i - 1, j)), V.sub(at(i, j + 1), at(i, j - 1))));
    v.push(at(i, j)); v.push(V.mad(at(i, j), n, -th * (o.taper && (j === 0) ? 0.2 : 1)));
  }
  const a = (i, j) => (j * W + i) * 2, q = (A, B, C, D, g) => { f.push([A, B, C], [A, C, D]); t.push(g, g); };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const A = a(i, j), B = a(i + 1, j), C = a(i + 1, j + 1), D = a(i, j + 1), g = o.hem && j >= nv - o.hem ? 'hem' : 'out';
    if ((i % 2) ^ (o.alt ? 1 : 0)) { q(A, B, C, D, g); q(D + 1, C + 1, B + 1, A + 1, 'in'); } else { f.push([A, B, D], [B, C, D], [D + 1, B + 1, A + 1], [D + 1, C + 1, B + 1]); t.push(g, g, 'in', 'in'); }
  }
  for (let i = 0; i < nu; i++) { q(a(i, nv), a(i + 1, nv), a(i + 1, nv) + 1, a(i, nv) + 1, 'e'); q(a(i + 1, 0), a(i, 0), a(i, 0) + 1, a(i + 1, 0) + 1, 'e'); }
  for (let j = 0; j < nv; j++) { q(a(0, j), a(0, j + 1), a(0, j + 1) + 1, a(0, j) + 1, 'e'); q(a(nu, j + 1), a(nu, j), a(nu, j) + 1, a(nu, j + 1) + 1, 'e'); }
  return { v, f, t };
}
// перевёрнуть грани
export const flip = (m) => ({ ...m, f: m.f.map((f) => f.slice().reverse()) });
export const merge = (...a) => { const v = [], f = [], t = []; for (const m of a) { const o = v.length; v.push(...m.v); m.f.forEach((q, i) => { f.push(q.map((x) => x + o)); t.push(m.t ? m.t[i] : 0); }); } return { v, f, t }; };
// тело вращения вокруг Y: профиль [[r,y]..] снизу вверх
export const lathe = (pts, n = 12, o = {}) => loft(pts.map(([r, y]) => Array.from({ length: n }, (_, j) => { const a = -(j / n) * TAU + (o.a0 || 0); return [Math.cos(a) * r, y, Math.sin(a) * r]; })), { straight: true, ...o });

// лента по пути с наружными нормалями: ремни, кайма
export function band(pts, N, h, th, o = {}) {
  const m = pts.length, R = [], c = Math.min(h, th) * 0.45;
  for (let i = 0; i < m; i++) {
    const a = pts[o.ring ? (i - 1 + m) % m : Math.max(0, i - 1)], b = pts[o.ring ? (i + 1) % m : Math.min(m - 1, i + 1)], T = V.norm(V.sub(b, a)), n = V.norm(V.sub(N[i], V.mul(T, V.dot(N[i], T)))), B = V.cross(T, n), e = o.in ?? 0.012;
    R.push([[-e, -h], [th - c, -h], [th, -h + c], [th, h - c], [th - c, h], [-e, h]].map(([u, w]) => V.add(pts[i], V.add(V.mul(n, u), V.mul(B, w)))));
  }
  return loft(R, { ring: o.ring, straight: true, tag: (j) => (j === 1 || j === 3 ? 'e' : 0) });
}
