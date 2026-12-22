// Природа: ели с хвойными лапами, папоротники, трава, цветы, грибы, камни, коряги.
import { V, TAU, Model, basisY, boxPlanes, catmull, chamfer, clamp, cmix, cmul, convex, h2, lathe, loft, mix, noise3, pick, reseed, rnd, rr, ss, stone, tube } from './core.js';
import { cap, chain, disp, meshSDF, occl, su, xf } from './sdf.js';
import { C } from './props.js';

const memo = (fn) => { const c = new Map(); return (...a) => { const k = a.join(); if (!c.has(k)) c.set(k, fn(...a)); return c.get(k); }; };
const PINE = [['#1f5148', '#4d9269'], ['#24594a', '#5c9a62'], ['#1c4b50', '#458a78'], ['#2b5d46', '#6ca560']];

export const pine = memo((k, far = false) => {
  reseed(1200 + k * 17); const m = new Model(), [c0, c1] = PINE[k % 4], top = 4.15;
  // ствол и корни срослись
  if (!far) {
    const roots = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * TAU + rr(-0.3, 0.3), l = rr(0.42, 0.68), b = a + rr(-0.35, 0.35); return chain([[0, 0.42, 0], [Math.cos(a) * 0.19, 0.13, Math.sin(a) * 0.19], [Math.cos(b) * l * 0.62, 0.03, Math.sin(b) * l * 0.62], [Math.cos(b) * l, -0.09, Math.sin(b) * l]], [0.13, 0.09, 0.06, 0.035], 0.05); });
    const f = disp(su(0.07, cap([0, -0.1, 0], [0, 1.5, 0], 0.17, 0.125), ...roots), (x, y, z) => { const a = Math.atan2(z, x); return -0.018 * Math.max(0, Math.sin(a * 6 + 1.6 * Math.sin(y * 4)) - 0.2) * ss(0.45, 0.2, Math.hypot(x, z)); });
    m.add(meshSDF(f, [-0.8, -0.16, -0.8], [0.8, 1.35, 0.8], 0.036, { tris: 520, tol: 0.003 }), (p, n) => cmul(cmix('#5f4334', '#83624a', clamp(0.4 + n[1] * 0.5 + (p[1] < 0.15 ? -0.2 : 0))), 0.55 + 0.5 * clamp(occl(f, p, n, 0.1))), { v: 0.1 });
  } else m.add(lathe([[0.22, -0.2], [0.17, 0.3], [0.14, 1.3]], 6, { cap0: false }), '#5f4334');
  m.add(lathe([[0.13, 1.0], [0.02, top + 0.1]], 5, { cap0: false }), '#4a362c');
  // ярусы: каждый ярус одна поверхность, лапы с гребнем, провалами и зубчатым краем
  const N = far ? 7 : 9;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), R = mix(1.34, 0.3, t ** 0.92) * rr(0.95, 1.05), y0 = mix(0.72, top - 0.42, t ** 0.94), h = mix(0.66, 0.52, t), K = Math.round(mix(11, 5, t)), ph = rnd() * TAU;
    const LB = Array.from({ length: K }, () => [rr(0.84, 1.1), rr(-0.1, 0.1), rr(-0.05, 0.05)]);
    const prof = far ? [[0, 0.62, -0.05], [0.5, 1, 0.05]] : [[0, 0.6, -0.06], [0.17, 0.84, -0.005], [0.31, 0.74, 0.012], [0.5, 1, 0.055], [0.69, 0.74, 0.012], [0.83, 0.84, -0.005]];
    const T = far ? [0.06, 0.55, 1] : [0.06, 0.42, 0.74, 1], W = prof.length, S = K * W, v = [], f = [], tg = [];
    const P = (s, r, under) => { const L = Math.floor(s / W) % K, [q, out, lift] = prof[s % W], lb = LB[L], a = ph + ((L + q + lb[1] * (q > 0 ? 1 : 0.5)) / K) * TAU, e = mix(1, out, r ** 1.4) * mix(1, lb[0], r), rad = Math.max(0.04, R * r * e), y = y0 + h * (1 - r) ** 1.25 * 1.0 - 0.1 * R * r + 0.085 * R * r ** 5 + (lift * 1.5 * r + lb[2] * r) * Math.min(1, R) - (under ? 0.05 + 0.16 * (1 - r) * Math.min(1, R) : 0); return [Math.cos(a) * rad, y, Math.sin(a) * rad]; };
    for (const r of T) for (let s = 0; s < S; s++) v.push(P(s, r, false));
    const U = far ? [0.35] : [0.72, 0.28], o = v.length; for (const r of U) for (let s = 0; s < S; s++) v.push(P(s, r, true));
    const quad = (a, b, c, d, g, fl) => { if (fl) f.push([a, b, c], [a, c, d]); else f.push([a, b, d], [b, c, d]); tg.push(g, g); };
    for (let j = 0; j < T.length - 1; j++) for (let s = 0; s < S; s++) { const n = (s + 1) % S; quad(j * S + s, j * S + n, (j + 1) * S + n, (j + 1) * S + s, j + (s % W === W / 2 || (s + 1) % W === W / 2 ? 0.5 : 0), s % W < W / 2); }
    const last = (T.length - 1) * S; for (let s = 0; s < S; s++) { const n = (s + 1) % S; quad(last + s, last + n, o + n, o + s, 'u', s % W < W / 2); for (let j = 0; j < U.length - 1; j++) quad(o + j * S + s, o + j * S + n, o + (j + 1) * S + n, o + (j + 1) * S + s, 'u', s % W < W / 2); }
    m.add({ v, f, t: tg }, (p, n, g) => { if (g === 'u') return cmul(c0, 0.62); const q = Math.hypot(p[0], p[2]) / R; return cmix(cmul(c0, 0.8), c1, clamp(ss(0.25, 1.05, q) * 0.75 + (g % 1 ? 0.2 : 0) + t * 0.16)); }, { v: 0.09 });
  }
  m.add(lathe([[0.075, top - 0.2], [0.1, top - 0.05], [0.035, top + 0.12], [0.001, top + 0.34]], 6), c1, { v: 0.1 });
  return m;
});

