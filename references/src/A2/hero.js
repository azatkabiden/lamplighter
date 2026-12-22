// Герой: лицо, капюшон, плащ, одежда, руки с пальцами, сапоги. Лицо и корпус лепятся половиной и зеркалятся.
import * as THREE from 'three';
import { V, TAU, Model, applyM, band, basisY, block, boxPlanes, catmull, chamfer, clamp, cloth, cmix, cmul, convex, disc, h2, lathe, mix, mtx, prismPlanes, rgb, ss, tube } from './core.js';
import { cap, chain, disp, ell, grad, isect, meshSDF, mir, occl, off, plane, poly, su, sub, torus, un, xf, byM, box } from './sdf.js';
import { C, hammer, lantern } from './props.js';

const K = { cloak: '#cf5238', cloakD: '#8d2f2c', trim: '#e2a64a', tunic: '#3f7580', tunicL: '#57919a', skin: '#f2bf95', hair: '#5b332c', scarf: '#efb548', lea: '#74492f', leaD: '#523324', leaL: '#93633f', pants: '#4c4258', boot: '#60402f', sole: '#33262a', gold: C.gold };
// тон: складки темнее и холоднее, верх светлее
const shade = (col, f, o = {}) => { const c = rgb(col), d = rgb(o.dark || cmul(cmix(col, '#3a2a5a', 0.35), 0.55)); return (p, n) => { const a = clamp(occl(f, p, n, o.h || 0.1) * 1.15); let q = cmix(d, c, 0.25 + 0.75 * a); if (o.y) q = cmul(q, mix(o.y[2], o.y[3], ss(o.y[0], o.y[1], p[1]))); return o.fn ? o.fn(q, p, n) : q; }; };
const tri = (x) => Math.abs(((x % 1) + 1) % 1 * 2 - 1); // 1 на гребне, 0 в складке

// ---------- кулак вокруг рукояти: рукоять вдоль Y, пальцы к +X, тыльная сторона к -Z ----------
function fistF(rh) {
  const r = 0.034, F = [], b = rh + 0.036;
  for (let i = 0; i < 4; i++) {
    const y = -0.094 + i * 0.0625, l = [0.9, 0.97, 1, 0.95][i], q = r * [0.92, 1, 1.02, 1][i];
    F.push(chain([[0.035, y, -b - 0.006], [0.052 + b * 0.55, y, -b * 0.55], [b * 1.12 + 0.012, y, b * 0.28 * l], [b * 0.55, y, b * 1.02], [-b * 0.42, y - 0.004, b * 1.0]], [q * 1.12, q * 1.05, q, q * 0.98, q * 0.86], 0.012));
  }
  const palm = su(0.03, box([-0.03, 0, -b - 0.004], [0.07, 0.118, 0.032], 0.028), cap([-0.075, 0.0, -b * 0.8], [-0.15, 0, -b * 0.9], 0.066, 0.056));
  const thumb = chain([[-0.075, 0.07, -b * 0.7], [-b - 0.022, 0.108, -0.008], [-b * 0.5, 0.128, b * 0.95], [0.022, 0.124, b * 1.1]], [0.042, 0.038, 0.034, 0.028], 0.014);
  const knk = su(0.01, ...[0, 1, 2, 3].map((i) => ell([0.05, -0.094 + i * 0.0625, -b - 0.022], 0.026)));
  return sub(0.004, su(0.012, su(0.02, palm, knk), ...F, thumb), (x, y, z) => Math.hypot(x, z) - rh);
}
const fistCache = new Map();
function fist(m, M, rh, right) {
  let g = fistCache.get(rh); if (!g) { const f = fistF(rh); g = { m: meshSDF(f, [-0.23, -0.17, -0.17], [0.15, 0.2, 0.15], 0.0085, { tris: 1150, tol: 0.0008 }), f }; fistCache.set(rh, g); }
  const S = right ? new THREE.Matrix4().makeScale(1, 1, -1) : new THREE.Matrix4();
  m.by(M.clone().multiply(S), () => {
    m.add(g.m, shade(K.leaL, g.f, { h: 0.05, dark: '#4a2b22' }), { v: 0.05, up: 0.5 });
    // крага: раструб с отворотом
    const ax = [-1, 0, -0.12], sec = (x, r0) => Array.from({ length: 9 }, (_, j) => { const a = (j / 9) * TAU; return [x, Math.cos(a) * r0 * 1.06, -0.075 + Math.sin(a) * r0]; });
    const R = [[-0.125, 0.05], [-0.128, 0.076], [-0.16, 0.083], [-0.235, 0.1], [-0.262, 0.103], [-0.262, 0.088], [-0.2, 0.06]];
    const q = { v: [], f: [], t: [] }; R.forEach(([x, r]) => q.v.push(...sec(x, r)));
    for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < 9; j++) { q.f.push([i * 9 + j, (i + 1) * 9 + j, (i + 1) * 9 + (j + 1) % 9, i * 9 + (j + 1) % 9]); q.t.push(i === 3 || i === 1 ? 'e' : 0); }
    m.add(q, (p, n, t) => (p[0] < -0.232 ? K.gold : K.lea), { v: 0.05 });
  });
}

