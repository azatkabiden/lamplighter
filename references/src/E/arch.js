// Постройки: маяк, руины с аркой, мост, заборы, фонари, сундук.
import * as THREE from 'three';
import { V3, rr, rnd, pick, mix, ss, clamp, L, mt, tint, block, sweep, lathe, sheet, fromThree, n3, len, M4 } from './core.js';
import { height, towerP } from './terrain.js';
const STONE = ['#9a948b', '#8b8783', '#a59c8e', '#7f7d7f', '#968c82'].map((c) => mt(c, L.stone, { r: 0.86, moss: 0.42 }));
export const MORTAR = mt('#5a534a', L.dirt, { r: 0.97, b: 0.7, moss: 0.3 });
export const WOOD = ['#7d5433', '#6e4a2e', '#8d6340', '#775236'].map((c) => mt(c, L.wood, { r: 0.78, moss: 0.14, b: 1.1 }));
export const WD = mt('#50351f', L.wood, { r: 0.8, moss: 0.2 }), IRON = mt('#4a4744', L.metal, { r: 0.52, m: 0.75 }), BRASS = mt('#c08a3a', L.metal, { r: 0.36, m: 0.9 }), GOLD = mt('#f0b445', L.metal, { r: 0.3, m: 0.95 });
export const st = (k = 0.18, moss) => { const m = tint(pick(STONE), 1 + rr(-k, k)); return moss === undefined ? m : { ...m, moss }; };
const wd = (k = 0.15) => tint(pick(WOOD), 1 + rr(-k, k));
const J = 0.018; // шов

