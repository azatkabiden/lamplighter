// Растения леса: трава, папоротник, цветы, лопух, клевер, грибочки, ягоды, камыш, кувшинки. Одна сетка на пучок, дальняя ступень из треугольников.
import { bez, clamp, define, hex, M, mix, rng, ss, strip, TAU, V, type Part, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { Bunch, lathe, ribbon, shade } from '../common/lib.ts';

const UP: V3 = [0, 1, 0], leafy = (t: number): number => Math.sin(Math.PI * (0.15 + 0.85 * t));
type Make = (lod: number) => Part[];
const plant = (size: V3, tris: number, lods: number, make: Make): Defined => define({ kind: 'prop', size, slack: 0.4, tris, lods, options: { ground: -0.5 }, parts: make });

const GREENS = ['#3f7a35', '#568f3a', '#2f6a3a'], TIP = hex('#a6c455');
export const grass = (k: number): Defined => plant([0.4, [0.36, 0.3, 0.52][k], 0.4], 40, 3, (lod) => {
  const R = rng(k + 90), b = new Bunch(), n = [[8, 10, 8][k], 5, 3][lod], fat = [1, 1.35, 2.1][lod];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + R.r(-0.4, 0.4), h = R.r(0.22, 0.4) * [1, 0.8, 1.45][k], l = R.r(0.06, 0.2), r = R.r(0, 0.055), c = Math.cos(a), s = Math.sin(a), w = R.r(0.026, 0.042) * fat, col = shade(hex(R.pick(GREENS)), 0.95), tip = shade(TIP, R.r(0.75, 1.1));
    const P: V3[] = [[c * r, -0.03, s * r], [c * (r + l * 0.3), h * 0.62, s * (r + l * 0.3)], [c * (r + l), h, s * (r + l)]];
    b.add(ribbon(lod === 2 ? [P[0], P[2]] : P, w, [c, 0.4, s], { nor: UP, nk: 0.8, ao: 0.62, prof: lod === 2 ? (t) => 1 - t : (t) => [0.75, 1, 0.05][Math.round(t * 2)] }), col, tip);
  }
  return [b.part({ name: 'трава' })];
});
export const fern = (k: number): Defined => plant([1.1, 0.4, 1.1], 700, 2, (lod) => {
  const R = rng(k + 120), b = new Bunch(), n = 7 + k, dark = hex('#2c6b3a'), pale = hex('#7fae48'), S = lod ? 5 : 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + R.r(-0.25, 0.25), L = R.r(0.5, 0.72), c = Math.cos(a), s = Math.sin(a), P = bez([[0, 0, 0], [c * L * 0.4, L * 0.72, s * L * 0.4], [c * L, L * 0.12, s * L]], S);
    if (lod) { b.add(ribbon(P, 0.12, UP, { nor: UP, nk: 0.35, ao: 0.5, prof: (t) => 0.2 + 0.8 * Math.sin(Math.PI * (0.18 + 0.8 * t)) * (t > 0.95 ? 0 : 1) }), dark, pale); continue; }
    b.add(ribbon(P.filter((_, j) => j % 3 === 0), 0.012, UP, {}), hex('#3d5a2a'), hex('#6f9440'));
    for (let j = 1; j < S; j++) {
      const t = j / S, d = V.norm(V.sub(P[j + 1], P[j - 1])), side = V.norm(V.cross(d, UP));
      for (const q of [-1, 1]) { const l = 0.17 * Math.sin(Math.PI * (0.18 + 0.78 * t)) + 0.02, e = V.add(P[j], V.add(V.mul(side, q * l), V.add(V.mul(d, l * 0.45), [0, -l * 0.25, 0]))); b.add(ribbon([P[j], V.mix(P[j], e, 0.5), e], 0.034 * (1.15 - t * 0.6), UP, { prof: (u) => [0.55, 1, 0.05][Math.round(u * 2)], ao: 0.6, nor: UP, nk: 0.35 }), V.mix(dark, pale, t * 0.6), V.mix(dark, pale, 0.35 + t * 0.65)); }
    }
  }
  return [b.part({ name: 'папоротник' })];
});
/** Цветы на стеблях: 0 жёлтые, 1 белые, 2 коралловые, 3 сиреневые. */
export const flower = (k: number): Defined => plant([0.32, 0.31, 0.3], 200, 2, (lod) => {
  const R = rng(k + 150), stalk = new Bunch(), head = new Bunch(), col = hex(['#f0c94a', '#f2ecf8', '#ee7c62', '#8f8bf0'][k]), g = hex('#2f6434'), petals = lod ? 4 : 6;
  for (const [x, z, h] of [[0, 0, 0.27], [0.12, 0.06, 0.2], [-0.07, 0.11, 0.23]]) {
    const c: V3 = [x + 0.02, h, z + 0.012];
    stalk.add(ribbon([[x, -0.02, z], c], 0.012, [0, 0.2, 1], { prof: () => 1 }), g, hex('#5b8f3d'));
    for (let i = 0; i < petals; i++) { const a = (i / petals) * TAU, e = V.add(c, [Math.cos(a) * 0.075, 0.018, Math.sin(a) * 0.075]); head.add(ribbon(lod ? [c, V.mix(c, e, 0.6), e] : [c, V.add(V.mix(c, e, 0.55), [0, 0.012, 0]), e], lod ? 0.045 : 0.034, UP, { prof: (t) => [0.4, 1, 0.45][Math.round(t * 2)], ao: 0.7, nor: UP, nk: 0.5 }), shade(col, 0.6), col); }
    if (!lod) { head.add(lathe([[0.024, 0.018], [0.001, 0.04]], 5, M.euler(c)), hex(k ? '#f2b73a' : '#a85a1e')); for (const s of [R.r(0, 3), R.r(3, 6)]) stalk.add(ribbon([[x, 0.02, z], [x + Math.cos(s) * 0.06, 0.08, z + Math.sin(s) * 0.06], [x + Math.cos(s) * 0.13, 0.05, z + Math.sin(s) * 0.13]], 0.026, UP, { prof: (t) => [0.4, 1, 0.05][Math.round(t * 2)] }), g, hex('#6a9a44')); }
  }
  return [stalk.part({ name: 'стебли' }), head.part({ name: 'лепестки', mat: 'plain' })];
});
export const bells = (k: number): Defined => plant([0.4, 0.36, 0.4], 420, 1, () => {
  const R = rng(k + 250), stalk = new Bunch(), cup = new Bunch(), c = hex(['#6f8df2', '#c98bf0'][k]);
  for (let s = 0; s < 3; s++) {
    const a = s * 2.1 + 0.4, x = Math.cos(a) * 0.05, z = Math.sin(a) * 0.05, h = R.r(0.26, 0.38), t: V3 = [x + Math.cos(a) * 0.09, h, z + Math.sin(a) * 0.09], P = bez([[x, -0.02, z], [x, h * 0.8, z], t], 3);
    stalk.add(ribbon(P, 0.01, [0, 0.2, 1], { prof: () => 1 }), hex('#2f6434'), hex('#5b8f3d'));
    for (let i = 0; i < 4; i++) { const q = V.mix(P[1 + (i >> 1)], P[2 + (i >> 1)] ?? t, (i % 2) * 0.5 + 0.4), w = a + i * 2.3; cup.add(lathe([[0.03, -0.046, 1, 0.5], [0.017, -0.024], [0.004, 0.012]], 5, M.euler([q[0] + Math.cos(w) * 0.025, q[1] - 0.012, q[2] + Math.sin(w) * 0.025], [Math.sin(w) * 0.5, 0, Math.cos(w) * 0.5])), c, shade(c, 0.55)); }
  }
  return [stalk.part({ name: 'стебли' }), cup.part({ name: 'колокольчики', mat: 'plain' })];
});
export const clover: Defined = plant([0.42, 0.11, 0.42], 130, 2, (lod) => {
  const R = rng(230), b = new Bunch();
  for (let i = 0; i < (lod ? 5 : 10); i++) { const a = R.r(0, TAU), r = Math.sqrt(R()) * 0.17, x = Math.cos(a) * r, z = Math.sin(a) * r, h = R.r(0.045, 0.1), y0 = R.r(0, 6), c = hex(R.pick(['#3f8a3e', '#57993f', '#2f7a48'])); for (let j = 0; j < 3; j++) { const q = y0 + j * 2.094, k = lod ? 1.3 : 1; b.add(ribbon([[x, h - 0.008, z], [x + Math.cos(q) * 0.034 * k, h + 0.01, z + Math.sin(q) * 0.034 * k], [x + Math.cos(q) * 0.054 * k, h + 0.004, z + Math.sin(q) * 0.054 * k]], 0.03 * k, UP, { prof: (t) => [0.05, 1, 0.5][Math.round(t * 2)], ao: 0.75, nor: UP, nk: 0.6 }), shade(c, 0.55), shade(c, 1.25)); } }
  return [b.part({ name: 'клевер' })];
});
export const dock = (k: number): Defined => plant([0.6, 0.2, 0.6], 110, 2, (lod) => {
  const R = rng(k + 240), b = new Bunch(), n = 7 + k;
  for (let i = 0; i < n; i++) { if (lod && i % 2) { R(); continue; } const a = (i / n) * TAU + R.r(-0.3, 0.3), L = R.r(0.2, 0.32), h = R.r(0.1, 0.2), c = hex(['#3b7f45', '#4e8f3c'][k]), d = [Math.cos(a), 0, Math.sin(a)], P: V3[] = [[0, 0, 0], [d[0] * L * 0.35, h * 0.85, d[2] * L * 0.35], [d[0] * L * 0.72, h, d[2] * L * 0.72], [d[0] * L * 1.05, h * 0.55, d[2] * L * 1.05]]; b.add(lod ? ribbon([P[0], P[2], P[3]], 0.09, UP, { prof: (t) => [0.2, 1, 0.04][Math.round(t * 2)], ao: 0.55, nor: UP, nk: 0.35 }) : strip(P, 0.062, UP, { prof: (t) => [0.2, 0.92, 0.85, 0.04][Math.round(t * 3)], fold: 0.32, ao: 0.55 }), shade(c, 0.6), shade(c, 1.5)); }
  return [b.part({ name: 'лопух' })];
});
/** Семейка грибочков: 0 охристые, 1 кремовые, 2 красные в крапинку, 3 светящиеся. */
export const shroom = (k: number): Defined => define({ kind: 'prop', size: [0.3, k === 1 ? 0.26 : 0.2, 0.28], slack: 0.12, tris: 420, lods: 2, options: { ground: 0 }, parts(lod) {
  const R = rng(k + 210), leg = new Bunch(), cap = new Bunch(), dot = new Bunch(), [hi, low] = [['#c9803a', '#8d4a22'], ['#efe0bd', '#b08a5a'], ['#d23a28', '#8d1f1c'], ['#ffffff', '#ffffff']][k].map(hex), n = lod ? 5 : 8;
  for (const [x, z, s] of [[0, 0, 1], [0.085, 0.03, 0.78], [-0.05, 0.075, 0.62], [0.03, -0.075, 0.55]]) {
    const X = M.euler([x, -0.01, z], [R.r(-0.22, 0.22) + z * 2, R.r(0, 6), R.r(-0.22, 0.22) - x * 2], s), h = (k === 1 ? 0.17 : 0.13) * R.r(0.9, 1.15), r = (k === 1 ? 0.05 : 0.078) * R.r(0.9, 1.1);
    leg.add(lathe([[0.021, 0, 0.35], [0.0145, h, 0.6]], lod ? 3 : 5, X), hex('#a08a68'), hex('#e6d9bd'));
    const P: V3[] = k === 1 ? [[0.012, h - 0.01, 0.4], [r, h - 0.022, 0.75, 0.5], [r * 0.86, h + 0.03, 1], [r * 0.45, h + 0.075, 1, 0.4], [0.001, h + 0.088, 1, 0.5]] : [[0.012, h + 0.004, 0.35], [r, h - 0.006, 0.75, 0.55], [r * 0.93, h + 0.026, 1], [r * 0.55, h + 0.056, 1, 0.4], [0.001, h + 0.066, 1, 0.45]], m = lathe(lod ? [P[1], P[2], P[4]] : P, n, X);
    // светящийся гриб берёт цвет из высоты росписи, как большой
    if (k === 3) for (let i = 0; i < m.ao.length; i++) { m.paint[i * 3 + 1] = 0.35 + (m.paint[i * 3 + 1] / 0.6) * 0.24; cap.col.push(hi); } else for (let i = 0; i < m.ao.length; i++) cap.col.push(V.mix(low, hi, ss(0.1, 0.8, m.paint[i * 3 + 1] / 0.6)));
    cap.meshes.push(m);
    if (k === 2 && !lod) for (let i = 0; i < 5; i++) { const a = i * 1.257 + R.r(0, 1), q = i ? 0.62 : 0.1; dot.add(lathe([[0.014, 0, 1, 0.3], [0.001, 0.008, 1, 0.3]], 5, M.mul(X, M.euler([Math.cos(a) * r * q, h + (i ? 0.05 : 0.064), Math.sin(a) * r * q], [Math.sin(a) * q, 0, -Math.cos(a) * q]))), hex('#f7efdc')); }
  }
  const o: Part = { group: 'solid', sway: undefined };
  return [leg.part({ name: 'ножки', mat: 'plain', ...o }), cap.part({ name: 'шляпки', mat: k === 3 ? 'mush' : 'plain', ...o }), ...(dot.meshes.length ? [dot.part({ name: 'крапинки', mat: 'plain', ...o })] : [])];
} });
/** Ягодный кустик: круглые красные ягоды среди листьев. */
export const berry: Defined = plant([0.5, 0.26, 0.5], 420, 2, (lod) => {
  const R = rng(271), b = new Bunch(), red = new Bunch();
  for (let i = 0; i < (lod ? 9 : 17); i++) { const a = i * 2.4 + R.r(-0.3, 0.3), l = R.r(0.09, 0.23), h = R.r(0.08, 0.22), c = Math.cos(a), s = Math.sin(a), g = hex(R.pick(['#35703a', '#4b8a3c', '#2c6238'])), w = lod ? 0.07 : 0.05; b.add(ribbon([[c * l * 0.25, 0.01, s * l * 0.25], [c * l * 0.75, h, s * l * 0.75], [c * (l + 0.06), h * 0.85, s * (l + 0.06)]], w, UP, { prof: (t) => [0.2, 1, 0.05][Math.round(t * 2)], ao: 0.5, nor: UP, nk: 0.5 }), shade(g, 0.6), shade(g, 1.35)); }
  for (let i = 0; i < (lod ? 5 : 9); i++) { const a = i * 2.4 + 0.7, r = 0.05 + 0.017 * i, q = lod ? 0.034 : 0.027; red.add(lathe([[0.001, -q, 0.5], [q * 0.9, -q * 0.2, 0.8], [q * 0.75, q * 0.6, 1, 0.3], [0.001, q, 1, 0.5]], lod ? 4 : 6, M.euler([Math.cos(a) * r, 0.16 + 0.05 * Math.sin(i * 5), Math.sin(a) * r])), hex('#8d1512'), hex('#ee3a26')); }
  return [b.part({ name: 'листья' }), red.part({ name: 'ягоды', mat: 'plain' })];
});
export const reed = (k: number): Defined => plant([0.6, 1.35, 0.6], 220, 2, (lod) => {
  const R = rng(k + 260), b = new Bunch(), cat = new Bunch();
  for (let i = 0; i < 8; i++) { const a = R.r(0, TAU), r = R.r(0.01, 0.1), h = R.r(0.5, 0.95), l = R.r(0.08, 0.26), c = Math.cos(a), s = Math.sin(a), P: V3[] = [[c * r, -0.25, s * r], [c * (r + l * 0.25), h * 0.6, s * (r + l * 0.25)], [c * (r + l), h, s * (r + l)]]; if (!lod || i % 2) b.add(ribbon(lod ? [P[0], P[2]] : P, lod ? 0.05 : 0.028, [c, 0.3, s], { nor: UP, nk: 0.6, ao: 0.5, prof: (t) => (lod ? 1 - t : [0.8, 1, 0.05][Math.round(t * 2)]) }), hex('#2f6a3a'), hex('#8fae4c')); }
  for (let i = 0; i < 2 + k; i++) { const h = R.r(0.75, 1.05), X = M.euler([R.r(-0.07, 0.07), 0, R.r(-0.07, 0.07)], [R.r(-0.1, 0.1), 0, R.r(-0.1, 0.1)]), n = lod ? 3 : 6; cat.add(lathe([[0.009, -0.25, 0.5], [0.007, h]], 3, X), hex('#6f8a45')); cat.add(lathe(lod ? [[0.028, h - 0.18], [0.028, h - 0.02], [0.002, h + 0.04]] : [[0.004, h - 0.18], [0.027, h - 0.165, 1, 0.4], [0.028, h - 0.03, 1, 0.4], [0.005, h, 1, 0.5], [0.002, h + 0.06]], n, X), hex('#7a4a2a')); }
  return [b.part({ name: 'камыш' }), cat.part({ name: 'початки', mat: 'plain' })];
});
export const lily = (k: number): Defined => plant([0.32, 0.09, 0.32], 110, 1, () => {
  const pad = new Bunch(), bloom = new Bunch(), r = [0.16, 0.13][k], P: V3[] = [], m = ribbon([[0, 0, 0], [0, 0, 0.01]], 0, UP);
  m.pos = [0, 0.012, 0]; m.nor = [0, 1, 0]; m.paint = [0, 0, 0]; m.ao = [1]; m.edge = [0.1]; m.gap = [0]; m.idx = [];
  for (let i = 0; i <= 11; i++) { const a = 0.28 + (i / 11) * (TAU - 0.56); P.push([Math.cos(a) * r, 0.02, Math.sin(a) * r]); m.pos.push(...P[i]); m.nor.push(...V.norm([Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3])); m.paint.push(a * 0.05, 0.6, 0); m.ao.push(1); m.edge.push(0.5); m.gap.push(0); if (i) m.idx.push(0, i + 1, i); }
  pad.add(m, hex('#4d8f4c'), hex('#7fb255'));
  if (!k) for (let q = 0; q < 2; q++) for (let i = 0; i < 6; i++) { const a = i * 1.047 + q * 0.5, l = 0.07 - q * 0.02, y = 0.03 + q * 0.012; bloom.add(ribbon([[0, y, 0], [Math.cos(a) * l * 0.6, y + 0.012 + q * 0.02, Math.sin(a) * l * 0.6], [Math.cos(a) * l, y + 0.03 + q * 0.02, Math.sin(a) * l]], 0.022, UP, { prof: (t) => [0.4, 1, 0.05][Math.round(t * 2)], ao: 0.8 }), hex('#f7c3d6'), hex('#fff1f5')); }
  return [pad.part({ name: 'лист', sway: undefined }), ...(k ? [] : [bloom.part({ name: 'цветок', mat: 'plain', sway: undefined })])];
});
/** Опавший лист, веточка, шишка: то, что лежит на дороге и под деревьями. */
export const litter = (k: number): Defined => plant([[0.09, 0.3, 0.1][k], 0.06, [0.16, 0.14, 0.14][k]], 110, 1, () => {
  const b = new Bunch();
  if (k === 0) b.add(ribbon([[0, 0.01, -0.07], [0, 0.03, -0.01], [0, 0.024, 0.04], [0, 0, 0.085]], 0.043, UP, { prof: (t) => [0.05, 1, 0.85, 0.05][Math.round(t * 3)], ao: 0.8 }), hex('#ffffff'));
  if (k === 1) for (const P of [[[-0.13, 0.012, 0], [0, 0.02, 0.012], [0.14, 0.012, -0.01]], [[0.02, 0.018, 0.01], [0.07, 0.03, 0.05], [0.1, 0.02, 0.09]]]) b.add(strip(P, 0.01, UP, { prof: (t) => 1 - t * 0.5, fold: 1, ao: 0.9 }), hex('#7a5638'), hex('#a07a50'));
  if (k === 2) for (let i = 0; i < 4; i++) { const y = i * 0.026, r = [0.028, 0.038, 0.033, 0.018][i]; b.add(lathe([[r * 0.62, y - 0.004, 0.35], [r, y + 0.012, 1, 0.6], [r * 0.4, y + 0.026, 0.6]], 6, M.euler([0, 0.035, 0], [1.35, 0, 0.3])), hex('#5b3a26'), hex('#a8764a')); }
  return [b.part({ name: ['лист', 'веточка', 'шишка'][k], mat: 'plain', sway: undefined })];
});
export const nest: Defined = define({ kind: 'prop', size: [0.34, 0.14, 0.34], slack: 0.08, tris: 620, options: { ground: 0 }, parts() {
  const R = rng(9), b = new Bunch(), egg = new Bunch();
  for (let i = 0; i < 30; i++) { const a = R.r(0, TAU), w = R.r(0.7, 1.3), r = R.r(0.095, 0.135), y = 0.015 + (i / 30) * 0.07, c = hex(R.pick(['#8a5f3a', '#a87a48', '#6b4a30', '#c39a5e'])); b.add(strip([-1, 0, 1].map((q) => { const e = a + q * w * 0.6, rr = r * (q ? 1.14 : 1); return [Math.cos(e) * rr, y + q * R.r(-0.02, 0.02), Math.sin(e) * rr]; }), 0.012, UP, { prof: () => 1, fold: 0.9, ao: 0.8 }), shade(c, 0.7), c); }
  b.add(lathe([[0.001, 0.012, 0.35], [0.07, 0.018, 0.4], [0.105, 0.06, 0.7]], 9), hex('#7a5a38'));
  for (const [x, z, s] of [[0.03, 0.02, 0.4], [-0.035, 0.012, 1.7], [0, -0.04, 2.8]]) egg.add(lathe([[0.001, -0.04, 0.4], [0.026, -0.018, 0.7], [0.027, 0.012, 1], [0.001, 0.04, 1, 0.3]], 7, M.euler([x, 0.055, z], [0.5, s, 0.5])), hex('#9fdbe0'));
  return [b.part({ name: 'прутья', mat: 'plain', group: 'solid', sway: undefined }), egg.part({ name: 'яйца', mat: 'plain', group: 'solid', sway: undefined })];
} });
/** Плющ: гроздь листьев на стене, лицом к +Z. */
export const ivy: Defined = plant([0.6, 0.95, 0.12], 420, 2, (lod) => {
  const R = rng(311), b = new Bunch();
  for (let v = 0; v < 3; v++) { let x = (v - 1) * 0.15, y = 0.92, a = -1.57; for (let i = 0; i < (lod ? 8 : 15); i++) { a += R.r(-0.5, 0.5); a = mix(a, -1.57, 0.3); const st = lod ? 0.11 : 0.06; x += Math.cos(a) * st; y += Math.sin(a) * st; if (y < 0.06) break; const g = hex(R.pick(['#4c8a2e', '#6aa53a', '#3a7434'])); for (const e of [-0.9, 0.9]) { const w = e + R.r(-0.5, 0.5), l = lod ? 0.13 : 0.1; b.add(ribbon([[x, y, 0.01], [x + Math.sin(w) * l * 0.5, y - Math.cos(w) * l * 0.5, 0.035], [x + Math.sin(w) * l, y - Math.cos(w) * l, 0.015]], lod ? 0.05 : 0.038, [0, 0, 1], { prof: (t) => [0.4, 1, 0.05][Math.round(t * 2)], ao: 0.7 }), shade(g, 0.6), g); } } }
  return [b.part({ name: 'плющ', sway: () => 0.01 })];
});

