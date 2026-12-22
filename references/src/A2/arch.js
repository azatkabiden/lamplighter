import * as THREE from 'three';
// Постройки: маяк, аркада, сундук, мост, фонарный столб, забор. Камни режутся плоскостями и встают вплотную, шов образуют фаски.
import { V, TAU, Model, basisY, block, boxPlanes, catmull, chamfer, clamp, cmix, cmul, convex, disc, h2, hewn, lathe, loft, mix, mtx, ngon, noise, pick, prismPlanes, reseed, rnd, rr, ss, stone, tube } from './core.js';
import { C, flame, lantern } from './props.js';

const rockC = () => cmul(cmix(pick(C.rock), pick(['#9a8f9a', '#7b86a0', '#8b8f8a']), rnd() * 0.35), rr(0.92, 1.07));
const woodC = (k = rnd()) => cmul(cmix(C.wood[1], C.wood[2], k), rr(0.93, 1.06));
const woodF = (c) => (p, n, t) => (t === 'cap' ? cmix(c, C.woodEnd, 0.65) : c);
export const beam = (m, w, d, len, o = {}) => m.add(hewn(w, d, len, o), woodF(o.col || woodC()), { v: 0.06, ...o });
const chips = () => (rnd() < 0.22 ? 1 : rnd() < 0.08 ? 2 : 0);
// подушка мха на верхней грани
export const mossPad = (m, w, d, o = {}) => {
  const n = 9, P = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a), k = 1 / Math.max(Math.abs(c), Math.abs(s)) * 0.5 * rr(0.86, 1.06); P.push([c * w * Math.min(k, 0.62), s * d * Math.min(k, 0.62)]); }
  const c = cmix(pick(C.moss), '#8fb558', rnd() * 0.4); m.add(chamfer(prismPlanes(P, -0.05, o.h ?? rr(0.035, 0.06)), 0.03, { rough: 0.5 }), c, { v: 0.1, e: 1.1 });
  for (let i = 0; i < (o.drip ?? 3); i++) { const s = rnd() < 0.7 ? 1 : -1, x = (((i + 0.5) / (o.drip ?? 3)) - 0.5 + rr(-0.06, 0.06)) * w * 0.86, l = rr(0.05, 0.13), q = w / (o.drip ?? 3) * 0.55; m.add(tube([[x, 0.015, s * d * 0.44], [x, -0.012, s * (d * 0.5 + 0.02)], [x, -l * 0.6, s * (d * 0.5 + 0.014)], [x + rr(-0.01, 0.01), -l, s * (d * 0.5 + 0.004)]], (t, j) => [q, q * 0.95, q * 0.62, q * 0.12][j], 6, { h: 0.034 / q, up: [1, 0, 0] }), cmul(c, 0.92), { v: 0.08 }); }
};
// лист плюща: две половинки со сгибом
export const leaf = (m, p, nrm, dn, s, c) => { const M = basisY(p, V.mul(dn, -1), nrm), q = [[0, 0, 0], [0.5, 0.12, 0.1], [0.42, -0.34, 0.06], [0, -0.85, 0.16], [-0.42, -0.34, 0.06], [-0.5, 0.12, 0.1], [0, -0.3, 0.02]].map((a) => V.mul(a, s)); m.add({ v: q, f: [[0, 6, 1], [1, 6, 2], [2, 6, 3], [3, 6, 4], [4, 6, 5], [5, 6, 0]] }, c, { b: 'leaf', m: M, v: 0.1 }); };

