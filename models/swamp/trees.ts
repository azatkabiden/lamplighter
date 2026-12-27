// Marsh trees: weeping willows, willow bush, bare snags with moss beards, rotwood. Silhouette: a low crooked trunk and a curtain of branches to the ground.
import { at, bez, define, disp, fell, hex, limb, M, mix, noise3, rng, tube, U, V, type Part, type Rng, type Sdf, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { Bunch, lathe, ribbon, shade } from '../common/lib.ts';

const TAU = Math.PI * 2, UP: V3 = [0, 1, 0];
export const BARK = '#5b4c3f', WET = '#4a3a30';
const around = (x: number, y: number, z: number): V3 => [Math.atan2(x, z) * 0.22, y, 0.2];
/** Twisted bark: furrows spiral. */
export const twisted = (n: Sdf, amp = 0.022, far = false): Sdf => far ? n : disp(n, (x, y, z) => amp * Math.min(1, Math.hypot(x, z) / 0.2) * Math.sin(Math.atan2(x, z) * 6 + y * 2.4 + noise3(x * 2, y * 1.5, z * 2) * 3), amp * 1.3);
/** Stilt roots: the willow stands above water. */
const stilts = (n: number, R: Rng, r: number, y: number, w: number): Sdf[] => Array.from({ length: n }, (_, i) => {
  const a = i * (TAU / n) + R.r(-0.25, 0.25), l = R.r(0.75, 1.15) * r, c = Math.cos(a), s = Math.sin(a);
  return tube(bez([[c * 0.08, y, s * 0.08], [c * l * 0.55, y * 0.75, s * l * 0.55], [c * l * 0.85, 0.02, s * l * 0.85], [c * l * 1.1, -0.35, s * l * 1.1]], 6), [w, w, w * 0.95, w * 0.85, w * 0.7, w * 0.6, w * 0.5], 0.03);
});
/** Willow whip: a hanging ribbon with a serrated edge, instead of a hundred leaves. */
function strand(b: Bunch, from: V3, out: V3, drop: number, w: number, n: number, lo: V3, hi: V3): void {
  const P: V3[] = Array.from({ length: n + 1 }, (_, i): V3 => { const t = i / n, k = 1 - (1 - t) ** 2; return [from[0] + out[0] * k, from[1] + 0.16 * Math.sin(t * Math.PI * 0.6) - drop * t ** 1.55, from[2] + out[2] * k]; });
  const N = V.norm([out[0], 0.35, out[2]]);
  b.add(ribbon(P, w, N, { nor: N, nk: 0.55, ao: 0.75, prof: (t) => (t > 0.98 ? 0.05 : (Math.round(t * n) % 2 ? 1 : 0.42) * mix(1, 0.7, t)) }), hi, lo);
}
/** Willow: height H, spread W, tilt lean. */
export const willow = (seed: number, H: number, W: number, lean: number, o: { lo?: string; hi?: string } = {}): Defined => define({
  kind: 'tree', size: [W * 2.1, H + 0.25, W * 2], slack: 0.9, options: { ground: 0 }, lods: 4,
  parts(lod) {
    const R = rng(seed), far = lod > 1, top: V3 = [lean * 0.75, H * 0.5, lean * 0.2], lo = hex(o.lo ?? '#29483f'), hi = hex(o.hi ?? '#7f9f72'), b = new Bunch();
    const arms = Array.from({ length: 5 }, (_, i): V3[] => { const a = i * 1.257 + R.r(-0.25, 0.25), r = W * R.r(0.42, 0.62); return bez([top, [top[0] + Math.cos(a) * r * 0.25, H * 0.72, top[2] + Math.sin(a) * r * 0.25], [top[0] + Math.cos(a) * r, H * [0.76, 0.66, 0.8, 0.62, 0.72][i], top[2] + Math.sin(a) * r]], 5); });
    const trunk = bez([[0, -0.15, 0], [-lean * 0.55, H * 0.22, 0.05], top], 6);
    const stem: Part = far ? { mesh: lathe([[0.3, -0.1, 0.4], [0.2, H * 0.5, 0.6]], 5, M.euler([lean * 0.2, 0, 0], [0, 0, -lean * 0.32])) }
      : { n: twisted(U(0.09, tube(trunk, [0.36, 0.33, 0.29, 0.27, 0.27, 0.29, 0.25], 0.03), arms.map((P) => tube(P, [0.17, 0.14, 0.11, 0.085, 0.06, 0.045], 0.02)), lod ? [] : stilts(6, R, 0.95, 0.5, 0.12)), 0.022, lod > 0), h: lod ? 0.024 : 0.022, tris: lod ? 260 : 1200 };
    // crown of caps at branch ends: each has a dark backing and whips, the lower ones almost to the ground
    const lobes: V3[] = [[top[0] - lean * 0.3, H * 0.98, top[2], W * 0.52], ...arms.map((P, i): V3 => { const e = P[P.length - 1]; return [e[0], H * [0.86, 0.76, 0.9, 0.72, 0.82][i], e[2], W * [0.5, 0.42, 0.46, 0.44, 0.4][i]]; })];
    const n = [96, 60, 22, 9][lod], fat = [0.058, 0.074, 0.13, 0.22][lod], seg = [8, 6, 4, 3][lod];
    lobes.forEach(([x, y, z, r], j) => {
      const h = r * 0.62, v = mix(0.8, 1.15, (y / H - 0.7) / 0.28);
      b.add(lathe([[r * 0.45, y - h * 1.3, 0.3], [r * 0.7, y - h * 0.8, 0.4], [r * 0.45, y - h * 0.24, 0.6], [0.001, y - h * 0.1, 0.75]], [8, 7, 6, 4][lod], M.euler([x, 0, z])), shade(lo, 0.7 * v), shade(V.mix(lo, hi, 0.4) as unknown as V3, 0.95 * v));
      for (let i = 0; i < n; i++) {
        const q = Math.sqrt((i + 0.5) / n), a = i * 2.39996 + R.r(-0.2, 0.2) + j, c = Math.cos(a), s = Math.sin(a), edge = q > 0.68, out = Math.hypot(x + c * r - top[0], z + s * r - top[2]) > W * 0.6;
        const y0 = y - h * (1 - Math.sqrt(1 - (q * 0.9) ** 2)), drop = edge ? (out ? Math.min(y0 - 0.25, H * R.r(0.36, 0.68)) : H * R.r(0.2, 0.34)) : r * R.r(0.5, 0.95), l = edge ? R.r(0.1, 0.3) : r * 0.5, k = v * R.r(0.78, 1.18) * mix(1.12, 0.86, q);
        strand(b, [x + c * r * 0.86 * q, y0, z + s * r * 0.86 * q], [c * l, 0, s * l], drop, fat * R.r(0.8, 1.25) * (edge ? 1.15 : 1.65), edge ? seg : Math.max(3, seg - 2), shade(lo, k), shade(hi, k));
      }
    });
    return [{ name: 'trunk', mat: 'wood', col: BARK, wear: 0.05, paint: around, group: 'leaf', sway: (_x, y) => Math.max(0, y * 0.002), loose: true, ...stem }, b.part({ name: 'withes', sway: (x, y, z) => Math.max(0, H * 0.95 - y) * 0.035 + Math.hypot(x, z) * 0.006 })];
  },
});
/** Willow bush: withies fountaining from a tussock. */
export const sallow = (k: number): Defined => define({
  kind: 'prop', size: [2.2, 1.45, 2.2], slack: 0.7, tris: 1500, lods: 3, options: { ground: -0.4 },
  parts(lod) {
    const R = rng(k + 700), b = new Bunch(), lo = hex(['#2f6647', '#4d6e34'][k]), hi = hex(['#8fb76a', '#c3b558'][k]), n = [84, 40, 20][lod];
    for (let i = 0; i < n; i++) { const a = i * 2.39996, q = Math.sqrt((i + 0.5) / n), h = mix(1.35, 0.75, q) * R.r(0.85, 1.1), l = mix(0.18, 1.02, q) * R.r(0.85, 1.12), c = Math.cos(a), s = Math.sin(a), P = bez([[c * 0.08, -0.03, s * 0.08], [c * l * 0.35, h * 1.35, s * l * 0.35], [c * l, h * 0.42, s * l]], [7, 5, 3][lod]), S = P.length - 1, v = R.r(0.78, 1.2); b.add(ribbon(P, [0.055, 0.085, 0.14][lod], V.norm([c, 0.6, s]), { nor: V.norm([c * 0.7, 1, s * 0.7]), nk: 0.6, ao: 0.32, prof: (t) => (t < 0.05 ? 0.2 : t > 0.98 ? 0.05 : Math.round(t * S) % 2 ? 1 : 0.5) }), shade(lo, v * 0.6), shade(hi, v)); }
    return [b.part({ name: 'willow brush', sway: (_x, y) => Math.max(0, y) * 0.05 })];
  },
});
/** Bare snag: twisted limbs with moss beards hanging from them. */
export const snag = (k: number): Defined => define({
  kind: 'tree', size: [[2.6, 3.9, 1.7], [2.4, 3, 1.7]][k] as V3, slack: 1, options: { ground: 0 }, lods: 3, tris: 2400,
  parts(lod) {
    const R = rng(k + 41), H = k ? 2.6 : 3.4, d = k ? -1 : 1, trunk = bez([[0, -0.2, 0], [0.55 * d, H * 0.4, 0.1], [-0.35 * d, H * 0.7, 0], [0.15 * d, H, 0.05]], 8), P = (i: number): V3 => trunk[i], arms: V3[][] = [];
    for (const [i, x, y, z] of [[4, 0.95 * d, 0.55, 0.25], [5, -0.95 * d, 0.45, -0.2], [6, 0.7 * d, 0.5, -0.35], [3, -0.6 * d, 0.25, 0.4]]) { const p = P(i); arms.push(bez([p, [p[0] + x * 0.55, p[1] + y * 0.1, p[2] + z * 0.5], [p[0] + x, p[1] + y, p[2] + z]], 4), bez([[p[0] + x * 0.55, p[1] + y * 0.32, p[2] + z * 0.5], [p[0] + x * 0.9, p[1] + y * 0.2, p[2] + z * 0.8], [p[0] + x * 1.15, p[1] + y * 0.45, p[2] + z * 1.2]], 3)); }
    const n = twisted(U(0.05, tube(trunk, [0.27, 0.23, 0.2, 0.17, 0.15, 0.125, 0.1, 0.075, 0.045], 0.03), arms.map((A) => tube(A, A.map((_, i) => mix(0.08, 0.034, i / (A.length - 1))), 0.015)), lod ? [] : stilts(5, R, 0.7, 0.34, 0.09)), 0.018, lod > 0), b = new Bunch();
    arms.forEach((A, i) => { for (let j = 0; j < (lod > 1 ? 1 : 3); j++) { const p = A[Math.min(A.length - 1, 1 + j)], L = R.r(0.35, 0.95), e = R.r(0, 3); b.add(ribbon([p, V.add(p, [0.02, -L * 0.4, 0.02]), V.add(p, [-0.02, -L * 0.75, 0]), V.add(p, [0.01, -L, 0.02])], lod ? 0.1 : 0.075, [Math.cos(e), 0.2, Math.sin(e)], { ao: 0.7, prof: (t) => [0.5, 1, 0.6, 0.05][Math.round(t * 3)] }), hex('#6f7f4a'), hex(i % 2 ? '#4d6b45' : '#8a9458')); } });
    return [{ name: 'snag', n, mat: 'wood', col: k ? '#5a5048' : '#665a4e', h: [0.02, 0.022, 0.022][lod], tris: [1500, 620, 330][lod], wear: 0.03, paint: around, loose: true, group: 'leaf', sway: (_x, y) => Math.max(0, y * 0.002) }, b.part({ name: 'moss beard', sway: (_x, y) => Math.max(0, H - y) * 0.03 })];
  },
});
/** Rotwood: a stump with rot glowing inside. Marsh lights instead of forest mushrooms. */
export const rotwood = (k: number): Defined => define({
  kind: 'prop', size: [[1, 0.85, 0.95], [1.5, 0.5, 0.75]][k] as V3, slack: 0.5, tris: 1500, lods: 2, options: { ground: 0 },
  parts(lod) {
    const R = rng(k + 520), p: Part[] = [], hollow = (x: number, y: number, z: number): V3 => (Math.hypot(x, z) < 0.2 && y > 0.2 ? [0.02, 0.05, 0.01] : (hex(WET) as unknown as V3));
    if (!k) {
      const jag: Sdf[] = Array.from({ length: 7 }, (_, i) => { const a = i * 0.9, h = R.r(0.5, 0.88); return tube([[Math.cos(a) * 0.24, 0.1, Math.sin(a) * 0.24], [Math.cos(a) * 0.23, h, Math.sin(a) * 0.23]], [0.115, 0.05], 0.03); });
      p.push({ name: 'stump', n: twisted(U(0.05, jag, lod ? [] : stilts(5, R, 0.42, 0.22, 0.085)), 0.014, lod > 0), mat: 'wood', col: hollow, h: lod ? 0.016 : 0.02, tris: lod ? 420 : 700, wear: 0.03, paint: around, loose: true });
      p.push({ name: 'rot', mesh: lathe([[0.2, 0.2, 1], [0.13, 0.36, 1], [0.001, 0.4, 1]], lod ? 5 : 8), glow: 'eye', col: '#a8e03a', loose: true });
    } else p.push({ name: 'timber', n: twisted(at(limb([0, -0.7, 0], [0, 0.7, 0], 0.21, 0.17, 9, 0.03), [0, 0.13, 0], [0, 0.2, Math.PI / 2]), 0.014), mat: 'wood', col: WET, h: lod ? 0.05 : 0.026, tris: lod ? 120 : 500, wear: 0.03, loose: true });
    const caps = new Bunch(), glow = new Bunch();
    for (let i = 0; i < (lod ? 5 : 11); i++) { const a = k ? 0 : R.r(-1.2, 2.4), r = R.r(0.05, 0.1), P: V3 = k ? [R.r(-0.6, 0.6), 0.2 + R.r(0, 0.12), 0.13 + R.r(-0.04, 0.05)] : [Math.sin(a) * 0.29, R.r(0.16, 0.6), Math.cos(a) * 0.29], X = M.euler(P, [0.25, a, 0]); caps.add(lathe([[r * 0.3, -0.03, 0.6], [r, 0, 0.9, 0.6], [r * 0.7, r * 0.42, 1], [0.001, r * 0.6, 1]], lod ? 5 : 7, X), hex('#5d7a2a'), hex('#c9d86a')); glow.add(lathe([[r * 0.88, -0.003, 1], [r * 0.3, -0.028, 1], [0.001, -0.03, 1]].reverse() as V3[], lod ? 5 : 7, X), hex('#a8e03a')); }
    p.push(caps.part({ name: 'polypores', mat: 'plain', group: 'solid', sway: undefined }), glow.part({ name: 'light from below', glow: 'eye', group: 'solid', sway: undefined }));
    return p;
  },
});
/** Huge willow stump: a wall knot and round walls. */
export const oldStump = (k: number): Defined => define({
  kind: 'prop', size: [2.7, 2.2, 2.7], slack: 0.8, tris: 2600, lods: 3, options: { ground: 0, ao: 1.4 },
  parts(lod) {
    const R = rng(k + 81), H = k ? 1.5 : 1.9, spikes: Sdf[] = Array.from({ length: 6 }, (_, i) => { const a = i * 1.047 + R.r(-0.2, 0.2); return tube([[Math.cos(a) * 0.52, H * 0.5, Math.sin(a) * 0.52], [Math.cos(a) * 0.6, H * R.r(0.85, 1.12), Math.sin(a) * 0.6]], [0.32, 0.09], 0.04); });
    const p: Part[] = [{ name: 'stump', n: twisted(U(0.12, limb([0, -0.2, 0], [0.05, H * 0.8, 0], 0.88, 0.68, 11, 0.06), spikes, lod > 1 ? [] : stilts(7, R, 1.25, 0.75, 0.2)), 0.034, lod > 0), mat: 'wood', col: (_x, y, _z, up) => (up > 0.6 && y > H * 0.6 ? [0.2, 0.12, 0.06] : (hex(BARK) as unknown as V3)), h: [0.028, 0.04, 0.05][lod], tris: [1200, 430, 170][lod], wear: 0.07, paint: around, loose: true }];
    if (!lod) for (let i = 0; i < 7; i++) { const a = R.r(-0.7, 2.6), r = R.r(0.11, 0.2); p.push({ name: 'polypore', mesh: lathe([[r * 0.3, -0.05, 0.4], [r, 0, 0.8, 0.6], [r * 0.7, r * 0.4, 1], [0.001, r * 0.55, 1]], 8, M.euler([Math.sin(a) * 0.86, R.r(0.35, 1.15), Math.cos(a) * 0.86], [0.2, a, 0])), mat: 'plain', col: '#b9a05a', loose: true }); }
    if (lod < 2) p.push({ name: 'moss', n: U(0.06, [[0.1, H * 0.86, 0.1, 0.5], [-0.75, 0.62, 0.55, 0.3], [0.85, 0.5, 0.35, 0.28]].map(([x, y, z, r], i) => at(fell(r, r * 0.3, r * 0.85, 12, 0.04, i + 3), [x, y, z]))), mat: 'moss', col: '#64853a', h: 0.05, tris: 190, loose: true, wear: 0.03 });
    return p;
  },
});
void UP;
