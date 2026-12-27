// Mason and carpenter: beacon, ruins with an arch. Each stone separate, beveled, joints recessed.
import { V, M, node, at, tm, mirror, U, sub, isect, cut, offset, disp, ball, ell, box, poly, fell, cone, tube, bez, prism, limb, torus, smax, smin, mix, clamp, ss, hex, rng, noise3 } from './core.js';
const TAU = 6.28318, GAP = 0.011;
const STONES = ['#8a8c9c', '#757889', '#9a98a4', '#80798a', '#948b8c', '#6d7384'];
const tint = (h, R, a = 0.13) => { const c = hex(h), k = 1 + R.r(-a, a); return [c[0] * k * (1 + R.r(-0.05, 0.05)), c[1] * k, c[2] * k * (1 + R.r(-0.05, 0.05))]; };
// stone: planes + jagged face side + chips
function stone(PL, r, R, o = {}) {
  const P = PL.map((p) => [...p]), k = o.k ?? 0.022, f = o.front; // front: {z, hx, hy}
  if (f) { const n = R() < 0.5 ? 2 : 3; for (let i = 0; i < n; i++) { const a = R.r(0, TAU), t = R.r(0.03, 0.09), nx = Math.cos(a) * t, ny = Math.sin(a) * t, l = Math.hypot(nx, ny, 1); P.push([nx, ny, 1, (f.z - R.r(0, 0.012)) * 1]); } }
  let n = poly(P, k, r, o.c || [0, 0, 0]); const q = [];
  if (f) for (let i = 0; i < (o.chips ?? 2); i++) { const sx = R() < 0.5 ? -1 : 1, sy = R() < 0.5 ? -1 : 1, d = V.norm([sx * R.r(0.3, 1), sy * R.r(0.3, 1), R.r(0.6, 1.3)]); q.push([...d, d[0] * sx * f.hx + d[1] * sy * f.hy + d[2] * f.z - R.r(0.02, 0.075)]); }
  return q.length ? cut(0.012, n, q) : n;
}
const blk = (hx, hy, hz, R, o = {}) => { const j = () => R.r(-0.02, 0.02); return stone([[1, j(), j(), hx], [-1, j(), j(), hx], [j(), 1, j(), hy], [j(), -1, j(), hy], [0, 0, -1, hz]], Math.hypot(hx, hy, hz) * 1.05, R, { front: { z: hz, hx, hy }, ...o }); };
const S = (n, X, R, o = {}) => ({ n: tm(n, X), X, mat: 'stone', col: tint(R.pick(o.pal || STONES), R), h: 0.0185, tris: 150, wear: 0.032, seed: R.r(0, 50), ...o });
const W = (n, X, o = {}) => ({ n: tm(n, X), X, mat: 'wood', h: 0.0155, tris: 110, wear: 0.022, seed: (o.sd || 0) * 1.7, ...o });
const beam = (a, b, w, d, o = {}) => { const dd = V.sub(b, a), L = V.len(dd), X = M.frame(V.mix(a, b, 0.5), dd, o.z || [0, 0, 1]); return W(box(w, L / 2 - (o.short || 0), d, o.k || 0.012), X, o); };

