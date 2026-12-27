// Hero items: gloved fist, engraved hammer, hand lantern.
import { V, M, node, at, tm, mirror, U, sub, isect, cut, offset, disp, ball, ell, box, poly, fell, cone, tube, bez, prism, torus, smax, mix, clamp, ss, hex, rng } from './core.js';
const TAU = 6.28318;
export const K = { cloak: '#c4402e', cloakIn: '#6e2430', tunic: '#2f6f7c', sleeve: '#4a8d97', skin: '#f3bd95', hair: '#5a2f22', scarf: '#efb13c', scarf2: '#f3dfae', lea: '#7b4a2c', leaD: '#54301f', leaL: '#a06a3c', pants: '#54465f', sole: '#33231f', gold: '#dba23d', brass: '#c98f3c', steel: '#8b95a8', iron: '#47434f', wood: '#7b4d30', bone: '#e9dfc4' };
export const basis = (x, y, z, t) => ({ m: [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]], t, s: 1 });
// fist around a grip: grip along Y, fingers toward +X, back of the hand toward -Z
export function fist(rh) {
  const F = [], b = rh + 0.036, rf = 0.034, P = (deg, r, y) => { const a = deg / 57.2958; return [Math.sin(a) * r, y, -Math.cos(a) * r]; };
  // finger: knuckle at the back of the hand, three phalanges around the grip, tip returns to the palm
  for (let i = 0; i < 4; i++) { const y = -0.098 + i * 0.0605, l = [0.92, 0.98, 1, 0.96][i], q = rf * [0.93, 1, 1.02, 1][i], c = rh + q * 0.86; F.push(tube([[-0.01, y, -c - 0.01], P(28, c * 1.16, y), P(28 + 62 * l, c * 1.1, y), P(28 + 118 * l, c * 1.07, y), P(28 + 176 * l, c * 1.0, y - 0.003)], [q * 1.12, q * 1.08, q * 1.02, q, q * 0.88], 1, 0.011)); }
  const palm = U(0.03, at(node((x, y, z) => { const X = Math.abs(x) - 0.042, Y = Math.abs(y) - 0.09, Z = Math.abs(z) - 0.004; return Math.min(Math.max(X, Y, Z), 0) + Math.hypot(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) - 0.03; }, [0, 0, 0], 0.16), [-0.03, 0, -rh - 0.0325]), cone([-0.075, 0, -b * 0.85], [-0.15, 0, -0.073], 0.066, 0.058));
  // the thumb comes around and lies over the index finger, tip toward the working end
  const o = rh + rf * 0.86 + rf, thumb = tube([[-0.082, 0.052, -b * 0.75], [-rh - 0.045, 0.1, 0.004], [-o * 0.62, 0.118, o * 0.72], [o * 0.12, 0.112, o * 1.04]], [0.042, 0.038, 0.034, 0.029], 1, 0.013);
  const kn = U(0.01, [0, 1, 2, 3].map((i) => at(ball(0.023), [0.036, -0.098 + i * 0.0605, -b - 0.012])));
  return sub(0.002, U(0.009, U(0.018, palm, kn), F, thumb), node((x, y, z) => Math.hypot(x, z) - rh, [0, 0, 0], 0.4));
}
// hammer: grip along Y, hold at zero, head center at height H, tail down by L
export function hammer(X, H, L, hs = 1) {
  const b = (n, o) => ({ n: tm(n, X), X, ...o }), p = [], hx = M.mul(X, { ...M.euler([0, H, 0]), s: hs }), wl = 0.225 + L - 0.03, wc = (0.225 - L + 0.03) / 2, e = (n, o) => ({ n: tm(n, hx), X: hx, ...o });
  const oct = (a, r, k, q = 1.76) => poly([[1, 0, 0, a], [-1, 0, 0, a], [0, 1, 0, r], [0, -1, 0, r], [0, 0, 1, r], [0, 0, -1, r], [0, 1, 1, r * q], [0, 1, -1, r * q], [0, -1, 1, r * q], [0, -1, -1, r * q]], k, Math.hypot(a, r * 1.42));
  const seg = (y0, y1, r, k = 0.008) => at(prism(y1 - y0, r, r, 12, k), [0, y0, 0]);
  p.push(b(at(node((x, y, z) => smax(Math.hypot(x, z) - 0.037 - 0.005 * Math.cos(y * 7), Math.abs(y) - (H + L) / 2 + 0.03, 0.01), [0, 0, 0], (H + L) / 2), [0, (H - L) / 2 - 0.05, 0]), { mat: 'wood', col: K.wood, h: 0.0115, tris: 260, wear: 0.02 }));
  p.push(b(at(node((x, y, z) => { const a = Math.atan2(x, z) / TAU, f = ((y / 0.034 + a) % 1 + 1) % 1; return smax(Math.hypot(x, z) - 0.0425 - 0.0065 * Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2)), Math.abs(y) - wl / 2, 0.01) * 0.8; }, [0, 0, 0], wl / 2 + 0.05), [0, wc, 0]), { mat: 'leather', col: K.leaD, h: 0.0085, tris: 760, wear: 0.012 }));
  // pommel and rings
  p.push(b(U(0.01, seg(-L - 0.02, -L + 0.045, 0.05), at(fell(0.058, 0.05, 0.058, 18, 0.014, 3), [0, -L - 0.045, 0]), at(torus(0.048, 0.01, 0.01), [0, -L + 0.045, 0])), { mat: 'metal', col: K.gold, h: 0.009, tris: 230, wear: 0.016 }));
  for (const y of [0.225]) p.push(b(U(0.004, at(torus(0.045, 0.011, 0.02, 0.006), [0, y, 0]), at(torus(0.047, 0.013, 0.007, 0.004), [0, y, 0])), { mat: 'metal', col: K.gold, h: 0.0075, tris: 170, wear: 0.012 }));
  p.push(b(U(0.02, at(prism(0.1, 0.05, 0.085, 8, 0.012, { ph: 0.3927 }), [0, H - 0.27, 0]), at(torus(0.052, 0.013, 0.013), [0, H - 0.275, 0])), { mat: 'metal', col: K.gold, h: 0.0095, tris: 200, wear: 0.016 }));
  // head: core, golden bands, striking ends with faceted faces
  const q = 0.17, rec = (s) => at(box(0.1, 0.1, 0.05, 0.02), [0, 0, s * (q + 0.022)], [0, 0, 0.7854]);
  p.push(e(sub(0.01, oct(0.17, q, 0.016), rec(1), rec(-1)), { mat: 'engr', loc: 1, col: '#737d92', h: 0.0125, tris: 330, wear: 0.026 }));
  for (const s of [-1, 1]) {
    const R = rng(s + 7), chips = []; for (let i = 0; i < 7; i++) { const a = R.r(0, TAU); chips.push(at(ball(R.r(0.02, 0.045)), [s * (0.425 + R.r(0, 0.012)), Math.sin(a) * R.r(0.19, 0.25), Math.cos(a) * R.r(0.19, 0.25)])); }
    const neck = at(oct(0.05, q * 0.93, 0.014), [s * 0.215, 0, 0]), face = at(oct(0.088, q * 1.2, 0.028, 1.72), [s * 0.325, 0, 0]), end = at(oct(0.02, q * 0.93, 0.012, 1.72), [s * 0.412, 0, 0]);
    p.push(e(sub(0.01, U(0.014, neck, face, end), ...chips), { mat: 'engr', loc: 1, col: K.steel, h: 0.0125, tris: 620, wear: 0.03 }));
    p.push(e(U(0.004, at(oct(0.03, q * 1.13, 0.012, 1.72), [s * 0.178, 0, 0]), at(oct(0.012, q * 1.19, 0.008, 1.72), [s * 0.178, 0, 0])), { mat: 'metal', col: K.gold, h: 0.0115, tris: 380, wear: 0.02 }));
  }
  // gem in a diamond-shaped setting
  for (const s of [-1, 1]) {
    p.push(e(at(sub(0.006, box(0.092, 0.092, 0.016, 0.01), box(0.066, 0.066, 0.05, 0.006)), [0, 0, s * (q - 0.006)], [0, 0, 0.7854]), { mat: 'metal', col: K.gold, h: 0.0085, tris: 220, wear: 0.014 }));
    p.push(e(at(poly([[0, 0, 1, 0.03], [0, 0, -1, 0.03], [1, 0, 0.75, 0.056], [-1, 0, 0.75, 0.056], [0, 1, 0.75, 0.056], [0, -1, 0.75, 0.056], [1, 0, -0.1, 0.066], [-1, 0, -0.1, 0.066], [0, 1, -0.1, 0.066], [0, -1, -0.1, 0.066]], 0.004, 0.1), [0, 0, s * (q - 0.01)], [0, s < 0 ? Math.PI : 0, 0.7854]), { mat: 'gem', col: '#ff8a2a', h: 0.009, tris: 90, wear: 0.012, layer: 'gem' }));
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4; p.push(e(at(fell(0.017, 0.017, 0.014, 10, 0.005, 2), [Math.cos(a) * 0.125, Math.sin(a) * 0.125, s * (q + 0.008)]), { mat: 'metal', col: K.brass, h: 0.0075, tris: 34, wear: 0.01 })); }
  }
  p.push(e(U(0.008, at(prism(0.035, 0.075, 0.06, 8, 0.008, { ph: 0.3927 }), [0, q - 0.008, 0]), at(prism(0.07, 0.04, 0.012, 8, 0.008, { ph: 0.3927 }), [0, q + 0.02, 0])), { mat: 'metal', col: K.gold, h: 0.009, tris: 120, wear: 0.016 }));
  return p;
}
// hand lantern: suspension point at zero, body hangs down by 0.66
export function lantern(X, s = 1) {
  const X0 = M.mul(X, { ...M.id(), s }); X = M.mul(X0, M.euler([0, -0.05, 0])); const b0 = (n, o) => ({ n: tm(n, X0), X: X0, ...o }), b = (n, o) => ({ n: tm(n, X), X, ...o }), p = [], N = 6, R = 0.15, h = 0.0098, ph = TAU / 12, hx = (r0, r1, a, c, k = 0.01) => at(prism(c - a, r0, r1, N, k, { ph }), [0, a, 0]);
  const half = [[0.146, -0.262, 0], [0.162, -0.17, 0], [0.163, -0.075, 0], [0.15, -0.025, 0], [0.118, 0, 0]], arc = [...half, ...half.toReversed().map((q) => [-q[0], q[1], 0])]; // bail with a straight grip for four fingers
  p.push(b0(U(0.003, at(cone([-0.104, 0, 0], [0.104, 0, 0], 0.0205, 0.0205), [0, 0, 0]), at(ball(0.0225), [-0.125, 0, 0]), at(ball(0.0225), [0.125, 0, 0])), { mat: 'wood', col: K.wood, h: 0.0085, tris: 130, wear: 0.012 }));
  p.push(b0(tube(arc, 0.0135, 1, 0), { mat: 'metal', col: '#6b6474', h: 0.0085, tris: 240, wear: 0.01 }), b(U(0, [-1, 1].map((q) => at(fell(0.03, 0.03, 0.03, 14, 0.008, 2), [q * 0.146, -0.215, 0]))), { mat: 'metal', col: K.brass, h: 0.0085, tris: 100, wear: 0.012 }));
  // cap: vent, slope, eave
  p.push(b(U(0.006, hx(0.215, 0.12, -0.3, -0.222), hx(0.222, 0.215, -0.318, -0.298, 0.007), hx(0.1, 0.1, -0.23, -0.185, 0.006), hx(0.118, 0.045, -0.19, -0.135, 0.008)), { mat: 'metal', col: K.iron, h, tris: 330, wear: 0.016 }));
  p.push(b(U(0.006, at(ball(0.026), [0, -0.112, 0]), at(torus(0.107, 0.008, 0.008), [0, -0.2, 0])), { mat: 'metal', col: K.brass, h: 0.0085, tris: 170, wear: 0.012 }));
  const rib = [], post = []; for (let i = 0; i < N; i++) { const a = ph + (i / N) * TAU, c = Math.cos(a), z = Math.sin(a); rib.push(cone([c * 0.222, -0.303, z * 0.222], [c * 0.126, -0.224, z * 0.126], 0.0115, 0.009), at(ball(0.0155), [c * 0.226, -0.308, z * 0.226])); post.push(at(box(0.0115, 0.15, 0.0115, 0.005), [c * R * 1.06, -0.475, z * R * 1.06], [0, -a, 0])); }
  p.push(b(U(0, rib), { mat: 'metal', col: K.gold, h: 0.0092, tris: 300, wear: 0.012 }), b(U(0, post, at(torus(R * 1.0, 0.0085, 0.008, 0.004), [0, -0.42, 0])), { mat: 'metal', col: K.iron, h: 0.0092, tris: 430, wear: 0.01 }));
  p.push(b(U(0, hx(0.172, 0.172, -0.342, -0.318, 0.006), hx(0.176, 0.172, -0.645, -0.618, 0.006)), { mat: 'metal', col: K.gold, h, tris: 200, wear: 0.014 }), b(U(0.006, hx(0.2, 0.186, -0.672, -0.642, 0.008), hx(0.175, 0.196, -0.695, -0.668, 0.008)), { mat: 'metal', col: K.iron, h, tris: 170, wear: 0.016 }));
  p.push(b(hx(R * 0.98, R * 0.98, -0.615, -0.345, 0.005), { mat: 'plain', col: '#ffb14a', h: 0.014, tris: 60, layer: 'glass', noAO: true, cull: false }));
  p.push(b(at(prism(0.09, 0.052, 0.046, 8, 0.01), [0, -0.63, 0]), { mat: 'plain', col: K.bone, h: 0.011, tris: 60, layer: 'flame', noAO: true, cull: false }), b(tube([[0, -0.52, 0], [0, -0.478, 0], [0.004, -0.38, 0]], [0.026, 0.042, 0.004], 1, 0.012), { mat: 'plain', col: '#fff0b8', h: 0.0105, tris: 90, layer: 'flame', noAO: true, cull: false }));
  return p;
}
