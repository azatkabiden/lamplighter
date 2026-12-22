// Герой: лицо, капюшон, плащ, одежда, руки с пальцами, сапоги. Лицо и корпус лепятся половиной и зеркалятся.
import * as THREE from 'three';
import { V, TAU, Model, applyM, band, basisY, block, boxPlanes, catmull, chamfer, clamp, cloth, cmix, cmul, convex, disc, h2, lathe, mix, mtx, prismPlanes, rgb, ss, tube } from './core.js';
import { cap, chain, disp, ell, grad, isect, meshSDF, mir, occl, off, plane, poly, su, sub, torus, un, xf, byM, box } from './sdf.js';
import { BAIL, C, DROP, lantern } from './props.js';
import { MAKE } from './arms.js';
import { checkGrip, curl, solvePose } from '../../grip/index.js';

const K = { cloak: '#cf5238', cloakD: '#8d2f2c', trim: '#e2a64a', tunic: '#3f7580', tunicL: '#57919a', skin: '#f2bf95', hair: '#5b332c', scarf: '#efb548', lea: '#74492f', leaD: '#523324', leaL: '#93633f', pants: '#4c4258', boot: '#60402f', sole: '#33262a', gold: C.gold };
// тон: складки темнее и холоднее, верх светлее
const shade = (col, f, o = {}) => { const c = rgb(col), d = rgb(o.dark || cmul(cmix(col, '#3a2a5a', 0.35), 0.55)); return (p, n) => { const a = clamp(occl(f, p, n, o.h || 0.1) * 1.15); let q = cmix(d, c, 0.25 + 0.75 * a); if (o.y) q = cmul(q, mix(o.y[2], o.y[3], ss(o.y[0], o.y[1], p[1]))); return o.fn ? o.fn(q, p, n) : q; }; };
const tri = (x) => Math.abs(((x % 1) + 1) % 1 * 2 - 1); // 1 на гребне, 0 в складке

// ---------- кисть: форма пальцев приходит из модуля хвата, оси те же (X к костяшкам, Y к рабочей части, Z из ладони) ----------
function fistF(H) {
  const { r, seat } = H, F = H.fingers.map((f) => chain(f.P, [f.rad * 1.1, f.rad * 1.04, f.rad, f.rad * 0.9], 0.008));
  const palm = su(0.03, box(H.palm.c, H.palm.h, 0.028), cap([-0.07 - seat, 0, -(r + 0.03)], H.wrist, 0.064, 0.056), cap([-0.075 - seat, 0.03, -(r + 0.028)], H.thumb.P[0], 0.045, 0.043));
  const thumb = chain(H.thumb.P, H.thumb.rad, 0.012), knk = su(0.01, ...H.fingers.map((f) => ell([f.P[0][0] + 0.006, f.P[0][1], f.P[0][2] - 0.012], f.rad * 0.92)));
  return sub(0.002, su(0.009, su(0.018, palm, knk), su(0.006, ...F), thumb), (x, y, z) => Math.hypot(x, z) - r);
}
const fistCache = new Map();
export function fistMesh(r, seat = 0) { const key = r + '/' + seat; let g = fistCache.get(key); if (!g) { const H = curl(r, seat), f = fistF(H); g = { m: meshSDF(f, [-0.24 - seat, -0.17, -r - 0.13], [r + 0.11, 0.18, r + 0.12], 0.0076, { tris: 1500, tol: 0.0007 }), f }; fistCache.set(key, g); } return g; }
function fist(m, h) {
  const g = fistMesh(h.r, h.seat), { X, Y, Z, at: o } = h, M = new THREE.Matrix4().set(X[0], Y[0], Z[0], o[0], X[1], Y[1], Z[1], o[1], X[2], Y[2], Z[2], o[2], 0, 0, 0, 1);
  m.by(M, () => m.add(g.m, shade(K.leaL, g.f, { h: 0.05, dark: '#4a2b22' }), { v: 0.05, up: 0.5, b: 'leather' }));
  // крага сидит на предплечье, а не на кисти: запястье сгибается внутри неё
  m.by(basisY(h.wrist, V.mul(h.f, -1), h.Z), () => {
    const N = 10, R = [[0.0, 0.05], [-0.004, 0.073], [0.03, 0.081], [0.1, 0.101], [0.13, 0.106], [0.13, 0.092], [0.07, 0.06]], q = lathe(R.map(([y, r]) => [r, y]), N); q.t = q.f.map((f, i) => { const k = Math.floor(i / (2 * N)); return k === 3 || k === 1 ? 'e' : 0; });
    m.add(q, (p) => (p[1] > 0.099 ? K.gold : K.lea), { v: 0.05, b: 'leather' });
  });
}

