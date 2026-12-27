// F2 beacon: ring masonry with portals, balcony, lantern room with a lens, shingle roof. One model for cold and warm: the renderer lights the lens and windows.
import { at, box, cone, cut, define, ell, fell, isect, M, mix, node, poly, prism, rng, smax, stone, sub, TAU, tint, tm, U, V, type Frame, type Part, type Rng, type Sdf, type V3 } from '../kit/index.ts';
import { batten, board, BRASS, GOLD, iron, IRON, SLATE, wood } from './lib.ts';
import { wedge } from './stones.ts';

const PALE = ['#a9a3a4', '#9b96a0', '#b0a79f'], SLOPE = 0.127, rad = (y: number): number => 1.5 - (y - 0.3) * 0.128;
const polar = (a: number, r: number, y: number): Frame => M.euler([Math.sin(a) * r, y, Math.cos(a) * r], [0, a, 0]);
type Port = { a: number; y0: number; w: number; s: number; ring: number; r: number; dep: number };
const door: Port = { a: 0.4, y0: 0.32, w: 0.38, s: 0.98, ring: 0.2, r: 1.5, dep: 0.12 }, windows: Port[] = [{ a: -0.45, y0: 2.42, w: 0.17, s: 0.34, ring: 0.13, r: 1.24, dep: 0.09 }, { a: 1.4, y0: 1.9, w: 0.15, s: 0.28, ring: 0.12, r: 1.32, dep: 0.08 }], PORTS = [door, ...windows];
/** Opening with a semicircular top, widened by e, in beacon axes. */
const arch = (d: Port, e: number): Sdf => tm(node((x, y, z) => { const v = y - d.s; return smax(smax((v > 0 ? Math.hypot(x, v) : Math.abs(x)) - d.w - e, -y, 0.002), 0.4 - z, 0.002); }, [0, d.s / 2, d.r], 1.4), polar(d.a, 0, d.y0));
const OPEN = PORTS.map((d) => arch(d, 0)), HOLE = PORTS.map((d) => arch(d, d.ring + 0.012));
const turn = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Ring masonry stone: a wedge with a two-sided face. */
function ringStone(R: Rng, a: number, w: number, y0: number, y1: number, r: number, dep: number, tris: number, o: { slope?: number; k?: number } = {}): Part | null {
  const yc = (y0 + y1) / 2, hh = (y1 - y0) / 2, X = polar(a, r, yc), c = Math.cos(w), s = Math.sin(w), hx = r * Math.tan(w), bow = r * (1 - c) * 0.3 + 0.012, sl = o.slope ?? SLOPE;
  const P: number[][] = [[c, 0, -s, s * r - 0.0055], [-c, 0, -s, s * r - 0.0055], [0, 1, 0, hh - 0.0055], [0, -1, 0, hh - 0.0055], [0, 0, -1, dep], [Math.sin(w * 0.55), sl, Math.cos(w * 0.55), bow + R.r(-0.01, 0.012)], [-Math.sin(w * 0.55), sl, Math.cos(w * 0.55), bow + R.r(-0.01, 0.012)]];
  const chip = V.norm([R.pick([-1, 1]) * R.r(0.3, 1), R.pick([-1, 1]) * R.r(0.3, 1), R.r(0.6, 1.2)]);
  let n = tm(cut(0.013, poly(P as unknown as V3[], o.k ?? 0.022, Math.hypot(hx, hh, dep) * 1.15), [[...chip, Math.abs(chip[0]) * hx + Math.abs(chip[1]) * hh - R.r(0.02, 0.06)]]), X);
  const near = PORTS.map((_, i) => i).filter((i) => turn(a, PORTS[i].a) * PORTS[i].r < PORTS[i].w + PORTS[i].ring + hx + 0.1 && yc > PORTS[i].y0 - 0.45 && yc < PORTS[i].y0 + PORTS[i].s + PORTS[i].w + PORTS[i].ring + 0.4);
  if (near.length) {
    let out = 0;
    for (const u of [-0.8, -0.4, 0, 0.4, 0.8]) for (const v of [-0.7, 0, 0.7]) { const q = M.pt(X, [u * hx, v * hh, 0]); if (near.every((i) => HOLE[i].f(q[0], q[1], q[2]) > 0.01)) out++; }
    if (out < 6) return null;
    tris = Math.round(tris * 1.4);
    n = sub(0.012, n, ...near.map((i) => HOLE[i]));
  }
  return { name: 'spawn', n, X, mat: 'stone', col: tint(R.pick(SLATE), R), h: 0.022, tris, wear: 0.034, seed: R.r(0, 50) };
}