// былинка: два отрезка с изгибом
const blade = (m, x, z, h, w, a, lean, c0, c1, b = 'grass') => { const dx = Math.cos(a), dz = Math.sin(a), sx = -dz * w, sz = dx * w, p = (k, y, q) => [[x + dx * k - sx * q, y, z + dz * k - sz * q], [x + dx * k + sx * q, y, z + dz * k + sz * q]]; const A = p(0, -0.04, 1), B = p(lean * 0.35, h * 0.58, 0.72), T = [x + dx * lean, h, z + dz * lean]; m.add({ v: [...A, ...B, T], f: [[0, 1, 3, 2], [2, 3, 4]] }, (q) => cmix(c0, c1, clamp(q[1] / h * 1.15)), { b, v: 0.05, up3: true }); };
export const tuft = memo((k) => { reseed(1400 + k * 7); const m = new Model(), n = [9, 7, 11][k % 3]; for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = rr(0, 0.09); blade(m, Math.cos(a) * r, Math.sin(a) * r, rr(0.16, 0.4) * (k % 3 === 2 ? 0.7 : 1), rr(0.014, 0.022), a + rr(-0.5, 0.5), rr(0.05, 0.2), [0.6, 0.62, 0.6], [1.25, 1.22, 1.0]); } return m; });
export const reed = memo((k) => { reseed(1500 + k * 7); const m = new Model(); for (let i = 0; i < 13; i++) { const a = rnd() * TAU, r = rr(0, 0.13); blade(m, Math.cos(a) * r, Math.sin(a) * r, rr(0.45, 0.95), rr(0.018, 0.028), a, rr(0.06, 0.3), '#2f5a48', '#8bb062'); } for (let i = 0; i < 3; i++) { const a = i * 2.1 + k, x = Math.cos(a) * 0.09, z = Math.sin(a) * 0.09, h = rr(0.75, 1.05); m.add(tube([[x, -0.05, z], [x * 1.4, h * 0.6, z * 1.4], [x * 2, h, z * 2]], 0.009, 4), '#6f8a4c'); m.add(lathe([[0.001, 0], [0.024, 0.012], [0.027, 0.09], [0.022, 0.15], [0.005, 0.165], [0.004, 0.22]], 6), '#7a4a30', { p: [x * 1.85, h * 0.86, z * 1.85] }); } return m; });
export const fern = memo((k) => {
  reseed(1600 + k * 7); const m = new Model(), n = 8;
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rr(-0.25, 0.25), L = rr(0.42, 0.62), H = rr(0.2, 0.34), dx = Math.cos(a), dz = Math.sin(a), at = (t) => [dx * L * t, H * Math.sin(t * 2.35) * 1.15 + 0.02, dz * L * t], S = 9;
    m.add(tube(Array.from({ length: 5 }, (_, j) => at(j / 4)), (t) => 0.009 * (1 - t) + 0.002, 3), '#6d8a48');
    for (let j = 1; j <= S; j++) { const t = j / (S + 0.4), p = at(t), q = at(Math.min(1, t + 0.05)), d = V.norm(V.sub(q, p)), l = L * 0.42 * Math.sin((0.12 + 0.88 * (1 - t)) * 2.2) * 0.9, w = L * 0.05; for (const s of [-1, 1]) { const sd = [-dz * s, 0, dx * s], tip = V.add(V.add(p, V.mul(sd, l)), V.add(V.mul(d, l * 0.45), [0, -l * 0.28, 0])), mid = V.add(V.add(p, V.mul(sd, l * 0.45)), V.mul(d, l * 0.12)); m.add({ v: [p, V.add(V.mad(mid, d, -w), [0, -0.004, 0]), tip, V.add(V.mad(mid, d, w), [0, 0.012, 0])], f: [[0, 1, 2], [0, 2, 3]] }, cmix('#3b7446', '#8fbe58', clamp(t * 0.75 + (s > 0 ? 0.12 : 0))), { b: 'leaf', v: 0.08 }); } }
    m.add({ v: [V.mad(at(0.96), [-dz, 0, dx], 0.012), at(1.05), V.mad(at(0.96), [-dz, 0, dx], -0.012)], f: [[0, 1, 2]] }, '#9ac860', { b: 'leaf' }); }
  return m;
});
const FL = [['#f2cf62', '#c9793a'], ['#e7e2f6', '#e9b949'], ['#ee8a78', '#f6d27a'], ['#9d93ec', '#f2d98a']];
export const flower = memo((k) => {
  reseed(1700 + k * 7); const m = new Model(), [pc, cc] = FL[k % 4]; for (let q = 0; q < 3; q++) {
    const x = rr(-0.09, 0.09), z = rr(-0.09, 0.09), h = rr(0.17, 0.32), tx = x * 1.5, tz = z * 1.5; m.add(tube([[x, -0.03, z], [mix(x, tx, 0.4), h * 0.55, mix(z, tz, 0.4)], [tx, h, tz]], 0.006, 3), '#6f9a4c');
    for (const s of [0, 2.4]) { const a = s + q, d = [Math.cos(a), 0, Math.sin(a)], b = [x, h * 0.25, z]; m.add({ v: [b, V.add(b, [d[0] * 0.05 - d[2] * 0.016, 0.035, d[2] * 0.05 + d[0] * 0.016]), V.add(b, [d[0] * 0.11, 0.02, d[2] * 0.11]), V.add(b, [d[0] * 0.05 + d[2] * 0.016, 0.035, d[2] * 0.05 - d[0] * 0.016])], f: [[0, 1, 2], [0, 2, 3]] }, '#5f9548', { b: 'leaf' }); }
    const M = basisY([tx, h, tz], [tx - x, 0.12, tz - z + 0.06]); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, c = Math.cos(a), s = Math.sin(a), r = 0.052, w = 0.021; m.add({ v: [[c * 0.01, 0, s * 0.01], [c * r * 0.62 - s * w, 0.016, s * r * 0.62 + c * w], [c * r, 0.008, s * r], [c * r * 0.62 + s * w, 0.016, s * r * 0.62 - c * w]], f: [[0, 1, 2], [0, 2, 3]] }, pc, { b: 'leaf', m: M, v: 0.08 }); } m.add(lathe([[0.017, 0.0], [0.018, 0.012], [0.009, 0.022], [0.001, 0.024]], 6), cc, { m: M });
  } return m;
});
export const mushroom = memo((lit) => {
  reseed(1800); const m = new Model(), c = lit ? ['#d9583c', '#f08a5a', '#ffe9c8', '#8c3b2e'] : ['#1f93b4', '#53d3dc', '#c9fbff', '#135a78'], b = 'shroom';
  m.add(lathe([[0.1, -0.05], [0.095, 0.03], [0.065, 0.12], [0.058, 0.24], [0.066, 0.36]], 8), (p) => cmix('#b9ae98', '#eee4cf', ss(0, 0.3, p[1])), { v: 0.05 });
  m.add(lathe([[0.06, 0.255], [0.115, 0.215], [0.12, 0.222], [0.062, 0.275]], 9, { cap0: false, cap1: false }), '#e6dcc4');
  const cp = (r, y) => [r, y + 0.36], O = [[0.31, 0], [0.335, 0.025], [0.322, 0.075], [0.265, 0.15], [0.165, 0.21], [0.07, 0.24], [0.001, 0.248]].map((q) => cp(...q)), n = 12;
  m.add(lathe(O, n, { cap0: false }), (p, q) => cmix(c[0], c[1], clamp((p[1] - 0.38) / 0.2)), { b, v: 0.07 });
  { const v = [], f = []; for (let i = 0; i < n * 2; i++) { const a = -(i / (n * 2)) * TAU, up = i % 2 ? 0.03 : 0; const rr2 = i % 2 ? 0.31 * Math.cos(Math.PI / n) : 0.31; v.push([Math.cos(a) * 0.06, 0.375, Math.sin(a) * 0.06], [Math.cos(a) * 0.19, 0.35 + up, Math.sin(a) * 0.19], [Math.cos(a) * rr2, 0.362, Math.sin(a) * rr2]); } const N = n * 2; for (let i = 0; i < N; i++) { const a = i * 3, d = ((i + 1) % N) * 3; f.push([a, a + 1, d + 1], [a, d + 1, d], [a + 1, a + 2, d + 2], [a + 1, d + 2, d + 1]); } m.add({ v, f: f.map((q) => q.reverse()) }, c[3], { b, v: 0.1 }); }
  // пятнышки лежат на шляпке
  const S = (r) => { for (let i = 0; i < O.length - 1; i++) if (r <= O[i][0] && r >= O[i + 1][0] && i > 0) { const t = (O[i][0] - r) / (O[i][0] - O[i + 1][0]); return [mix(O[i][1], O[i + 1][1], t), V.norm([O[i + 1][1] - O[i][1], O[i][0] - O[i + 1][0], 0])]; } return [O.at(-1)[1], [0, 1, 0]]; };
  for (const [r, a, s] of [[0.02, 0, 0.042], [0.15, 0.4, 0.034], [0.17, 1.7, 0.04], [0.15, 3.1, 0.032], [0.18, 4.3, 0.038], [0.16, 5.4, 0.03], [0.27, 1.0, 0.03], [0.275, 2.4, 0.033], [0.27, 3.7, 0.028], [0.275, 4.9, 0.032], [0.27, 0.05, 0.026]]) { const [y, q] = S(r), nn = [Math.cos(a) * q[0], q[1], Math.sin(a) * q[0]]; m.add(lathe([[s, -0.012], [s * 0.92, 0.007], [s * 0.45, 0.014], [0.001, 0.015]], 7), c[2], { b, m: basisY([Math.cos(a) * r * 0.985, y, Math.sin(a) * r * 0.985], nn), v: 0.03 }); }
  return m;
});
// колотый камень, на крупных моховая шапка
export function rock(m, s, moss, c) {
  const sx = s * rr(0.85, 1.25), sy = s * rr(0.62, 0.85), sz = s * rr(0.85, 1.2), P = stone(sx, sy, sz, s > 0.25 ? 20 : 13, 0.2), r = [rr(-0.2, 0.2), rr(0, 3), rr(-0.2, 0.2)], k = c || cmul(cmix(pick(C.rock), pick(['#8a7f92', '#7488a0', '#8c8a80']), rnd() * 0.5), rr(0.9, 1.06));
  m.add(chamfer(P, s * 0.035, { rough: 0.5 }), (p, n) => cmix(cmul(k, 0.8), k, clamp(0.5 + p[1] / sy * 0.6)), { r, v: 0.05, e: 1.12 });
  if (moss) { const d = V.norm([rr(-0.35, 0.35), 1, rr(-0.35, 0.35)]), Q = P.map((q) => [q[0], q[1], q[2], q[3] + s * 0.05]); const lo = sy * rr(0.28, 0.5); Q.push([-d[0], -d[1], -d[2], -lo], ...Array.from({ length: 5 }, (_, i) => { const a = i * 1.26 + rnd(), n = V.norm([Math.cos(a), -0.75, Math.sin(a)]); return [...n, s * rr(0.38, 0.6)]; })); m.add(chamfer(Q, s * 0.05, { rough: 0.5 }), cmix(pick(C.moss), '#86ad54', rnd() * 0.5), { r, v: 0.1 }); }
}
export function log(m) {
  reseed(1900); const pts = Array.from({ length: 9 }, (_, i) => [mix(-0.95, 0.95, i / 8), 0.17 + 0.02 * Math.sin(i), 0.05 * Math.sin(i * 0.8)]), n = 12;
  m.add(tube(pts, (t) => 0.235 - 0.04 * t, n, { rough: 0.05, sec: (a, t, i, j) => (j % 2 ? 1.05 : 0.95) }), (p, q, t) => t === 'cap' ? '#c39a68' : cmix('#54402f', '#806148', clamp(0.45 + q[1] * 0.5)), { v: 0.12 });
  for (const s of [-1, 1]) for (const [k, c] of [[0.72, '#a57e52'], [0.46, '#a57e52'], [0.2, '#8f6842']]) { const R = s < 0 ? 0.235 : 0.195; m.add(tube(Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU; return [s * 0.955, 0.17 + 0.02 * Math.sin(s < 0 ? 0 : 8) + Math.sin(a) * R * k, 0.05 * Math.sin(s < 0 ? 0 : 6.4) + Math.cos(a) * R * k]; }), 0.007, 3, { ring: true }), c); }
  m.add(tube([[0.3, 0.3, 0.05], [0.36, 0.5, 0.12], [0.42, 0.6, 0.16]], (t) => 0.055 * (1 - t * 0.45), 6), (p, q, t) => (t === 'cap' ? '#cda874' : '#6b513c'));
  const f = (x, y, z) => Math.hypot(y - 0.17, z) - 0.2, g = disp(f, (x, y, z) => -0.05 - 0.05 * (noise3(x * 5, y * 5, z * 5) - 0.5)); const ms = (x, y, z) => Math.max(g(x, y, z), -(y - 0.27 - 0.22 * (noise3(x * 4 + 3, 1, z * 5) - 0.5)), Math.abs(x + 0.15) - 0.62 - 0.2 * (noise3(1, z * 6, x) - 0.5));
  m.add(meshSDF(ms, [-1, 0.1, -0.4], [0.7, 0.5, 0.4], 0.035, { tris: 420, tol: 0.004 }), (p, q) => cmix('#47733f', '#8bb255', clamp(0.2 + q[1] * 0.6)), { v: 0.1 });
}
export function stump(m) {
  reseed(1950); const R = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU + rr(-0.2, 0.2), l = rr(0.45, 0.7); return chain([[Math.cos(a) * 0.12, 0.2, Math.sin(a) * 0.12], [Math.cos(a) * 0.3, 0.06, Math.sin(a) * 0.3], [Math.cos(a) * l, -0.08, Math.sin(a) * l]], [0.13, 0.085, 0.035], 0.05); });
  const f = disp(su(0.09, cap([0, 0, 0], [0, 0.6, 0], 0.27, 0.24), ...R), (x, y, z) => -0.02 * Math.max(0, Math.sin(Math.atan2(z, x) * 8 + y * 3))), F = (x, y, z) => Math.max(f(x, y, z), y + 0.12 * x - 0.36);
  m.add(meshSDF(F, [-0.8, -0.1, -0.8], [0.8, 0.5, 0.8], 0.034, { tris: 700, tol: 0.003 }), (p, n) => (n[1] > 0.9 && p[1] > 0.28 ? '#c39a68' : cmul(cmix('#58422f', '#846449', clamp(0.4 + n[1] * 0.4)), 0.6 + 0.45 * clamp(occl(F, p, n, 0.1)))), { v: 0.08 });
  for (const [r, c] of [[0.19, '#a57e52'], [0.12, '#a57e52'], [0.05, '#8f6842']]) m.add(tube(Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU, x = Math.cos(a) * r * rr(0.95, 1.05); return [x, 0.363 - 0.12 * x, Math.sin(a) * r]; }), 0.006, 3, { ring: true }), c);
}