// ---------- голова ----------
const eyeC = [0.098, 0.004, 0.152], eyeR = [0.066, 0.072, 0.05];
const faceF = mir((() => {
  const skull = poly([0, 0, 0], [
    [0, 0.2, 0.98, 0.197], [0, -0.02, 1, 0.196], [0.4, 0.14, 0.9, 0.206], [0.36, -0.2, 0.91, 0.212], [0.8, 0.12, 0.58, 0.212], [0.97, 0.04, 0.2, 0.212], [0.74, -0.34, 0.58, 0.214], [0.9, -0.42, 0.1, 0.197], [0.62, -0.76, 0.18, 0.204],
    [0, -0.24, 0.97, 0.222], [0.3, -0.5, 0.81, 0.228], [0, -0.9, 0.43, 0.262], [0.45, -0.86, 0.24, 0.223], [0, 1, 0.1, 0.25], [0.6, 0.75, 0.25, 0.25], [1, 0, -0.1, 0.21], [0, 0, -1, 0.2], [0.7, 0, -0.7, 0.22], [0, 0.75, 0.66, 0.236]], 0.022);
  const cheek = ell([0.098, -0.076, 0.138], [0.07, 0.052, 0.064]);
  let f = su(0.08, skull, cheek);
  f = sub(0.03, f, ell([eyeC[0], eyeC[1] + 0.004, eyeC[2] + 0.05], [0.068, 0.074, 0.036]));
  f = su(0.045, f, ell([0, -0.196, 0.142], [0.044, 0.034, 0.056])); // подбородок
  f = su(0.03, f, cap([0, 0.034, 0.176], [0, -0.036, 0.202], 0.01, 0.019), ell([0, -0.047, 0.211], [0.027, 0.021, 0.026])); // нос вырастает из лица
  return su(0.02, f, ell([0, -0.159, 0.186], [0.03, 0.01, 0.016]));
})());
// рукав капюшона: оболочка вокруг головы, вырез лица, отворот, хвостик
const hoodZ = (y) => (0.148 - 0.14 * y - 0.075 * ss(-0.03, -0.2, y) + 0.1 * ss(0.0, 0.25, y)) / 0.99; // край выреза
const hoodE = (x, y) => Math.hypot(x / (0.216 - 0.042 * ss(-0.04, -0.25, y) - 0.035 * ss(0.08, 0.27, y)), (y + 0.02) / 0.262);
const hoodF = mir((() => {
  const out = su(0.09, ell([0, 0.03, -0.05], [0.274, 0.315, 0.288]), ell([0, 0.1, 0.035], [0.25, 0.236, 0.245]), cap([0, 0.24, -0.16], [0, 0.23, -0.36], 0.13, 0.075), cap([0, 0.23, -0.36], [0, 0.08, -0.47], 0.075, 0.03), cap([0, -0.2, -0.04], [0, -0.3, -0.04], 0.225, 0.19));
  // продольный шов и веер складок, расходящихся от выреза к затылку
  const folded = disp(out, (x, y, z) => { const a = Math.atan2(y + 0.05, x * 1.0 + 1e-6), s = ss(0.14, -0.05, z) * ss(-0.42, -0.16, z); return -0.012 * (tri(a * 1.75 + z * 0.9 + 0.2) - 0.35) * s; });
  const seam = isect(0.01, off(out, 0.013), (x) => x - 0.016);
  const inner = su(0.05, ell([0, 0.012, -0.03], [0.236, 0.28, 0.255]), ell([0, 0.078, 0.05], [0.214, 0.2, 0.25]), cap([0, -0.2, -0.02], [0, -0.4, -0.02], 0.19, 0.17));
  const open = (x, y, z) => { const e = hoodE(x, y) - 1; return Math.max(e * 0.22, -(z - 0.0)); };
  const cutF = isect(0, (x, y, z) => (z - hoodZ(y)) * 0.93, (x, y) => -0.22 - y);
  const shell = isect(0.006, sub(0.012, sub(0.01, su(0.012, folded, seam), inner), open), cutF);
  // отворот: толстый валик вдоль выреза
  const rim = (x, y, z) => { const a = hoodE(x, y) / 1.075, q = (a - 1) * 0.23, zc = hoodZ(y) - 0.022; const u = Math.abs(q) - 0.015, w = Math.abs(z - zc) - 0.032; return Math.max(Math.hypot(Math.max(u, 0), Math.max(w, 0)) + Math.min(Math.max(u, w), 0) - 0.01, -0.22 - y); };
  return su(0.012, shell, rim);
})());
let HEAD = null;
function headParts() {
  if (HEAD) return HEAD;
  const face = meshSDF(faceF, [0, -0.27, -0.06], [0.26, 0.27, 0.27], 0.0068, { sym: true, tris: 1400, tol: 0.0007 });
  const hood = meshSDF(hoodF, [0, -0.33, -0.55], [0.34, 0.43, 0.24], 0.0125, { sym: true, tris: 1500, tol: 0.0022 });
  return (HEAD = { face, hood });
}
function head(m, sm = 0) { // sm: улыбка 0..1
  const { face, hood } = headParts(), all = un(faceF, hoodF);
  const blush = (q, p) => { const x = Math.abs(p[0]), b = Math.exp(-(((x - 0.135) / 0.05) ** 2) - (((p[1] + 0.07) / 0.042) ** 2)) * 0.6 + Math.exp(-((x / 0.03) ** 2) - (((p[1] + 0.045) / 0.035) ** 2)) * 0.2, l = Math.exp(-((x / 0.045) ** 2) - (((p[1] + 0.156) / 0.016) ** 2)) * 0.5; return cmix(cmix(q, '#e98468', b), '#c9604f', l); };
  m.add(face, shade(K.skin, un(faceF, off(hoodF, -0.02)), { h: 0.05, dark: '#d18d72', fn: blush }), { v: 0.015, up: 0.6, b: 'skin', vc: (p) => { // тень капюшона на лбу и висках, мягкая тень под носом и под губой
    const x = Math.abs(p[0]), k = clamp(0.95 * ss(0.075, 0.2, p[1]) + 0.55 * ss(0.15, 0.205, x) + 0.6 * Math.exp(-((x / 0.034) ** 2) - (((p[1] + 0.082) / 0.016) ** 2)) + 0.5 * ss(0.012, 0.03, x) * ss(0.055, 0.03, x) * ss(-0.075, -0.03, p[1]) * ss(0.06, 0.0, p[1])); return [mix(1, 0.66, k), mix(1, 0.48, k), mix(1, 0.46, k)]; } });
  m.add(hood, shade(K.cloak, all, { h: 0.09, dark: '#5e1f2a', fn: (q, p, n) => { const a = hoodE(p[0], p[1]) / 1.075, zc = hoodZ(p[1]) - 0.022; if (a < 0.9 || (p[2] < zc - 0.04 && V.dot(n, [p[0], p[1], p[2] + 0.05]) < 0 && Math.abs(p[0]) < 0.26)) return cmix(q, '#4a1826', 0.6); return Math.abs(a - 1) < 0.17 && Math.abs(p[2] - zc) < 0.056 ? cmix(q, '#e8703f', 0.36) : q; } }), { v: 0.035, vc: (p) => { const a = hoodE(p[0], p[1]) / 1.075, k = ss(1.0, 0.9, a) * ss(hoodZ(p[1]) - 0.2, hoodZ(p[1]) - 0.06, p[2]); return [mix(1, 0.62, k), mix(1, 0.42, k), mix(1, 0.5, k)]; } });
  // рот: тонкая линия лежит на лице, уголки вверх
  const onF = (x, y) => { let a = 0.1, b = 0.3; for (let i = 0; i < 24; i++) { const t = (a + b) / 2; faceF(x, y, t) < 0 ? (a = t) : (b = t); } return [x, y, b]; };
  { const p = []; for (let i = -7; i <= 7; i++) { const x = i * mix(0.0092, 0.0108, sm); p.push(V.add(onF(x, -0.139 - 0.003 * sm + mix(0.35 * Math.abs(x) ** 1.35, 3.3 * x * x, sm)), [0, 0, 0.0005])); } m.add(tube(p, (t) => 0.0015 + 0.0042 * Math.sin(t * Math.PI) ** 0.6, 5), '#7c3530', { v: 0, up: 0, b: 'plain' }); }
  for (const s of [-1, 1]) m.at([0, 0, 0], [0, 0, 0], [s, 1, 1], () => {
    // глаз: белок, радужка, зрачок, блики: каждый слой ложится на поверхность глаза
    const [cx, cy, cz] = eyeC, [ra, rb, rc] = eyeR, on = (x, y, k) => { const u = (x - cx) / ra, v = (y - cy) / rb; return [x, y, cz + rc * Math.sqrt(Math.max(0, 1 - u * u - v * v)) + k]; };
    const patch = (x0, y0, rx, ry, k, n = 14, ring = 3) => { const v = [on(x0, y0, k)], f = []; for (let r = 1; r <= ring; r++) for (let j = 0; j < n; j++) { const a = (j / n) * TAU; v.push(on(x0 + Math.cos(a) * rx * r / ring, y0 + Math.sin(a) * ry * r / ring, k)); } for (let j = 0; j < n; j++) { f.push([0, 1 + j, 1 + (j + 1) % n]); for (let r = 0; r < ring - 1; r++) { const a = 1 + r * n + j, b = 1 + r * n + (j + 1) % n; f.push([a, a + n, b + n, b]); } } return { v, f }; };
    m.add(patch(cx, cy, ra * 0.985, rb * 0.985, 0, 22, 4), '#f6efe6', { v: 0, up: 0, b: 'eye' });
    m.add(patch(cx - 0.006, cy - 0.006, 0.044, 0.052, 0.0016, 24), (p, n, t, fi) => cmix('#2c6d74', '#5cc0b4', clamp((cy + 0.005 - p[1]) / 0.04)), { v: 0, up: 0, b: 'eye' });
    m.add(patch(cx - 0.006, cy - 0.004, 0.028, 0.036, 0.0032, 20, 2), '#1c1524', { v: 0, up: 0, b: 'eye' });
    m.add(patch(cx - 0.004 - s * 0.012, cy + 0.017, 0.0125, 0.0145, 0.0048, 14, 1), '#fff6e4', { glow: 1.0 });
    m.add(patch(cx - 0.007 + s * 0.015, cy - 0.025, 0.006, 0.007, 0.0048, 10, 1), '#ffe9c4', { glow: 0.7 });
    // линия ресниц
    const lash = (x) => cy + 0.046 - 0.07 * Math.max(0, 0.02 - (x - cx)) - 0.75 * Math.max(0, x - cx - 0.03) - 0.5 * Math.max(0, cx - 0.036 - x);
    // верхнее веко: полоса кожи по шару глаза от ресниц до глазницы
    { const nx = 9, ny = 3, v = [], f = [], big = (x, y) => { const a = ra + 0.012, b = rb + 0.016, u = (x - cx) / a, w = (y - cy) / b; return [x, y, cz + (rc + 0.012) * Math.sqrt(Math.max(0, 1 - u * u - w * w))]; };
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = cx + mix(-0.062, 0.06, i / nx), y0 = lash(x), y1 = Math.max(y0 + 0.004, cy + (rb + 0.014) * Math.sqrt(Math.max(0, 1 - ((x - cx) / (ra + 0.013)) ** 2))); v.push(big(x, mix(y0, y1, j / ny))); }
      for (let i = 0; i <= nx; i++) { const q = v[i]; v.push([q[0], q[1] - 0.001, q[2] - 0.016]); }
      const W = nx + 1; for (let i = 0; i < nx; i++) { for (let j = 0; j < ny; j++) f.push([j * W + i, j * W + i + 1, (j + 1) * W + i + 1, (j + 1) * W + i]); const o = (ny + 1) * W + i; f.push([o, o + 1, i + 1, i]); }
      m.add({ v, f }, cmix(K.skin, '#d98a5e', 0.55), { v: 0.02, up: 0.6, b: 'skin' }); }
    const L = []; for (let i = 0; i <= 8; i++) { const x = cx + mix(-0.056, 0.062, i / 8); L.push(on(x, lash(x), 0.012)); }
    m.add(tube(L, (t) => 0.0025 + 0.005 * Math.sin(Math.min(1, t * 1.02) * Math.PI) + 0.0012 * t, 5, { h: 0.9 }), '#2b1a22', { v: 0, b: 'plain' });
    // бровь: гранёный клин
    m.add(tube([[0.036, 0.103 + 0.02 * sm, 0.195], [0.07, 0.121 + 0.016 * sm, 0.193], [0.115, 0.13 + 0.009 * sm, 0.178], [0.158, 0.117 + 0.006 * sm, 0.15], [0.182, 0.099 + 0.004 * sm, 0.128]], (t) => (0.0145 - 0.0025 * sm) * Math.sin(Math.min(0.94, t * 0.82 + 0.2) * Math.PI) + 0.002, 5, { h: 0.62, up: [0, 1, 0] }), K.hair, { v: 0.08, b: 'hair' });
    // боковые пряди
    const lock = (P, r, tw = 0) => m.add(tube(Array.from({ length: 9 }, (_, i) => catmull(P, i / 8)), (t) => r * (0.35 + 0.65 * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI * 0.62)) * (t > 0.6 ? (1 - t) / 0.4 * 0.97 + 0.03 : 1), 5, { h: 0.5, up: [0, 0, 1], twist: tw }), (p, n) => cmix(K.hair, '#9a5a3c', clamp(0.35 + n[1] * 0.4 + (0.1 - p[1]) * 0.7)), { v: 0.1, b: 'hair' });
    lock([[0.1, 0.245, 0.09], [0.16, 0.2, 0.16], [0.195, 0.1, 0.165], [0.208, 0.0, 0.135], [0.189, -0.07, 0.148]], 0.036, 0.6);
    lock([[0.16, 0.2, 0.05], [0.215, 0.1, 0.115], [0.218, -0.02, 0.1], [0.192, -0.13, 0.105]], 0.03, 0.4);
    // чёлка: пары прядей от пробора
    lock([[0.02, 0.262, 0.08], [0.075, 0.24, 0.175], [0.13, 0.182, 0.205], [0.172, 0.13, 0.182]], 0.042, 0.5);
    lock([[0.0, 0.262, 0.09], [0.035, 0.24, 0.19], [0.066, 0.19, 0.222], [0.098, 0.146, 0.216]], 0.036, 0.4);
  });
  m.add(tube(Array.from({ length: 8 }, (_, i) => catmull([[0, 0.262, 0.1], [0, 0.236, 0.2], [0.0, 0.192, 0.232], [0.0, 0.15, 0.222]], i / 7)), (t) => 0.034 * (t > 0.45 ? (1 - t) / 0.55 * 0.97 + 0.03 : 1), 6, { h: 0.5, up: [0, 0, 1] }), (p, n) => cmix(K.hair, '#9a5a3c', 0.3 + n[1] * 0.3), { v: 0.08, b: 'hair' });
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
    m.add(meshSDF(bf, [ankle[0] - 0.3, 0.0, ankle[2] - 0.3], [ankle[0] + 0.3, top[1] + 0.14, ankle[2] + 0.34], 0.014, { tris: 620, tol: 0.0016 }), shade(K.boot, un(bf, lf), { h: 0.07 }), { v: 0.05, b: 'leather' });
    // подошва и каблук
    const so = [[0.075, -0.13], [0.105, -0.04], [0.098, 0.05], [0.115, 0.14], [0.078, 0.225], [0.03, 0.255], [-0.03, 0.255], [-0.078, 0.225], [-0.115, 0.14], [-0.098, 0.05], [-0.105, -0.04], [-0.075, -0.13]];
    m.by(Mf, () => { m.add(chamfer(prismPlanes(so, 0.0, 0.04), 0.008), K.sole, { b: 'leather' }); for (const [y, z, r] of [[0.105, 0.075, 0.107], [0.175, 0.0, 0.1]]) { /* ремни через подъём */ const pts = [], N = []; for (let i = 0; i <= 8; i++) { const a = mix(-0.1, Math.PI + 0.1, i / 8), px = Math.cos(a), py = Math.sin(a); let lo2 = 0, hi2 = 0.25; const g = (t) => foot(...applyM(Mf, [px * t, 0.05 + (y - 0.03) * 0 + py * t, z])); for (let k = 0; k < 18; k++) { const md = (lo2 + hi2) / 2; g(md) < 0 ? (lo2 = md) : (hi2 = md); } pts.push([px * hi2, 0.05 + py * hi2, z]); N.push([px, py, 0]); } if (z > 0.05) m.add(band(pts, N, 0.02, 0.011), K.leaD, { b: 'leather' }); if (z > 0.05) m.add(block(0.045, 0.045, 0.014, 0.006), K.gold, { b: 'metal', p: [pts[2][0], pts[2][1] + 0.004, z], r: [-Math.PI / 2, 0, 0] }); } });
    // отворот голенища
    const B = basisY(top, dir, [0, 0, 1]);
    m.by(B, () => m.add(lathe([[0.09, 0.02], [0.112, -0.03], [0.128, -0.026], [0.142, 0.028], [0.146, 0.05], [0.138, 0.064], [0.112, 0.06], [0.1, 0.03]], 10), (p) => (p[1] > 0.045 ? K.leaL : K.lea), { v: 0.06, b: 'leather' }));
  }
  const legs = un(...legF, ...bootF);

  // --- туника, пояс, ремень, сумка
  const tb = byM(Mb, tunicF);
  m.by(Mb, () => {
    const all = un(tunicF, byM(Mb.clone().invert(), legs));
    m.add(meshSDF(tunicF, [0, 0.44, -0.34], [0.36, 1.22, 0.34], 0.0145, { sym: true, tris: 1250, tol: 0.0014 }), shade(K.tunic, all, { dark: '#1f3550' }), { v: 0.05 });
    const ringOn = (y, n, k = 0, sk = 0) => { const pts = [], N = []; for (let i = 0; i < n; i++) { const a = -(i / n) * TAU, dx = Math.sin(a), dz = Math.cos(a); let l = 0, h = 0.5; const yy = y + dx * sk; for (let q = 0; q < 20; q++) { const t = (l + h) / 2; tunicF(dx * t, yy, dz * t) < k ? (l = t) : (h = t); } pts.push([dx * h, yy, dz * h]); N.push(V.norm([dx, 0, dz])); } return [pts, N]; };
    { const [p, N] = ringOn(0.742, 22, 0.004); m.add(band(p, N, 0.042, 0.022, { ring: true }), K.lea, { v: 0.05, b: 'leather' }); }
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
    { const p = [], N = []; for (let i = 0; i <= 9; i++) { const t = i / 9, q = front(mix(-0.165, 0.2, t), mix(1.15, 0.76, t)); p.push(q); N.push(grad(tunicF, q)); } m.add(band(p, N, 0.024, 0.013), K.leaD, { v: 0.05, b: 'leather' }); const q = p[5]; m.add(block(0.06, 0.04, 0.016, 0.006), K.gold, { b: 'metal', m: basisY(V.mad(q, N[5], 0.016), V.sub(p[4], p[6]), N[5]) }); }
    // сумка на бедре
    m.at([0.262, 0.6, 0.03], [0.02, 1.35, 0.06], () => {
      m.add(chamfer([[1, 0.05, 0, 0.105], [-1, 0.05, 0, 0.105], [0, 1, 0, 0.09], [0, -1, 0, 0.1], [0, 0.16, 1, 0.052], [0, 0, -1, 0.04]], 0.02), K.lea, { v: 0.04, b: 'leather' });
      m.add(chamfer([[1, 0, 0, 0.112], [-1, 0, 0, 0.112], [0, 1, 0, 0.104], [0.42, -0.9, 0, 0.055], [-0.42, -0.9, 0, 0.055], [0, 0.17, 1, 0.069], [0, -0.17, -1, -0.051]], 0.007), K.leaL, { v: 0.03, b: 'leather' });
      m.add(chamfer([[1, 0, 0, 0.112], [-1, 0, 0, 0.112], [0, 1, 0, 0.112], [0, -1, 0, -0.086], [0, 0, 1, 0.066], [0, 0, -1, 0.046]], 0.008), K.leaL, { v: 0.03, b: 'leather' });
      m.add(disc(8, 0.02, 0.014, 0.005), K.gold, { b: 'metal', p: [0, -0.024, 0.071], r: [Math.PI / 2 - 0.17, 0, 0] });
      for (const s of [-1, 1]) m.add(chamfer(boxPlanes(0.026, 0.1, 0.012), 0.004), K.leaD, { b: 'leather', p: [s * 0.07, 0.0, 0.066], r: [-0.17, 0, 0] });
    });
    // склянка и кошель на другом боку
    m.at([-0.245, 0.655, 0.085], [0.1, -1.2, 0], () => { m.add(lathe([[0.001, -0.1], [0.035, -0.095], [0.045, -0.06], [0.04, -0.02], [0.017, 0.005], [0.017, 0.03], [0.022, 0.034], [0.022, 0.044], [0.001, 0.046]], 8), (p) => (p[1] > 0.004 ? '#b98a5a' : '#ff8a4a'), { v: 0.03, b: 'plain' }); m.add(lathe([[0.02, -0.008], [0.03, -0.002], [0.03, 0.012], [0.02, 0.016]], 8), K.leaD, { b: 'leather' }); });
  });

  // --- руки: поза говорит, где вещь, остальное решает модуль хвата
  const G = grips(P, Mb, Mh, legs), sol = G.sol, armF = [], wear = []; m.sol = sol; m.rig = G;
  for (const s of ['R', 'L']) {
    const h = sol.hands[s], sh = h.shoulder, el = h.elbow, wr = h.wrist, back = V.mad(wr, h.f, -0.05);
    const f = disp(chain([sh, V.lerp(sh, el, 0.55), el, V.mad(wr, h.f, -0.15), back], [0.112, 0.105, 0.098, 0.079, 0.058], 0.03), (x, y, z) => { const t = Math.hypot(x - el[0], y - el[1], z - el[2]); return 0.011 * Math.sin(t * 58 + x * 9) * ss(0.12, 0.04, t); });
    armF.push(f); wear.push(cap(wr, V.mad(wr, h.f, -0.14), 0.085, 0.108), cap(V.mad(h.at, h.Y, -0.09), V.mad(h.at, h.Y, 0.1), 0.115)); f.bb = [sh, el, wr];
  }
  for (const I of sol.items) for (const [a, b, r] of I.item.solid) { const q = (p) => (I.item.type === 'bail' ? V.add(I.frame.at, p) : I.frame.p(p)); wear.push(cap(q(a), q(b), r)); }
  const arms = un(...armF);
  for (const f of armF) { const lo = [0, 1, 2].map((k) => Math.min(...f.bb.map((p) => p[k])) - 0.15), hi = [0, 1, 2].map((k) => Math.max(...f.bb.map((p) => p[k])) + 0.15); m.add(meshSDF(f, lo, hi, 0.0145, { tris: 620, tol: 0.002 }), shade(K.tunicL, un(f, tb), { dark: '#1f3550' }), { v: 0.05 }); }
  for (const s of ['R', 'L']) fist(m, sol.hands[s]);

  // --- накидка на плечах и плащ: ткань, обтягивающая тело
  const body = un(su(0.05, tb, arms), ...wear), press = (f, gap) => (p) => { for (let i = 0; i < 5; i++) { const d = f(...p); if (d >= gap) break; p = V.mad(p, grad(f, p, 0.01), gap - d + 0.002); } return p; };
  const pm = press(body, 0.026), pc = press(un(su(0.06, tb, arms, legs), ...wear), 0.03);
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
  const c1 = cloth(cloakF, nc * 4, 9, 0.02, { hem: 1 }), c2 = cloth(capeF, nf * 4, 6, 0.02, { hem: 1 }); m.cloth = [...c1.v, ...c2.v]; for (const c of [c1, c2]) for (const f of c.f) m.cloth.push(V.mul(f.map((i) => c.v[i]).reduce(V.add), 1 / f.length));
  m.add(c1, clothCol(un(body, legs), K.cloak, K.cloakD), { v: 0.045 });
  m.add(c2, clothCol(body, K.cloak, K.cloakD), { v: 0.045 });

  // --- шарф: два витка со складками и концы с бахромой
  m.by(Mb, () => {
    const roll = (y, R, r, tl, ph) => xf([0, y, 0.022], [tl, 0, 0], (x, yy, z) => { const Z = z / 0.94, q = Math.hypot(x, Z) - R, a = Math.atan2(x, Z), b = Math.atan2(yy, q); return Math.hypot(q, yy * 0.86) - r - 0.011 * (tri((a * 3 + b * 1 + ph) / TAU * 1) * 1 + tri((a * 5 - b * 2 + ph) / TAU) - 0.9); });
    const f = su(0.012, roll(1.14, 0.18, 0.066, 0.16, 0.6), roll(1.196, 0.176, 0.056, 0.16, 2.6), ell([0.105, 1.125, 0.222], [0.066, 0.06, 0.05]));
    m.add(meshSDF(f, [-0.29, 1.02, -0.28], [0.29, 1.32, 0.31], 0.0115, { tris: 1250, tol: 0.0014 }), shade(K.scarf, f, { h: 0.06, dark: '#a35a2c' }), { v: 0.05 });
    const tail = (P, w, sd) => { m.add(cloth((u, v) => { const p = catmull(P, v), q = catmull(P, Math.min(1, v + 0.02)), s = V.norm(V.cross(V.sub(q, p), [0.25, 0, 1])), ww = w * mix(0.6, 1.1, ss(0, 0.5, v)); return V.add(V.mad(p, s, -(u - 0.5) * 2 * ww), [0, 0, 0.022 * (tri(u * 2 + 0.25) - 0.5) * (1 - v * 0.4)]); }, 8, 7, 0.016), (p, n, t) => cmix(K.scarf, '#c77f34', t === 'in' ? 0.7 : 0), { v: 0.05 });
      const e = catmull(P, 1), e0 = catmull(P, 0.94), D = V.norm(V.sub(e, e0)), S = V.norm(V.cross(D, [0.25, 0, 1])); for (let i = 0; i < 6; i++) { const b = V.mad(e, S, (i - 2.5) / 2.5 * w), t = V.add(V.mad(b, D, 0.07 + 0.015 * h2(i, sd)), [0, 0, -0.008]); m.add(tube([V.mad(b, D, -0.01), V.lerp(b, t, 0.6), t], (q) => [0.013, 0.015, 0.004][Math.round(q * 2)], 5), '#c77f34'); } };
    const w = P.scarfWind || [0, 0];
    tail([[0.115, 1.12, 0.25], [0.15, 1.02, 0.268], [0.17 + w[0] * 0.4, 0.92, 0.262 + w[1] * 0.4], [0.2 + w[0], 0.8, 0.29 + w[1]]], 0.058, 1);
    tail([[0.09, 1.115, 0.245], [0.085, 1.05, 0.262], [0.07 + w[0] * 0.3, 0.98, 0.25 + w[1] * 0.3], [0.075 + w[0] * 0.7, 0.9, 0.262 + w[1] * 0.6]], 0.05, 2);
  });

  // --- голова и предметы
  m.by(Mh, () => head(m, P.smile || 0)); m.face = applyM(Mh, [0, 0, 0.2]);
  const lm = (m.lamp = new Model());
  for (const I of sol.items) {
    const F = I.frame; if (I.key === 'free') continue;
    if (I.key === 'lantern') { const M = basisY(F.at, [0, 1, 0], V.cross(F.Y, [0, 1, 0])).multiply(mtx([0, 0, 0], [0, 0, 0], BAIL)); lm.by(M, () => lantern(lm, true)); m.light = applyM(M, [0, -0.47 - DROP, 0]); continue; }
    const M = new THREE.Matrix4().set(F.X[0], F.Y[0], F.Z[0], F.at[0], F.X[1], F.Y[1], F.Z[1], F.at[1], F.X[2], F.Y[2], F.Z[2], F.at[2], 0, 0, 0, 1); m.by(M, () => MAKE[I.key](m));
    if (I.item.head) { m.head = F.p([0, I.item.head, 0]); m.hit = F.p([0.39, I.item.head, 0]); }
  }
  m.check = checkGrip(sol, { ...G.env, cloth: m.cloth, mesh: Object.fromEntries(['R', 'L'].map((s) => [s, fistMesh(sol.hands[s].r, sol.hands[s].seat).m.v])) });
  return m;
}
export const SCALE = 1.77 / 1.7; // единиц модели в метре: герой с капюшоном 1,77 единицы, в правилах хвата рост 1,7 м
// плечи и тело для обратной кинематики; считается без сборки сетки, поэтому годится для подбора поз
export function grips(P, Mb, Mh, legs) {
  Mb ??= mtx([0, 0.7 + (P.drop || 0), 0], P.torso, 1).multiply(mtx([0, -0.7, 0])); Mh ??= Mb.clone().multiply(mtx([0, 1.425, 0.03], P.head, 1));
  legs ??= un(...[[-1, P.legR], [1, P.legL]].map(([s, L]) => { const hip = V.add(applyM(Mb, [s * 0.1, 0.66, 0]), [0, -0.05, 0]); return chain([hip, L.knee, L.ankle], [0.115, 0.1, 0.12], 0.03); }));
  const head = byM(Mh, su(0.09, ell([0, 0.03, -0.05], [0.274, 0.315, 0.288]), ell([0, 0.12, 0.06], [0.24, 0.2, 0.2]))), neck = byM(Mb, ell([0, 1.17, 0.02], [0.25, 0.1, 0.25])), body = un(byM(Mb, tunicF), head, neck, legs);
  const shoulder = { R: applyM(Mb, [-0.225, 1.075, 0]), L: applyM(Mb, [0.225, 1.075, 0]) }, sol = solvePose(P, { shoulder, body });
  return { sol, env: { body, scale: SCALE } };
}
const LEG = { step: { legL: { knee: [0.19, 0.36, 0.02], ankle: [0.25, 0.13, -0.2], yaw: 0.6 }, legR: { knee: [-0.23, 0.38, 0.33], ankle: [-0.27, 0.13, 0.3], yaw: -0.3 } }, back: { legL: { knee: [0.2, 0.37, 0.2], ankle: [0.24, 0.13, 0.16], yaw: 0.2 }, legR: { knee: [-0.24, 0.36, -0.02], ankle: [-0.29, 0.13, -0.22], yaw: -0.7 } },
  stand: { legL: { knee: [0.13, 0.36, 0.05], ankle: [0.15, 0.13, 0.03], yaw: 0.3 }, legR: { knee: [-0.13, 0.36, 0.03], ankle: [-0.15, 0.13, -0.03], yaw: -0.35 } },
  lunge: { legL: { knee: [0.23, 0.37, 0.24], ankle: [0.27, 0.13, 0.17], yaw: 0.25 }, legR: { knee: [-0.21, 0.35, -0.02], ankle: [-0.29, 0.13, -0.24], yaw: -0.55 } } };