export const TS = 0.93;
export function tower(B, lit) {
  const R = (y) => (y < 0.62 ? 1.66 : mix(1.52, 1.12, ss(0, 1, (y - 0.62) / 3.3) * 0.35 + clamp((y - 0.62) / 3.3) * 0.65));
  const cyl = (a, y, z) => { const r = R(y) + z; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
  const O = [{ a: 0.5, w: 0.35, y0: 0.0, ys: 1.22, j: 0.2, door: 1 }, { a: 0.62, w: 0.15, y0: 2.36, ys: 2.7, j: 0.13 }, { a: -0.72, w: 0.15, y0: 1.72, ys: 2.05, j: 0.13 }];
  const half = (o, y) => (y < o.y0 - (o.door ? 1 : 0.13) || y > o.ys + o.w + o.j ? -1 : y < o.ys ? o.w + o.j : Math.sqrt(Math.max(0, (o.w + o.j) ** 2 - (y - o.ys) ** 2)));
  const rows = [[0, 0.3], [0.3, 0.62]]; for (let y = 0.62; y < 3.9; y += 0.3) rows.push([y, y + 0.3]);
  B.at([towerP[0], 0.32, towerP[1]], [0, 0, 0], TS, () => {
    rows.forEach(([y0, y1], ri) => {
      const hit = O.filter((o) => y1 > (o.door ? -1 : o.y0 - 0.13) + 0.01 && y0 < o.ys + o.w + o.j - 0.01).sort((p, q) => p.a - q.a), Rm = R((y0 + y1) / 2);
      const seg = []; if (!hit.length) { const s = rnd() * 6; seg.push([() => s, () => s + 6.283185, 1]); } else hit.forEach((o, i) => { const nx = hit[(i + 1) % hit.length], add = i === hit.length - 1 ? 6.283185 : 0; seg.push([(y) => o.a + Math.max(0, half(o, y)) / R(y), (y) => nx.a + add - Math.max(0, half(nx, y)) / R(y)]); });
      for (const [f0, f1] of seg) {
        const ym = (y0 + y1) / 2, a0 = f0(ym), a1 = f1(ym), n = Math.max(1, Math.round(((a1 - a0) * Rm) / (y0 < 0.6 ? 0.62 : 0.5))), cut = [0]; for (let i = 1; i < n; i++) cut.push((i + rr(-0.16, 0.16) + (ri % 2 ? 0.2 : -0.2) * (seg[0][2] ? 1 : 1)) / n); cut.push(1);
        for (let i = 0; i < n; i++) { const lx = ((cut[i + 1] - cut[i]) * (a1 - a0)) * Rm, ly = y1 - y0 - J, lz = 0.32, pr = rr(-0.012, 0.03);
          B.add(block(lx, ly, lz, { r: rr(0.035, 0.055), n: 1, lo: true, amp: 0.016, chip: 0.05, map: (x, y, z) => { const yy = ym + y, p = f0(yy), q = f1(yy), g = J / 2 / Rm; return cyl(mix(mix(p, q, cut[i]) + g, mix(p, q, cut[i + 1]) - g, x / lx + 0.5), yy, z - lz / 2 + pr); } }), st(0.2, 0.62 - y0 * 0.085)); }
      }
    });
    { // раствор в глубине швов, с вырезами под проёмы
      const nu = 110, nv = 78, p = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(...cyl((i / nu) * 6.283185, (j / nv) * 3.92, -0.045));
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = ((i + 0.5) / nu) * 6.283185, y = ((j + 0.5) / nv) * 3.92; if (O.some((o) => { const d = Math.atan2(Math.sin(a - o.a), Math.cos(a - o.a)) * R(y), w = o.w + 0.05; return Math.abs(d) < w && y > o.y0 - 0.04 && (y < o.ys || len(d, y - o.ys) < w); })) continue; const k = j * (nu + 1) + i; I.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1); }
      const P = new Float32Array(p), n = P.slice(); for (let i = 0; i < n.length; i += 3) { const l = len(n[i], n[i + 2]); n[i] /= l; n[i + 1] = 0; n[i + 2] /= l; } B.add({ p: P, n, i: I }, MORTAR);
    }
    for (const o of O) {
      const pl = (x, y, z) => cyl(o.a + x / R(y), y, z), dz = o.door ? 0.05 : 0.035, D = 0.34, nj = o.door ? 4 : 2;
      for (const s of [-1, 1]) for (let i = 0; i < nj; i++) { const y0 = mix(o.y0, o.ys, i / nj), y1 = mix(o.y0, o.ys, (i + 1) / nj), h = y1 - y0 - J; B.add(block(o.j - J, h, D, { r: 0.025, amp: 0.008, chip: 0.03, map: (x, y, z) => pl(s * (o.w + o.j / 2) + x, (y0 + y1) / 2 + y, z - D / 2 + dz) }), tint(st(0.1, 0.25), 1.12)); }
      const nv = o.door ? 9 : 5, rm = o.w + o.j / 2; for (let i = 0; i < nv; i++) { const t0 = (i / nv) * Math.PI, t1 = ((i + 1) / nv) * Math.PI, key = i === (nv - 1) / 2, lx = (t1 - t0) * rm - J; B.add(block(lx, o.j - J * 0.6, D, { r: 0.022, amp: 0.007, chip: 0.025, map: (x, y, z) => { const t = mix(t0, t1, x / lx + 0.5) + (x / lx) * -J / rm * 0, q = rm + y; const g = (x / lx) * 2 * (J / 2) * (1 - 1 / 1); return pl(Math.cos(t) * q - Math.sin(t) * g, o.ys + Math.sin(t) * q + Math.cos(t) * g, z - D / 2 + dz + (key ? 0.045 : 0)); } }), tint(st(0.1, 0.25), key ? 1.25 : 1.12)); }
      const ca = Math.sin(o.a), cc = Math.cos(o.a), rz = R(o.ys) - (o.door ? 0.2 : 0.17), M = new THREE.Matrix4().makeRotationY(o.a).setPosition(ca * rz, 0, cc * rz), arcY = (x) => o.ys + Math.sqrt(Math.max(0, (o.w + 0.03) ** 2 - x * x));
      B.at(M, () => {
        if (o.door) {
          const n = 6, W = o.w + 0.03; for (let i = 0; i < n; i++) { const x0 = mix(-W, W, i / n), x1 = mix(-W, W, (i + 1) / n), xm = (x0 + x1) / 2, h = 1.6; B.add(block(x1 - x0 - 0.008, h, 0.07, { r: 0.012, n: 3, amp: 0.004, chip: 0.01, map: (x, y, z) => { const X = xm + x, top = arcY(X); return [X, 0.06 + (y / h + 0.5) * (top - 0.06), z]; } }), tint(pick(WOOD), rr(0.75, 1.0))); }
          for (const y of [0.42, 1.12]) { B.add(block(0.56, 0.07, 0.03, { r: 0.012, amp: 0.003, chip: 0, map: (x, yy, z) => [x - 0.08 + 0.02, y + yy * (1 - ss(0.1, 0.3, x) * 0.6), z + 0.05] }), IRON); for (const x of [-0.26, -0.1, 0.06]) B.add(lathe([[0.022, 0], [0.018, 0.012], [0.001, 0.018]], 8), IRON, [[x, y, 0.065], [Math.PI / 2, 0, 0], 1]); }
          B.add(sweep([[0.2, 0.86, 0.075], [0.2, 0.8, 0.11], [0.25, 0.74, 0.1], [0.3, 0.8, 0.11], [0.3, 0.86, 0.075]], { r: 0.012, seg: 7, n: 14 }), IRON); B.add(block(0.16, 0.05, 0.02, { r: 0.008, amp: 0, chip: 0 }), IRON, [[0.25, 0.87, 0.045]]);
        } else {
          const W = o.w + 0.03; B.add(sheet(8, 10, (u, v) => { const x = mix(-W, W, 1 - u); return [-x, mix(arcY(x), o.y0 - 0.02, v), 0]; }), lit ? mt('#ffb45c', 0, { e: 3.4 }) : mt('#1b2740', L.plain, { r: 0.16, b: 0.2 }));
          B.add(block(0.03, o.ys + o.w - o.y0, 0.04, { r: 0.008, amp: 0, chip: 0 }), WD, [[0, (o.ys + o.w + o.y0) / 2, 0.03]]); for (const y of [0.33, 0.72]) B.add(block(W * 2, 0.028, 0.035, { r: 0.008, amp: 0, chip: 0 }), WD, [[0, mix(o.y0, o.ys + o.w, y), 0.022]]);
        }
      });
      if (!o.door) B.add(block(o.w * 2 + 0.34, 0.12, 0.46, { r: 0.025, amp: 0.008, map: (x, y, z) => pl(x, o.y0 - 0.068 + y - z * 0.06, z - 0.12) }), tint(st(0.05, 0.4), 1.15));
    }
    for (const [r, h, w, y] of [[2.22, 0.12, 1.05, -0.02], [1.98, 0.14, 0.86, 0.06]]) B.add(block(w, h, 0.44, { r: 0.035, n: 4, amp: 0.012, map: (x, yy, z) => { const a = 0.5 + x / r; return [Math.sin(a) * (r - 0.05 + z), y + yy + 0.02, Math.cos(a) * (r - 0.05 + z)]; } }), st(0.1, 0.35));
    // карниз и модульоны
    const ring = (n, r, d, y, h, m, o = {}) => { for (let i = 0; i < n; i++) { const a = (i + (o.off || 0)) / n * 6.283185, lx = 6.283185 / n * (r - d / 2) - (o.g ?? J); B.add(block(lx, h, d, { lo: true, r: o.r ?? 0.03, n: o.n ?? 1, amp: o.amp ?? 0.01, chip: o.chip ?? 0.03, map: (x, yy, z) => { const q = r - d / 2 + z, b = a + (x / lx) * (6.283185 / n - (o.g ?? J) / q); return [Math.sin(b) * q, y + yy, Math.cos(b) * q]; } }), typeof m === 'function' ? m(i) : m); } };
    ring(18, 1.2, 0.36, 3.99, 0.13, () => tint(st(0.1, 0.2), 1.1)); ring(18, 1.27, 0.42, 4.115, 0.1, () => tint(st(0.1, 0.2), 1.15), { off: 0.5 });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283185 + 0.13; B.at([0, 0, 0], [0, a, 0], 1, () => { // кронштейн: стойка, раскос, балка
      B.add(sweep([[0, 3.5, 1.2], [0, 3.62, 1.3], [0, 3.86, 1.44], [0, 4.16, 1.58]], { r: (t) => [0.05, 0.045 + 0.02 * Math.sin(t * 3.14)], seg: 8, n: 8, up: V3(1, 0, 0) }), WD); B.add(block(0.1, 0.1, 0.62, { r: 0.018, amp: 0.004, map: (x, y, z) => [x, 4.215 + y, 1.42 + z] }), wd()); B.add(block(0.12, 0.2, 0.1, { r: 0.02, amp: 0.006 }), st(0.1, 0.1), [[0, 3.47, 1.2]]); }); }
    ring(44, 1.72, 1.12, 4.295, 0.055, () => wd(0.22), { r: 0.012, amp: 0.004, chip: 0.012, g: 0.014, n: 3 }); ring(12, 1.755, 0.07, 4.27, 0.13, () => wd(), { r: 0.018, amp: 0.004, g: 0.004 });
    const post = [[0.028, 0], [0.034, 0.02], [0.022, 0.05], [0.036, 0.13], [0.04, 0.17], [0.024, 0.24], [0.018, 0.29], [0.03, 0.33], [0.03, 0.36]];
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283185 + 0.13, x = Math.sin(a) * 1.63, z = Math.cos(a) * 1.63; if (i % 3 === 0) { B.add(block(0.085, 0.5, 0.085, { r: 0.015, amp: 0.003 }), wd(), [[x, 4.57, z], [0, a, 0], 1]); B.add(lathe([[0.001, -0.01], [0.055, 0], [0.055, 0.02], [0.03, 0.035], [0.042, 0.065], [0.028, 0.095], [0.001, 0.105]], 10), BRASS, [[x, 4.825, z]]); } else B.add(lathe(post, 8), wd(), [[x, 4.32, z]]); }
    for (const [y, r, h] of [[4.71, 0.045, 0.028], [4.37, 0.028, 0.022]]) for (let i = 0; i < 8; i++) { const a0 = (i / 8) * 6.283185 + 0.13 + 0.03, a1 = a0 + 6.283185 / 8 - 0.06; B.add(sweep([0, 0.25, 0.5, 0.75, 1].map((t) => { const a = mix(a0, a1, t); return [Math.sin(a) * 1.63, y, Math.cos(a) * 1.63]; }), { r: [h, r], seg: 10, n: 8 }), wd()); }
    // фонарная комната
    ring(8, 0.72, 0.16, 4.42, 0.2, () => tint(st(0.08, 0.1), 1.05), { r: 0.02 }); B.add(lathe([[0.74, 4.525], [0.78, 4.535], [0.78, 4.575], [0.7, 4.59], [0.56, 4.59]], 32), BRASS); B.add(lathe([[0.6, 4.59], [0.001, 4.592]], 24), IRON);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283185 + 0.3927, x = Math.sin(a) * 0.68, z = Math.cos(a) * 0.68; B.add(block(0.055, 0.86, 0.07, { r: 0.014, amp: 0, chip: 0 }), IRON, [[x, 5.02, z], [0, a, 0], 1]); const b = a + 0.3927, q = 0.68 * Math.cos(0.3927); for (const y of [4.88, 5.17]) B.add(block(0.47, 0.022, 0.026, { r: 0.007, amp: 0, chip: 0 }), IRON, [[Math.sin(b) * q, y, Math.cos(b) * q], [0, b, 0], 1]); }
    B.add(lathe([[0.6, 5.44], [0.76, 5.45], [0.78, 5.5], [0.74, 5.53]], 32), BRASS);
    const LENS = lit ? mt('#ffb75a', 0, { e: 5 }) : mt('#7f97b8', L.plain, { r: 0.12, m: 0.25, b: 0.1 }); // линза Френеля
    const pr = [[0.12, 4.6], [0.2, 4.62], [0.2, 4.66]]; for (let i = 0; i < 9; i++) { const y = 4.68 + i * 0.075, r = 0.3 * Math.sqrt(1 - ((i - 4) / 5.6) ** 2); pr.push([r - 0.035, y], [r, y + 0.02], [r, y + 0.045], [r - 0.035, y + 0.066]); } pr.push([0.1, 5.38], [0.001, 5.4]); B.add(lathe(pr, 28, { flat: true }), LENS); for (let i = 0; i < 6; i++) { const a = i * 1.047; B.add(sweep([0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => { const y = 4.62 + t * 0.76, r = 0.32 * Math.sqrt(Math.max(0.1, 1 - ((t - 0.42) / 0.66) ** 2)); return [Math.sin(a) * r, y, Math.cos(a) * r]; }), { r: 0.012, seg: 6, n: 8 }), BRASS); }
    // кровля: гонт рядами
    const RP = (t) => { const r = mix(1.06, 0.07, t), y = 5.42 + 1.0 * (t * 0.8 + 0.2 * t * t) - 0.0; return [r, y + 0.05 * (1 - t) ** 4]; }, NR = 9;
    B.add(lathe([[0.72, 5.5], ...[0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => { const q = RP(t); return [Math.max(0.02, q[0] - 0.05), q[1] + 0.01]; })], 32), WD);
    for (let j = 0; j < NR; j++) { const t0 = j / NR - 0.01, t1 = (j + 1.55) / NR, rA = RP(t0)[0], n = Math.max(7, Math.round(rA * 24)); for (let i = 0; i < n; i++) { const a = ((i + (j % 2) * 0.5 + rr(-0.05, 0.05)) / n) * 6.283185, wA = 6.283185 / n, c = tint(mt(pick(['#a04a34', '#8c3e30', '#b0573a', '#7c3a34']), L.tile, { r: 0.72, moss: 0.36, b: 1.2 }), rr(0.8, 1.15)), h = 0.3, W = wA * rA - 0.008, sg = rr(-0.012, 0.012); B.add(block(W, h, 0.032, { r: 0.011, n: 1, lo: true, amp: 0.003, chip: 0.012, map: (x, y, z) => { const v = y / h + 0.5, u = x / W, tip = v < 0.35 ? (0.35 - v) * (u * u) * 0.9 : 0, t = Math.min(1, mix(t0, t1, v + tip)), [r, yy] = RP(t), lift = mix(0.05, 0.012, v) + (0.25 - u * u) * 0.05 + sg * (1 - v), b = a + u * wA * 0.96; return [Math.sin(b) * (r + (z + lift) * 0.72), yy + (z + lift) * 0.7, Math.cos(b) * (r + (z + lift) * 0.72)]; } }), c); } }
    B.add(lathe([[0.15, 6.38], [0.16, 6.42], [0.07, 6.47], [0.05, 6.53], [0.1, 6.58], [0.115, 6.64], [0.08, 6.71], [0.03, 6.75], [0.02, 6.98], [0.001, 7.02]], 16), BRASS); B.add(block(0.42, 0.03, 0.02, { r: 0.006, amp: 0, chip: 0, map: (x, y, z) => [x, 6.87 + y * (1 + 2.6 * ss(0.1, 0.21, Math.abs(x)) * (x < 0 ? 1 : 1 - ss(0.12, 0.21, x) * 1.2)), z] }), BRASS, [[0, 0, 0], [0, 0.4, 0], 1]);
  });
}