// ---------- маяк ----------
const RW = (y) => mix(1.5, 1.04, clamp(y / 4));
export function tower(m, lit) {
  reseed(501);
  const ops = [{ a: 0, y0: -1, sp: 1.02, R: 0.55, door: 1 }, { a: -0.62, y0: 2.1, sp: 2.5, R: 0.29 }, { a: 0.5, y0: 2.95, sp: 3.3, R: 0.27 }];
  const brick = (y0, y1, a0, a1, r0, r1, top = 0) => {
    const am = (a0 + a1) / 2, h = (y0 + y1) / 2, slope = (r0 - r1) / (y1 - y0), out = V.norm([Math.sin(am), slope, Math.cos(am)]);
    const P = [[...out, V.dot(out, [Math.sin(am) * r0, y0, Math.cos(am) * r0]) + rr(-0.008, 0.012)], [-Math.sin(am), 0, -Math.cos(am), -(r1 - 0.34)], [0, 1, 0, y1, 'top'], [0, -1, 0, -y0], [Math.cos(a1), 0, -Math.sin(a1), 0], [-Math.cos(a0), 0, Math.sin(a0), 0]];
    if (top) { const n = V.norm([Math.sin(am) * 0.9, 1, Math.cos(am) * 0.9]); P.push([...n, V.dot(n, [Math.sin(am) * r1, y1, Math.cos(am) * r1]) - top]); }
    const x = Math.sin(am) * r0, z = Math.cos(am) * r0;
    for (const o of ops) {
      const ca = Math.cos(o.a), sa = Math.sin(o.a), u = x * ca - z * sa, w = x * sa + z * ca; if (w < 0.3) continue;
      const hw = (r0 * (a1 - a0)) / 2; if (Math.abs(u) - hw > o.R || y1 < o.y0) continue;
      if (h < o.y0) { P.push([0, 1, 0, o.y0]); continue; }
      const s = u < 0 ? -1 : 1;
      if (h <= o.sp) P.push([-s * ca, 0, s * sa, -o.R]); else { const l = Math.hypot(u, h - o.sp), nu = u / l, nv = (h - o.sp) / l; if (l - o.R > 0.4) continue; P.push([-nu * ca, -nv, nu * sa, -(o.R + nv * o.sp)]); }
    }
    m.add(chamfer(P, 0.02, { rough: 0.45, chips: chips(), chip: 0.045 }), rockC(), { v: 0.035 });
  };
  const course = (y0, y1, n, off, r0, r1, top) => { let a = off; const w = Array.from({ length: n }, () => rr(0.86, 1.14)), S = w.reduce((x, y) => x + y); for (const q of w) { const b = a + (q / S) * TAU; brick(y0, y1, a, b, r0, r1, top); a = b; } };
  course(-0.35, 0.24, 15, 0.1, 1.68, 1.66, 0); course(0.24, 0.46, 16, 0.3, 1.63, 1.6, 0.05);
  const nC = 11, y0 = 0.46, y1 = 3.84; for (let i = 0; i < nC; i++) { const a = mix(y0, y1, i / nC), b = mix(y0, y1, (i + 1) / nC); course(a, b, 17, ((i % 2) * 0.5 / 17) * TAU + 0.05 * (h2(i, 3) - 0.5), RW(a), RW(b)); }
  m.add(lathe([[1.5, -0.2], [1.5, 0.45], [RW(0.46) - 0.06, 0.47], [RW(3.8) - 0.06, 3.85]], 32), C.mortar);
  // портал двери: косяки, клинья арки, замковый камень
  const portal = (o, hw, z0, z1, n, key, splay, js) => m.at([0, 0, 0], [0, o.a, 0], () => {
    const c0 = rockC();
    for (const s of [-1, 1]) for (let i = 0; i < js; i++) { const b = o.door ? -0.3 : o.y0, a0 = i ? mix(b < 0 ? 0 : b, o.sp, i / js) : b, a1 = mix(b < 0 ? 0 : b, o.sp, (i + 1) / js), in1 = V.norm([-1, 0, splay]); const P = boxPlanes(o.R, a1 - a0, z1 - z0, [o.R / 2, (a0 + a1) / 2, (z0 + z1) / 2]); P[1] = [...in1, in1[0] * hw + in1[2] * (z1 - 0.12)]; if (i % 2 === 0) P[0][3] += 0; m.add(chamfer(P, 0.018, { rough: 0.3 }), cmul(cmix(c0, rockC(), 0.5), 1.08), { s: [s, 1, 1], v: 0.03 }); }
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI, b = ((i + 1) / n) * Math.PI, k = i === (n - 1) / 2, am = (a + b) / 2, R1 = o.R + (k ? key : 0), e = k ? 0.03 : 0; const P = [[Math.sin(a), -Math.cos(a), 0, -0 + 0], [-Math.sin(b), Math.cos(b), 0, 0], [Math.cos(am), Math.sin(am), 0, R1], [-Math.cos(am), -Math.sin(am), 0, -hw * Math.cos((b - a) / 2)], [0, 0, 1, z1 + e], [0, 0, -1, -z0]]; m.add(chamfer(P, 0.016, { rough: 0.3 }), cmul(cmix(c0, rockC(), 0.5), k ? 1.18 : 1.08), { p: [0, o.sp, 0], v: 0.03 }); }
  });
  portal(ops[0], 0.36, 1.12, 1.7, 7, 0.07, 0.25, 3);
  m.at([0, 0, 0], [0, 0, 0], () => { // полотно двери из досок, оковка, кольцо, ступени
    const n = 6, W = 0.42; for (let i = 0; i < n; i++) { const a = mix(-W, W, i / n), b = mix(-W, W, (i + 1) / n), P = [[1, 0, 0, b], [-1, 0, 0, -a], [0, -1, 0, 0], [0, 0, 1, 1.585 + (i % 2) * 0.006], [0, 0, -1, -1.52]]; for (let k = 1; k < 12; k++) { const t = (k / 12) * Math.PI; P.push([Math.cos(t), Math.sin(t), 0, 0.42 + Math.sin(t) * 1.02]); } m.add(chamfer(P, 0.012), woodC(0.2 + 0.5 * h2(i, 2)), { v: 0.04 }); }
    for (const y of [0.34, 0.98]) { m.add(chamfer([[0, 1, 0, y + 0.035], [0, -1, 0, -y + 0.035], [1, 0, 0, 0.3], [-1, 0, 0, 0.36], [0, 0, 1, 1.607], [0, 0, -1, -1.58], [0.7, 0.7, 0, 0.21 + y * 0.7], [0.7, -0.7, 0, 0.21 - y * 0.7]].map((q) => { const l = Math.hypot(q[0], q[1], q[2]); return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; }), 0.006), C.iron, { b: 'metal' }); for (const x of [-0.28, -0.1, 0.08, 0.2]) m.add(disc(6, 0.017, 0.014, 0.005), C.ironL, { b: 'metal', p: [x, y, 1.605], r: [Math.PI / 2, 0, 0] }); }
    m.add(disc(8, 0.045, 0.02, 0.007), C.gold, { b: 'metal', p: [0.22, 0.66, 1.587], r: [Math.PI / 2, 0, 0] }); m.add(tube(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU; return [0.22 + Math.cos(a) * 0.055, 0.61 + Math.sin(a) * 0.055, 1.625]; }), 0.011, 5, { ring: true }), C.gold, { b: 'metal' });
    for (const [r, h, d, k] of [[0.72, 0.02, 0.3, 5], [0.98, -0.1, 0.62, 7]]) for (let i = 0; i < k; i++) { const x0 = mix(-r, r, i / k), x1 = mix(-r, r, (i + 1) / k), P = [[1, 0, 0, x1], [-1, 0, 0, -x0], [0, 1, 0, h, 'top'], [0, -1, 0, 0.4], [0, 0, -1, -1.5]]; for (let q = 1; q < 8; q++) { const t = (q / 8) * Math.PI; P.push([Math.cos(t), 0, Math.sin(t), r * Math.abs(Math.cos(t)) * (1 - 0.18 * Math.sin(t)) + Math.sin(t) * (1.66 + d * 0.9)]); } P.push([0, 0, 1, 1.68 + d]); m.add(chamfer(P, 0.022, { rough: 0.4 }), rockC(), { v: 0.03 }); }
  });
  // окна: камни, откос, стекло со свинцовым переплётом, подоконник
  for (const o of ops.slice(1)) { const r = RW(o.y0), hw = o.R - 0.115; portal(o, hw, r - 0.3, r + 0.055, 5, 0.04, 0.55, 2); m.at([0, 0, 0], [0, o.a, 0], () => {
    m.add(chamfer([[1, 0, 0, o.R + 0.05], [-1, 0, 0, o.R + 0.05], [0, -1, 0, -o.y0 + 0.09], ...(() => { const n = V.norm([0, 1, 0.3]); return [[...n, n[1] * (o.y0 + 0.005) + n[2] * (r - 0.05)]]; })(), [0, 0, 1, r + 0.12], [0, 0, -1, -r + 0.3]], 0.018), cmul(rockC(), 1.1));
    const P = [[1, 0, 0, hw + 0.03], [-1, 0, 0, hw + 0.03], [0, -1, 0, -o.y0], [0, 0, 1, r - 0.05], [0, 0, -1, -r + 0.09]]; for (let k = 1; k < 10; k++) { const t = (k / 10) * Math.PI; P.push([Math.cos(t), Math.sin(t), 0, hw + 0.03 + Math.sin(t) * o.sp]); }
    m.add(convex(P), (p) => (lit ? cmix('#ffb950', '#ff8a2e', clamp(Math.abs(p[1] - o.sp + 0.1) * 2)) : '#33406e'), lit ? { glow: 2.6 } : { b: 'metal' });
    const H = o.sp + hw - o.y0; m.add(block(0.02, H, 0.024, 0.004), C.iron, { p: [0, o.y0 + H / 2, r - 0.045], b: 'metal' }); for (const y of [0.17, 0.36]) m.add(block(hw * 2 + 0.04, 0.02, 0.022, 0.004), C.iron, { p: [0, o.y0 + y, r - 0.045], b: 'metal' });
  }); }
  // карниз: консоли и плита
  for (let i = 0; i < 20; i++) m.at([0, 0, 0], [0, (i / 20) * TAU, 0], () => m.add(chamfer([[1, 0, 0, 0.075], [-1, 0, 0, 0.075], [0, 1, 0, 3.98], [0, -1, 0, -3.72], [0, 0, 1, 1.2], [0, 0, -1, -0.8], ...(() => { const n = V.norm([0, -1, 1]); return [[...n, V.dot(n, [0, 3.78, 1.09])]]; })()], 0.014, { rough: 0.3 }), rockC(), { v: 0.03 }));
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, b = ((i + 1) / 16) * TAU, k = (a + b) / 2; m.add(chamfer([[Math.sin(k), 0, Math.cos(k), 1.26], [-Math.sin(k), 0, -Math.cos(k), -0.6], [0, 1, 0, 4.08, 'top'], [0, -1, 0, -3.98], [Math.cos(b), 0, -Math.sin(b), 0], [-Math.cos(a), 0, Math.sin(a), 0]], 0.018, { rough: 0.4 }), cmul(rockC(), 1.05)); }
  // галерея: кронштейны, балки, настил, перила
  const nb = 10, gy = 4.2;
  for (let i = 0; i < nb; i++) m.at([0, 0, 0], [0, ((i + 0.5) / nb) * TAU, 0], () => {
    m.add(hewn(0.11, 0.12, 0.92, { n: 2 }), woodF(woodC(0.2)), { p: [0, gy - 0.06, 1.1], r: [Math.PI / 2, 0, 0], v: 0.05 });
    const a = [0, 3.36, RW(3.36) + 0.03], b = [0, gy - 0.12, 1.44], d = V.sub(b, a); const P = [...boxPlanes(0.09, 9, 0.085).filter((q) => !q[1])], M = basisY(V.lerp(a, b, 0.5), d, [1, 0, 0]);
    m.add(hewn(0.085, 0.085, V.len(d), { n: 2 }), woodF(woodC(0.1)), { m: M, v: 0.05 }); m.add(block(0.13, 0.3, 0.07, 0.014), woodC(0.15), { p: [0, 3.32, RW(3.32) + 0.03], r: [-0.11, 0, 0] });
  });
  const nd = 40; for (let i = 0; i < nd; i++) { const a = (i / nd) * TAU, b = ((i + 1) / nd) * TAU, k = (a + b) / 2, e = rr(-0.015, 0.02); m.add(chamfer([[Math.sin(k), 0, Math.cos(k), 1.56 + e], [-Math.sin(k), 0, -Math.cos(k), -0.6], [0, 1, 0, gy + 0.055 + rr(-0.004, 0.006), 'top'], [0, -1, 0, -gy], [Math.cos(b), 0, -Math.sin(b), -0.003], [-Math.cos(a), 0, Math.sin(a), -0.003]], 0.009), woodC(), { v: 0.04 }); }
  const rp = 1.45, D = gy + 0.055; for (let i = 0; i < nb; i++) {
    const a = ((i + 0.5) / nb) * TAU, b = ((i + 1.5) / nb) * TAU, p = [Math.sin(a) * rp, 0, Math.cos(a) * rp], q = [Math.sin(b) * rp, 0, Math.cos(b) * rp], k = (a + b) / 2, L = V.len(V.sub(q, p)), mid = V.lerp(p, q, 0.5);
    m.at([p[0], D, p[2]], [0, a, 0], () => { m.add(hewn(0.085, 0.085, 0.62, { n: 2, rough: 0.01 }), woodC(0.3), { p: [0, 0.31, 0] }); m.add(block(0.115, 0.03, 0.115, 0.008), woodC(0.6), { p: [0, 0.63, 0] }); m.add(convex([[0, -1, 0, 0], ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => [...V.norm([x, 1, z]), 0.0354])]), C.gold, { p: [0, 0.645, 0], b: 'metal' }); });
    m.at([mid[0], D, mid[2]], [0, k + Math.PI / 2, 0], () => { const l = L - 0.085; m.add(hewn(0.075, 0.06, l, { n: 2, rough: 0.02 }), woodF(woodC(0.8)), { p: [0, 0.53, 0], r: [Math.PI / 2, 0, 0] }); m.add(hewn(0.05, 0.045, l, { n: 2, rough: 0.02 }), woodF(woodC(0.5)), { p: [0, 0.13, 0], r: [Math.PI / 2, 0, 0] }); for (const t of [-0.25, 0, 0.25]) m.add(lathe([[0.018, 0.155], [0.018, 0.2], [0.03, 0.29], [0.018, 0.38], [0.016, 0.44], [0.022, 0.5]], 6), woodC(0.4), { p: [0, 0, t * l] }); });
  }
  // фонарная комната
  const n8 = 8, W0 = 4.46;
  for (let i = 0; i < n8; i++) { const a = (i / n8) * TAU, b = ((i + 1) / n8) * TAU, k = (a + b) / 2; for (const [q0, q1, r, o] of [[D, D + 0.12, 0.74, 0], [D + 0.12, W0, 0.7, 1]]) m.add(chamfer([[Math.sin(k), 0, Math.cos(k), r], [-Math.sin(k), 0, -Math.cos(k), -0.3], [0, 1, 0, q1, 'top'], [0, -1, 0, -q0], [Math.cos(b), 0, -Math.sin(b), 0], [-Math.cos(a), 0, Math.sin(a), 0]], 0.014, { rough: 0.3 }), rockC()); }
  const a8 = Math.PI / 8, ap = Math.cos(a8), ringM = (y, h, r, c, e = 0.02) => m.add(lathe([[0.4, y], [r / ap - e, y], [r / ap, y + e * 0.8], [r / ap, y + h - e * 0.8], [r / ap - e, y + h], [0.4, y + h]], 8, { a0: 0 }), c, { b: 'metal' });
  ringM(W0, 0.05, 0.69, C.gold); ringM(5.36, 0.09, 0.68, C.iron); ringM(5.33, 0.03, 0.66, C.gold, 0.01);
  for (let i = 0; i < n8; i++) {
    const a = (i / n8) * TAU, r = 0.63 / ap; m.add(block(0.06, 0.84, 0.06, 0.014), C.iron, { p: [Math.sin(a) * r, 4.92, Math.cos(a) * r], r: [0, a, 0], b: 'metal' });
    const k = a + a8, w = 2 * 0.63 * Math.tan(a8) - 0.05; m.at([0, 0, 0], [0, k, 0], () => { m.add(block(w, 0.82, 0.01, 0.001), lit ? '#ffc678' : '#8fa4da', { p: [0, 4.92, 0.63], b: lit ? 'glassOn' : 'glass', v: 0 }); m.add(block(w, 0.026, 0.034, 0.006), C.iron, { p: [0, 5.1, 0.63], b: 'metal' }); m.add(block(0.022, 0.24, 0.03, 0.005), C.iron, { p: [0, 5.22, 0.63], b: 'metal' }); });
  }
  // чаша и огонь или погасший кристалл
  m.add(lathe([[0.26, W0], [0.24, W0 + 0.05], [0.09, W0 + 0.09], [0.07, W0 + 0.17], [0.2, W0 + 0.23], [0.3, W0 + 0.31], [0.3, W0 + 0.34], [0.24, W0 + 0.33], [0.001, W0 + 0.27]], 10), C.gold, { b: 'metal' });
  if (lit) { flame(m, [0, 4.72, 0], 0.62, 11); for (let i = 0; i < 5; i++) { const a = i * 1.256 + 0.4; flame(m, [Math.sin(a) * 0.15, 4.73, Math.cos(a) * 0.15], 0.3, 7); } }
  else for (const [p, d, r, l] of [[[0, 4.72, 0], [0.05, 1, 0], 0.12, 0.56], [[0.1, 4.72, 0.05], [0.4, 1, 0.2], 0.075, 0.34], [[-0.1, 4.72, 0.04], [-0.45, 1, 0.1], 0.07, 0.3], [[0, 4.72, -0.1], [0, 1, -0.4], 0.07, 0.32]]) m.add(convex([...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU; return [Math.cos(a), 0, Math.sin(a), r]; }), [0, -1, 0, 0], ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU, n = V.norm([Math.cos(a), 0.6, Math.sin(a)]); return [...n, n[1] * l]; })]), '#4b5f9e', { b: 'metal', m: basisY(p, d), v: 0.2 });
  // крыша: дранка рядами внахлёст
  const yB = 5.45, yT = 6.5, rf = (t) => mix(1.1, 0.07, t ** 0.86); // t вдоль ската
  m.add(lathe([[0.55, yB - 0.01], [1.03, yB - 0.05], [1.05, yB - 0.02], ...[0.12, 0.3, 0.5, 0.7, 0.9, 1].map((t) => [Math.max(0.02, rf(t) - 0.05), mix(yB, yT, t)])], 20), '#4b2a2c');
  const rows = 9; for (let i = 0; i < rows; i++) {
    const t = i / rows, y = mix(yB - 0.05, yT - 0.05, t), t2 = Math.min(1, t + 0.02 + 1 / rows), r = rf(t) + 0.02, r2 = rf(t2) + 0.005, y2 = mix(yB - 0.05, yT - 0.05, t2), n = Math.max(7, Math.round((TAU * r) / 0.235)), L = Math.hypot(r - r2, y2 - y) * 1.42;
    for (let k = 0; k < n; k++) { const a = ((k + (i % 2) * 0.5) / n) * TAU + rr(-0.015, 0.015), w = (TAU * r / n) * 0.5, sl = [Math.sin(a) * (r2 - r), y2 - y, Math.cos(a) * (r2 - r)], out = [Math.sin(a), 0, Math.cos(a)], M = basisY([Math.sin(a) * r, y + rr(-0.012, 0.012), Math.cos(a) * r], V.add(sl, V.mul(out, -0.05 * V.len(sl) / 0.13)), out);
      const tn = (w * (1 - r2 / r)) / (L / 1.42), u = V.norm([1, tn, 0]), c = cmix(cmix('#b04a38', '#d0684a', rnd()), '#8c3a3a', rnd() * 0.5);
      m.add(chamfer([[...u, u[0] * (w - 0.002)], [-u[0], u[1], 0, u[0] * (w - 0.002)], [0, 1, 0, L], [0, -1, 0, 0.0], [0, 0, 1, 0.034], [0, 0, -1, 0], ...[1, -1].map((s) => { const q = V.norm([s, -1.1, 0]); return [...q, q[0] * s * w * 0.55]; })], 0.008), cmul(c, 0.86 + 0.24 * t), { m: M, v: 0.05 }); }
  }
  m.add(lathe([[0.12, 6.4], [0.14, 6.44], [0.1, 6.5], [0.05, 6.54], [0.05, 6.58], [0.095, 6.64], [0.095, 6.7], [0.04, 6.77], [0.022, 6.82], [0.016, 7.02], [0.001, 7.08]], 9), C.gold, { b: 'metal' });
  m.at([0, 6.92, 0], [0, 0.5, 0], () => { m.add(block(0.44, 0.018, 0.018, 0.003), C.gold, { b: 'metal' }); m.add(convex([[0, 0, 1, 0.008], [0, 0, -1, 0.008], [-1, 0, 0, -0.2], [...V.norm([0.6, 1, 0]), 0.17], [...V.norm([0.6, -1, 0]), 0.17]].map((q) => q)), C.gold, { b: 'metal' }); m.add(convex([[0, 0, 1, 0.007], [0, 0, -1, 0.007], [-1, 0, 0, 0.3], [1, 0, 0, -0.14], [...V.norm([0.35, 1, 0]), 0.0], [...V.norm([0.35, -1, 0]), 0.0]]), C.gold, { b: 'metal' }); });
}