// Поза: корпус, голова, ноги, ткань; R и L: где вещь (at), куда смотрит рукоять (dir) и сторона удара (face)
export const POSE = {
  fight: { phase: 'hit', torso: [0.369, 0.404, 0.026], drop: -0.07, head: [-0.34, 0.3, 0], ...LEG.step, R: { item: 'hammer', at: [-0.509, 0.587, 0.721], dir: [-0.108, 0.477, 0.854], face: [-0.043, -0.82, 0.579], pole: [-0.326, -0.477, -0.385] }, L: { item: 'lantern', at: [0.8, 1.2, 0.02], dir: [0.5, 0, -1] }, wind: [0.28, 0.12, -0.42], scarfWind: [0.12, 0.1] },
  calm: { smile: 1, torso: [0.0, 0.06, 0], drop: 0, head: [-0.3, 0.08, 0], ...LEG.stand, R: { item: 'hammer', at: [-0.51, 0.86, 0.33], dir: [-0.12, 1.1, 0.02], face: [-0.2, 0.1, 0.95] }, L: { item: 'lantern', at: [0.56, 0.99, 0.41], dir: [1, 0, -0.15] }, wind: [0.1, 0.03, -0.12], scarfWind: [0.02, 0.02] },
  face: { smile: 1, torso: [0.0, 0.2, 0], drop: 0, head: [-0.05, -0.12, 0.035], ...LEG.stand, R: { item: 'hammer',  at: [-0.69, 0.491, 0.054],  dir: [0.018, 0.301, 1.008],  face: [-0.335, -0.457, -0.33] }, L: { item: 'lantern',  at: [0.55, 0.885, 0.27],  dir: [0.982, -0.037, -0.176] }, wind: [0.1, 0.03, -0.12], scarfWind: [0.02, 0.02] },
  // лист поз
  wind: { phase: 'wind', torso: [-0.06, -0.45, -0.08], drop: -0.04, head: [-0.12, 0.45, 0.03], ...LEG.back, R: { item: 'hammer',  at: [-0.501, 1.374, 0.07],  dir: [0.198, 0.477, -1.033],  face: [-0.134, 0.981, 0.467],  pole: [-0.8, 0.2, -0.3] }, L: { item: 'lantern',  at: [0.569, 1.017, 0.548],  dir: [0.945, -0.118, -0.032] }, wind: [0.1, 0.05, -0.2], scarfWind: [0.04, 0.04] },
  end: { phase: 'end', torso: [0.5, 0.5, 0.06], drop: -0.1, head: [-0.46, 0.1, -0.02], ...LEG.step, R: { item: 'hammer',  at: [-0.16, 0.358, 0.672],  dir: [-0.025, 0.263, 0.8],  face: [-0.057, -0.79, 0.156],  pole: [-0.6, -0.3, -0.5] }, L: { item: 'lantern',  at: [0.599, 1.032, -0.101],  dir: [0.946, 0.014, 0.399] }, wind: [0.2, 0.2, -0.36], scarfWind: [0.08, 0.14] },
  sword: { torso: [0.08, -0.3, 0], drop: -0.03, head: [-0.2, 0.25, 0], ...LEG.lunge, R: { item: 'sword',  at: [-0.42, 0.78, 0.382],  dir: [-0.05, 1.097, 0.2],  face: [0.273, -0.291, 1.087] }, L: { item: 'free',  at: [0.602, 0.449, 0.072],  dir: [-0.644, 0.214, 1.434],  face: [0.625, -0.932, 0.028] }, wind: [0.12, 0.05, -0.2], scarfWind: [0.04, 0.04] },
  maul: { torso: [0.08, -0.25, 0], drop: -0.04, head: [-0.2, 0.2, 0], ...LEG.lunge, R: { item: 'maul',  at: [-0.24, 0.916, 0.52],  dir: [-0.856, 0.684, -0.2],  face: [0.055, -0.125, 0.95] }, L: { with: 'R' }, wind: [0.12, 0.05, -0.2], scarfWind: [0.04, 0.04] },
  spear: { torso: [0.1, -0.6, 0], drop: -0.05, head: [-0.2, 0.5, 0], ...LEG.lunge, R: { item: 'spear',  at: [-0.58, 0.783, -0.029],  dir: [0.445, 0.42, 0.678],  face: [-0.296, -0.932, 0.378] }, L: { with: 'R' }, wind: [0.12, 0.05, -0.2], scarfWind: [0.04, 0.04] },
  bow: { torso: [0, -1.0, 0], drop: -0.02, head: [-0.12, 0.85, 0], ...LEG.lunge, L: { item: 'bow',  at: [-0.011, 1.046, 0.812],  dir: [0.309, 0.681, -0.366],  face: [-0.005, -0.254, 1.187] }, R: { with: 'L' }, wind: [0.12, 0.05, -0.2], scarfWind: [0.04, 0.04] },
  dagger: { torso: [0.14, -0.15, 0], drop: -0.06, head: [-0.24, 0.15, 0], ...LEG.lunge, R: { item: 'dagger',  at: [-0.42, 0.87, 0.42],  dir: [0.449, 0.805, 0.35],  face: [0.636, -0.256, 1.102] }, L: { item: 'dagger',  at: [0.436, 0.721, 0.433],  dir: [-0.661, 0.714, 0.343],  face: [-0.47, -0.539, 0.789] }, wind: [0.16, 0.08, -0.26], scarfWind: [0.06, 0.06] },
  lantern: { smile: 1, torso: [0, 0.12, 0], drop: 0, head: [-0.16, 0.05, 0.03], ...LEG.stand, L: { item: 'lantern',  at: [0.583, 1.359, 0.352],  dir: [1.038, -0.034, -0.073] }, R: { item: 'free',  at: [-0.38, 0.388, 0.22],  dir: [0.447, 0.38, 0.702],  face: [-0.259, -0.597, -0.073] }, wind: [0.1, 0.03, -0.12], scarfWind: [0.02, 0.02] },
};