function body(k: number): Part[] {
  const R = rng(21), p: (Part | null)[] = [], t = (n: number): number => Math.max(14, Math.round(n * k));
  p.push({ name: 'mortar', n: sub(0.01, at(prism(3.72, rad(0.3) - 0.055, rad(4.02) - 0.055, 28, 0.02), [0, 0.3, 0]), ...OPEN), mat: 'stone', col: '#4b4654', h: 0.05, tris: t(500), wear: 0.05, cull: 0.05, moss: 0.4 });
  for (let l = 0; l < 2; l++) for (let i = 0; i < 15; i++) { const a = ((i + l * 0.5) / 15) * TAU; if (l && turn(a, door.a) < 0.3) continue; p.push(ringStone(R, a, Math.PI / 15, l ? 0.19 : -0.12, l ? 0.42 : 0.19, l ? 1.66 : 1.78, 0.36, t(110), { slope: 0.05, k: 0.045 })); }
  const rows = Array.from({ length: 11 }, () => R.r(0.86, 1.14)), sum = rows.reduce((a, b) => a + b, 0);
  let y = 0.42;
  rows.forEach((v, l) => {
    const h = (v / sum) * 3.52, n = 14, c = Array.from({ length: n }, () => R.r(-0.13, 0.13)), off = (l % 2) * 0.5;
    for (let i = 0; i < n; i++) { const a0 = ((i + c[i] + off) / n) * TAU, a1 = ((i + 1 + c[(i + 1) % n] + off) / n) * TAU, a = (a0 + a1) / 2; if (PORTS.some((d) => turn(a, d.a) * d.r < d.w * 0.5 && y > d.y0 && y + h < d.y0 + d.s + d.w)) continue; p.push(ringStone(R, a, (a1 - a0) / 2, y, y + h, rad(y + h / 2), 0.2, t(84))); }
    y += h;
  });
  for (let i = 0; i < 16; i++) p.push(ringStone(R, ((i + 0.5) / 16) * TAU, Math.PI / 16, 3.94, 4.1, 1.17, 0.3, t(70), { slope: -0.12 }));
  return p.filter((q) => q !== null);
}
function portal(d: Port, k: number, seed: number): Part[] {
  const R = rng(seed), p: Part[] = [], X = polar(d.a, 0, d.y0), t = (n: number): number => Math.max(14, Math.round(n * k)), big = d === door, zl = (y: number): number => rad(d.y0 + y) + d.dep * 0.62, S = (hx: number, hy: number, hz: number, Y: Frame, tris: number): Part => stone(hx, hy, hz, M.mul(X, Y), R, { colors: PALE, chips: 1, tris: t(tris), name: 'portal' });
  const n = big ? 3 : 2, m = big ? 7 : 5;
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const h = d.s / n, y = (i + 0.5) * h; p.push(S(d.ring / 2 - 0.004, h / 2 - 0.005, 0.16, M.euler([s * (d.w + d.ring / 2), y, zl(y) - 0.16]), 110)); }
  for (let i = 0; i < m; i++) { const key = i === (m - 1) / 2, a = ((i + 0.5) / m - 0.5) * Math.PI, r1 = d.w + d.ring + (key ? 0.05 : 0), rc = (d.w + r1) / 2, Y = M.mul(X, M.euler([Math.sin(a) * rc, d.s + Math.cos(a) * rc, zl(d.s + d.w * 0.6) - 0.15 + (key ? 0.03 : 0)], [0, 0, -a])); p.push({ name: 'portal', n: tm(wedge(Math.PI / m / 2, rc, (r1 - d.w) / 2, 0.16, R), Y), X: Y, mat: 'stone', col: tint(R.pick(PALE), R), h: 0.0135, tris: 150, wear: 0.03, seed: R.r(0, 50) }); }
  const inside = (w: number): Sdf => tm(node((x, y) => { const v = y - d.s; return (v > 0 ? Math.hypot(x, v) : Math.abs(x)) - w; }, [0, d.s / 2, 1.2], 2.2), X);
  if (big) {
    const z = rad(0.9) - 0.13, pw = (d.w * 2) / 5;
    for (let i = 0; i < 5; i++) { const Y = M.mul(X, M.euler([(i - 2) * pw, 0.68, z + R.r(-0.006, 0.006)])), b = wood(box(pw / 2 - 0.004, 0.68, 0.03, 0.014), Y, { name: 'door', col: R.pick(['#7a4b2c', '#6b4228', '#855534']), tris: t(110) }); p.push({ ...b, n: isect(0.006, b.n!, inside(d.w - 0.012)) }); }
    for (const y of [0.26, 0.98]) p.push(iron(U(0.012, box(0.24, 0.03, 0.012, 0.008), at(fell(0.05, 0.05, 0.016, 12, 0.006, 3), [0.25, 0, 0])), M.mul(X, M.euler([-0.05, y, z + 0.036])), { name: 'loop', tris: t(130) }));
    p.push({ name: 'ring', n: tm(at(U(0.004, node((x, y, q) => Math.hypot(Math.hypot(x, y) - 0.052, q) - 0.012, [0, 0, 0], 0.07), at(box(0.026, 0.026, 0.03, 0.01), [0, 0.055, -0.005])), [0.2, 0.53, z + 0.05]), X), mat: 'metal', col: BRASS, h: 0.0095, tris: t(140), wear: 0.01 });
    p.push(S(0.52, 0.09, 0.4, M.euler([0, -0.1, 1.58]), 130), S(0.66, 0.08, 0.26, M.euler([0.02, -0.26, 2.0], [0, 0.03, 0]), 130));
    return p;
  }
  const zg = zl(0.2) - 0.22, bar = (a: V3, b: V3, w: number): number => p.push(batten(M.pt(X, a) as unknown as V3, M.pt(X, b) as unknown as V3, w, 0.018, { z: M.dir(X, [0, 0, 1]) as unknown as V3, col: '#6b4529', name: 'mirror frame' }));
  p.push(S(d.w + d.ring + 0.05, 0.055, 0.2, M.euler([0, -0.06, zl(0) - 0.13], [0.05, 0, 0]), 100));
  bar([0, -0.01, zg], [0, d.s + d.w + 0.01, zg], 0.018); bar([-d.w - 0.01, d.s * 0.62, zg], [d.w + 0.01, d.s * 0.62, zg], 0.016);
  p.push(board(d.w + 0.03, (d.s + d.w) / 2, 0.012, M.mul(X, M.euler([0, (d.s + d.w) / 2, zg - 0.02])), { name: 'window', glow: 'window', col: '#ffffff', noAO: true }));
  for (const s of [-1, 1]) { const Y = M.mul(X, M.euler([s * (d.w + d.ring + 0.1), 0.02, zl(0.2) - 0.03], [0, s * 0.35, 0])); for (const i of [-1, 0, 1]) p.push(board(0.036, d.s * 0.62, 0.016, M.mul(Y, M.euler([i * 0.075, d.s * 0.62, 0])), { name: 'shutter', col: '#3f6f78', R, skew: 0.004 })); for (const q of [0.22, 0.98]) p.push(board(0.105, 0.016, 0.014, M.mul(Y, M.euler([0, d.s * q, 0.026])), { name: 'shutter', col: '#34596a' })); }
  return p;
}
function gallery(k: number): Part[] {
  const R = rng(22), p: Part[] = [], t = (n: number): number => Math.max(12, Math.round(n * k)), RY = 4.17, N = 12, pt = (i: number, y: number): V3 => { const a = (i / N) * TAU + 0.13; return [Math.sin(a) * 1.36, y, Math.cos(a) * 1.36]; };
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU + 0.13, brace = node((x, y, z) => { const c = Math.hypot(z - 0.42, y + 0.3) - 0.36; return smax(smax(smax(Math.abs(x) - 0.055, y - 0.17, 0.016), smax(z - 0.36, -z - 0.05, 0.016), 0.016), smax(-c, -y - 0.34, 0.01), 0.016); }, [0, -0.05, 0.16], 0.36);
    p.push(wood(brace, polar(a, 1.04, 3.96), { name: 'bracket', col: '#6b4228', tris: Math.max(70, t(110)), h: 0.016 }));
    p.push(wood(U(0.008, box(0.044, 0.27, 0.044, 0.012), at(fell(0.062, 0.045, 0.062, 12, 0.012, 3), [0, 0.3, 0])), polar(a, 1.36, RY + 0.26), { name: 'bollard', loose: true, tris: 110, h: 0.0155 }));
    for (const [y, w] of [[RY + 0.46, 0.032], [RY + 0.2, 0.024]]) p.push(batten(pt(i, y), pt(i + 1, y), w, w * 0.8, { z: [0, 1, 0], col: '#8a5a36', name: 'railing', R, skew: 0.004 }));
    const m = V.mix(pt(i, 0), pt(i + 1, 0), 0.5);
    p.push(batten([m[0], RY + 0.19, m[2]], [m[0], RY + 0.47, m[2]], 0.02, 0.02, { col: '#8a5a36', name: 'railing' }));
  }
  for (let i = 0; i < 28; i++) { const w = Math.PI / 28; p.push(board(1.44 * Math.tan(w) - 0.005, 0.42, 0.035, M.mul(polar(((i + 0.5) / 28) * TAU, 1.02, RY - 0.035 + R.r(-0.004, 0.004)), M.euler([0, 0, 0], [-1.5708, 0, 0])), { name: 'decking', col: tint(R.pick(['#8a5a36', '#7b4d30', '#966640']), R) as unknown as V3, R, skew: 0.004 })); }
  return p;
}
const LY = 4.17, G0 = LY + 0.27, G1 = 5.42, oct = (r0: number, r1: number, a: number, c: number, k = 0.014): Sdf => at(prism(c - a, r0, r1, 8, k, { ph: TAU / 16 }), [0, a, 0]);
function crownRoom(k: number): Part[] {
  const p: Part[] = [], t = (n: number): number => Math.max(12, Math.round(n * k)), I = M.id(), metal = (n: Sdf, tris: number, col = IRON): Part => iron(n, I, { h: 0.0165, tris: t(tris), wear: 0.022, col }), LC = 4.98;
  p.push({ name: 'bollard base', loose: true, n: oct(0.64, 0.6, LY - 0.03, LY + 0.2, 0.02), mat: 'stone', col: SLATE[0], h: 0.02, tris: Math.max(120, t(140)), wear: 0.03 }, { ...metal(oct(0.66, 0.63, LY + 0.19, LY + 0.27), 160), h: 0.0135, loose: true }, { ...metal(oct(0.67, 0.72, G1 - 0.01, G1 + 0.09), 190), h: 0.0145, loose: true });
  for (let i = 0; i < 8; i++) { const q = [0, 1].map((j) => { const a = ((i + j) / 8) * TAU; return [Math.sin(a) * 0.585, 0, Math.cos(a) * 0.585]; }), y = G0 + 0.72; p.push(batten([q[0][0], G0 - 0.01, q[0][2]], [q[0][0], G1 + 0.01, q[0][2]], 0.03, 0.03, { z: q[0] as unknown as V3, mat: 'metal', col: IRON, name: 'rack' }), batten([q[0][0], y, q[0][2]], [q[1][0], y, q[1][2]], 0.017, 0.017, { z: [0, 1, 0], mat: 'metal', col: IRON, name: 'rack' })); }
  p.push({ name: 'glass', n: oct(0.55, 0.55, G0 + 0.004, G1 - 0.004), glow: 'window', col: '#ffffff', group: 'glass', h: 0.05, tris: 40, noAO: true, cull: false, loose: true });
  p.push({ ...metal(oct(0.2, 0.13, G0 - 0.01, G0 + 0.17), 90, BRASS), loose: true });
  p.push({ name: 'lens', n: at(prism(0.4, 0.27, 0.27, 10, 0.02, { bulge: 0.06 }), [0, LC - 0.2, 0]), glow: 'lens', col: '#ffffff', h: 0.024, tris: t(140), noAO: true, loose: true });
  for (const s of [-1, 1]) p.push({ name: 'lens', n: at(prism(0.15, s > 0 ? 0.24 : 0.13, s > 0 ? 0.13 : 0.24, 10, 0.02), [0, LC + (s > 0 ? 0.225 : -0.375), 0]), glow: 'lens', col: '#ffffff', h: 0.02, tris: t(90), noAO: true, loose: true }, { ...metal(at(prism(0.026, 0.275, 0.275, 10, 0.008), [0, LC + s * 0.212 - 0.013, 0]), 70, BRASS), h: 0.0125, loose: true });
  return p;
}
function roof(k: number): Part[] {
  const R = rng(24), y0 = G1 + 0.05, H = 0.98, RR = 1.04, slope = Math.atan2(H, RR - 0.09), len = Math.hypot(H, RR - 0.09), rows = 8, p: Part[] = [{ name: 'roof', n: at(prism(H, RR - 0.05, 0.05, 12, 0.02), [0, y0, 0]), mat: 'wood', col: '#3c2320', h: 0.03, tris: 80, wear: 0.02, loose: true }];
  for (let l = 0; l < rows; l++) {
    const u = l / rows, r = mix(RR + 0.02, 0.12, u), n = Math.max(6, Math.round(21 * (1 - u * 0.78))), hy = (len / rows) * 0.66;
    for (let i = 0; i < n; i++) { const w = (Math.PI * r) / n, X = M.mul(polar(((i + (l % 2) * 0.5) / n) * TAU, r, y0 + u * H), M.euler([0, 0, 0], [slope - Math.PI / 2, 0, 0])); p.push(board(w - 0.004, hy, 0.02, M.mul(X, M.euler([0, hy * 0.72, 0.03], [0.09, 0, R.r(-0.035, 0.035)])), { name: 'shingles', col: tint(R.pick(['#b14a34', '#9c3d2e', '#c25a3c', '#8c3730']), R, 0.16) as unknown as V3, R, skew: 0.012, b: 0.012, back: false, taper: 0.12 })); }
  }
  p.push(iron(U(0.01, prism(0.12, 0.13, 0.06, 8, 0.012), at(ell(0.085, 0.085, 0.085), [0, 0.18, 0]), cone([0, 0.25, 0], [0, 0.44, 0], 0.022, 0.006)), M.euler([0, y0 + H - 0.05, 0]), { name: 'spire', loose: true, col: GOLD, h: 0.013, tris: Math.round(200 * k) }));
  return p;
}
export default define({
  kind: 'house', size: [3.75, 7, 4.05], slack: 0.3, tris: 34000, options: { ground: 0, ao: 1.2 },
  points: { lens: [0, 4.98, 0], door: [Math.sin(0.4) * 1.9, 0.4, Math.cos(0.4) * 1.9] },
  parts: () => { const k = 0.72; return [body(k), portal(door, k, 31), portal(windows[0], k, 32), portal(windows[1], k, 33), gallery(k), crownRoom(k), roof(k)]; },
});