// ---------- руины: аркада с целой аркой и обломанной второй ----------
export function ruins(m, gy = () => 0) {
  reseed(902);
  const SP = 2.12, r0 = 0.95, r1 = 1.36, dz = 0.74, pw = 0.74, cx = [-1.32, 1.32, 3.96], n = 11, col = () => cmix(rockC(), '#8f8799', 0.3);
  const st = (P, o = {}) => { const g = chamfer(P, 0.022, { rough: 0.45, chips: o.chips ?? chips(), chip: o.chip ?? 0.05 }); m.add(g, o.c || col(), { v: 0.03 }); return g; };
  const base = (x, h) => { // ступень и валик
    for (const s of [-1, 1]) st(boxPlanes(0.52, 0.75, 1.04, [x + s * 0.26, -0.225, 0]), { c: cmul(col(), 0.95) });
    const e = V.norm([0.8, 1, 0]), f = V.norm([0, 1, 0.8]); st([...boxPlanes(0.9, 0.14, 0.92, [x, 0.22, 0]), [e[0], e[1], 0, e[0] * (x + 0.45) + e[1] * 0.21], [-e[0], e[1], 0, -e[0] * (x - 0.45) + e[1] * 0.21], [0, f[1], f[2], f[1] * 0.21 + f[2] * 0.46], [0, f[1], -f[2], f[1] * 0.21 + f[2] * 0.46]], { chips: 0 });
  };
  const pier = (x, courses, broken) => { const H = (SP - 0.27 - 0.29) / 5; for (let i = 0; i < courses; i++) { const y = 0.29 + (i + 0.5) * H; if (i % 2) { const c = x + rr(-0.09, 0.09); st(boxPlanes(c - (x - pw / 2), H, dz, [(c + x - pw / 2) / 2, y, 0])); st(boxPlanes(x + pw / 2 - c, H, dz, [(c + x + pw / 2) / 2, y, 0]), broken && i === courses - 1 ? { chips: 5, chip: 0.16 } : {}); } else for (const s of [-1, 1]) st(boxPlanes(pw, H, dz / 2, [x, y, (s * dz) / 4])); } };
  const capital = (x) => { const y = SP - 0.27, e = V.norm([0.9, -1, 0]), f = V.norm([0, -1, 0.9]); const u = [[e[0], e[1], 0, e[0] * (x + pw / 2 + 0.005) + e[1] * y], [-e[0], e[1], 0, -e[0] * (x - pw / 2 - 0.005) + e[1] * y], [0, f[1], f[2], f[1] * y + f[2] * (dz / 2 + 0.005)], [0, f[1], -f[2], f[1] * y + f[2] * (dz / 2 + 0.005)]]; st([...boxPlanes(pw + 0.2, 0.13, dz + 0.2, [x, y + 0.065, 0]), ...u], { chips: 0, c: cmul(col(), 1.06) }); st(boxPlanes(pw + 0.25, 0.14, dz + 0.25, [x, SP - 0.07, 0]), { chips: 1, chip: 0.04, c: cmul(col(), 1.12) });
    for (const s of [-1, 1]) m.add(convex([[...V.norm([1, 1, 0.9]), 0.04], [...V.norm([-1, 1, 0.9]), 0.04], [...V.norm([1, -1, 0.9]), 0.04], [...V.norm([-1, -1, 0.9]), 0.04], [0, 0, -1, 0]]), cmul(C.rock[2], 1.12), { p: [x, SP - 0.07, s * (dz / 2 + 0.125)], r: [0, s < 0 ? Math.PI : 0, 0], v: 0.03 }); };
  const vous = (X, i, o = {}) => { const a = (i / n) * Math.PI, b = ((i + 1) / n) * Math.PI, k = i === 5, am = (a + b) / 2, d = k ? 0.05 : 0, R = r1 + (k ? 0.13 : 0); const P = [[Math.sin(a), -Math.cos(a), 0, Math.sin(a) * X - Math.cos(a) * SP], [-Math.sin(b), Math.cos(b), 0, -Math.sin(b) * X + Math.cos(b) * SP], [Math.cos(am), Math.sin(am), 0, R + Math.cos(am) * X + Math.sin(am) * SP], [-Math.cos(am), -Math.sin(am), 0, -r0 * Math.cos((b - a) / 2) - Math.cos(am) * X - Math.sin(am) * SP], [0, 0, 1, dz / 2 - 0.01 + d], [0, 0, -1, dz / 2 - 0.01 + d]]; return st(P, { chips: k ? 0 : undefined, c: k ? cmul(col(), 1.2) : cmul(col(), i % 2 ? 1.08 : 0.98), ...o }); };
  base(cx[0]); base(cx[1]); base(cx[2]); pier(cx[0], 5); pier(cx[1], 5); pier(cx[2], 2, true); capital(cx[0]); capital(cx[1]);
  for (let i = 0; i < n; i++) vous(0, i);
  // знак фонарщиков на замковом камне
  for (const s of [-1, 1]) m.at([0, SP + 1.16, s * (dz / 2 + 0.04)], [0, s < 0 ? Math.PI : 0, 0], () => { for (let i = 0; i < 4; i++) m.add(chamfer([[1, 0, 0, 0.085], [-1, 0, 0, -0.06], [0, 0, 1, 0.022], [0, 0, -1, 0], [-0.7071, 0.7071, 0, 0], [-0.7071, -0.7071, 0, 0]], 0.005), C.gold, { r: [0, 0, i * TAU / 4 + TAU / 8], b: 'metal' }); });
  // вторая арка: устояли три нижних клина, последний обломан
  const x2 = 2.64; vous(x2, 10); vous(x2, 9); vous(x2, 8, { chips: 6, chip: 0.17 });
  // кладка над арками: ряды с перевязкой, подрезаны по кривой, край ступенями
  const H = 0.29, prof = (x) => (x < -1.35 ? 6 : x < -0.95 ? 5 : x < -0.35 ? 4.6 : x < 0.55 ? 4.6 : x < 0.95 ? 3 : x < 1.75 ? 4 : 0);
  for (let r = 0; r < 7; r++) for (let k = 0; k < 9; k++) {
    const w = 0.47, x = -1.69 + (k + 0.5 + (r % 2 ? 0 : -0.5)) * w, xa = Math.max(-1.69, x - w / 2), xb = x + w / 2; if (xb - xa < 0.1) continue; const xc = (xa + xb) / 2, y = SP + (r + 0.5) * H; if (r + 0.5 > prof(xc)) continue;
    if (xb > 1.95) continue; const P = boxPlanes(xb - xa, H, dz - 0.08, [xc, y, 0]); let skip = false;
    for (const X of [0, x2]) { const dx = xc - X, dy = y - SP, l = Math.hypot(dx, dy); if (l < r1 - 0.02) { const far = [xa, xb].map((q) => Math.hypot(q - X, y + H / 2 - SP)); if (Math.max(...far) < r1 + 0.05) { skip = true; break; } } const nu = dx / l, nv = dy / l; if (l < r1 + 0.42) { const R = r1 + 0.012; P.push([-nu, -nv, 0, -(R + nu * X + nv * SP)]); } }
    if (skip) continue; if (r + 1.5 > prof(xc)) { st(P, { chips: 3, chip: 0.09 }); } else st(P);
  }
  // мох и плющ
  const top = (x, y, z, w, d) => m.at([x, y, z], [0, rr(-0.1, 0.1), 0], () => mossPad(m, w, d, { drip: 5 }));
  top(-1.5, SP + 6 * H, 0.02, 0.4, 0.66); top(-1.12, SP + 5 * H, 0.0, 0.3, 0.66); top(1.35, SP + 4 * H - 0.0, 0, 0.42, 0.64); top(-0.6, SP + 5 * H, 0.05, 0.46, 0.62); top(3.86, 0.29 + 2 * 0.312, 0.05, 0.5, 0.66);
  const ivy = (path, z, s, len) => { const pts = Array.from({ length: 14 }, (_, i) => { const p = catmull(path, i / 13); return [p[0] + 0.03 * Math.sin(i * 1.7), p[1], z * s]; }); m.add(tube(pts, (t) => 0.02 * (1 - t) + 0.006, 4), '#5a4534'); for (let i = 0; i < len; i++) { const t = rnd() ** 0.8, p = catmull(path, t), sp = 0.16 * (1 - t * 0.4), q = [p[0] + rr(-sp, sp), p[1] + rr(-0.06, 0.06), (z + rr(0.004, 0.05)) * s]; leaf(m, q, [rr(-0.4, 0.4), 0.35, s], V.norm([rr(-0.5, 0.5), -1, 0]), rr(0.075, 0.125), cmix('#3f7440', '#86b04e', rnd())); } };
  ivy([[-1.62, 0.1], [-1.5, 0.7], [-1.58, 1.3], [-1.4, 1.75]], dz / 2 + 0.012, 1, 85); ivy([[-1.55, SP + 0.1], [-1.42, SP + 0.7], [-1.5, SP + 1.2], [-1.35, SP + 1.7]], dz / 2 - 0.03, 1, 70); ivy([[1.58, 0.3], [1.45, 0.9], [1.6, 1.5]], dz / 2 + 0.012, 1, 45);
  // выпавшие камни под обломанным краем
  const fall = (x, z, r, P, o) => { const g = chamfer(P, 0.022, { rough: 0.45, chips: 1, chip: 0.06 }); let lo = 1e9; const M = mtx([0, 0, 0], r); const e = M.elements; for (const v of g.v) lo = Math.min(lo, e[1] * v[0] + e[5] * v[1] + e[9] * v[2]); m.add(g, o || col(), { p: [x, gy(x, z) - lo - 0.05, z], r, v: 0.03 }); };
  const wedge = (R = r1) => { const h = Math.PI / n / 2; return [[Math.cos(h), -Math.sin(h), 0, 1.155 * -Math.sin(h) * -1 * 0 + Math.cos(h) * 0 + 1.155 * Math.sin(h)], [-Math.cos(h), -Math.sin(h), 0, 1.155 * Math.sin(h)], [0, 1, 0, R - 1.155], [0, -1, 0, 1.155 - r0], [0, 0, 1, dz / 2], [0, 0, -1, dz / 2]].map((q) => [-q[0], q[1], q[2], q[3]]); };
  const Rq = (yaw, pitch, roll) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'));
  fall(2.42, 1.0, Rq(0.55, 0.05, 1.5), wedge(r1 + 0.13), cmul(col(), 1.2)); fall(3.2, 0.0, Rq(-0.3, 0.07, 0.05), wedge()); fall(2.42, -0.5, Rq(1.25, -0.05, 0.1), wedge()); fall(3.1, 1.2, Rq(1.0, 0.04, -1.42), wedge()); fall(3.95, 1.55, Rq(0.2, -0.06, 3.1), wedge()); fall(1.72, 1.75, Rq(0.9, 0.05, 0.06), boxPlanes(0.46, 0.29, 0.42)); fall(4.62, 0.95, Rq(0.4, 0.1, 0.12), boxPlanes(0.42, 0.29, 0.38)); fall(0.55, 1.45, Rq(0.55, 0.05, 0.04), boxPlanes(0.5, 0.3, 0.44));
  for (let i = 0; i < 26; i++) { const x = rr(1.7, 4.1), z = rr(-0.9, 1.9), s = rr(0.05, 0.13); m.add(convex(stone(s, s * 0.8, s, 10)), col(), { p: [x, gy(x, z) + s * 0.3, z], r: [0, rr(0, 3), 0], v: 0.05 }); }
}