export const RU = [5.35, -4.75, -0.5]; // место и поворот руин
export function ruins(B) {
  const gy = Math.min(height(RU[0], RU[1]), 0.15), D = 0.72, ri = 0.95, ro = 1.345, H0 = 0.24, YC = 2.5, S2 = 2.72;
  const bl = (x0, x1, y0, y1, o = {}) => { const f0 = typeof x0 === 'function' ? x0 : () => x0, f1 = typeof x1 === 'function' ? x1 : () => x1, ym = (y0 + y1) / 2, lx = f1(ym) - f0(ym) - J, d = o.d || D; const z0 = rr(-0.015, 0.015); B.add(block(lx, y1 - y0 - J, d, { r: o.r || rr(0.04, 0.06), n: 3, amp: 0.018, chip: o.chip ?? 0.07, map: (x, y, z) => [mix(f0(ym + y) + J / 2, f1(ym + y) - J / 2, x / lx + 0.5), ym + y, z + z0] }), o.m || st(0.18, o.moss ?? 0.5)); };
  const pier = (x, n) => { bl(x - 0.5, x + 0.5, -0.12, H0, { d: 1.0, moss: 0.75 }); const h = (2.24 - H0) / 7; for (let i = 0; i < n; i++) { const y0 = H0 + i * h, y1 = y0 + h, c = x + (i % 2 ? 0.1 : -0.1) + rr(-0.03, 0.03), top = i === n - 1 && n < 7; bl(x - 0.38, c, y0, y1, { moss: 0.68 - i * 0.05 }); if (!top) bl(c, x + 0.38, y0, y1, { moss: 0.68 - i * 0.05 }); } if (n === 7) { const p = (x0, w, y0, y1, d) => bl(x - w / 2, x + w / 2, y0, y1, { d, r: 0.03, chip: 0.05, m: tint(st(0.06, 0.4), 1.12) }); p(x, 0.84, 2.24, 2.33, 0.8); p(x, 0.98, 2.33, YC, 0.92); } };
  const vou = (cx, i, n = 11) => { const t0 = (i / n) * Math.PI, t1 = ((i + 1) / n) * Math.PI, key = i === (n - 1) / 2, rm = (ri + ro) / 2, lx = (t1 - t0) * rm - J, d = key ? D + 0.12 : D - 0.0, z0 = rr(-0.012, 0.012); B.add(block(lx, ro - ri, d, { r: 0.045, n: 3, amp: 0.013, chip: 0.05, map: (x, y, z) => { const q = rm + y, t = (t0 + t1) / 2 + (x / lx) * (t1 - t0 - J / q); return [cx + Math.cos(t) * q, YC + Math.sin(t) * q, z + z0]; } }), tint(st(0.1, 0.3), key ? 1.2 : 1.08)); };
  B.at([RU[0], gy, RU[1]], [0, RU[2], 0], 1, () => {
    pier(-1.36, 7); pier(1.36, 7); pier(S2 + 1.36, 3);
    for (let i = 0; i < 11; i++) vou(0, i); for (const i of [10, 9, 8, 7]) vou(S2, i);
    const E = (y) => Math.sqrt(Math.max(0, (ro + 0.012) ** 2 - (y - YC) ** 2)), h = 0.3;
    bl(-1.74, (y) => -E(y), YC, YC + h); bl(-1.7, (y) => -E(y), YC + h, YC + 2 * h); bl(-1.42, (y) => -E(y), YC + 2 * h, YC + 3 * h);
    for (let k = 0; k < 5; k++) { const y0 = YC + k * h, l = (y) => E(y), r = (y) => S2 - E(y), w = r(y0 + h / 2) - l(y0 + h / 2); if (k === 4) { bl(0.93, 1.42, y0, y0 + h); bl(1.42, 1.86, y0, y0 + h); } else if (w < 0.1) continue; else if (w < 0.7) bl(l, r, y0, y0 + h); else { const c = 1.36 + (k % 2 ? 0.16 : -0.14); bl(l, c, y0, y0 + h); if (k < 4) bl(c, r, y0, y0 + h); } }
    { // раствор в глубине швов: столбы, кольца арок, простенок
      const core = (lx, ly, lz, n, map) => B.add(block(lx, ly, lz, { r: 0.01, n, lo: true, amp: 0.004, chip: 0, map }), MORTAR), dc = D - 0.075;
      for (const [x, y1] of [[-1.36, 2.26], [1.36, 2.26], [S2 + 1.36, H0 + (2.0 / 7) * 2.6]]) core(0.68, y1, dc, 2, (a, b, c) => [x + a, y1 / 2 + b, c]);
      for (const [cx, t0, t1] of [[0, 0, Math.PI], [S2, (7 / 11) * Math.PI + 0.03, Math.PI]]) core(1, ro - ri - 0.05, dc, 22, (a, b, c) => { const t = mix(t0, t1, a + 0.5), q = (ri + ro) / 2 + 0.005 + b; return [cx + Math.cos(t) * q, YC + Math.sin(t) * q, c]; });
      core(1, 1.17, dc, 9, (a, b, c) => { const y = YC + 0.585 + b, l = Math.min(E(y) - 0.06, 1.33), r = Math.max(S2 - E(y) + 0.06, 1.39); return [mix(l, r, a + 0.5), y, c]; }); core(0.82, 0.36, dc, 2, (a, b, c) => [1.39 + a, YC + 1.335 + b, c]); core(0.4, 0.1, dc, 2, (a, b, c) => [1.26 + a, YC + 1.5 + b, c]);
      core(1, 0.86, dc, 6, (a, b, c) => { const y = YC + 0.44 + b; return [mix(y > YC + 0.6 ? -1.38 : -1.65, -E(y) + 0.05, a + 0.5), y, c]; });
    }
    const y5 = YC + 5 * h; bl(1.0, 1.52, y5, y5 + 0.25);
  });
  // упавшие камни: каждый опущен до касания земли
  const c = Math.cos(RU[2]), s = Math.sin(RU[2]), P = (x, z) => [RU[0] + x * c + z * s, RU[1] - x * s + z * c];
  const drop = (g, x, z, r, m) => { const [X, Z] = P(x, z), q = M4([0, 0, 0], r), v = V3(); let lo = 9; for (let i = 0; i < g.p.length; i += 3) { v.set(g.p[i], g.p[i + 1], g.p[i + 2]).applyMatrix4(q); lo = Math.min(lo, v.y - height(X + v.x, Z + v.z)); } B.add(g, m, [[X, -lo - 0.05, Z], r, 1]); };
  const wedge = () => { const a = 0.2856 / 2, rm = 1.22, lx = 0.34; return block(lx, 0.52, 0.7, { r: 0.05, n: 3, amp: 0.02, chip: 0.09, map: (x, y, z) => { const t = (x / lx) * 2 * a; return [Math.sin(t) * (rm + y), Math.cos(t) * (rm + y) - rm, z]; } }); };
  drop(wedge(), 2.2, 0.75, [0.06, 0.3, Math.PI / 2], st(0.1, 0.6)); drop(wedge(), 3.0, 0.5, [-0.05, 1.3, Math.PI / 2 + 0.06], st(0.1, 0.55)); drop(wedge(), 2.6, 1.55, [0.04, 2.2, Math.PI / 2], st(0.1, 0.5)); drop(wedge(), 3.42, 1.4, [0.35, 0.8, Math.PI / 2 - 0.2], st(0.1, 0.6)); drop(wedge(), 2.35, -0.3, [0, 2.7, Math.PI / 2], st(0.1, 0.6));
  const b1 = () => block(rr(0.42, 0.6), 0.3, rr(0.36, 0.5), { r: 0.055, n: 3, amp: 0.022, chip: 0.09 }); drop(b1(), 1.75, 1.35, [0, 0.5, 0.04], st(0.1, 0.55)); drop(b1(), 3.9, 0.85, [0.05, 1.1, 0], st(0.1, 0.6)); drop(b1(), 4.75, 0.5, [0, 0.3, -0.05], st(0.1, 0.6)); drop(b1(), -1.95, 0.85, [0, 0.9, 0.04], st(0.1, 0.6)); drop(b1(), 3.05, -0.5, [0.1, 0.4, 0], st(0.1, 0.6));
  for (let i = 0; i < 26; i++) drop(block(rr(0.08, 0.2), rr(0.07, 0.14), rr(0.08, 0.18), { r: 0.03, n: 1, amp: 0.02, chip: 0.05 }), rr(1.5, 4.8), rr(-0.9, 2.0), [rr(-0.4, 0.4), rr(0, 3), rr(-0.4, 0.4)], st(0.15, 0.4));
}