export function tower() {
  const p = [], R = rng(21), rad = (y) => 1.5 - (y - 0.3) * 0.128, slope = 0.127;
  const polar = (a, r, y, ry = 0) => M.euler([Math.sin(a) * r, y, Math.cos(a) * r], [0, a + ry, 0]);
  // openings: {a, y0 bottom, w half width, s height to springing, ring frame thickness}
  const door = { a: 0.55, y0: 0.32, w: 0.36, s: 0.86, ring: 0.2, r: 1.5, dep: 0.12 }, win = { a: -0.3, y0: 2.42, w: 0.17, s: 0.34, ring: 0.13, r: 1.24, dep: 0.09 }, win2 = { a: 1.55, y0: 1.75, w: 0.15, s: 0.28, ring: 0.12, r: 1.32, dep: 0.08 }, ports = [door, win, win2];
  for (const d of ports) { d.X = polar(d.a, 0, d.y0); const sh = (e) => { const F = (x, y, z) => { const v = y - d.s; return (v > 0 ? Math.hypot(x, v) : Math.abs(x)) - d.w - e; }; return tm(node((x, y, z) => smax(smax(F(x, y, z), -y - (e > 0.05 ? 0.0 : 0), 0.002), 0.4 - z, 0.002), [0, d.s / 2, d.r], 1.4), d.X); }; d.open = sh(0); d.hole = sh(d.ring + 0.012); d.hole.far = d; }
  const nearPort = (a, y, w) => ports.some((d) => Math.abs(Math.atan2(Math.sin(a - d.a), Math.cos(a - d.a))) * d.r < d.w + d.ring + w + 0.1 && y > d.y0 - 0.45 && y < d.y0 + d.s + d.w + d.ring + 0.4);
  const ringStone = (a, w, y0, y1, r, dep, o = {}) => { // ring masonry wedge
    const yc = (y0 + y1) / 2, hh = (y1 - y0) / 2, X = polar(a, r, yc), cw = Math.cos(w), sw = Math.sin(w), hx = r * Math.tan(w);
    const pl = [[cw, 0, -sw, sw * r - GAP / 2], [-cw, 0, -sw, sw * r - GAP / 2], [0, 1, 0, hh - GAP / 2], [0, -1, 0, hh - GAP / 2], [0, 0, -1, dep]]; const bow = r * (1 - cw), sl = o.sl ?? slope;
    pl.push([Math.sin(w * 0.55), sl, Math.cos(w * 0.55), 0.0 + bow * 0.3 + (o.out || 0)], [-Math.sin(w * 0.55), sl, Math.cos(w * 0.55), 0.0 + bow * 0.3 + (o.out || 0)]);
    let n = stone(pl, Math.hypot(hx, hh, dep) * 1.15, R, { front: { z: (o.out || 0) + R.r(-0.012, 0.028) + 0.02, hx, hy: hh }, chips: o.chips ?? 2, ...o.st }); n = tm(n, X);
    if (nearPort(a, yc, hx)) { n = sub(0.012, n, ...ports.map((d) => d.hole)); }
    return { n, X, mat: 'stone', col: tint(R.pick(STONES), R), h: 0.0195, tris: o.tris || 130, wear: 0.034, seed: R.r(0, 50), min: true, ...o.x };
  };
  // mortar: a cone slightly deeper than the stone faces
  let core = at(prism(3.72, rad(0.3) - 0.055, rad(4.02) - 0.055, 28, 0.02), [0, 0.3, 0]); core = sub(0.01, core, ...ports.map((d) => d.open)); p.push({ n: core, mat: 'stone', col: '#4b4654', h: 0.05, tris: 1100, wear: 0.05, cull: 0.05 });
  // plinth
  for (let l = 0; l < 2; l++) { const n = 15, r = l ? 1.66 : 1.78, y0 = l ? 0.19 : -0.12, y1 = l ? 0.42 : 0.19; for (let i = 0; i < n; i++) { const a = ((i + l * 0.5) / n) * TAU; if (l && Math.abs(Math.atan2(Math.sin(a - door.a), Math.cos(a - door.a))) < 0.3) continue; p.push(ringStone(a, Math.PI / n, y0, y1, r, 0.36, { sl: 0.05, out: 0, tris: 150, st: { k: 0.045 } })); } }
  // bonded masonry rows
  const rows = 11, y0 = 0.42, y1 = 3.94, hs = Array.from({ length: rows }, () => R.r(0.86, 1.14)), sum = hs.reduce((a, b) => a + b, 0); let y = y0;
  for (let l = 0; l < rows; l++) { const h = (hs[l] / sum) * (y1 - y0), n = 14, r = rad(y + h / 2), off = (l % 2) * 0.5; const c = Array.from({ length: n + 1 }, (_, i) => (i === n ? 0 : R.r(-0.13, 0.13))); c[n] = c[0]; for (let i = 0; i < n; i++) { const a0 = ((i + c[i] + off) / n) * TAU, a1 = ((i + 1 + c[i + 1] + off) / n) * TAU; p.push(ringStone((a0 + a1) / 2, (a1 - a0) / 2, y, y + h, r, 0.2)); } y += h; }
  // portals: jambs, fan of wedge stones, keystone, sill
  for (const d of ports) {
    const zf = d.r + d.dep, zb = 0.3, wall = (yy) => 0; const PX = d.X; const n = d === door ? 3 : 2;
    const zl = (yy) => rad(d.y0 + yy) + d.dep * 0.62;
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const h = d.s / n, yc = (i + 0.5) * h, ex = i % 2 ? 0 : 0; const X = M.mul(PX, M.euler([s * (d.w + d.ring / 2), yc, zl(yc) - 0.16], [0, 0, 0])); p.push(S(blk(d.ring / 2 - 0.004, h / 2 - 0.005, 0.16, R, { chips: 1 }), X, R, { tris: 130, pal: ['#a9a3a4', '#9b96a0', '#b0a79f'] })); }
    const m = d === door ? 7 : 5; for (let i = 0; i < m; i++) { const key = i === (m - 1) / 2, a = ((i + 0.5) / m - 0.5) * Math.PI, w = Math.PI / m / 2, r0 = d.w, r1 = d.w + d.ring + (key ? 0.05 : 0), rc = (r0 + r1) / 2, yc = d.s + Math.cos(a) * rc, X = M.mul(PX, M.euler([Math.sin(a) * rc, yc, zl(d.s + d.w * 0.6) - 0.15 + (key ? 0.03 : 0)], [0, 0, -a])); p.push(S(wedge(w, rc, (r1 - r0) / 2, 0.16, R, key), X, R, { tris: 140, pal: ['#a9a3a4', '#9b96a0', '#b0a79f'] })); }
    if (d !== door) { p.push(S(blk(d.w + d.ring + 0.05, 0.055, 0.2, R, { chips: 1 }), M.mul(PX, M.euler([0, -0.06, zl(0) - 0.13], [0.05, 0, 0])), R, { tris: 130, pal: ['#a9a3a4'] }));
      const zg = zl(0.2) - 0.24, bar = (a, b, w) => p.push(beam(M.pt(PX, a), M.pt(PX, b), w, 0.018, { z: V.sub(M.pt(PX, [0, 0, 1]), M.pt(PX, [0, 0, 0])), col: '#6b4529', tris: 60, h: 0.0115, sd: R.r(0, 9) }));
      bar([0, 0, zg], [0, d.s + d.w, zg], 0.016); bar([-d.w, d.s * 0.62, zg + 0.002], [-0.017, d.s * 0.62, zg + 0.002], 0.014); bar([0.017, d.s * 0.62, zg + 0.002], [d.w, d.s * 0.62, zg + 0.002], 0.014);
      for (const s of [-1, 1]) bar([s * (d.w - 0.012), 0, zg], [s * (d.w - 0.012), d.s + 0.06, zg], 0.018);
      p.push({ n: isect(0.002, tm(at(box(d.w, d.s, 0.012, 0.004), [0, d.s * 0.75, zg - 0.02]), PX), tm(node((x, y, z) => { const v = y - d.s; return (v > 0 ? Math.hypot(x, v) : Math.abs(x)) - d.w - 0.015; }, [0, 0.2, 1], 2), PX)), mat: 'plain', col: '#ffffff', layer: 'window', h: 0.012, tris: 60, noAO: true, cull: false });
      // shutters
      for (const s of [-1, 1]) { const SX = M.mul(PX, M.euler([s * (d.w + d.ring + 0.1), 0.02, zl(0.2) - 0.02], [0, s * 0.35, 0])); for (let k = 0; k < 3; k++) p.push(W(box(0.036, d.s * 0.62, 0.014, 0.009), M.mul(SX, M.euler([(k - 1) * 0.075, d.s * 0.62, 0])), { col: '#3f6f78', tris: 70, h: 0.0105, sd: k + s * 3, wear: 0.016 })); for (const q of [0.22, 0.98]) p.push(W(box(0.014, 0.105, 0.012, 0.008), M.mul(SX, M.euler([0, d.s * q, 0.027], [0, 0, 1.5708])), { col: '#34596a', tris: 60, h: 0.0095, sd: q * 9, wear: 0.014 })); }
    }
  }
  { // plank door
    const d = door, z = rad(0.9) - 0.13, clip = tm(node((x, y, z) => { const v = y - d.s; return (v > 0 ? Math.hypot(x, v) : Math.abs(x)) - d.w + 0.012; }, [0, 0.6, z], 2), d.X); const pw = (d.w * 2) / 5;
    for (let i = 0; i < 5; i++) { const X = M.mul(d.X, M.euler([(i - 2) * pw, 0.62, z + R.r(-0.006, 0.006)])); p.push({ ...W(box(pw / 2 - 0.004, 0.62, 0.03, 0.014), X, { col: R.pick(['#7a4b2c', '#6b4228', '#855534']), tris: 170, sd: i }), n: isect(0.006, tm(box(pw / 2 - 0.004, 0.62, 0.03, 0.014), X), clip) }); }
    for (const yy of [0.26, 0.86]) { const X = M.mul(d.X, M.euler([-0.05, yy, z + 0.043])); p.push({ n: tm(U(0.012, box(0.24, 0.03, 0.01, 0.008), at(fell(0.05, 0.05, 0.014, 12, 0.006, 3), [0.25, 0, 0])), X), X, mat: 'metal', col: '#4a4650', h: 0.0095, tris: 190, wear: 0.014 }); for (const x of [-0.22, -0.07, 0.08]) p.push({ n: tm(at(ell(0.016, 0.016, 0.012), [x, 0, 0.013]), X), X, mat: 'metal', col: '#6a6670', h: 0.008, tris: 40, wear: 0.01 }); }
    p.push({ n: tm(at(node((x, y, z) => Math.hypot(Math.hypot(x, y) - 0.052, z) - 0.0105, [0, 0, 0], 0.07), [0.2, 0.53, z + 0.05]), d.X), mat: 'metal', col: '#c98f3c', h: 0.0085, tris: 160, wear: 0.01 }, { n: tm(at(fell(0.03, 0.03, 0.02, 10, 0.008, 2), [0.2, 0.59, z + 0.036]), d.X), mat: 'metal', col: '#c98f3c', h: 0.0085, tris: 50, wear: 0.01 });
    p.push(S(blk(0.52, 0.09, 0.4, R, { chips: 2, k: 0.03 }), M.mul(d.X, M.euler([0, -0.1, 1.58])), R, { tris: 180, pal: ['#a9a3a4'] }), S(blk(0.66, 0.08, 0.22, R, { chips: 2, k: 0.03 }), M.mul(d.X, M.euler([0.02, -0.26, 2.06], [0, 0.03, 0])), R, { tris: 180, pal: ['#9b96a0'] }));
  }
  // cornice and corbels
  for (let i = 0; i < 16; i++) p.push(ringStone(((i + 0.5) / 16) * TAU, Math.PI / 16, 3.94, 4.1, 1.17, 0.3, { sl: -0.12, tris: 100, chips: 1 }));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.13, X = polar(a, 1.04, 3.76); const prof = node((x, y, z) => { const c = Math.hypot(z - 0.42, y + 0.3) - 0.36; return smax(smax(smax(Math.abs(x) - 0.055, y - 0.17, 0.016), smax(z - 0.36, -z - 0.05, 0.016), 0.016), smax(-c, -y - 0.34, 0.01), 0.016); }, [0, -0.05, 0.16], 0.36); p.push(W(prof, X, { col: '#6b4228', tris: 190, h: 0.0145, sd: i, uvw: undefined })); }
  // deck, framing, railing
  const RY = 4.17; for (let i = 0; i < 28; i++) { const a = ((i + 0.5) / 28) * TAU, w = Math.PI / 28, rc = 1.12, X = polar(a, rc, RY - 0.035), cw = Math.cos(w), sw = Math.sin(w); const XX = M.mul(X, M.euler([0, 0, 0], [1.5708, 0, 0])); p.push({ n: tm(poly([[cw, 0, -sw, sw * rc - 0.005], [-cw, 0, -sw, sw * rc - 0.005], [0, 1, 0, 0.035 + R.r(-0.004, 0.004)], [0, -1, 0, 0.035], [0, 0, 1, 0.34 + R.r(-0.012, 0.012)], [0, 0, -1, 0.5]], 0.012, 0.6), X), X: XX, mat: 'wood', col: tint(R.pick(['#8a5a36', '#7b4d30', '#966640']), R), h: 0.0155, tris: 80, wear: 0.02, seed: i * 1.3 }); }
  const NP = 12, rp = 1.36; const pt = (i, y, r = rp) => { const a = (i / NP) * TAU + 0.13; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
  for (let i = 0; i < NP; i++) { const a = (i / NP) * TAU + 0.13; p.push(W(U(0.008, box(0.042, 0.27, 0.042, 0.012), at(fell(0.062, 0.045, 0.062, 12, 0.012, 3), [0, 0.3, 0]), at(box(0.055, 0.03, 0.055, 0.012), [0, -0.23, 0])), polar(a, rp, RY + 0.27), { col: '#7b4d30', tris: 170, h: 0.0125, sd: i }));
    for (const [yy, w] of [[RY + 0.46, 0.032], [RY + 0.2, 0.024]]) p.push(beam(pt(i, yy), pt(i + 1, yy), w, w * 0.8, { short: 0.043, col: '#8a5a36', tris: 60, h: 0.0115, sd: i + yy, z: [0, 1, 0] })); const mid = V.mix(pt(i, 0), pt(i + 1, 0), 0.5); p.push(beam([mid[0], RY + 0.222, mid[2]], [mid[0], RY + 0.43, mid[2]], 0.02, 0.02, { col: '#8a5a36', tris: 44, h: 0.0105, sd: i * 3 })); }
  // lantern room
  const oct = (r0, r1, a, c, k = 0.014) => at(prism(c - a, r0, r1, 8, k, { ph: TAU / 16 }), [0, a, 0]), LY = 4.17, MT = (n, col, o = {}) => ({ n, mat: 'metal', col, h: 0.0155, tris: 240, wear: 0.022, ...o });
  p.push({ n: oct(0.64, 0.6, LY, LY + 0.2, 0.02), mat: 'stone', col: '#8a8c9c', h: 0.02, tris: 200, wear: 0.03 }, MT(oct(0.66, 0.63, LY + 0.2, LY + 0.27), '#4a4650')); const gy0 = LY + 0.27, gy1 = 5.42;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, q = [Math.sin(a) * 0.585, 0, Math.cos(a) * 0.585]; p.push({ ...beam([q[0], gy0, q[2]], [q[0], gy1, q[2]], 0.03, 0.03, { z: q }), mat: 'metal', col: '#4a4650', tris: 90, h: 0.0135 }); const a2 = ((i + 1) / 8) * TAU, q2 = [Math.sin(a2) * 0.585, 0, Math.cos(a2) * 0.585]; p.push({ ...beam([q[0], gy0 + 0.72, q[2]], [q2[0], gy0 + 0.72, q2[2]], 0.017, 0.017, { short: 0.032, z: [0, 1, 0] }), mat: 'metal', col: '#4a4650', tris: 44, h: 0.0095 }); }
  p.push(MT(oct(0.67, 0.72, gy1, gy1 + 0.07), '#4a4650'), { n: oct(0.55, 0.55, gy0 + 0.004, gy1 - 0.004), mat: 'plain', col: '#ffffff', layer: 'glass', h: 0.05, tris: 40, noAO: true, cull: false });
  // lens: faceted rings in a brass frame
  const LC = 4.98; p.push(MT(oct(0.2, 0.13, gy0, gy0 + 0.13), '#c98f3c', { tris: 120 })); p.push({ n: at(prism(0.4, 0.27, 0.27, 10, 0.02, { bulge: 0.06 }), [0, LC - 0.2, 0]), mat: 'gem', col: '#ffffff', layer: 'lens', h: 0.02, tris: 200, wear: 0.03, noAO: true }); for (const s of [-1, 1]) { p.push({ n: at(prism(0.15, s > 0 ? 0.24 : 0.13, s > 0 ? 0.13 : 0.24, 10, 0.02), [0, LC + (s > 0 ? 0.225 : -0.375), 0]), mat: 'gem', col: '#ffffff', layer: 'lens', h: 0.018, tris: 120, wear: 0.03, noAO: true }, MT(at(prism(0.026, 0.275, 0.275, 10, 0.008), [0, LC + s * 0.212 - 0.013, 0]), '#c98f3c', { tris: 100, h: 0.0115 })); }
  // roof: shingles in rows
  const ry0 = gy1 + 0.05, RH = 0.98, RR = 1.04, sl = Math.atan2(RH, RR - 0.09), rows2 = 8; p.push({ n: at(prism(RH, RR - 0.07, 0.05, 12, 0.02), [0, ry0, 0]), mat: 'wood', col: '#3c2320', h: 0.03, tris: 100, wear: 0.02 });
  const slen = Math.hypot(RH, RR - 0.09); for (let l = 0; l < rows2; l++) { const t = l / rows2, r = mix(RR + 0.02, 0.12, t), n = Math.max(6, Math.round(24 * (1 - t * 0.78))), L = slen / rows2; for (let i = 0; i < n; i++) { const a = ((i + (l % 2) * 0.5) / n) * TAU, w = (Math.PI * r) / n, X = M.mul(polar(a, r, ry0 + t * RH), M.euler([0, 0, 0], [-(Math.PI / 2 - sl), 0, 0])), hy = L * 0.66; const red = tint(R.pick(['#b14a34', '#9c3d2e', '#c25a3c', '#8c3730']), R, 0.16); p.push({ n: tm(at(poly([[1, 0.03, 0, w - 0.005], [-1, 0.03, 0, w - 0.005], [0, 1, 0, hy], [0, -1, 0, hy + R.r(-0.012, 0.012)], [R.r(0.3, 0.7), -1, 0, hy + 0.028], [-R.r(0.3, 0.7), -1, 0, hy + 0.028], [0, 0, 1, 0.017], [0, 0, -1, 0.017]], 0.011, Math.hypot(w, hy) * 1.1), [0, hy * 0.72, 0.042], [0.09, 0, R.r(-0.035, 0.035)]), X), X, mat: 'wood', col: red, h: 0.0135, tris: 56, wear: 0.02, seed: R.r(0, 30), cull: false }); } }
  p.push(MT(at(U(0.01, prism(0.12, 0.13, 0.06, 8, 0.012), at(ell(0.085, 0.085, 0.085), [0, 0.18, 0]), cone([0, 0.25, 0], [0, 0.44, 0], 0.022, 0.006)), [0, ry0 + RH - 0.05, 0]), '#d9a441', { h: 0.012, tris: 260, wear: 0.02 }));
  return p.filter((q) => q.n);
}
function wedge(w, rc, hr, hz, R, key) { // arch wedge stone: local y is radially outward
  const cw = Math.cos(w), sw = Math.sin(w), g = 0.0045; return stone([[cw, -sw, 0, sw * rc - g], [-cw, -sw, 0, sw * rc - g], [0, 1, 0, hr], [0, -1, 0, hr], [0, 0, -1, hz]], Math.hypot((rc + hr) * Math.tan(w), hr, hz) * 1.08, R, { front: { z: hz, hx: rc * sw, hy: hr }, chips: key ? 0 : 1 });
}
export function ruins() {
  const p = [], R = rng(33), D = 0.4, hw = 1.0, SP = 2.12, RI = 1.0, RO = 1.44, LX = (x, y, z, r = [0, 0, 0]) => M.euler([x, y, z], r); const warm = ['#a49a96', '#97929c', '#8b8794', '#aca398', '#7f7d8c'];
  const two = (n, X, o) => p.push(S(n, X, R, { pal: warm, ...o }));
  // both sides are faces: a block with a split face front and back
  const b2 = (hx, hy, hz, o = {}) => cut(0.014, blk(hx, hy, hz, R, { chips: o.chips ?? 2, k: o.k }), [[R.r(-0.06, 0.06), R.r(-0.05, 0.05), -1, hz - 0.006], ...(o.cut || [])]);
  for (const s of [-1, 1]) { // pylons
    two(b2(0.5, 0.14, D + 0.13, { k: 0.04 }), LX(s * (hw + 0.36), 0.1, 0), { tris: 190 }); two(b2(0.43, 0.07, D + 0.06, { k: 0.05 }), LX(s * (hw + 0.36), 0.315, 0), { tris: 160 });
    const ys = [0.39, 0.75, 1.08, 1.44, 1.8]; for (let i = 0; i < 4; i++) { const a = ys[i], b = ys[i + 1], h = (b - a) / 2 - 0.005, yc = (a + b) / 2, x0 = s > 0 ? hw : -hw - 0.72; if (i % 2) two(b2(0.355, h, D), LX(x0 + 0.36, yc, 0), { tris: 190 }); else { const q = R.r(0.32, 0.4); two(b2(q / 2 - 0.005, h, D), LX(x0 + q / 2, yc, 0), { tris: 170 }); two(b2((0.72 - q) / 2 - 0.005, h, D), LX(x0 + q + (0.72 - q) / 2, yc, 0), { tris: 170 }); } }
    // capital: shelf, chamfer, slab
    two(U(0.012, at(poly([[1, 0, 0, 0.46], [-1, 0, 0, 0.46], [0, 0, 1, D + 0.1], [0, 0, -1, D + 0.1], [0, 1, 0, 0.055], [0, -1, 0, 0.055]], 0.03, 0.75), [0, 0.1, 0]), at(poly([[1, -0.75, 0, 0.36], [-1, -0.75, 0, 0.36], [0, -0.75, 1, D], [0, -0.75, -1, D], [0, 1, 0, 0.08], [0, -1, 0, 0.09]], 0.02, 0.75), [0, -0.03, 0]), at(box(0.385, 0.035, D + 0.03, 0.03), [0, -0.125, 0])), LX(s * (hw + 0.36), 1.955, 0), { tris: 420, wear: 0.028 });
  }
  // arch: 13 wedge stones, the keystone protrudes
  const N = 13; for (let i = 0; i < N; i++) { const a = ((i + 0.5) / N - 0.5) * Math.PI, key = i === 6, w = Math.PI / N / 2, ro = RO + (key ? 0.1 : 0), rc = (RI + ro) / 2 - (key ? 0.02 : 0), sag = [0, 0, 0, 0, 0, 0, -0.022, 0.0, 0, 0, 0, 0, 0][i], hz = D - 0.01 + (key ? 0.055 : R.r(-0.012, 0.012)); let n = cut(0.014, wedge(w, rc, (ro - RI) / 2 - 0.004, hz, R, key), [[0, 0, -1, hz]]); if (key) n = sub(0.012, n, at(ell(0.05, 0.05, 0.03), [0, 0.06, hz + 0.004]), ...[0, 1, 2, 3, 4, 5].map((k) => at(ell(0.016, 0.03, 0.02), [Math.sin(k * 1.047) * 0.088, 0.06 + Math.cos(k * 1.047) * 0.088, hz + 0.002], [0, 0, -k * 1.047]))); p.push(S(n, LX(Math.sin(a) * rc, SP + Math.cos(a) * rc + sag, 0, [0, 0, -a]), R, { pal: key ? ['#bcae9c'] : warm, tris: key ? 420 : 170, h: key ? 0.013 : 0.0185 })); }
  // wall: rows, left part higher, right crumbled into steps
  const cutArc = (n) => sub(0.012, n, node((x, y, z) => (y > SP - 0.2 ? Math.hypot(x, y - SP) : 9) - RO - 0.012, [0, SP + 0.6, 0], 1.7)); const cz = D - 0.06;
  const row = (y0, y1, x0, x1, first) => { let x = x0; const h = (y1 - y0) / 2; let i = 0; while (x < x1 - 0.12) { let w = i === 0 && first ? first : R.r(0.42, 0.66); if (x1 - x - w < 0.26) w = x1 - x; const X = LX(x + w / 2, (y0 + y1) / 2, R.r(-0.012, 0.012), [0, R.r(-0.01, 0.01), 0]); let n = tm(b2(w / 2 - 0.006, h - 0.005, cz), X); if (y1 > SP - 0.05 && x < RO && x + w > -RO) { n = cutArc(n); const cx = x + w / 2, cyy = (y0 + y1) / 2; let inside = 0; for (const [a, b] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4], [0, 0]]) if (Math.hypot(cx + a * w, cyy + b * h * 2 - SP) > RO + 0.03) inside++; if (inside < 2) { x += w; i++; continue; } } p.push({ ...S(blk(1, 1, 1, R), X, R, { pal: warm, tris: 180 }), n }); x += w; i++; } };
  row(2.115, 2.44, -1.82, -1.3, 0.52); row(2.115, 2.44, 1.3, 1.8, 0.5); row(2.44, 2.8, -1.8, -1.1); row(2.44, 2.78, 1.22, 1.7, 0.48); row(2.8, 3.14, -1.8, -0.62); row(3.14, 3.46, -1.78, -0.9);
  p.push({ n: cutArc(U(0, at(box(0.45, 0.62, cz - 0.045, 0.03), [-1.32, 2.76, 0]), at(box(0.3, 0.26, cz - 0.03, 0.03), [-1.05, 3.2, 0]), at(box(0.2, 0.26, cz - 0.07, 0.03), [1.5, 2.4, 0]))), mat: 'stone', col: '#7b7480', h: 0.03, tris: 220, wear: 0.03 });
  // top above the keystone: cornice stones survived on the left
  two(b2(0.42, 0.075, D + 0.05), LX(-1.36, 3.54, 0, [0, 0, 0.012]), { tris: 170 });
  // wall continuing right, in steps
  const rg = [[-0.12, 0.3, 4.1], [0.3, 0.66, 3.75], [0.66, 0.98, 3.35], [0.98, 1.34, 2.75], [1.34, 1.66, 2.3]]; rg.forEach(([a, b, x1], i) => row(a, b, hw + 0.735 + (i === 0 ? 0.13 : 0), x1, i % 2 ? 0.34 : 0.56)); const lg = [[-0.12, 0.3, -2.75], [0.3, 0.66, -2.4]]; lg.forEach(([a, b, x0]) => row(a, b, x0, -hw - 0.735 - (a < 0 ? 0.13 : 0)));
  // fallen stones under the breach
  const fall = [[0.35, 0.15, 0.95, [0.12, 0.5, 0.06], 0], [-0.45, 0.2, 1.5, [1.5, 0.35, 0.12], 1], [1.15, 0.15, 1.4, [0.04, 1.1, 0.03], 0], [1.2, 0.435, 1.38, [0.02, 0.4, 0.04], 2], [1.95, 0.12, 0.95, [0.06, -0.3, -0.1], 2], [2.65, 0.14, 0.95, [0.05, 0.7, 0.08], 0], [-1.45, 0.12, 1.3, [0.1, 0.9, -0.05], 2], [3.3, 0.11, 0.8, [0.15, 0.2, 0.05], 2], [0.1, 0.13, -1.0, [0.1, 0.5, 0.1], 0], [0.45, 0.15, 2.0, [1.5, 1.4, 0.1], 1]];
  for (const [x, y, z, r, k] of fall) { const n = k === 1 ? cut(0.014, wedge(Math.PI / 26, 1.22, 0.215, 0.36, R), [[0, 0, -1, 0.34]]) : k === 2 ? b2(R.r(0.15, 0.2), R.r(0.11, 0.14), R.r(0.14, 0.2), { cut: [V.norm([0.6, 0.7, 0.3]).concat(0.15)] }) : b2(R.r(0.24, 0.29), 0.165, R.r(0.22, 0.28), { cut: [V.norm([-0.7, 0.6, 0.5]).concat(0.26)] }); two(n, LX(x, y, z, r), { tris: 190 }); }
  for (let i = 0; i < 26; i++) { const r = R.r(0.035, 0.085); two(fell(r, r * 0.75, r * 0.9, 10, 0.012, i + 1, 0.6), LX(R.r(-0.8, 3.2), r * 0.35, R.r(0.55, 1.75), [0, R.r(0, 6), 0]), { tris: 60, h: 0.0145 }); }
  return p;
}