// ---------- сундук ----------
export function coin(m, p, r, s = 1, g) { m.add(lathe([[0.001, -0.006], [0.043, -0.006], [0.046, 0], [0.043, 0.006], [0.036, 0.006], [0.034, 0.003], [0.001, 0.003]].map(([a, b]) => [a * s, b * s * 1.2]), 9), (q, n) => cmix('#d98a1e', '#ffd873', clamp(0.4 + n[1] * 0.5 + n[0] * 0.25)), g ? { p, r, b: 'lum' } : { p, r, b: 'metal' }); }
export function chest(m, gy = () => 0) {
  reseed(333); const w = 0.98, d = 0.64, h = 0.46, t = 0.05, y0 = 0.07, ir = '#6a5a4a';
  const plank = (len, hh, th, p, r) => { m.add(chamfer(boxPlanes(len, hh, th), 0.012, { rough: 0.4 }), woodC(), { p, r, v: 0.05 }); };
  for (let i = 0; i < 3; i++) { const y = y0 + (i + 0.5) * h / 3; for (const s of [-1, 1]) { plank(w - 0.02, h / 3, t, [0, y, s * (d / 2 - t / 2)]); plank(d - 2 * t, h / 3, t, [s * (w / 2 - t / 2 - 0.01), y, 0], [0, Math.PI / 2, 0]); } }
  m.add(block(w - 0.1, 0.04, d - 0.1, 0.004), C.wood[1], { p: [0, y0 + 0.02, 0] });
  for (const s of [-1, 1]) { m.add(block(w - 0.06, h - 0.02, 0.02, 0.002), '#4a3024', { p: [0, y0 + h / 2 - 0.015, s * (d / 2 - t - 0.004)] }); m.add(block(d - 0.06, h - 0.02, 0.02, 0.002), '#4a3024', { p: [s * (w / 2 - t - 0.014), y0 + h / 2 - 0.015, 0], r: [0, Math.PI / 2, 0] }); }
  // плинтус, углы, полосы, заклёпки
  const g = C.gold; for (const s of [-1, 1]) { m.add(block(w + 0.05, 0.075, 0.035, 0.01), C.wood[1], { p: [0, 0.0375, s * (d / 2 + 0.007)] }); m.add(block(d - 0.02, 0.075, 0.035, 0.01), C.wood[1], { p: [s * (w / 2 + 0.0), 0.0375, 0], r: [0, Math.PI / 2, 0] }); }
  const strap = (x) => { for (const s of [-1, 1]) { m.add(block(0.085, h + 0.01, 0.018, 0.005), g, { p: [x, y0 + h / 2 + 0.003, s * (d / 2 + 0.008)], b: 'metal' }); for (const y of [0.1, 0.37]) m.add(disc(6, 0.018, 0.013, 0.005), '#f5d58a', { p: [x, y0 + y, s * (d / 2 + 0.015)], r: [s * Math.PI / 2, 0, 0], b: 'metal' }); } }; strap(-0.3); strap(0.3);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { m.add(block(0.09, h + 0.02, 0.022, 0.005), g, { p: [sx * (w / 2 - 0.045), y0 + h / 2 + 0.004, sz * (d / 2 + 0.009)], b: 'metal' }); m.add(block(0.022, h + 0.02, 0.1, 0.005), g, { p: [sx * (w / 2 + 0.001), y0 + h / 2 + 0.004, sz * (d / 2 - 0.03)], b: 'metal' }); }
  m.add(block(0.17, 0.19, 0.02, 0.012), g, { p: [0, y0 + h - 0.09, d / 2 + 0.012], b: 'metal' }); m.add(disc(8, 0.026, 0.012, 0.004), '#2c222c', { p: [0, y0 + h - 0.08, d / 2 + 0.018], r: [Math.PI / 2, 0, 0] }); m.add(convex([[1, 0.18, 0, 0.012], [-1, 0.18, 0, 0.012], [0, -1, 0, 0.055], [0, 1, 0, 0], [0, 0, 1, 0.011], [0, 0, -1, 0]]), '#2c222c', { p: [0, y0 + h - 0.09, d / 2 + 0.02] });
  for (const s of [-1, 1]) { m.add(tube(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [s * (w / 2 + 0.03 + 0.03 * Math.sin(a)), y0 + 0.3 - Math.sin(a) * 0.1, Math.cos(a) * 0.1]; }), 0.014, 6), C.iron, { b: 'metal' }); for (const z of [-0.1, 0.1]) m.add(block(0.03, 0.05, 0.04, 0.008), C.iron, { p: [s * (w / 2 + 0.018), y0 + 0.3, z], b: 'metal' }); }
  // крышка: клёпки по дуге, торцы, обручи; откинута назад
  m.at([0, y0 + h + 0.004, -d / 2], [-1.32, 0, 0], () => m.at([0, 0, d / 2], () => {
    const R = d / 2 + 0.004, k = 7, sq = 0.82, arc = (r0, r1, x0, x1, c, o = {}) => { for (let i = 0; i < k; i++) { const a = (i / k) * Math.PI, b = ((i + 1) / k) * Math.PI, am = (a + b) / 2; m.add(chamfer([[0, Math.sin(a) * 0 - Math.cos(b) * -1, -Math.sin(b), 0].map((q, j) => (j === 1 ? Math.cos(b) : j === 2 ? -Math.sin(b) : q)), [0, -Math.cos(a), Math.sin(a), 0], [0, Math.sin(am), Math.cos(am), r1], [0, -Math.sin(am), -Math.cos(am), -r0 * Math.cos((b - a) / 2)], [1, 0, 0, x1], [-1, 0, 0, -x0]], o.ch ?? 0.01, { rough: o.b ? 0 : 0.4 }), typeof c === 'function' ? c() : c, { v: 0.05, s: [1, sq, 1], ...o }); } };
    arc(R - 0.05, R, -w / 2 + 0.01, w / 2 - 0.01, woodC);
    for (const s of [-1, 1]) { const P = [[1, 0, 0, w / 2 - 0.03], [-1, 0, 0, -w / 2 + 0.07], [0, -1, 0, 0]]; for (let i = 0; i < k; i++) { const a = ((i + 0.5) / k) * Math.PI; P.push([0, Math.sin(a), Math.cos(a), (R - 0.048) * Math.cos(Math.PI / k / 2)]); } m.add(convex(P), C.wood[1], { s: [s, sq, 1], v: 0.03 }); }
    for (const x of [-0.3, 0.3]) arc(R - 0.004, R + 0.018, x - 0.043, x + 0.043, g, { b: 'metal', ch: 0.005 }); for (const s of [-1, 1]) arc(R - 0.004, R + 0.02, s * (w / 2 - 0.045) - 0.045, s * (w / 2 - 0.045) + 0.045, g, { b: 'metal', ch: 0.005 });
    m.add(block(0.09, 0.12, 0.022, 0.008), g, { p: [0, -0.02, R + 0.012], b: 'metal' });
  }));
  for (const x of [-0.3, 0.3]) m.add(tube([[x - 0.055, y0 + h, -d / 2 - 0.018], [x + 0.055, y0 + h, -d / 2 - 0.018]], 0.017, 7), C.iron, { b: 'metal' });
  // золото: горка и монеты
  const top = (x, z) => y0 + h - 0.075 + 0.15 * Math.max(0, 1 - (x / 0.42) ** 2) * Math.max(0, 1 - (z / 0.27) ** 2) + 0.02 * (noise(x * 14, z * 14) - 0.5);
  { const nx = 12, nz = 8, v = [], f = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = mix(-w / 2 + 0.055, w / 2 - 0.055, i / nx), z = mix(-d / 2 + 0.05, d / 2 - 0.05, j / nz); v.push([x, top(x, z), z]); } for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; f.push([a, a + nx + 1, a + 1], [a + 1, a + nx + 1, a + nx + 2]); } m.add({ v, f }, (p, n) => cmix('#a85d12', '#ffb63c', clamp(0.45 + n[0] * 0.8 + n[2] * 0.5)), { b: 'lum', up: 0 }); }
  for (let i = 0; i < 120; i++) { const x = rr(-0.41, 0.41), z = rr(-0.25, 0.25); coin(m, [x, top(x, z) + 0.008, z], [rr(-0.7, 0.7), rr(0, 3), rr(-0.7, 0.7)], rr(0.9, 1.15), rr(0.9, 1.5)); }
  for (const [x, z, c, s] of [[-0.2, 0.1, '#ff4f6d', 0.055], [0.16, 0.14, '#4fe0c0', 0.06], [0.02, -0.06, '#7db4ff', 0.065], [0.3, -0.02, '#ff4f6d', 0.045], [-0.32, -0.06, '#b48cff', 0.05]]) m.add(chamfer([[0, 1, 0, 0.45], [0, -1, 0, 0.9], ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU; return [Math.cos(a), 0, Math.sin(a), 0.9]; }), ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU, n = V.norm([Math.cos(a), 1.1, Math.sin(a)]); return [...n, 0.78]; }), ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU, n = V.norm([Math.cos(a), -0.8, Math.sin(a)]); return [...n, 0.72]; })], 0.01), (p, n) => cmul(c, 0.6 + 0.7 * Math.max(0, n[1]) + 0.4 * Math.max(0, n[0])), { p: [x, top(x, z) + 0.035, z], s, r: [rr(-0.5, 0.5), 0, rr(-0.5, 0.5)], b: 'lum' });
  for (let i = 0; i < 15; i++) { const x = rr(-0.75, 0.7), z = rr(0.42, 0.95); coin(m, [x, gy(x, z) + 0.012, z], [rr(-0.25, 0.25), rr(0, 3), rr(-0.25, 0.25)], 1.1); }
}