/** Листва кроной: листья сидят на поверхности шаров, внутри тёмная основа. balls: x, y, z, радиус. */
export function crown(balls: readonly V3[], o: { seed: number; lod: number; color: string; leaves: number; leaf?: number; name?: string; squash?: number }): Part[] {
  const R = rng(o.seed), b = new Bunch(), base = hex(o.color), L = (o.leaf ?? 0.2) * [1, 1.35, 1.9, 2.6][o.lod], out: Part[] = [], q = o.squash ?? 0.85, lo = Math.min(...balls.map((p) => p[1] - p[3])), hi = Math.max(...balls.map((p) => p[1] + p[3]));
  for (const [cx, cy, cz, r] of balls) {
    const n = Math.max(5, Math.round(o.leaves * [1, 0.45, 0.2, 0.1][o.lod] * r * r));
    b.add(lathe([[0.001, -r * q * 0.8, 0.3], [r * 0.66, -r * q * 0.4, 0.35], [r * 0.78, r * q * 0.12, 0.4], [r * 0.5, r * q * 0.58, 0.55], [0.001, r * q * 0.78, 0.6]], [7, 6, 5, 4][o.lod], M.euler([cx, cy, cz])), shade(base, 0.28), shade(base, 0.5));
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, s = Math.sqrt(1 - y * y), a = i * 2.39996 + R.r(-0.3, 0.3), N: V3 = [Math.cos(a) * s, y, Math.sin(a) * s];
      if (y < -0.75) continue;
      const p: V3 = [cx + N[0] * r * 0.78, cy + N[1] * r * q * 0.78, cz + N[2] * r * 0.78];
      // лист спадает наружу и вниз, как черепица
      const d = V.norm(V.add(V.mul(N, 0.55), [R.r(-0.35, 0.35), -0.62 + 0.25 * y, R.r(-0.35, 0.35)])), l = L * R.r(0.8, 1.25), up = V.norm(V.add(N, [0, 0.35, 0])), k = R.r(0.78, 1.22) * mix(0.62, 1.35, ss(lo, hi, p[1] + 0.2 * r * y));
      const P = [p, V.add(V.add(p, V.mul(d, l * 0.45)), V.mul(up, l * 0.16)), V.add(p, V.mul(d, l))];
      const m = ribbon(P, l * 0.36, up, { nor: V.norm(V.add(N, [0, 0.25, 0])), nk: 0.45, ao: 0.6, prof: (t) => [0.3, 1, 0.05][Math.round(t * 2)] });
      const w = R.r(-0.05, 0.05);
      b.add(m, V.mul([base[0] + w * 0.6, base[1], base[2] - w * 0.3].map((v) => clamp(v, 0, 1)), k * 0.7), V.mul([base[0] + w * 0.6, base[1], base[2] - w * 0.3].map((v) => clamp(v, 0, 1)), k * 1.35));
    }
  }
  out.push(b.part({ name: o.name ?? 'листва', sway: (x, y, z) => Math.max(0, Math.hypot(x, z) * 0.01 + y * 0.004) }));
  return out;
}
