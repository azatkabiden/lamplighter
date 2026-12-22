// Угасшие: мелкий Шорох и мшистый громила.
import { V, M, node, at, tm, mirror, flip, U, sub, isect, cut, offset, disp, ball, ell, box, poly, fell, cone, tube, bez, prism, limb, torus, smax, smin, mix, clamp, ss, hex, rng, noise3 } from './core.js';
import { C, tw, blade, fist } from './gear.js';
const TAU = 6.28318, I = M.id(), spike = (t) => 1 - t * 0.96, tuft = (t) => Math.sin(Math.PI * (0.16 + 0.84 * t)) ** 0.8;
const lin = (a, b, y0, y1) => { const A = hex(a), B = hex(b); return (x, y, z) => { const t = ss(y0, y1, y); return A.map((v, i) => mix(v, B[i], t)); }; };
const surfZ = (n, x, y, z0 = 1) => { let z = z0; for (let i = 0; i < 80; i++) { const d = n.f(x, y, z); if (d < 0.002) break; z -= Math.max(0.004, d * 0.7); } return z; };
const eyeC = (P, r) => (x, y, z) => { const t = ss(0.15, 1, Math.hypot(Math.abs(x) - Math.abs(P[0]), y - P[1]) / r); return V.mix([0.75, 1, 1], [0.03, 0.42, 0.75], t); };
export function shoroh(o) {
  const p = [], R = rng(o.seed), add = (n, q) => p.push({ n, ...q }), B = M.euler([0, o.lift || 0, 0], o.lean, 1), inB = (n, q) => add(tm(n, B), { X: B, ...q });
  const sq = o.squash || 1, SY = (v) => [v[0] / Math.sqrt(sq), v[1] * sq, v[2] / Math.sqrt(sq)];
  // тело с клочьями шерсти
  const core = U(0.06, at(fell(0.36, 0.335, 0.33, 22, 0.05, 3, 0.25, true), [0, 0.56, -0.03]), at(fell(0.31, 0.24, 0.29, 18, 0.05, 5, 0.25, true), [0, 0.36, 0.0]), at(fell(0.25, 0.15, 0.15, 16, 0.04, 8, 0.2, true), [0, 0.45, 0.2]), mirror(cone([0.05, 0.655, 0.27], [0.26, 0.735, 0.16], 0.052, 0.045)));
  const T = []; const put = (a, e, L, w, up = 0) => { const n = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], q = V.add([0, 0.54, -0.03], [n[0] * 0.31, n[1] * 0.29, n[2] * 0.29]), dn = V.norm([n[0] * 0.5, up - 0.75, n[2] * 0.5 - 0.35]); T.push(blade([q, V.add(q, V.add(V.mul(n, L * 0.42), V.mul(dn, L * 0.42))), V.add(q, V.add(V.mul(n, L * 0.42), V.mul(dn, L)))], w, 0.04, [0, 0.54, -0.03], 7, tuft)); };
  for (const s of [-1, 1]) { for (const [a, e, L, w, u] of [[0.98, 0.02, 0.22, 0.09, 0], [1.45, 0.36, 0.25, 0.1, 0], [1.4, -0.32, 0.24, 0.1, 0], [2.05, 0.62, 0.28, 0.11, 0.2], [1.98, 0.02, 0.29, 0.11, 0], [2.65, 0.35, 0.3, 0.12, 0.1], [2.5, -0.35, 0.27, 0.11, 0]]) put(s * a, e, L * R.r(0.9, 1.15), w, u); }
  T.push(blade([[0, 0.83, 0.1], [0.03, 1.02, 0.02], [-0.03, 1.07, -0.14]], 0.07, 0.035, [0, 0.5, 0], 8, tuft), blade([[0.05, 0.83, 0.03], [0.13, 0.98, -0.05], [0.12, 0.99, -0.2]], 0.065, 0.035, [0, 0.5, 0], 8, tuft), blade([[-0.06, 0.83, 0.04], [-0.12, 1.0, -0.04], [-0.14, 0.99, -0.2]], 0.06, 0.035, [0, 0.5, 0], 8, tuft));
  const mo = o.mouth, mc = [0, 0.415, 0.3], cav = node((x, y, z) => { const yy = y - mc[1] - x * x * 1.6; return smax(ell(0.225, mo, 0.24).f(x, yy, z - mc[2]), 0.12 - z, 0.01); }, mc, 0.3);
  const eyeP = [0.142, 0.618, 0.236], eR = [0.28, 0.42, o.ang];
  let body = sub(0.022, core, cav, mirror(at(ell(0.09, 0.066, 0.06), V.add(eyeP, [0, 0, 0.035]), eR)));
  inB(body, { mat: 'fur', col: (x, y, z) => { const q = M.inv(B, x, y, z), f = ss(0.25, 0.42, q[2]) * ss(0.62, 0.42, q[1]); return V.mix(V.mix(hex('#3c3168'), hex('#5a4a96'), ss(0.4, 1.0, q[1])), hex('#8574b4'), f * 0.8); }, h: 0.017, facets: 250, bev: 0.012, cull: 0.05 });
  inB(U(0.006, ...T), { mat: 'fur', col: (x, y, z) => { const q = M.inv(B, x, y, z); return V.mix(hex('#33295a'), hex('#5d4c9c'), ss(0.3, 1.05, q[1])); }, h: 0.0165, facets: 190, bev: 0.01, cull: 0.02 });
  inB(cut(0.01, at(ell(0.205, mo * 0.94, 0.16), [0, 0.43, 0.13]), []), { mat: 'plain', col: '#4a0f2c', h: 0.02, tris: 90, cull: false });
  inB(at(fell(0.1, 0.035, 0.12, 12, 0.02, 3), [0.01, 0.415 - mo * 0.62, 0.27], [0.25, 0, 0]), { mat: 'skin', col: '#c2476b', h: 0.014, tris: 60, uvw: () => [0, -1, -1] });
  const teeth = []; const gy = (x, s) => mc[1] + x * x * 1.6 + s * mo * Math.sqrt(Math.max(0.05, 1 - (x / 0.225) ** 2));
  for (const x of [-0.165, -0.1, -0.034, 0.034, 0.1, 0.165]) { const L = Math.abs(x) > 0.08 && Math.abs(x) < 0.12 ? 0.085 : 0.058; const y = gy(x, 1), z = surfZ(core, x, y + 0.03) - 0.04; teeth.push(cone([x, y + 0.004, z], [x * 0.96, y - L, z + 0.026], 0.025, 0.004)); }
  for (const x of [-0.13, -0.068, 0, 0.068, 0.13]) { const L = Math.abs(x) > 0.1 ? 0.1 : 0.05; const y = gy(x, -1), z = surfZ(core, x, y - 0.03) - 0.036; teeth.push(cone([x, y - 0.004, z], [x, y + L, z + 0.026], 0.024, 0.004)); }
  inB(U(0, teeth), { mat: 'horn', col: '#efe6c8', h: 0.0095, tris: 380, wear: 0.01, cull: 0.01 });
  for (const s of [-1, 1]) inB(at(ell(0.078, o.shut ? 0.017 : 0.05, 0.034), [eyeP[0] * s, eyeP[1], eyeP[2] + 0.004], [eR[0], eR[1] * s, eR[2] * s]), { mat: 'plain', col: (x, y, z) => { const q = M.inv(B, x, y, z); return eyeC(eyeP, 0.075)(...q); }, h: 0.012, tris: 90, layer: 'eye', cull: false, noAO: true });
  const horn = U(0.004, tube(bez([[0.17, 0.79, 0.02], [0.36, 0.87, 0.0], [0.4, 1.06, 0.02], [0.3, 1.2, 0.09]], 9), Array.from({ length: 10 }, (_, i) => 0.066 * (1 - i / 9) ** 0.8 + 0.006), 1, 0.01));
  inB(disp(mirror(horn), (x, y, z) => 0.006 * tw(Math.hypot(x, y - 0.6) * 95), 0.008), { mat: 'horn', col: lin('#7b6c8c', '#e4d6b8', 0.85, 1.12), h: 0.0125, tris: 420, wear: 0.02 });
  inB(mirror(sub(0.01, blade([[0.29, 0.64, -0.02], [0.46, 0.79, -0.03], [0.64, 0.7, -0.12]], 0.1, 0.045, [0.4, 0.5, -0.6], 10, tuft), blade([[0.33, 0.655, 0.035], [0.46, 0.77, 0.02], [0.59, 0.7, -0.06]], 0.055, 0.035, [0.4, 0.5, -0.6], 8, tuft))), { mat: 'fur', col: '#4d3f82', h: 0.0125, facets: 54, bev: 0.009 });
  // лапы
  for (const s of [-1, 1]) {
    const A = o.arms[s > 0 ? 0 : 1], sh = [0.27 * s, 0.5, 0.04], el = [A[0][0] * s, A[0][1], A[0][2]], hd = [A[1][0] * s, A[1][1], A[1][2]], d = V.norm(V.sub(hd, el));
    inB(U(0.03, limb(sh, el, 0.085, 0.066, 7, 0.02), limb(el, hd, 0.07, 0.056, 7, 0.02), at(fell(0.076, 0.07, 0.076, 12, 0.02, 2), V.add(hd, V.mul(d, 0.03)))), { mat: 'fur', col: '#352b5c', h: 0.0145, facets: 44, bev: 0.01, cull: 0.05 });
    const X = M.frame(V.add(hd, V.mul(d, 0.05)), d, A[2] || [0, -1, 0.3]), cl = []; for (const k of [-1, 0, 1]) cl.push(tube([[k * 0.042, 0, 0.01], [k * 0.058, 0.062, 0.03], [k * 0.06, 0.13, -0.004]], [0.027, 0.021, 0.003], 1, 0.006)); inB(tm(U(0, cl), X), { mat: 'horn', col: '#cfc3b0', h: 0.0095, tris: 170, wear: 0.012, cull: 0.02 });
    const F = o.legs[s > 0 ? 0 : 1], ft = [F[0] * s, F[1], F[2]]; add(U(0.03, limb(M.pt(B, [0.16 * s, 0.32, 0]), V.add(ft, [0, 0.09, -0.02]), 0.1, 0.066, 7, 0.02), at(cut(0.02, fell(0.095, 0.08, 0.14, 14, 0.025, 5), [[0, -1, 0, 0.045]]), V.add(ft, [0, 0.045, 0.05]), [F[3] || 0, s * 0.35, 0])), { mat: 'fur', col: '#2f2652', h: 0.0145, facets: 44, bev: 0.01, cull: 0.06 });
    const FX = M.euler(V.add(ft, [0, 0.045, 0.05]), [F[3] || 0, s * 0.35, 0]); add(tm(U(0, [-1, 0, 1].map((k) => cone([k * 0.05, -0.012, 0.115 - k * k * 0.018], [k * 0.062, -0.034, 0.185 - k * k * 0.018], 0.024, 0.004))), FX), { mat: 'horn', col: '#cfc3b0', h: 0.0095, tris: 110, wear: 0.012, cull: 0.02 });
  }
  // мох и листок на загривке
  inB(U(0.012, ...[[0.12, 0.83, -0.16, 0.1], [-0.05, 0.84, -0.2, 0.09], [0.02, 0.75, -0.3, 0.11], [-0.17, 0.75, -0.2, 0.08]].map(([x, y, z, r], i) => at(fell(r, r * 0.55, r, 12, 0.02, i + 3), [x, y, z]))), { mat: 'moss', col: '#5d8a34', h: 0.016, facets: 44, bev: 0.01 });
  return p;
}
export const SHOROH = {
  a: { seed: 4, lean: [0.12, 0, 0], mouth: 0.085, ang: 0.42, arms: [[[0.5, 0.56, 0.12], [0.6, 0.74, 0.3], [0, 0.2, 1]], [[0.48, 0.4, 0.12], [0.5, 0.36, 0.36]]], legs: [[0.19, 0, 0.06], [0.19, 0, -0.08]] },
  b: { seed: 9, lean: [-0.18, 0, 0.06], lift: 0.1, mouth: 0.125, ang: 0.4, arms: [[[0.5, 0.68, 0.08], [0.58, 0.95, 0.22], [0, 0, 1]], [[0.5, 0.66, 0.08], [0.6, 0.92, 0.24], [0, 0, 1]]], legs: [[0.2, 0.05, 0.1, 0.5], [0.22, 0.0, -0.18, 0.7]] },
  c: { seed: 6, lean: [-0.34, 0.35, -0.42], lift: 0.02, mouth: 0.1, ang: -0.25, shut: true, arms: [[[0.5, 0.7, 0.05], [0.66, 0.86, 0.02], [0, 0, 1]], [[0.48, 0.5, 0.16], [0.6, 0.58, 0.3], [0, 0, 1]]], legs: [[0.22, 0.02, 0.12, -0.5], [0.2, 0.12, 0.08, -0.7]] },
};
export function brute() {
  const p = [], R = rng(11), add = (n, q) => p.push({ n, ...q });
  const HX = M.euler([0, 1.66, 0.5], [0.12, 0.0, 0.05]);
  const torso = U(0.12, at(fell(0.74, 0.6, 0.52, 24, 0.07, 3, 0.25, true), [0, 1.42, -0.1], [0.25, 0, 0]), at(fell(0.6, 0.5, 0.48, 22, 0.07, 5, 0.25, true), [0, 0.92, 0.02]), mirror(at(fell(0.32, 0.3, 0.32, 16, 0.05, 4), [0.66, 1.62, -0.02])), at(fell(0.4, 0.34, 0.34, 16, 0.06, 7), [0, 1.62, 0.22]));
  const belly = mirror(at(fell(0.26, 0.2, 0.1, 14, 0.04, 6), [0.2, 1.16, 0.44])), cr = [0, 0.97, surfZ(U(0.05, torso, belly), 0, 0.97, 1.2) - 0.02];
  add(sub(0.03, U(0.06, torso, belly, at(fell(0.235, 0.085, 0.12, 14, 0.03, 6, 0.2, true), V.add(cr, [0, -0.235, -0.02]))), at(ell(0.175, 0.24, 0.17), cr)), { name: 'тело', mat: 'fur', col: (x, y, z) => V.mix(hex('#3a3158'), hex('#5b5080'), ss(0.6, 1.9, y) * 0.7 + ss(0.2, 0.5, z) * 0.35), h: 0.03, facets: 240, bev: 0.022, cull: 0.07 });
  // голова
  let head = U(0.05, at(fell(0.33, 0.28, 0.3, 22, 0.05, 6, 0.2, true), [0, 0.04, 0]), mirror(cone([0.05, 0.1, 0.27], [0.28, 0.17, 0.14], 0.078, 0.07)), at(fell(0.13, 0.1, 0.11, 12, 0.03, 4, 0.2, true), [0, -0.01, 0.29]), mirror(at(fell(0.12, 0.1, 0.1, 12, 0.03, 9), [0.19, -0.05, 0.19])));
  head = sub(0.025, head, mirror(at(ell(0.092, 0.06, 0.07), [0.15, 0.05, 0.285], [0, 0.35, 0.3])), at(ell(0.3, 0.07, 0.2), [0, -0.19, 0.24]), mirror(at(ball(0.022), [0.05, -0.02, 0.39])));
  add(tm(head, HX), { X: HX, name: 'голова', mat: 'fur', col: '#574b7c', h: 0.0185, facets: 170, bev: 0.015, cull: 0.04 });
  const jaw = sub(0.02, U(0.04, at(fell(0.31, 0.13, 0.25, 20, 0.04, 8, 0.2, true), [0, -0.27, 0.12]), at(fell(0.16, 0.09, 0.1, 12, 0.03, 3, 0.2, true), [0, -0.29, 0.32])), at(ell(0.24, 0.07, 0.22), [0, -0.17, 0.16])); add(tm(jaw, HX), { X: HX, mat: 'fur', col: '#4a3f6c', h: 0.0185, facets: 90, bev: 0.014, cull: 0.04 });
  add(tm(at(ell(0.25, 0.1, 0.2), [0, -0.2, 0.08]), HX), { mat: 'plain', col: '#3a0c26', h: 0.025, tris: 70, cull: false });
  const th = []; for (const s of [-1, 1]) { th.push(tube([[0.17 * s, -0.24, 0.3], [0.215 * s, -0.12, 0.36], [0.2 * s, 0.03, 0.375]], [0.05, 0.043, 0.006], 1, 0.01)); for (const [x, L] of [[0.045, 0.07], [0.11, 0.075], [0.235, 0.06]]) th.push(cone([x * s, -0.215, 0.36 - x * x * 1.8], [x * s, -0.215 + L, 0.37 - x * x * 1.8], 0.028, 0.006)); for (const x of [0.06, 0.13, 0.19]) th.push(cone([x * s, -0.1, 0.33 - x * x * 1.4], [x * s, -0.185, 0.335 - x * x * 1.4], 0.027, 0.006)); }
  add(tm(U(0, th), HX), { X: HX, mat: 'horn', col: '#e6dbb8', h: 0.0125, tris: 620, wear: 0.016, cull: 0.015 });
  for (const s of [-1, 1]) add(tm(at(ell(0.078, 0.043, 0.035), [0.15 * s, 0.05, 0.236], [0, 0.35 * s, 0.32 * s]), HX), { mat: 'plain', col: (x, y, z) => { const q = M.inv(HX, x, y, z); return eyeC([0.15, 0.05], 0.075)(...q); }, h: 0.0135, tris: 90, layer: 'eye', noAO: true, cull: false });
  // рога-коряги
  const br = (pts, r0, r1) => { const q = bez(pts, 7); return tube(q, q.map((_, i) => mix(r0, r1, i / 7)), 1, 0.02); };
  const ant = U(0.03, br([[0.2, 1.88, 0.42], [0.42, 2.02, 0.36], [0.5, 2.3, 0.3], [0.78, 2.52, 0.34]], 0.085, 0.04), br([[0.76, 2.5, 0.34], [0.88, 2.62, 0.36], [0.86, 2.78, 0.3], [0.96, 2.95, 0.28]], 0.042, 0.007), br([[0.5, 2.26, 0.31], [0.42, 2.45, 0.34], [0.46, 2.62, 0.3], [0.38, 2.78, 0.3]], 0.05, 0.007), br([[0.63, 2.41, 0.32], [0.8, 2.4, 0.42], [0.92, 2.42, 0.48], [1.04, 2.52, 0.52]], 0.04, 0.006), br([[0.38, 2.04, 0.36], [0.5, 2.05, 0.48], [0.56, 2.1, 0.56], [0.58, 2.22, 0.64]], 0.045, 0.006), br([[0.84, 2.66, 0.33], [0.72, 2.76, 0.3], [0.7, 2.86, 0.28], [0.66, 2.94, 0.26]], 0.025, 0.005));
  add(disp(mirror(ant), (x, y, z) => 0.009 * tw(Math.atan2(Math.abs(x) - 0.5, z - 0.3) * 6 + y * 14), 0.012), { name: 'рога', mat: 'wood', col: '#8a6d50', h: 0.0165, tris: 1500, wear: 0.022, uvw: (x, y, z) => [Math.abs(x), y + Math.abs(x) * 0.5, z] });
  // руки: левая занесена, правая упёрта
  const arm = (s, el, wr, axis, z) => {
    const sh = [0.7 * s, 1.62, 0], fr = M.frame(V.add(wr, V.mul(V.norm(V.sub(wr, el)), 0.22)), axis, V.sub(wr, el), 2.9);
    add(U(0.06, limb(sh, el, 0.26, 0.2, 8, 0.05, { bulge: 0.03 }), limb(el, wr, 0.21, 0.2, 8, 0.05, { bulge: 0.05 }), at(fell(0.22, 0.2, 0.22, 14, 0.05, 3), el)), { name: 'руки', mat: 'fur', col: '#4a406e', h: 0.026, facets: 100, bev: 0.02, cull: 0.07 });
    add(tm(fist(0.028, s > 0, true), fr), { X: fr, name: 'кулаки', mat: 'fur', col: '#3f3462', h: 0.0205, facets: 230, bev: 0.012 });
    const d = V.norm(V.sub(wr, el)), pl = []; for (let i = 0; i < 8; i++) { const a = i * 0.7854 + 0.3, lk = 0.36 + 0.09 * R(), X = M.frame(V.mix(el, wr, 0.12), d), n = [Math.sin(a), 0, Math.cos(a)], L = V.len(V.sub(wr, el)); pl.push({ n: tm(at(poly([[1, 0, 0, 0.092], [-1, 0, 0, 0.092], [0, 1, 0, L * lk], [0.6, 1, 0, L * lk], [0, -1, 0, L * 0.4], [-0.6, -1, 0, L * 0.4], [0, 0.05, 1, 0.035], [0.2, 0, 1, 0.035], [0, 0, -1, 0.03]], 0.018, L * 0.55), [n[0] * 0.236, L * 0.4, n[2] * 0.236], [0, a, 0]), X), X: M.mul(X, M.euler([n[0] * 0.236, 0, n[2] * 0.236], [0, a, 0])) }); } for (const q of pl) add(q.n, { X: q.X, name: 'кора', mat: 'wood', col: '#6d5340', h: 0.018, tris: 90, wear: 0.024 });
    for (const k of [0.16, 0.66]) { const X = M.frame(V.mix(el, wr, k), d); add(tm(disp(torus(0.268, 0.024, 0.03, 0), (x, y, z) => 0.006 * tw(Math.atan2(x, z) * 14 + y * 60), 0.008), X), { X, name: 'верёвка', mat: 'leather', col: '#a88c5c', h: 0.0155, tris: 260, wear: 0.02 }); }
  };
  arm(1, [1.12, 1.78, 0.1], [1.05, 2.34, 0.32], [0.95, 0.1, -0.2]); arm(-1, [-1.06, 1.12, 0.22], [-0.98, 0.56, 0.6], [-0.2, 0.1, 1]);
  // ноги
  for (const s of [-1, 1]) { const ft = [0.4 * s, 0, s > 0 ? 0.2 : -0.14]; add(U(0.06, limb([0.34 * s, 0.82, 0], V.add(ft, [0, 0.16, -0.04]), 0.28, 0.2, 8, 0.05), at(cut(0.03, fell(0.25, 0.2, 0.32, 18, 0.05, 6), [[0, -1, 0, 0.12]]), V.add(ft, [0, 0.12, 0.1]), [0, s * 0.3, 0])), { name: 'ноги', mat: 'fur', col: '#3a3058', h: 0.026, facets: 84, bev: 0.02, cull: 0.08 }); const FX = M.euler(V.add(ft, [0, 0.12, 0.1]), [0, s * 0.3, 0]); add(tm(U(0, [-1, 0, 1].map((k) => at(fell(0.062, 0.055, 0.085, 12, 0.02, 3), [k * 0.13, -0.065, 0.28 - k * k * 0.04]))), FX), { mat: 'horn', col: '#b8a88c', h: 0.016, tris: 150, wear: 0.02, cull: 0.03 }); }
  // мох: накидка на спине и плечах, свисающие пряди, борода
  const bodyF = torso.f, mossN = node((x, y, z) => { const e = 1.52 + 0.3 * ss(0.1, 0.55, z) + 0.13 * noise3(x * 4, 3, z * 4) + 0.07 * noise3(x * 11, 7, z * 11) + 0.1 * ss(0.0, -0.6, z) * -1; return smax(bodyF(x, y, z) - 0.052 - 0.028 * noise3(x * 8, y * 8, z * 8), e - y, 0.05); }, torso.c, torso.r + 0.1); mossN.lip = 1.3;
  const st = []; for (let i = 0; i < 26; i++) { const a = R.r(0, TAU), x = Math.sin(a) * R.r(0.62, 0.84), z = -0.05 + Math.cos(a) * 0.42; if (z > 0.25 && Math.abs(x) < 0.45) continue; const y = 1.56 + R.r(-0.08, 0.1), L = R.r(0.22, 0.46); st.push(blade([[x, y, z], [x * 1.12, y - L * 0.5, z * 1.15 - 0.02], [x * 1.08 + R.r(-0.05, 0.05), y - L, z * 1.1]], R.r(0.05, 0.085), 0.032, [0, y, -0.05], 7, tuft)); }
  add(U(0.02, mossN, st), { name: 'мох', mat: 'moss', col: (x, y, z) => V.mix(hex('#3f6b2e'), hex('#87a83c'), ss(1.3, 2.05, y)), h: 0.026, facets: 330, bev: 0.018, cull: 0.05 });
  add(tm(U(0.015, at(fell(0.27, 0.1, 0.25, 16, 0.03, 4), [0, 0.27, -0.06]), [-0.24, -0.12, 0, 0.12, 0.24].map((x, i) => blade([[x, 0.27, 0.05], [x * 1.1, 0.27, 0.23], [x * 1.05, 0.17 - 0.03 * (i % 2), 0.29]], 0.065, 0.03, [0, 0, 0], 7, tuft))), HX), { X: HX, mat: 'moss', col: '#6f9636', h: 0.018, facets: 70, bev: 0.012 });
  add(tm(U(0.015, [-0.2, -0.12, -0.04, 0.05, 0.13, 0.21].map((x, i) => blade([[x, -0.33, 0.22 - x * x * 2], [x * 1.05, -0.45, 0.27 - x * x * 2], [x * 0.8, -0.5 - (i % 3) * 0.04, 0.22]], 0.06, 0.03, [0, -0.3, -0.2], 7, tuft))), HX), { X: HX, mat: 'moss', col: '#5d8a34', h: 0.016, facets: 72, bev: 0.01 });
  // камни на плечах, грибы, кристалл в груди
  for (const [x, y, z, r, s] of [[0.52, 1.95, -0.2, 0.17, 3], [-0.6, 1.93, -0.12, 0.2, 5], [-0.32, 2.0, -0.32, 0.15, 8], [0.12, 1.99, -0.4, 0.16, 2]]) { const X = M.euler([x, y, z], [0.4, s, 0.3]); add(tm(fell(r, r * 0.7, r * 0.9, 11, 0.022, s, 0.5), X), { X, name: 'камни', mat: 'stone', col: '#7d8296', h: 0.0185, tris: 130, wear: 0.03, cull: 0.04 }); }
  for (const [x, y, z, r] of [[0.82, 1.94, 0.02, 0.085], [0.74, 1.94, 0.16, 0.06], [-0.86, 1.86, 0.1, 0.075], [-0.4, 2.0, 0.02, 0.06]]) { add(cone([x, y - 0.05, z], [x * 1.03, y + r * 1.1, z], r * 0.32, r * 0.26), { mat: 'horn', col: '#d8d2c0', h: 0.012, tris: 40, wear: 0.012 }); add(at(cut(0.01, fell(r, r * 0.75, r, 12, 0.015, 4), [[0, -1, 0, 0.012]]), [x * 1.03, y + r * 1.15, z]), { mat: 'plain', col: '#43d9e6', h: 0.012, tris: 70, layer: 'eye', wear: 0.012, noAO: true }); }
  add(at(ell(0.17, 0.235, 0.05), V.add(cr, [0, 0, -0.15])), { mat: 'gem', col: '#3a1f8a', h: 0.02, tris: 90, layer: 'crystal', wear: 0.02, cull: false });
  // друза растёт со дна полости веером: основания спрятаны за нижней губой, грани прямые, концы острые
  for (const [x, y, z, dx, dz, L, r] of [[0.0, -0.17, -0.075, 0.03, 0.2, 0.36, 0.056], [0.062, -0.155, -0.07, 0.34, 0.24, 0.27, 0.044], [-0.064, -0.15, -0.07, -0.36, 0.22, 0.285, 0.046], [0.1, -0.13, -0.075, 0.72, 0.3, 0.17, 0.034], [-0.1, -0.125, -0.075, -0.75, 0.3, 0.18, 0.035], [0.03, -0.165, -0.02, 0.14, 0.42, 0.19, 0.036], [-0.034, -0.165, -0.022, -0.2, 0.45, 0.165, 0.033]]) { const P = [[0, -1, 0, 0.02]]; for (let i = 0; i < 6; i++) { const a = i * 1.0472 + x * 9, c = Math.cos(a), s = Math.sin(a), k = 0.42 + 0.16 * (i % 2); P.push([c, 0.03, s, r + 0.03 * L * 0.5], [c, k, s, k * L]); } add(tm(poly(P, 0.0015, L, [0, L / 2, 0]), M.frame(V.add(cr, [x, y - 0.03, z - 0.035]), [dx, 1, dz])), { mat: 'gem', col: '#9a6bff', h: 0.0085, tris: 90, layer: 'crystal', wear: 0.008, cull: false }); }
  return p;
}