// ---------- мост ----------
export function bridge(m) {
  reseed(611); const yD = (z) => 0.24 - 0.075 * z * z, nP = 13, pitch = 0.325, half = 2.12;
  for (const x of [-0.78, 0, 0.78]) { const R = Array.from({ length: 9 }, (_, i) => { const z = mix(-half, half, i / 8), y = yD(z) - 0.06, c = 0.025, w = 0.075, h = 0.17; return [[x - w, y - c, z], [x - w, y - h, z], [x - w + c, y - h - c, z], [x + w - c, y - h - c, z], [x + w, y - h, z], [x + w, y - c, z]]; }); m.add(loft(R), woodF(C.wood[1]), { v: 0.06 }); }
  for (let i = 0; i < nP; i++) { const z = (i - (nP - 1) / 2) * pitch, y = yD(z), sl = Math.atan(0.15 * z), L = 2.12 + rr(-0.06, 0.06), c = woodC(); m.at([rr(-0.03, 0.03), y, z], [sl, rr(-0.018, 0.018), 0], () => { m.add(hewn(0.3, 0.075, L, { c: 0.016, rough: 0.05, crack: rnd() < 0.55 ? rr(0.4, 1) : 0, jag: 0.03, n: 5 }), woodF(c), { r: [-Math.PI / 2, 0, -Math.PI / 2], p: [0, -0.02, 0], v: 0.05 }); for (const x of [-0.78, 0.78]) for (const q of [-0.07, 0.07]) m.add(disc(5, 0.017, 0.012, 0.004), C.iron, { p: [x + rr(-0.02, 0.02), 0.018, q], b: 'metal' }); }); }
  const pz = [-1.86, -0.63, 0.63, 1.86];
  for (const s of [-1, 1]) {
    const X = s * 1.115; pz.forEach((z, i) => { const inner = i === 1 || i === 2, y = yD(z), top = y + 0.82, bot = inner ? -1.5 : -0.75; m.add(hewn(0.15, 0.15, top - bot, { rough: 0.05, n: 5 }), woodF(woodC(0.15)), { p: [X, (top + bot) / 2, z] }); m.add(chamfer([...boxPlanes(0.19, 0.05, 0.19, [0, 0.025, 0])], 0.012), woodC(0.5), { p: [X, top, z] }); m.add(convex([[0, -1, 0, 0], ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [...V.norm([a, 1.3, b]), 0.0555])]), woodC(0.7), { p: [X, top + 0.05, z] }); if (inner) m.add(lathe([[0.092, 0], [0.115, 0.02], [0.115, 0.055], [0.092, 0.075]], 8), '#c9b184', { p: [X, y - 0.24, z] }); });
    for (let i = 0; i < 3; i++) for (const [h, w, d] of [[0.68, 0.1, 0.085], [0.36, 0.075, 0.06]]) { const a = [X, yD(pz[i]) + h, pz[i] + 0.073], b = [X, yD(pz[i + 1]) + h, pz[i + 1] - 0.073], D = V.sub(b, a); m.add(hewn(d, w, V.len(D), { rough: 0.07, n: 3 }), woodF(woodC(0.7)), { m: basisY(V.lerp(a, b, 0.5), D, [0, 1, 0]), v: 0.06 }); }
  }
  for (const z of [-0.63, 0.63]) m.add(hewn(0.13, 0.13, 2.08, { n: 3 }), woodF(C.wood[1]), { p: [0, yD(z) - 0.315, z], r: [0, 0, Math.PI / 2] });
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x = -0.92 + i * 0.46; m.add(chamfer([...prismPlanes([[-0.225, -0.2], [0.225, -0.2 + rr(-0.05, 0.05)], [0.225, 0.2 + rr(-0.06, 0.08)], [-0.225, 0.2 + rr(-0.06, 0.08)]], -0.5, -0.115 + rr(-0.01, 0.015))], 0.025, { rough: 0.4 }), rockC(), { p: [x, 0, s * 2.33], v: 0.03 }); }
}