// ---------- голова ----------
const eyeC = [0.098, 0.004, 0.152], eyeR = [0.066, 0.072, 0.05];
const faceF = mir((() => {
  const skull = poly([0, 0, 0], [
    [0, 0.2, 0.98, 0.197], [0, -0.02, 1, 0.196], [0.4, 0.14, 0.9, 0.206], [0.36, -0.2, 0.91, 0.212], [0.8, 0.12, 0.58, 0.216], [0.97, 0.04, 0.2, 0.214], [0.74, -0.34, 0.58, 0.228], [0.9, -0.42, 0.1, 0.226], [0.62, -0.76, 0.18, 0.236],
    [0, -0.24, 0.97, 0.222], [0.3, -0.5, 0.81, 0.236], [0, -0.9, 0.43, 0.262], [0.45, -0.86, 0.24, 0.246], [0, 1, 0.1, 0.25], [0.6, 0.75, 0.25, 0.25], [1, 0, -0.1, 0.212], [0, 0, -1, 0.2], [0.7, 0, -0.7, 0.22], [0, 0.75, 0.66, 0.236]], 0.022);
  const cheek = ell([0.112, -0.094, 0.135], [0.074, 0.056, 0.066]);
  let f = su(0.08, skull, cheek);
  f = sub(0.03, f, ell([eyeC[0], eyeC[1] + 0.004, eyeC[2] + 0.05], [0.068, 0.074, 0.036]));
  return su(0.02, f, ell([0, -0.159, 0.186], [0.03, 0.01, 0.016]));
})());
// рукав капюшона: оболочка вокруг головы, вырез лица, отворот, хвостик
const hoodF = mir((() => {
  const out = su(0.09, ell([0, 0.03, -0.05], [0.274, 0.315, 0.288]), cap([0, 0.24, -0.16], [0, 0.23, -0.36], 0.13, 0.075), cap([0, 0.23, -0.36], [0, 0.08, -0.47], 0.075, 0.03), cap([0, -0.2, -0.04], [0, -0.3, -0.04], 0.225, 0.19));
  // продольный шов и веер складок, расходящихся от выреза к затылку
  const folded = disp(out, (x, y, z) => { const a = Math.atan2(y + 0.05, x * 1.0 + 1e-6), s = ss(0.14, -0.05, z) * ss(-0.42, -0.16, z); return -0.012 * (tri(a * 1.75 + z * 0.9 + 0.2) - 0.35) * s; });
  const seam = isect(0.01, off(out, 0.013), (x) => x - 0.016);
  const inner = su(0.05, ell([0, 0.012, -0.03], [0.236, 0.28, 0.255]), cap([0, -0.2, -0.02], [0, -0.4, -0.02], 0.19, 0.17));
  const open = (x, y, z) => { const e = Math.hypot(x / 0.218, (y + 0.02) / 0.255) - 1; return Math.max(e * 0.22, -(z - 0.0)); };
  const cutF = isect(0, (x, y, z) => 0.14 * y + 0.99 * z - 0.148 + 0.075 * ss(-0.03, -0.2, y), (x, y) => -0.22 - y);
  const shell = isect(0.006, sub(0.012, sub(0.01, su(0.012, folded, seam), inner), open), cutF);
  // отворот: толстый валик вдоль выреза
  const rim = (x, y, z) => { const a = Math.hypot(x / 0.236, (y + 0.02) / 0.276), q = (a - 1) * 0.25, zc = (0.148 - 0.14 * y - 0.075 * ss(-0.03, -0.2, y)) / 0.99 - 0.022; const u = Math.abs(q) - 0.021, w = Math.abs(z - zc) - 0.034; return Math.max(Math.hypot(Math.max(u, 0), Math.max(w, 0)) + Math.min(Math.max(u, w), 0) - 0.01, -0.22 - y); };
  return su(0.012, shell, rim);
})());
let HEAD = null;
function headParts() {
  if (HEAD) return HEAD;
  const face = meshSDF(faceF, [0, -0.27, -0.06], [0.26, 0.27, 0.27], 0.0068, { sym: true, tris: 900, tol: 0.0009 });
  const hood = meshSDF(hoodF, [0, -0.33, -0.55], [0.34, 0.43, 0.24], 0.0125, { sym: true, tris: 1500, tol: 0.0022 });
  return (HEAD = { face, hood });
}
function head(m) {
  const { face, hood } = headParts(), all = un(faceF, hoodF);
  const blush = (q, p) => { const x = Math.abs(p[0]), b = Math.exp(-(((x - 0.135) / 0.05) ** 2) - (((p[1] + 0.07) / 0.042) ** 2)) * 0.6 + Math.exp(-((x / 0.03) ** 2) - (((p[1] + 0.045) / 0.035) ** 2)) * 0.35, l = Math.exp(-((x / 0.045) ** 2) - (((p[1] + 0.156) / 0.016) ** 2)) * 0.5; return cmix(cmix(q, '#e98468', b), '#c9604f', l); };
  m.add(face, shade(K.skin, un(faceF, off(hoodF, -0.02)), { h: 0.05, dark: '#d18d72', fn: blush }), { v: 0.015, up: 0.6, b: 'skin' });
  // нос: огранённый клин, строго симметричный
  m.add(chamfer([[0, 0.556, 0.831, 0.187], [0.9, 0.2, 0.25, 0.0725], [-0.9, 0.2, 0.25, 0.0725], [0, -0.86, 0.5, 0.172], [0, 0, -1, -0.15], [0, 1, 0, 0.09]].map((q) => { const l = Math.hypot(q[0], q[1], q[2]); return q.map((x) => x / l); }), 0.007), (p) => cmix(K.skin, '#ea8f72', 0.45 * clamp((-p[1] + 0.005) / 0.05)), { v: 0, up: 0.6, e: 1.03, b: 'skin' });
  m.add(hood, shade(K.cloak, all, { h: 0.09, dark: '#5e1f2a', fn: (q, p, n) => { const a = Math.hypot(p[0] / 0.236, (p[1] + 0.02) / 0.276), zc = (0.148 - 0.14 * p[1] - 0.075 * ss(-0.03, -0.2, p[1])) / 0.99 - 0.022; return Math.abs(a - 1) < 0.17 && Math.abs(p[2] - zc) < 0.056 ? cmix(q, '#e8703f', 0.55) : q; } }), { v: 0.035 });
  // рот: тонкая линия лежит на лице, уголки вверх
  const onF = (x, y) => { let a = 0.1, b = 0.3; for (let i = 0; i < 24; i++) { const t = (a + b) / 2; faceF(x, y, t) < 0 ? (a = t) : (b = t); } return [x, y, b]; };
  { const p = []; for (let i = -7; i <= 7; i++) { const x = i * 0.0092; p.push(V.add(onF(x, -0.139 + 0.35 * Math.abs(x) ** 1.35), [0, 0, 0.0005])); } m.add(tube(p, (t) => 0.0015 + 0.0042 * Math.sin(t * Math.PI) ** 0.6, 5), '#7c3530', { v: 0, up: 0 }); }
  for (const s of [-1, 1]) m.at([0, 0, 0], [0, 0, 0], [s, 1, 1], () => {
    // глаз: белок, радужка, зрачок, блики: каждый слой ложится на поверхность глаза
    const [cx, cy, cz] = eyeC, [ra, rb, rc] = eyeR, on = (x, y, k) => { const u = (x - cx) / ra, v = (y - cy) / rb; return [x, y, cz + rc * Math.sqrt(Math.max(0, 1 - u * u - v * v)) + k]; };
    const patch = (x0, y0, rx, ry, k, n = 14, ring = 3) => { const v = [on(x0, y0, k)], f = []; for (let r = 1; r <= ring; r++) for (let j = 0; j < n; j++) { const a = (j / n) * TAU; v.push(on(x0 + Math.cos(a) * rx * r / ring, y0 + Math.sin(a) * ry * r / ring, k)); } for (let j = 0; j < n; j++) { f.push([0, 1 + j, 1 + (j + 1) % n]); for (let r = 0; r < ring - 1; r++) { const a = 1 + r * n + j, b = 1 + r * n + (j + 1) % n; f.push([a, a + n, b + n, b]); } } return { v, f }; };
    m.add(patch(cx, cy, ra * 0.985, rb * 0.985, 0, 16, 4), '#f6efe6', { v: 0, up: 0, b: 'eye' });
    m.add(patch(cx - 0.009, cy - 0.006, 0.044, 0.052, 0.0016), (p, n, t, fi) => cmix('#2c6d74', '#5cc0b4', clamp((cy + 0.005 - p[1]) / 0.04)), { v: 0, up: 0, b: 'eye' });
    m.add(patch(cx - 0.009, cy - 0.004, 0.028, 0.036, 0.0032, 12, 2), '#1c1524', { v: 0, up: 0, b: 'eye' });
    m.add(patch(cx + 0.008, cy + 0.017, 0.0125, 0.0145, 0.0048, 8, 1), '#fff6e4', { glow: 1.0 });
    m.add(patch(cx - 0.024, cy - 0.025, 0.006, 0.007, 0.0048, 7, 1), '#ffe9c4', { glow: 0.7 });
    // линия ресниц
    const lash = (x) => cy + 0.046 - 0.07 * Math.max(0, 0.02 - (x - cx)) - 0.75 * Math.max(0, x - cx - 0.03) - 0.5 * Math.max(0, cx - 0.036 - x);
    // верхнее веко: полоса кожи по шару глаза от ресниц до глазницы
    { const nx = 9, ny = 3, v = [], f = [], big = (x, y) => { const a = ra + 0.012, b = rb + 0.016, u = (x - cx) / a, w = (y - cy) / b; return [x, y, cz + (rc + 0.012) * Math.sqrt(Math.max(0, 1 - u * u - w * w))]; };
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = cx + mix(-0.064, 0.068, i / nx), y0 = lash(x), y1 = Math.max(y0 + 0.004, cy + (rb + 0.014) * Math.sqrt(Math.max(0, 1 - ((x - cx) / (ra + 0.013)) ** 2))); v.push(big(x, mix(y0, y1, j / ny))); }
      for (let i = 0; i <= nx; i++) { const q = v[i]; v.push([q[0], q[1] - 0.001, q[2] - 0.016]); }
      const W = nx + 1; for (let i = 0; i < nx; i++) { for (let j = 0; j < ny; j++) f.push([j * W + i, j * W + i + 1, (j + 1) * W + i + 1, (j + 1) * W + i]); const o = (ny + 1) * W + i; f.push([o, o + 1, i + 1, i]); }
      m.add({ v, f }, cmix(K.skin, '#d98a5e', 0.55), { v: 0.02, up: 0.6, b: 'skin' }); }
    const L = []; for (let i = 0; i <= 8; i++) { const x = cx + mix(-0.056, 0.062, i / 8); L.push(on(x, lash(x), 0.012)); }
    m.add(tube(L, (t) => 0.0025 + 0.005 * Math.sin(Math.min(1, t * 1.02) * Math.PI) + 0.0012 * t, 5, { h: 0.9 }), '#2b1a22', { v: 0 });
    // бровь: гранёный клин
    m.add(tube([[0.036, 0.103, 0.195], [0.07, 0.121, 0.193], [0.115, 0.13, 0.178], [0.158, 0.117, 0.15], [0.182, 0.099, 0.128]], (t) => 0.0145 * Math.sin(Math.min(0.94, t * 0.82 + 0.2) * Math.PI) + 0.002, 5, { h: 0.62, up: [0, 1, 0] }), K.hair, { v: 0.08 });
    // боковые пряди
    const lock = (P, r, tw = 0) => m.add(tube(Array.from({ length: 9 }, (_, i) => catmull(P, i / 8)), (t) => r * (0.35 + 0.65 * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI * 0.62)) * (t > 0.6 ? (1 - t) / 0.4 * 0.97 + 0.03 : 1), 5, { h: 0.5, up: [0, 0, 1], twist: tw }), (p, n) => cmix(K.hair, '#9a5a3c', clamp(0.35 + n[1] * 0.4 + (0.1 - p[1]) * 0.7)), { v: 0.1 });
    lock([[0.1, 0.245, 0.09], [0.16, 0.2, 0.16], [0.195, 0.1, 0.165], [0.212, 0.0, 0.135], [0.2, -0.07, 0.15]], 0.036, 0.6);
    lock([[0.16, 0.2, 0.05], [0.215, 0.1, 0.115], [0.226, -0.02, 0.1], [0.213, -0.13, 0.105]], 0.03, 0.4);
    // чёлка: пары прядей от пробора
    lock([[0.02, 0.262, 0.08], [0.075, 0.24, 0.175], [0.13, 0.182, 0.205], [0.172, 0.13, 0.182]], 0.042, 0.5);
    lock([[0.0, 0.262, 0.09], [0.035, 0.24, 0.19], [0.066, 0.19, 0.222], [0.098, 0.146, 0.216]], 0.036, 0.4);
  });
  m.add(tube(Array.from({ length: 8 }, (_, i) => catmull([[0, 0.262, 0.1], [0, 0.236, 0.2], [0.0, 0.192, 0.232], [0.0, 0.15, 0.222]], i / 7)), (t) => 0.034 * (t > 0.45 ? (1 - t) / 0.55 * 0.97 + 0.03 : 1), 6, { h: 0.5, up: [0, 0, 1] }), (p, n) => cmix(K.hair, '#9a5a3c', 0.3 + n[1] * 0.3), { v: 0.08 });
}