export function lantern(B, s, on) { // начало координат — точка подвеса кольца; высота около 0.62
  const F = IRON; B.at([0, 0, 0], [0, 0, 0], s, () => {
    B.add(sweep(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 6.283; return [Math.cos(a) * 0.045, -0.035 + Math.sin(a) * 0.045, 0]; }), { r: 0.009, seg: 6, n: 18, closed: true, up: V3(0, 0, 1) }), F);
    B.add(lathe([[0.19, -0.235], [0.2, -0.225], [0.195, -0.21], [0.13, -0.165], [0.075, -0.14], [0.065, -0.12], [0.085, -0.115], [0.08, -0.1], [0.03, -0.082], [0.012, -0.075], [0.001, -0.072]], 16), F); B.add(lathe([[0.001, -0.236], [0.19, -0.235]], 16), F);
    for (let i = 0; i < 8; i++) { const a = i * 0.785; B.add(block(0.012, 0.07, 0.012, { r: 0.004, n: 0, amp: 0, chip: 0 }), BRASS, [[Math.sin(a) * 0.135, -0.176, Math.cos(a) * 0.135], [-0.9, 0, 0], 1].map((v, k) => (k === 1 ? [0, a, 0] : v))); }
    B.add(lathe([[0.001, -0.56], [0.17, -0.56], [0.185, -0.55], [0.185, -0.53], [0.165, -0.515], [0.165, -0.49], [0.1, -0.488], [0.001, -0.487]], 16), F); B.add(lathe([[0.17, -0.5], [0.178, -0.492], [0.17, -0.482]], 16), BRASS); B.add(lathe([[0.168, -0.26], [0.176, -0.25], [0.168, -0.236]], 16), BRASS);
    for (let i = 0; i < 6; i++) { const a = i * 1.0472; B.add(block(0.018, 0.27, 0.018, { r: 0.005, n: 0, amp: 0, chip: 0 }), F, [[Math.sin(a) * 0.158, -0.365, Math.cos(a) * 0.158], [0, a, 0], 1]); }
    B.add(lathe([[0.001, -0.488], [0.045, -0.487], [0.043, -0.42], [0.001, -0.418]], 10), mt('#d8c29a', 0, { r: 0.6, tr: 0.5 }));
    if (on) { B.add(lathe([[0.001, -0.42], [0.034, -0.395], [0.046, -0.365], [0.034, -0.32], [0.014, -0.28], [0.001, -0.262]], 12), mt('#ff9a45', 0, { e: 9 })); }
    B.glass?.push([B.st.at(-1).clone(), on]);
  });
}
export function lampPost(B, x, z, ry, on) {
  const y = height(x, z), LP = []; B.at([x, y, z], [0, ry, 0], 1, () => {
    for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.3; B.add(block(0.2, 0.2, 0.15, { r: 0.05, n: 1, amp: 0.02, chip: 0.04 }), st(0.15, 0.6), [[Math.sin(a) * 0.17, 0.05, Math.cos(a) * 0.17], [0, a, 0], 1]); }
    B.add(sweep([[0, -0.1, 0], [0.01, 0.6, 0.01], [-0.012, 1.3, 0], [0.01, 1.9, 0.005], [0, 2.42, 0]], { r: (t) => mix(0.085, 0.06, t), seg: 9, n: 12, shape: (a, t) => 1 + 0.06 * Math.sin(a * 3 + t * 5) }), WOOD[1]);
    B.add(lathe([[0.075, 2.36], [0.085, 2.37], [0.085, 2.42], [0.04, 2.47], [0.001, 2.485]], 12), IRON);
    B.add(sweep([[0.055, 2.2, 0], [0.3, 2.235, 0], [0.62, 2.25, 0]], { r: (t) => [0.045, 0.038], seg: 8, n: 6 }), WOOD[0]); B.add(sweep([[0.06, 1.78, 0], [0.2, 1.9, 0], [0.34, 2.06, 0], [0.4, 2.2, 0]], { r: 0.026, seg: 7, n: 8 }), IRON); B.add(lathe([[0.078, -0.02], [0.082, 0], [0.078, 0.02]], 14), IRON, [[0, 1.76, 0]]); B.add(lathe([[0.076, -0.03], [0.08, 0], [0.076, 0.03]], 14), IRON, [[0, 2.2, 0]]);
    for (let i = 0; i < 3; i++) B.add(sweep(Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * 6.283; return [Math.cos(a) * 0.016, Math.sin(a) * 0.028, 0]; }), { r: 0.006, seg: 5, n: 12, closed: true, up: V3(0, 0, 1) }), IRON, [[0.55, 2.19 - i * 0.043, 0], [0, i * 1.57, 0], 1]);
    B.at([0.55, 2.085, 0], [0, 0.3, 0], 1.0, () => lantern(B, 1, on)); LP.push(V3(0.55, 1.72, 0).applyMatrix4(B.st.at(-1))); });
  return LP[0];
}
export function bridge(B, x, z, ry) {
  B.at([x, 0.1, z], [0, ry, 0], 1, () => {
    const Y = (k) => 0.16 - k * k * 0.034, N = 15, HL = 2.35; // лёгкий выгиб
    for (const s of [-1, 1]) { B.add(sweep([-2.45, -1.5, -0.5, 0.5, 1.5, 2.45].map((k) => [s * 0.72, Y(k) - 0.125, k]), { r: [0.085, 0.07], seg: 8, n: 12 }), WD); }
    for (let i = 0; i < N; i++) { const k = mix(-HL, HL, (i + 0.5) / N), w = (2 * HL) / N, off = rr(-0.05, 0.05), lx = 1.98 + rr(-0.08, 0.06), tilt = -k * 0.068, yw = rr(-0.018, 0.018), m = wd(0.22); B.add(block(lx, 0.075, w - 0.028, { r: 0.018, n: 4, amp: 0.008, chip: 0.045, map: (a, y, c) => [a, y - 0.012 * (1 - (a / 1) ** 2), c] }), m, [[off, Y(k), k], [tilt, yw, 0], 1]); B.parts.at(-1).T = swapGrain(B.parts.at(-1).T, 0); B.parts.at(-1).N = swapGrain(B.parts.at(-1).N, 0); for (const s of [-1, 1]) B.add(lathe([[0.02, 0], [0.017, 0.008], [0.001, 0.012]], 7), IRON, [[s * 0.72, Y(k) + 0.034, k + rr(-0.03, 0.03)]]); }
    for (const s of [-1, 1]) { for (const k of [-2.1, -0.7, 0.7, 2.1]) { const e = Math.abs(k) > 2; B.add(sweep([[0, e ? -0.95 : -0.3, 0], [0.006, 0.2, 0], [0, 0.8, 0]], { r: 0.065, seg: 9, n: 8, shape: (a, t) => 1 + 0.07 * Math.sin(a * 2 + t * 6) }), wd(), [[s * 1.11, Y(k), k]]); B.add(lathe([[0.05, -0.01], [0.074, 0], [0.06, 0.03], [0.001, 0.045]], 10), WD, [[s * 1.11, Y(k) + 0.8, k]]); if (!e) B.add(block(0.4, 0.08, 0.09, { r: 0.015, amp: 0.004 }), WD, [[s * 0.95, Y(k) - 0.085 - 0.08, k]]); const y = Y(k) + 0.66; B.add(sweep(Array.from({ length: 26 }, (_, q) => { const a = q * 0.9; return [Math.cos(a) * 0.082, -0.045 + q * 0.0035, Math.sin(a) * 0.082]; }), { r: 0.012, seg: 5, n: 60 }), mt('#b59a68', L.cloth, { r: 0.95, s: 2 }), [[s * 1.11, y, k]]); }
      const rail = (h, r) => B.add(sweep([-2.32, -1.4, -0.7, 0, 0.7, 1.4, 2.32].map((k, i) => [s * (1.0 - r * 0.2), Y(k) + h + (i % 2 ? 0.012 : 0), k]), { r: [r * 1.15, r], seg: 9, n: 18, shape: (a, t) => 1 + 0.05 * Math.sin(a * 3 + t * 9) }), wd()); rail(0.66, 0.045); rail(0.34, 0.034); }
  });
}
export const swapGrain = (T) => { const o = new Float32Array(T.length); for (let i = 0; i < T.length; i += 3) { o[i] = T[i + 1]; o[i + 1] = T[i]; o[i + 2] = T[i + 2]; } return o; };
export function fence(B, x, z, r) {
  const y = height(x, z), c = Math.cos(r), s = Math.sin(r), hy = (k) => height(x + k * c, z - k * s) - y;
  B.at([x, y, z], [0, r, 0], 1, () => {
    for (const k of [-0.9, 0.05, 0.95]) { const h = rr(0.92, 1.05), t = rr(-0.05, 0.05); B.add(sweep([[k, hy(k) - 0.12, 0], [k + t * 0.5, hy(k) + h * 0.5, 0], [k + t, hy(k) + h, rr(-0.03, 0.03)]], { r: (t) => mix(0.082, 0.066, t), seg: 8, n: 6, shape: (a, q) => 1 + 0.09 * Math.sin(a * 2 + q * 4 + k) }), wd()); }
    for (const [h, dz] of [[0.72, 0.105], [0.4, 0.105]]) { const q = rr(-0.03, 0.03); B.add(sweep([-1.2, -0.6, 0, 0.6, 1.25].map((k) => [k, hy(k) + h + q * k + rr(-0.012, 0.012), dz]), { r: (t) => [0.055 - 0.012 * Math.abs(t - 0.5), 0.03], seg: 8, n: 22, shape: (a) => 1 + 0.06 * Math.sin(a * 3) }), wd(0.2)); }
  });
}
export function chest(B, x, z, ry) {
  B.at([x, height(x, z) - 0.01, z], [0, ry, 0], 1.12, () => {
    const W = 0.96, H = 0.46, D = 0.6, pl = (m) => tint(m, rr(0.85, 1.15)), hor = (g, m, M) => { B.add(g, m, M); const q = B.parts.at(-1); q.T = swapGrain(q.T); q.N = swapGrain(q.N); };
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) hor(block(W, H / 3 - 0.006, 0.05, { r: 0.012, n: 3, amp: 0.004, chip: 0.012 }), pl(WOOD[2]), [[0, 0.05 + H / 6 + i * H / 3, s * (D / 2 - 0.025)]]);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) hor(block(D - 0.105, H / 3 - 0.006, 0.05, { r: 0.012, n: 2, amp: 0.004, chip: 0.01 }), pl(WOOD[2]), [[s * (W / 2 - 0.025), 0.05 + H / 6 + i * H / 3, 0], [0, Math.PI / 2, 0], 1]);
    B.add(block(W - 0.1, 0.05, D - 0.1, { r: 0.01, amp: 0, chip: 0 }), WD, [[0, 0.08, 0]]);
    const T = 0.022; for (const s of [-0.37, 0.37]) { for (const q of [-1, 1]) B.add(block(0.085, H + 0.02, T, { r: 0.008, amp: 0.002, chip: 0.004 }), BRASS, [[s, 0.05 + H / 2, q * (D / 2 + T / 2)]]); for (const q of [-1, 1]) for (const y of [0.12, 0.43]) B.add(lathe([[0.02, 0], [0.017, 0.012], [0.001, 0.018]], 8), GOLD, [[s, y, q * (D / 2 + T)], [q * Math.PI / 2, 0, 0], 1]); }
    for (const q of [-1, 1]) for (const p of [-1, 1]) B.add(block(0.09, 0.09, 0.09, { r: 0.02, n: 1, amp: 0.002, chip: 0 }), BRASS, [[q * (W / 2 - 0.03), 0.045, p * (D / 2 - 0.03)]]);
    const rimP = (dx, dz, lx, lz) => B.add(block(lx, 0.035, lz, { r: 0.01, amp: 0.002, chip: 0 }), BRASS, [[dx, 0.05 + H + 0.0185, dz]]); rimP(0, D / 2 - 0.02, W + 0.04, 0.075); rimP(0, -D / 2 + 0.02, W + 0.04, 0.075); rimP(W / 2 - 0.02, 0, 0.075, D - 0.12); rimP(-W / 2 + 0.02, 0, 0.075, D - 0.12);
    B.add(block(0.15, 0.17, 0.03, { r: 0.012, amp: 0, chip: 0, map: (a, b, c) => [a * (1 - (b < 0 ? -b * 1.6 : 0)), b, c] }), GOLD, [[0, 0.4, D / 2 + 0.016]]); B.add(lathe([[0.02, 0], [0.001, 0.002]], 10), mt('#1a1210', 0, { b: 0 }), [[0, 0.415, D / 2 + 0.033], [Math.PI / 2, 0, 0], 1]);
    for (const s of [-1, 1]) B.add(sweep([[0, 0.34, -0.1], [s * 0.05, 0.27, -0.09], [s * 0.065, 0.25, 0], [s * 0.05, 0.27, 0.09], [0, 0.34, 0.1]], { r: 0.014, seg: 7, n: 14 }), IRON, [[s * (W / 2 + 0.012), 0.02, 0]]);
    B.at([0, 0.05 + H + 0.037, -D / 2 + 0.01], [-1.12, 0, 0], 1, () => { // крышка из клёпок дугой, петля у задней стенки
      const n = 7, R = D / 2, th = 0.045; for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI, a1 = ((i + 1) / n) * Math.PI, lx = R * (a1 - a0) * 0.9 - 0.006; B.add(block(lx, W, th, { r: 0.01, n: 2, amp: 0.004, chip: 0.01, map: (a, b, c) => { const t = (a0 + a1) / 2 - (a / lx) * (a1 - a0 - 0.02), q = R - th / 2 + c; return [b, Math.sin(t) * q * 0.82, R - Math.cos(t) * q]; } }), pl(WOOD[0])); }
      for (const s of [-1, 1]) B.add(sheet(10, 3, (u, v) => { const t = u * Math.PI, q = (R - th) * (1 - v); return [s * (W / 2 - 0.05), Math.sin(t) * q * 0.82, R - Math.cos(t) * q]; }, 0.04), WOOD[2]);
      for (const s of [-0.37, 0, 0.37]) B.add(sweep(Array.from({ length: 9 }, (_, i) => { const t = (i / 8) * Math.PI; return [s, Math.sin(t) * (R + 0.008) * 0.82, R - Math.cos(t) * (R + 0.008)]; }), { r: [0.012, 0.045], seg: 8, n: 16, shape: (a) => 1 }), s ? BRASS : GOLD);
    });
    // монеты горкой
    const coin = lathe([[0.043, -0.007], [0.046, 0.001], [0.041, 0.007], [0.034, 0.004], [0.001, 0.005]], 10), top = (a, b) => 0.42 + 0.17 * (1 - (a / 0.44) ** 2) * (1 - 0.8 * (b / 0.25) ** 2);
    B.add(sheet(10, 8, (u, v) => { const a = mix(-0.43, 0.43, u), b = mix(-0.24, 0.24, v); return [a, top(a, b) - 0.012, b]; }), mt('#e09a2c', L.metal, { r: 0.4, m: 0.6, e: 0.3, s: 2.5 }));
    for (let i = 0; i < 190; i++) { const a = rr(-0.41, 0.41), b = rr(-0.22, 0.22); B.add(coin, tint({ ...GOLD, m: 0.8, e: 0.3 }, rr(0.85, 1.15)), [[a, top(a, b) + rr(-0.005, 0.012), b], [rr(-0.5, 0.5), rr(0, 3), rr(-0.5, 0.5)], 1]); }
    for (const [a, b, c, e] of [[0.2, 0.05, '#ff4a4a', 1], [-0.22, 0.08, '#58e0ff', 1.2], [-0.05, -0.08, '#7dff8a', 1]]) B.add(lathe([[0.001, -0.05], [0.045, 0.0], [0.034, 0.028], [0.001, 0.03]], 6, { flat: true }), mt(c, 0, { r: 0.08, e: e * 0.6, b: 0 }), [[a, top(a, b) + 0.045, b], [0.6, a * 9, 0.4], 1]);
  });
}