// ---------- фонарный столб и забор ----------
export function lamp(m, on, sd = 1) {
  reseed(700 + sd);
  for (const [r, a, b, k] of [[0.27, -0.25, 0.1, 6], [0.2, 0.1, 0.22, 6]]) m.add(chamfer(prismPlanes(ngon(k, r, 0.3), a, b), 0.03, { rough: 0.4, chips: 1 }), rockC());
  m.add(hewn(0.135, 0.135, 2.32, { rough: 0.05, crack: 0.5, c0: 0, n: 6, t0: 1.12, t1: 0.9 }), woodF(woodC(0.1)), { p: [0, 1.36, 0] });
  m.add(block(0.18, 0.04, 0.18, 0.01), C.iron, { p: [0, 2.54, 0], b: 'metal' }); m.add(convex([[0, -1, 0, 0], ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [...V.norm([a, 1, b]), 0.0636])]), C.iron, { p: [0, 2.56, 0], b: 'metal' });
  for (const y of [0.42, 2.2]) m.add(lathe([[0.088, 0], [0.098, 0.008], [0.098, 0.05], [0.088, 0.058]], 8, { a0: TAU / 16 }), C.iron, { p: [0, y, 0], b: 'metal' });
  m.add(hewn(0.09, 0.1, 0.82, { rough: 0.05, n: 3 }), woodF(woodC(0.6)), { p: [0.47, 2.32, 0], r: [0, 0, -Math.PI / 2 + 0.03] }); m.add(hewn(0.09, 0.1, 0.16, { n: 1 }), woodF(woodC(0.6)), { p: [-0.14, 2.32, 0], r: [0, 0, Math.PI / 2] });
  { const a = [0.055, 1.88, 0], b = [0.44, 2.27, 0], D = V.sub(b, a); m.add(hewn(0.07, 0.075, V.len(D) + 0.03, { n: 2 }), woodF(woodC(0.4)), { m: basisY(V.lerp(a, b, 0.5), D) }); }
  m.add(tube([[0.74, 2.27, 0], [0.74, 2.2, 0], [0.768, 2.165, 0], [0.75, 2.125, 0], [0.715, 2.14, 0]], 0.012, 5), C.iron, { b: 'metal' });
  m.at([0.745, 2.142, 0], [0, 0.35, 0], () => lantern(m, on, { hot: 8 }));
}
export function fence(m, sd = 1, gy = () => 0) {
  reseed(800 + sd); const X = [-0.95, 0, 0.95], Y = X.map((x) => gy(x, 0)), H = [0.98, 0.9, 1.0].map((h) => h + rr(-0.06, 0.06)), br = sd % 2;
  X.forEach((x, i) => { const w = rr(0.13, 0.16); m.at([x, Y[i], 0], [rr(-0.05, 0.05), rr(-0.2, 0.2), rr(-0.05, 0.05)], () => { m.add(hewn(w, w, H[i] + 0.3, { rough: 0.07, crack: i === 1 ? 0.8 : 0, c0: 0, n: 4 }), woodF(woodC(0.15)), { p: [0, (H[i] - 0.3) / 2, 0] }); m.add(convex([[0, -1, 0, 0], [1, 0, 0, w * 0.48], [-1, 0, 0, w * 0.48], [0, 0, 1, w * 0.48], [0, 0, -1, w * 0.48], ...[[1, 0], [-1, 0.1], [0, 1], [0.1, -1]].map(([a, b]) => [...V.norm([a, 0.85, b]), 0.052])]), cmix(C.wood[2], C.woodEnd, 0.3), { p: [0, H[i], 0] }); }); });
  for (let i = 0; i < 2; i++) for (const [h, w] of [[0.72, 0.12], [0.36, 0.105]]) {
    const a = [X[i] + 0.07, Y[i] + h + rr(-0.03, 0.03), 0], b = [X[i + 1] - 0.07, Y[i + 1] + h + rr(-0.03, 0.03), 0];
    if (br && i === 1 && h > 0.5) { const D = V.norm([1, -0.12, 0]); m.add(hewn(0.06, w, 0.4, { rough: 0.08, jag: 0.14, n: 2 }), woodF(woodC(0.6)), { m: basisY(V.mad(a, D, 0.2), D, [0, 0, 1]).multiply(mtx([0, 0, 0], [0, Math.PI / 2, 0])) }); const q = [X[1] + 0.45, gy(X[1] + 0.45, 0.3) + 0.045, 0.3]; m.add(hewn(0.06, w, 0.5, { rough: 0.08, jag: 0.14, n: 2 }), woodF(woodC(0.6)), { p: q, r: [0, 0.5, Math.PI / 2 - 0.06] }); continue; }
    const D = V.sub(b, a); m.add(hewn(0.06, w, V.len(D), { rough: 0.09, n: 3, crack: rnd() < 0.4 ? 0.6 : 0 }), woodF(woodC(0.6)), { m: basisY(V.lerp(a, b, 0.5), D, [0, 0, 1]).multiply(mtx([0, 0, 0], [0, Math.PI / 2, 0])), v: 0.07 });
  }
}
