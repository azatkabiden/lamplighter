// Общие вещи: фонарь, молот, кисти рук, складчатые оболочки.
import { V, M, node, at, tm, mirror, flip, U, sub, isect, cut, offset, disp, ball, ell, box, poly, fell, cone, tube, bez, prism, limb, torus, smax, smin, mix, clamp, ss, hex, rng, noise3 } from './core.js';
export const C = { steel: '#a7b0c0', dark: '#4a4650', gold: '#d9a441', brass: '#c98f3c', wood: '#7b4d30', leather: '#74452b', leather2: '#573324', cloak: '#c4472f', cloak2: '#8a2c2a', scarf: '#eab13f', tunic: '#39727c', skin: '#eeb58c', hair: '#55301f', bone: '#e9dfc4' };
export const tw = (a) => Math.asin(0.93 * Math.sin(a)) / 1.194;
const TAU = 6.28318;
// складчатая оболочка вокруг оси Y
export function foldShell({ y0, y1, r0, r1, sx = 1, sz = 1, n = 9, amp = [0.005, 0.03], th = 0.014, ph = 0, a0 = -9, a1 = 9, hem = () => 0, bend = () => 0, pow = 1, k = 0.012 }) {
  const ms = Math.min(sx, sz), R = Math.max(r0, r1) * Math.max(sx, sz) + amp[1] + 0.1, c = [0, (y0 + y1) / 2, bend(1) / 2], H = Math.abs(y1 - y0) / 2;
  const nd = node((x, y, z) => {
    const t = clamp((y0 - y) / (y0 - y1)); z -= bend(t); const X = x / sx, Z = z / sz, r = Math.hypot(X, Z), a = Math.atan2(X, Z);
    const f = tw(a * n + ph + Math.sin(a * 2.3 + ph) * 0.9) + 0.35 * tw(a * n * 0.5 + 1.3), rr = mix(r0, r1, t ** pow) + f * mix(amp[0], amp[1], t);
    let d = (Math.abs(r - rr) * ms - th) * 0.78; d = smax(d, y - y0, k); d = smax(d, y1 + hem(a) - y, k); if (a0 > -9) { const w = (a - (a0 + a1) / 2); d = smax(d, (Math.abs(w) - (a1 - a0) / 2) * Math.max(r, 0.1) * 0.8, k); } return d;
  }, c, Math.hypot(R, H + 0.1) + Math.abs(bend(1)) / 2);
  nd.lip = 1.5; return nd;
}
// рубленая прядь: сечение ромбом, гребень смотрит от центра O
export function blade(ctl, w, h, O = [0, 0, 0], N = 12, prof = (t) => Math.sin(Math.PI * (0.2 + 0.8 * t)) ** 0.75) {
  const P = bez(ctl, N), rad = Math.max(w, h) + 0.02; let c = V.mul(P.reduce((a, b) => V.add(a, b), [0, 0, 0]), 1 / P.length), R = 0; for (const q of P) R = Math.max(R, V.len(V.sub(q, c)) + rad);
  const T = P.map((q, i) => V.norm(V.sub(P[Math.min(N, i + 1)], P[Math.max(0, i - 1)]))), S = P.map((q, i) => V.norm(V.cross(T[i], V.sub(q, O)))), Q = P.map((q, i) => V.cross(S[i], T[i]));
  return node((x, y, z) => { let bd = 1e9, bi = 0, bt = 0; for (let i = 0; i < N; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], ux = x - a[0], uy = y - a[1], uz = z - a[2], t = clamp((ux * dx + uy * dy + uz * dz) / (dx * dx + dy * dy + dz * dz)), d = (ux - dx * t) ** 2 + (uy - dy * t) ** 2 + (uz - dz * t) ** 2; if (d < bd) { bd = d; bi = i; bt = t; } }
    const m = (A, k) => A[bi][k] + (A[bi + 1][k] - A[bi][k]) * bt, ox = x - m(P, 0), oy = y - m(P, 1), oz = z - m(P, 2), u = Math.abs(ox * m(S, 0) + oy * m(S, 1) + oz * m(S, 2)), v0 = ox * m(Q, 0) + oy * m(Q, 1) + oz * m(Q, 2), v = Math.abs(v0), pr = Math.max(0.04, prof((bi + bt) / N)), ww = w * pr, hh = h * pr;
    const al = ox * m(T, 0) + oy * m(T, 1) + oz * m(T, 2); const dd = smax((u * hh + v * ww - ww * hh) / Math.hypot(ww, hh), u - ww * 0.86, 0.006); return smax(dd, Math.abs(al) - 0.004, 0.004) * 0.85; }, c, R);
}
// правая кисть, сжатая вокруг рукояти: ось рукояти Y, предплечье приходит с -Z
export function fist(rh = 0.032, left = false, solid = false) {
  const r = 0.0275, R = rh + r * 0.86, fing = [];
  for (let i = 0; i < 4; i++) { const y = 0.069 - i * 0.047, q = [1.0, 1.07, 1.0, 0.9][i], an = [-1.75, -0.75, 0.55, 1.75].map((a) => a + (i - 1.5) * 0.06); fing.push(tube(an.map((a, j) => [Math.sin(a) * R * (j === 1 ? 1.13 : 1.06), y + (j - 1) * 0.002, Math.cos(a) * R * 1.05]), [r * 1.1 * q, r * 1.08 * q, r * q, r * 0.86 * q], 1, 0.004)); }
  const palm = U(0.03, at(fell(0.062, 0.1, 0.05, 20, 0.02, 5), [-0.03, 0, -(rh + 0.034)]), at(fell(0.03, 0.09, 0.055, 14, 0.015, 8), [-(rh + 0.038), 0, -0.02]));
  const thumb = tube([[0.03, 0.03, -(rh + 0.045)], [rh + 0.035, 0.066, -0.012], [rh * 0.6 + 0.02, 0.083, rh + 0.03], [-0.012, 0.081, rh + 0.043]], [0.034, 0.032, 0.029, 0.023], 1, 0.008);
  let g = U(0.007, palm, ...fing, thumb); const hole = node((x, y, z) => Math.hypot(x, z) - rh * 0.93, [0, 0, 0], 0.3); g = solid ? U(0.03, g, at(ell(0.05, 0.09, 0.05), [0, 0, 0])) : sub(0.004, g, hole); return left ? flip(g) : g;
}
// молот: рукоять по Y, хват в начале координат, боёк на высоте H
export function hammer(X, { H = 0.66, L = 0.42 } = {}) {
  const b = (n, o) => ({ n: tm(n, X), X, ...o }), p = [];
  p.push(b(at(prism(H + L - 0.05, 0.036, 0.031, 8, 0.012), [0, -L, 0]), { mat: 'wood', col: C.wood, h: 0.011, tris: 150, wear: 0.02 }));
  const wrap = disp(at(prism(0.34, 0.0425, 0.0415, 9, 0.012), [0, -0.17, 0]), (x, y, z) => 0.0042 * tw((y * 9 + Math.atan2(x, z) / TAU) * TAU * 2.4), 0.006); p.push(b(wrap, { mat: 'leather', col: C.leather2, h: 0.008, tris: 520, wear: 0.012 }));
  p.push(b(at(fell(0.058, 0.05, 0.058, 16, 0.014, 3), [0, -L - 0.005, 0]), { mat: 'metal', col: C.gold, h: 0.01, tris: 110, wear: 0.02 }));
  for (const y of [-0.19, 0.19]) p.push(b(at(torus(0.043, 0.012, 0.014, 0.006), [0, y, 0]), { mat: 'metal', col: C.gold, h: 0.008, tris: 110, wear: 0.012 }));
  // боёк: восьмигранный брус вдоль X с фасками
  const hx = 0.33, q = 0.19, oct = (a, r, k) => poly([[1, 0, 0, a], [-1, 0, 0, a], [0, 1, 0, r], [0, -1, 0, r], [0, 0, 1, r], [0, 0, -1, r], [0, 1, 1, r * 1.76], [0, 1, -1, r * 1.76], [0, -1, 1, r * 1.76], [0, -1, -1, r * 1.76]], k, Math.hypot(a, r * 1.4));
  let core = oct(0.2, q * 0.93, 0.022); const pan = mirror(node((x, y, z) => 1, [9, 9, 9], 0)); // тело между окантовками
  const recess = at(box(0.088, 0.088, 0.05, 0.02), [0, 0, 0], [0, 0, 0.7854]); core = sub(0.012, core, at(recess, [0, 0, q + 0.012]), at(recess, [0, 0, -q - 0.012]));
  p.push(b(at(core, [0, H, 0]), { mat: 'metal', col: C.steel, h: 0.013, tris: 420, wear: 0.03 }));
  for (const s of [-1, 1]) {
    let face = at(oct(0.082, q * 1.12, 0.03), [s * 0.275, H, 0]); const R = rng(s + 7), chips = []; for (let i = 0; i < 9; i++) { const a = R.r(0, TAU); chips.push(at(ball(R.r(0.02, 0.05)), [s * (0.365 + R.r(0, 0.012)), H + Math.sin(a) * R.r(0.17, 0.24), Math.cos(a) * R.r(0.17, 0.24)])); }
    face = sub(0.012, face, ...chips); p.push(b(face, { mat: 'metal', col: C.steel, h: 0.013, tris: 420, wear: 0.035 }));
    p.push(b(at(oct(0.032, q * 1.2, 0.02), [s * 0.178, H, 0]), { mat: 'metal', col: C.gold, h: 0.012, tris: 260, wear: 0.025 }));
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4; p.push(b(at(fell(0.02, 0.02, 0.02, 10, 0.006, 2), [s * 0.178, H + Math.sin(a) * q * 1.2, Math.cos(a) * q * 1.2]), { mat: 'metal', col: C.brass, h: 0.008, tris: 30, wear: 0.012 })); }
  }
  for (const s of [-1, 1]) { p.push(b(at(cut(0.008, fell(0.075, 0.075, 0.045, 14, 0.01, 4), []), [0, H, s * (q - 0.028)], [0, 0, 0.7854]), { mat: 'gem', col: '#ff8a2a', h: 0.01, tris: 90, wear: 0.02, layer: 'gem' })); }
  p.push(b(at(fell(0.055, 0.035, 0.055, 12, 0.012, 9), [0, H + q + 0.012, 0]), { mat: 'metal', col: C.gold, h: 0.01, tris: 70, wear: 0.02 }));
  return p;
}
// фонарь висит под точкой X (верх кольца в начале координат)
export function lantern(X, s = 1, { h = 0.009, lod = 1 } = {}) {
  X = M.mul(X, { ...M.id(), s }); const b = (n, o) => ({ n: tm(n, X), X, ...o }), p = [], N = 6, R = 0.125, y1 = -0.2, y0 = -0.5, T = (n) => Math.round(n * lod); h *= s;
  const hexp = (r0, r1, a, c, k = 0.012) => at(prism(c - a, r0, r1, N, k, { ph: TAU / 12 }), [0, a, 0]);
  p.push(b(at(node((x, y, z) => Math.hypot(Math.hypot(x, y) - 0.05, z) - 0.0115, [0, 0, 0], 0.07), [0, -0.05, 0]), { mat: 'metal', col: C.brass, h, tris: T(150), wear: 0.01 }));
  p.push(b(U(0.008, at(ell(0.03, 0.03, 0.03), [0, -0.108, 0]), hexp(0.06, 0.045, -0.145, -0.115)), { mat: 'metal', col: C.brass, h, tris: T(90), wear: 0.012 }));
  const roof = U(0, hexp(0.185, 0.07, -0.205, -0.135, 0.01), hexp(0.195, 0.185, -0.222, -0.2, 0.008)); p.push(b(roof, { mat: 'metal', col: C.dark, h, tris: T(200), wear: 0.018 }));
  p.push(b(U(0, hexp(0.15, 0.14, y0 - 0.012, y0 + 0.02, 0.008), hexp(0.17, 0.165, y0 - 0.045, y0 - 0.01, 0.01)), { mat: 'metal', col: C.dark, h, tris: T(180), wear: 0.015 }));
  const bars = []; for (let i = 0; i < N; i++) { const a = (i / N) * TAU; bars.push(at(box(0.0105, (y1 - y0) / 2, 0.0105, 0.005), [Math.sin(a) * R, (y0 + y1) / 2, Math.cos(a) * R], [0, a, 0])); }
  p.push(b(U(0, bars, at(torus(R * 0.94, 0.009, 0.009, 0.004), [0, (y0 + y1) / 2 + 0.05, 0])), { mat: 'metal', col: C.dark, h: h * 0.85, tris: T(420), wear: 0.01 }));
  p.push(b(hexp(R * 0.9, R * 0.9, y0 + 0.022, y1 - 0.024, 0.006), { mat: 'plain', col: '#ffb14a', h: h * 1.3, tris: 60, layer: 'glass', noAO: true, cull: false }));
  p.push(b(at(prism(0.1, 0.042, 0.038, 7, 0.01), [0, y0 + 0.02, 0]), { mat: 'plain', col: C.bone, h, tris: T(70), layer: 'flame', noAO: true, cull: false }));
  p.push(b(tube([[0, y0 + 0.12, 0], [0, y0 + 0.165, 0], [0.004, y0 + 0.25, 0]], [0.026, 0.036, 0.004], 1, 0.01), { mat: 'plain', col: '#fff0b8', h, tris: T(90), layer: 'flame', noAO: true, cull: false }));
  return p;
}