// ---------- туника ----------
const tunicF = (() => {
  const chest = su(0.09, ell([0, 1.0, 0], [0.225, 0.2, 0.158]), cap([-0.17, 1.075, -0.005], [0.17, 1.075, -0.005], 0.1), ell([0, 0.78, 0], [0.2, 0.16, 0.15]));
  const skirt = (x, y, z) => { const a = Math.atan2(x, z), R = mix(0.185, 0.3, clamp((0.74 - y) / 0.27)) + 0.022 * (tri((a / TAU) * 10 + 0.5) - 0.5) * ss(0.7, 0.5, y); const q = (Math.hypot(x, z * 1.2) - R) * 0.82; return Math.max(q, y - 0.76, 0.482 - y); };
  return su(0.03, chest, skirt);
})();

export function hero(o = {}) {
  const m = new Model(), P = o.pose;
  const Mb = mtx([0, 0.7 + (P.drop || 0), 0], P.torso, 1).multiply(mtx([0, -0.7, 0]));       // корпус вокруг пояса
  const Mh = Mb.clone().multiply(mtx([0, 1.425, 0.03], P.head, 1));                    // голова
  const T = (p) => applyM(Mb, p);

  // --- ноги и сапоги
  const legF = [], bootF = [];
  for (const [s, L] of [[-1, P.legR], [1, P.legL]]) {
    const hip = V.add(T([s * 0.1, 0.66, 0]), [0, -0.05, 0]), { knee, ankle, yaw } = L, top = V.lerp(ankle, knee, 0.62), dir = V.norm(V.sub(knee, ankle));
    const lf = disp(chain([hip, knee, V.lerp(knee, ankle, 0.75)], [0.115, 0.098, 0.082], 0.03), (x, y, z) => 0.01 * Math.sin(y * 48 + x * 14 + s)); legF.push(lf);
    const Mf = mtx([ankle[0], 0, ankle[2]], [0, yaw, 0]);
    const foot = byM(Mf, poly([0, 0, 0], [[0, -1, 0, -0.03], [1, 0.12, 0.05, 0.1], [-1, 0.12, 0.05, 0.1], [0, 0.35, -1, 0.125], [0, 0.62, 0.78, 0.226], [0, 1, 0, 0.21], [0.6, 0.1, 0.8, 0.222], [-0.6, 0.1, 0.8, 0.222], [0, 0.1, 1, 0.245], [0.6, 0.75, 0.25, 0.185], [-0.6, 0.75, 0.25, 0.185]], 0.03));
    const shaft = disp(cap(V.add(ankle, [0, -0.01, 0]), top, 0.092, 0.108), (x, y, z) => 0.007 * Math.sin(y * 62 + z * 20));
    const bf = su(0.035, foot, shaft); bootF.push(bf);
    const lo = [Math.min(hip[0], knee[0], ankle[0]) - 0.16, 0.12, Math.min(hip[2], knee[2], ankle[2]) - 0.16], hi = [Math.max(hip[0], knee[0], ankle[0]) + 0.16, hip[1] + 0.13, Math.max(hip[2], knee[2], ankle[2]) + 0.16];
    m.add(meshSDF(lf, lo, hi, 0.017, { tris: 330, tol: 0.003 }), shade(K.pants, un(lf, bf, tunicF)), { v: 0.05 });
    m.add(meshSDF(bf, [ankle[0] - 0.3, 0.0, ankle[2] - 0.3], [ankle[0] + 0.3, top[1] + 0.14, ankle[2] + 0.34], 0.014, { tris: 620, tol: 0.0016 }), shade(K.boot, un(bf, lf), { h: 0.07 }), { v: 0.05 });
    // подошва и каблук
    const so = [[0.075, -0.13], [0.105, -0.04], [0.098, 0.05], [0.115, 0.14], [0.078, 0.225], [0.03, 0.255], [-0.03, 0.255], [-0.078, 0.225], [-0.115, 0.14], [-0.098, 0.05], [-0.105, -0.04], [-0.075, -0.13]];
    m.by(Mf, () => { m.add(chamfer(prismPlanes(so, 0.0, 0.04), 0.008), K.sole); for (const [y, z, r] of [[0.105, 0.075, 0.107], [0.175, 0.0, 0.1]]) { /* ремни через подъём */ const pts = [], N = []; for (let i = 0; i <= 8; i++) { const a = mix(-0.1, Math.PI + 0.1, i / 8), px = Math.cos(a), py = Math.sin(a); let lo2 = 0, hi2 = 0.25; const g = (t) => foot(...applyM(Mf, [px * t, 0.05 + (y - 0.03) * 0 + py * t, z])); for (let k = 0; k < 18; k++) { const md = (lo2 + hi2) / 2; g(md) < 0 ? (lo2 = md) : (hi2 = md); } pts.push([px * hi2, 0.05 + py * hi2, z]); N.push([px, py, 0]); } if (z > 0.05) m.add(band(pts, N, 0.02, 0.011), K.leaD); if (z > 0.05) m.add(block(0.045, 0.045, 0.014, 0.006), K.gold, { b: 'metal', p: [pts[2][0], pts[2][1] + 0.004, z], r: [-Math.PI / 2, 0, 0] }); } });
    // отворот голенища
    const B = basisY(top, dir, [0, 0, 1]);
    m.by(B, () => m.add(lathe([[0.09, 0.02], [0.112, -0.03], [0.128, -0.026], [0.142, 0.028], [0.146, 0.05], [0.138, 0.064], [0.112, 0.06], [0.1, 0.03]], 10), (p) => (p[1] > 0.045 ? K.leaL : K.lea), { v: 0.06 }));
  }
  const legs = un(...legF, ...bootF);

  // --- туника, пояс, ремень, сумка
  const tb = byM(Mb, tunicF);
  m.by(Mb, () => {
    const all = un(tunicF, byM(Mb.clone().invert(), legs));
    m.add(meshSDF(tunicF, [0, 0.44, -0.34], [0.36, 1.22, 0.34], 0.0145, { sym: true, tris: 1250, tol: 0.0014 }), shade(K.tunic, all, { dark: '#1f3550' }), { v: 0.05 });
    const ringOn = (y, n, k = 0, sk = 0) => { const pts = [], N = []; for (let i = 0; i < n; i++) { const a = -(i / n) * TAU, dx = Math.sin(a), dz = Math.cos(a); let l = 0, h = 0.5; const yy = y + dx * sk; for (let q = 0; q < 20; q++) { const t = (l + h) / 2; tunicF(dx * t, yy, dz * t) < k ? (l = t) : (h = t); } pts.push([dx * h, yy, dz * h]); N.push(V.norm([dx, 0, dz])); } return [pts, N]; };
    { const [p, N] = ringOn(0.742, 22, 0.004); m.add(band(p, N, 0.042, 0.022, { ring: true }), K.lea, { v: 0.05 }); }
    { const [p, N] = ringOn(0.512, 40, 0.002); m.add(band(p, N, 0.024, 0.01, { ring: true }), K.trim, { v: 0.05 }); }
    // пряжка: рамка и язычок
    const zf = 0.196; m.at([0, 0.742, zf], () => {
      const w = 0.062, h = 0.056, t = 0.017; for (const s of [-1, 1]) { m.add(chamfer([[s, 0, 0, w], [-s, 0, 0, -w + t], [0, 0, 1, 0.014], [0, 0, -1, 0.006], [-s * 0.7071, 0.7071, 0, (h - w) * 0.7071], [-s * 0.7071, -0.7071, 0, (h - w) * 0.7071]], 0.004), K.gold, { b: 'metal' }); m.add(chamfer([[0, s, 0, h], [0, -s, 0, -h + t], [0, 0, 1, 0.014], [0, 0, -1, 0.006], [0.7071, -s * 0.7071, 0, (w - h) * 0.7071], [-0.7071, -s * 0.7071, 0, (w - h) * 0.7071]], 0.004), K.gold, { b: 'metal' }); }
      m.add(block(0.075, 0.014, 0.012, 0.004), '#f3cf80', { b: 'metal', p: [0.012, 0, 0.014] });
    });
    // застёжка туники: планка и пуговицы
    const front = (x, y) => { let l = 0, h = 0.5; for (let q = 0; q < 20; q++) { const t = (l + h) / 2; tunicF(x, y, t) < 0 ? (l = t) : (h = t); } return [x, y, h]; };
    { const p = [], N = []; for (let i = 0; i <= 5; i++) { const q = front(0, 0.79 + i * 0.06); p.push(q); N.push(grad(tunicF, q)); } m.add(band(p, N, 0.034, 0.011), K.tunicL, { v: 0.03 }); for (const i of [1, 2, 3]) { const q = front(0, 0.79 + i * 0.06 + 0.015); m.add(disc(7, 0.0145, 0.012, 0.004), K.gold, { b: 'metal', m: basisY(V.mad(q, N[i], 0.01), N[i]) }); } }
    // ремень сумки через плечо
    { const p = [], N = []; for (let i = 0; i <= 9; i++) { const t = i / 9, q = front(mix(-0.165, 0.2, t), mix(1.15, 0.76, t)); p.push(q); N.push(grad(tunicF, q)); } m.add(band(p, N, 0.024, 0.013), K.leaD, { v: 0.05 }); const q = p[5]; m.add(block(0.06, 0.04, 0.016, 0.006), K.gold, { b: 'metal', m: basisY(V.mad(q, N[5], 0.016), V.sub(p[4], p[6]), N[5]) }); }
    // сумка на бедре
    m.at([0.262, 0.6, 0.03], [0.02, 1.35, 0.06], () => {
      m.add(chamfer([[1, 0.05, 0, 0.105], [-1, 0.05, 0, 0.105], [0, 1, 0, 0.09], [0, -1, 0, 0.1], [0, 0.16, 1, 0.052], [0, 0, -1, 0.04]], 0.02), K.lea, { v: 0.04 });
      m.add(chamfer([[1, 0, 0, 0.112], [-1, 0, 0, 0.112], [0, 1, 0, 0.104], [0.42, -0.9, 0, 0.055], [-0.42, -0.9, 0, 0.055], [0, 0.17, 1, 0.069], [0, -0.17, -1, -0.051]], 0.007), K.leaL, { v: 0.03 });
      m.add(chamfer([[1, 0, 0, 0.112], [-1, 0, 0, 0.112], [0, 1, 0, 0.112], [0, -1, 0, -0.086], [0, 0, 1, 0.066], [0, 0, -1, 0.046]], 0.008), K.leaL, { v: 0.03 });
      m.add(disc(8, 0.02, 0.014, 0.005), K.gold, { b: 'metal', p: [0, -0.024, 0.071], r: [Math.PI / 2 - 0.17, 0, 0] });
      for (const s of [-1, 1]) m.add(chamfer(boxPlanes(0.026, 0.1, 0.012), 0.004), K.leaD, { p: [s * 0.07, 0.0, 0.066], r: [-0.17, 0, 0] });
    });
    // склянка и кошель на другом боку
    m.at([-0.245, 0.655, 0.085], [0.1, -1.2, 0], () => { m.add(lathe([[0.001, -0.1], [0.035, -0.095], [0.045, -0.06], [0.04, -0.02], [0.017, 0.005], [0.017, 0.03], [0.022, 0.034], [0.022, 0.044], [0.001, 0.046]], 8), (p) => (p[1] > 0.004 ? '#b98a5a' : '#ff8a4a'), { v: 0.03 }); m.add(lathe([[0.02, -0.008], [0.03, -0.002], [0.03, 0.012], [0.02, 0.016]], 8), K.leaD); });
  });

  // --- руки
  const armF = [], fists = [];
  for (const s of [-1, 1]) {
    const A = s < 0 ? P.armR : P.armL, sh = T([s * 0.225, 1.075, 0]), F0 = V.sub(A.grip, A.elbow), d = V.norm(A.dir), F = V.norm(V.sub(F0, V.mul(d, V.dot(F0, d)))), rt = s < 0;
    const M = new THREE.Matrix4(), Z = V.cross(F, d); M.set(F[0], d[0], Z[0], A.grip[0], F[1], d[1], Z[1], A.grip[1], F[2], d[2], Z[2], A.grip[2], 0, 0, 0, 1);
    fists.push([M, A.rh, rt]);
    const wr = applyM(M, [-0.215, 0, rt ? 0.075 : -0.075]), el = A.elbow, e2 = V.lerp(el, wr, 0.55);
    const f = disp(chain([sh, V.lerp(sh, el, 0.55), el, e2, wr], [0.112, 0.105, 0.1, 0.094, 0.068], 0.035), (x, y, z) => { const t = Math.hypot(x - el[0], y - el[1], z - el[2]); return 0.011 * Math.sin(t * 58 + x * 9) * ss(0.24, 0.05, t); });
    armF.push(f); A.sh = sh; A.f = f; A.bb = [sh, el, wr];
  }
  const arms = un(...armF);
  for (const s of [0, 1]) { const A = s ? P.armL : P.armR, f = armF[s], lo = [0, 1, 2].map((k) => Math.min(...A.bb.map((p) => p[k])) - 0.15), hi = [0, 1, 2].map((k) => Math.max(...A.bb.map((p) => p[k])) + 0.15); m.add(meshSDF(f, lo, hi, 0.0145, { tris: 620, tol: 0.002 }), shade(K.tunicL, un(f, tb), { dark: '#1f3550' }), { v: 0.05 }); }
  for (const [M, rh, rt] of fists) fist(m, M, rh, rt);

  // --- накидка на плечах и плащ: ткань, обтягивающая тело
  const body = su(0.05, tb, arms), press = (f, gap) => (p) => { for (let i = 0; i < 5; i++) { const d = f(...p); if (d >= gap) break; p = V.mad(p, grad(f, p, 0.01), gap - d + 0.002); } return p; };
  const pm = press(body, 0.026), pc = press(su(0.06, tb, arms, legs), 0.03);
  const nf = 11, capeF = (u, v) => { // накидка: спереди сходится под шарфом
    u = 1 - u; const a = mix(0.17, TAU - 0.17, u), i = u * nf, c = tri(i), k = 0.035 * (c - 0.35) * ss(0.15, 1, v) * (0.7 + 0.6 * h2(Math.floor(i), 3));
    const R = [mix(0.15, 0.44, ss(0, 0.75, v) * 0.8 + v * 0.2) + k, mix(0.14, 0.33, v) + k], y = 1.225 - 0.05 * ss(0, 0.35, v) - 0.27 * v * v - 0.05 * v + (v > 0.95 ? -0.03 * (c - 0.5) : 0);
    return pm(T([Math.sin(a) * R[0], y, Math.cos(a) * R[1] - 0.01]));
  };
  const clothCol = (f, a, inn) => (p, n, t) => (t === 'in' ? inn : t === 'hem' ? K.trim : cmix(cmul(cmix(a, '#4a1c3a', 0.4), 0.6), a, 0.2 + 0.8 * clamp(occl(f, p, n, 0.12) * 1.1)));
  const W = P.wind || [0, 0, 0];
  const nc = 9, cloakF = (u, v) => {
    u = 1 - u; const a = mix(1.62, TAU - 1.62, u), i = u * nc, c = tri(i), g = v ** 1.25, amp = 0.085 * g * (0.6 + 0.8 * h2(Math.floor(i), 9)), k = amp * (c - 0.45);
    const Rx = mix(0.27, 0.5, g) + k, Rz = mix(0.17, 0.4, g) + k, y = 1.12 - 0.93 * v + (v > 0.97 ? 0.03 * (h2(Math.round(i * 2), 5) - 0.5) : 0);
    const w = v * v; let p = T([Math.sin(a) * Rx, 1.12, Math.cos(a) * Rz - 0.03]); p = [p[0] + W[0] * w + 0.05 * Math.sin(v * 5 + u * 7) * w, y + W[1] * w, p[2] + W[2] * w];
    return pc(p);
  };
  m.add(cloth(cloakF, nc * 4, 9, 0.02, { hem: 1 }), clothCol(un(body, legs), K.cloak, K.cloakD), { v: 0.045 });
  m.add(cloth(capeF, nf * 4, 6, 0.02, { hem: 1 }), clothCol(body, K.cloak, K.cloakD), { v: 0.045 });

  // --- шарф: два витка со складками и концы с бахромой
  m.by(Mb, () => {
    const roll = (y, R, r, tl, ph) => xf([0, y, 0.022], [tl, 0, 0], (x, yy, z) => { const Z = z / 0.94, q = Math.hypot(x, Z) - R, a = Math.atan2(x, Z), b = Math.atan2(yy, q); return Math.hypot(q, yy * 0.86) - r - 0.011 * (tri((a * 3 + b * 1 + ph) / TAU * 1) * 1 + tri((a * 5 - b * 2 + ph) / TAU) - 0.9); });
    const f = su(0.012, roll(1.15, 0.18, 0.068, 0.13, 0.6), roll(1.21, 0.18, 0.06, 0.05, 2.6), ell([0.105, 1.125, 0.222], [0.066, 0.06, 0.05]));
    m.add(meshSDF(f, [-0.29, 1.02, -0.28], [0.29, 1.32, 0.31], 0.0115, { tris: 1250, tol: 0.0014 }), shade(K.scarf, f, { h: 0.06, dark: '#a35a2c' }), { v: 0.05 });
    const tail = (P, w, sd) => { m.add(cloth((u, v) => { const p = catmull(P, v), q = catmull(P, Math.min(1, v + 0.02)), s = V.norm(V.cross(V.sub(q, p), [0.25, 0, 1])), ww = w * mix(0.6, 1.1, ss(0, 0.5, v)); return V.add(V.mad(p, s, -(u - 0.5) * 2 * ww), [0, 0, 0.022 * (tri(u * 2 + 0.25) - 0.5) * (1 - v * 0.4)]); }, 8, 7, 0.016), (p, n, t) => cmix(K.scarf, '#c77f34', t === 'in' ? 0.7 : 0), { v: 0.05 });
      const e = catmull(P, 1), e0 = catmull(P, 0.94), D = V.norm(V.sub(e, e0)), S = V.norm(V.cross(D, [0.25, 0, 1])); for (let i = 0; i < 6; i++) { const b = V.mad(e, S, (i - 2.5) / 2.5 * w), t = V.add(V.mad(b, D, 0.07 + 0.015 * h2(i, sd)), [0, 0, -0.008]); m.add(tube([V.mad(b, D, -0.01), V.lerp(b, t, 0.6), t], (q) => [0.013, 0.015, 0.004][Math.round(q * 2)], 5), '#c77f34'); } };
    const w = P.scarfWind || [0, 0];
    tail([[0.115, 1.12, 0.25], [0.15, 1.02, 0.268], [0.17 + w[0] * 0.4, 0.92, 0.262 + w[1] * 0.4], [0.2 + w[0], 0.8, 0.29 + w[1]]], 0.058, 1);
    tail([[0.09, 1.115, 0.245], [0.085, 1.05, 0.262], [0.07 + w[0] * 0.3, 0.98, 0.25 + w[1] * 0.3], [0.075 + w[0] * 0.7, 0.9, 0.262 + w[1] * 0.6]], 0.05, 2);
  });

  // --- голова и предметы
  m.by(Mh, () => head(m));
  { const A = P.armL, y = V.norm(P.lantern || [0, 1, 0]); const lm = new Model(), M = basisY(V.mad(A.grip, y, -0.02), y, A.dir).multiply(mtx([0, 0, 0], [0, Math.PI / 2, 0], 1.12)); lm.by(M, () => lantern(lm, true)); m.lamp = lm; m.light = applyM(M, [0, -0.47, 0]); }
  m.by(basisY(P.armR.grip, P.armR.dir, P.hz || [0, 0, 1]), () => hammer(m, P.hl[0], P.hl[1])); m.head = V.mad(P.armR.grip, V.norm(P.armR.dir), P.hl[0]);
  return m;
}
export const POSE = {
  fight: { torso: [0.14, -0.25, 0.05], drop: -0.05, head: [-0.12, 0.2, -0.03], legL: { knee: [0.23, 0.37, 0.24], ankle: [0.27, 0.13, 0.17], yaw: 0.25 }, legR: { knee: [-0.21, 0.35, -0.02], ankle: [-0.29, 0.13, -0.24], yaw: -0.55 },
    armR: { elbow: [-0.52, 0.93, 0.1], grip: [-0.66, 0.9, 0.42], dir: [-0.66, -0.26, 0.7], rh: 0.047 }, armL: { elbow: [0.5, 1.0, 0.12], grip: [0.62, 1.27, 0.42], dir: [1, 0.05, -0.35], rh: 0.02 },
    hl: [0.98, 0.24], hz: [0, 1, 0], lantern: [0.12, 1, -0.1], wind: [0.28, 0.12, -0.42], scarfWind: [0.12, 0.1] },
  calm: { torso: [0.02, 0.06, 0], drop: 0, head: [-0.1, 0.06, 0], legL: { knee: [0.13, 0.36, 0.05], ankle: [0.15, 0.13, 0.03], yaw: 0.3 }, legR: { knee: [-0.13, 0.36, 0.03], ankle: [-0.15, 0.13, -0.03], yaw: -0.35 },
    armR: { elbow: [-0.47, 0.84, -0.04], grip: [-0.58, 0.94, 0.26], dir: [-0.2, 1, 0.06], rh: 0.047 }, armL: { elbow: [0.46, 0.86, 0.0], grip: [0.52, 0.98, 0.33], dir: [1, 0.05, -0.3], rh: 0.02 },
    hl: [0.62, 0.86], hz: [0.75, 0, 1], lantern: [0, 1, 0], wind: [0.1, 0.03, -0.12], scarfWind: [0.02, 0.02] },
};
