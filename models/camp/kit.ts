// Общее для построек лагеря: крыши с прогибом, брёвна, окна, двери, гирлянды, флажки, горшки, кристаллы.
import { at, ball, box, curve, empty, fell, join, M, mix, poly, rng, rope, sheet, stone, tm, V, type Frame, type Mesh, type Part, type Rng, type Sdf, type V3 } from '../kit/index.ts';
import { beam, board, BRASS, Bunch, GOLD, hangLamp, lathe, linear, ribbon, SLATE, WOOD } from '../common/lib.ts';

export const Q = Math.PI / 2;
export const X = (p: V3, r: V3 = [0, 0, 0], s = 1): Frame => M.euler(p, r, s);
export const mul = (...f: Frame[]): Frame => f.reduce((a, b) => M.mul(a, b));
/** Тёплые краски лагеря. */
export const RUST = ['#a8452c', '#b9553a', '#8f3a2a', '#c4633f', '#9c4a34'], PLUM = ['#5d4a86', '#6b5698', '#4f3f78', '#7a62a4', '#584a90'], TEAL = ['#2f6f78', '#3a828a', '#2a6070', '#468f94', '#33737e'], HONEY = ['#c98a3e', '#d89c4c', '#b87a34', '#e0ab5c'], PARTY = ['#e0523c', '#f0b440', '#3fa7a0', '#7a5fc0', '#e88a3a'];
const loose = { loose: true, noAO: false } as const;

/** Скаты гонта. ridge: конёк [x, y, z], w половина длины, run вынос по горизонтали, h высота. Скат прогнут, край отлетает. */
export function roof(o: { ridge: V3; w: number; run: number; h: number; rows: number; cols: number; colors: readonly string[]; R: Rng; flare?: number; sag?: number; sides?: readonly number[]; cap?: string; turn?: number; under?: string }): Part[] {
  const p: Part[] = [], a0 = Math.atan2(o.h, o.run), L = Math.hypot(o.run, o.h) * 1.02, step = L / o.rows, flare = o.flare ?? 0.35, base = X(o.ridge, [0, o.turn ?? 0, 0]);
  for (const s of o.sides ?? [1, -1]) {
    let y = 0, z = 0;
    for (let l = 0; l < o.rows; l++) {
      const a = a0 + flare * (0.5 - (l + 0.5) / o.rows), cy = y - (Math.sin(a) * step) / 2, cz = z + (Math.cos(a) * step) / 2, w = o.w / o.cols;
      const row = mul(base, X([0, 0, 0], [0, s > 0 ? 0 : Math.PI, 0]), X([0, cy, cz], [a - Q, 0, 0]));
      p.push(board(o.w - 0.05, step * 0.56, 0.025, mul(row, X([0, 0, -0.045 - (o.sag ?? 0.06) * (1 - l / o.rows)])), { name: 'скат', col: o.under ?? '#4a2c22', b: 0.01 }));
      for (let i = 0; i < o.cols; i++) { const x = -o.w + (2 * i + 1 + (l % 2 ? 0.35 : -0.35) * (i && i < o.cols - 1 ? 1 : 0)) * w, sag = (o.sag ?? 0.06) * (1 - (x / o.w) ** 2) * (1 - l / o.rows); p.push(board(w - 0.007, step * 0.66, 0.026, mul(row, X([x, 0, 0.018 - sag], [-0.075, 0, o.R.r(-0.035, 0.035)])), { name: 'гонт', col: V.mul(linear(o.R.pick(o.colors)), o.R.r(0.85, 1.12)), R: o.R, skew: 0.013, b: 0.014, back: false })); }
      y -= Math.sin(a) * step; z += Math.cos(a) * step;
    }
  }
  if (o.cap) for (let i = 0; i < 7; i++) p.push(board(o.w / 7 + 0.02, 0.05, 0.13, mul(base, X([-o.w + ((2 * i + 1) * o.w) / 7, 0.05, 0], [0, o.R.r(-0.03, 0.03), o.R.r(-0.03, 0.03)])), { name: 'конёк', col: o.cap, R: o.R, skew: 0.012, b: 0.022 }));
  return p;
}
/** Круглое бревно: тёмная кора, светлые торцы. */
export const round = (a: V3, b: V3, r: number, R: Rng, bark: V3 = [0.26, 0.135, 0.07]): Part => { const v = V.sub(b, a), l = V.len(v), k = R.r(0.82, 1.14), end = 0.06 / l; return { name: 'сруб', mesh: lathe([[0.001, 0, 0.9], [r * 0.92, 0, 1, 0.7], [r, 0.03, 0.8, 0.4], [r * 0.97, l * 0.5, 0.8, 0.3], [r, l - 0.03, 0.8, 0.4], [r * 0.92, l, 1, 0.7], [0.001, l, 0.9]], 9, M.frame(a, v, [0, 1, 0])), mat: 'wood', col: (x, y, z) => { const t = V.dot(V.sub([x, y, z], a), v) / (l * l); return t < end * 0.5 || t > 1 - end * 0.5 ? [0.55, 0.34, 0.15] : V.mul(bark, k); }, ...loose }; };
/** Ряд камней от точки до точки. */
export const stones = (a: V3, b: V3, n: number, h: number, d: number, R: Rng, colors: readonly string[] = SLATE): Part[] => { const v = V.sub(b, a), l = V.len(v), t = Math.atan2(-v[2], v[0]); return Array.from({ length: n }, (_, i) => stone(l / n / 2 - 0.012, h * R.r(0.9, 1.06), d, X(V.mix(a, b, (i + 0.5) / n), [0, t, 0]), R, { colors, tris: 90, loose: true })); };
/** Плитка пола или дорожки: плоский неровный камень. */
export function flag(x: number, z: number, r: number, y: number, R: Rng, col: V3, bunch: Bunch): void {
  const n = 5 + Math.floor(R() * 3), m = empty(), a0 = R.r(0, 6), P = Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * 6.283 + R.r(-0.18, 0.18), q = r * R.r(0.86, 1.08); return [Math.cos(a) * q, Math.sin(a) * q]; }), put = (px: number, py: number, pz: number, nor: V3, e: number, ao: number): void => { m.pos.push(x + px, py, z + pz); m.nor.push(...V.norm(nor)); m.paint.push(x + px, 0.3, z + pz); m.ao.push(ao); m.edge.push(e); m.gap.push(0); };
  const tilt = [R.r(-0.03, 0.03), R.r(-0.03, 0.03)], up = (px: number, pz: number): number => y + px * tilt[0] + pz * tilt[1];
  put(0, up(0, 0), 0, [0, 1, 0], 0, 1);
  for (const [k, dy, ny, e, ao] of [[0.86, 0, 1, 0.1, 1], [0.97, -0.018, 0.7, 0.8, 0.95], [1, -0.12, 0, 0.1, 0.4]]) for (const [px, pz] of P) put(px * k, up(px, pz) + dy, pz * k, [px / r * (1 - ny), ny, pz / r * (1 - ny)], e, ao);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; m.idx.push(0, 1 + j, 1 + i); for (let k = 0; k < 2; k++) { const a = 1 + k * n + i, b = 1 + k * n + j; m.idx.push(a, b, b + n, a, b + n, a + n); } }
  bunch.add(m, V.mul(col, R.r(0.82, 1.15)));
}
export const PAVE = ['#b3a28f', '#a5978c', '#c0ab92', '#988c88', '#b89f88'];
/** Каменные плиты одной деталью. */
export const paving = (b: Bunch, name = 'плиты'): Part => b.part({ name, mat: 'stone', group: undefined, sway: undefined, moss: 0.4 });
/** Окно в раме: светится. X смотрит наружу по +Z. */
export function windowAt(F: Frame, w: number, h: number, o: { box?: boolean; shutters?: string; frame?: string; R?: Rng } = {}): Part[] {
  const f = o.frame ?? WOOD.light, p: Part[] = [board(w, h, 0.02, F, { name: 'окно', glow: 'window', col: '#ffffff', noAO: true })], bar = (x: number, y: number, a: number, b: number, d = 0.05): number => p.push(board(a, b, d, mul(F, X([x, y, 0.035])), { name: 'рама', col: f }));
  bar(0, h + 0.03, w + 0.1, 0.055, 0.075); bar(0, -h - 0.03, w + 0.13, 0.055, 0.1); bar(-w - 0.03, 0, 0.05, h); bar(w + 0.03, 0, 0.05, h); bar(0, 0, 0.02, h, 0.03); bar(0, 0, w, 0.02, 0.03);
  if (o.shutters) for (const s of [-1, 1]) { p.push(board(w * 0.5, h + 0.02, 0.022, mul(F, X([s * (w * 1.5 + 0.13), 0, 0.05], [0, -s * 0.22, 0])), { name: 'ставня', col: o.shutters })); for (const y of [-0.5, 0.5]) p.push(board(w * 0.47, 0.03, 0.014, mul(F, X([s * (w * 1.5 + 0.13), y * h, 0.083], [0, -s * 0.22, 0])), { name: 'планка', col: WOOD.dark })); }
  if (o.box) p.push(board(w + 0.12, 0.09, 0.1, mul(F, X([0, -h - 0.17, 0.14])), { name: 'ящик', col: WOOD.mid }), ...blooms(mul(F, X([0, -h - 0.06, 0.15])), w + 0.05, 0.07, 9, o.R ?? rng(4)));
  return p;
}
/** Цветы и зелень шапкой: полуширины. */
export function blooms(F: Frame, w: number, d: number, n: number, R: Rng, cols: readonly string[] = ['#e8576a', '#f2c84f', '#f4ecd6', '#c06fe0']): Part[] {
  const p: Part[] = [{ name: 'зелень', n: tm(poly2(w, 0.07, d), F), mat: 'moss', col: '#4f8a38', h: 0.028, tris: 90 + n * 8, ...loose }];
  const b = new Bunch();
  for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n) * 2 * w - w + R.r(-0.03, 0.03), z = R.r(-d, d), y = R.r(0.06, 0.13), r = R.r(0.03, 0.045), c = linear(R.pick(cols)); b.add(lathe([[r * 0.4, -r * 0.5, 0.6], [r, 0, 1, 0.5], [r * 0.6, r * 0.55, 1, 0.6], [0.001, r * 0.6, 1]], 6, mul(F, X([x, y, z], [R.r(-0.4, 0.4), 0, R.r(-0.4, 0.4)]))), V.mul(c, 0.8), c); }
  p.push(b.part({ name: 'цветы', mat: 'moss', group: undefined, sway: undefined }));
  return p;
}
const poly2 = (w: number, h: number, d: number): Sdf => { return ({ f: (x, y, z) => (Math.hypot(Math.max(0, Math.abs(x) - w) / 0.05, y / h, z / (d + 0.03)) - 1) * Math.min(h, 0.05) * (0.8 + 0.2 * Math.sin(x * 40 + z * 30)), c: [0, 0, 0], r: Math.hypot(w + 0.07, h, d + 0.05) }); };
/** Дощатая дверь с петлями. */
export function doorAt(F: Frame, w: number, h: number, o: { col?: readonly string[]; R: Rng; metal?: string }): Part[] {
  const p: Part[] = [], n = 4, col = o.col ?? ['#7a4b2c', '#8a5a36'];
  for (let i = 0; i < n; i++) p.push(board(w / n - 0.006, h, 0.035, mul(F, X([-w + ((2 * i + 1) * w) / n, h, 0.02])), { name: 'дверь', col: o.R.pick(col), R: o.R, skew: 0.008 }));
  for (const y of [0.35, 1.6]) p.push(board(w * 0.92, 0.045, 0.016, mul(F, X([0, h * y, 0.066])), { name: 'петля', mat: 'metal', col: o.metal ?? '#4a4650' }));
  for (const s of [-1, 1]) p.push(board(0.075, h + 0.08, 0.1, mul(F, X([s * (w + 0.08), h, 0.04])), { name: 'косяк', col: WOOD.light }));
  p.push(board(w + 0.2, 0.085, 0.13, mul(F, X([0, 2 * h + 0.12, 0.05])), { name: 'косяк', col: WOOD.light }), { name: 'ручка', mesh: rope(Array.from({ length: 9 }, (_, i): V3 => [Math.cos((i / 8) * 6.283) * 0.055, Math.sin((i / 8) * 6.283) * 0.055, 0]).map((q) => M.pt(mul(F, X([w * 0.62, h * 0.95, 0.085])), q)), 5, (_t, a) => [Math.cos(a) * 0.012, Math.sin(a) * 0.012]), mat: 'metal', col: GOLD, ...loose });
  return p;
}
export const lampAt = (F: Frame, share = 0.75): Part[] => hangLamp(F, true, share).map((q) => ({ ...q, loose: true }));
const hangs = (a: V3, b: V3, sag: number, t: number): number[] => { const p = V.mix(a, b, t); return [p[0], p[1] - sag * 4 * t * (1 - t), p[2]]; };
/** Верёвка с бумажными фонариками. */
export function garland(a: V3, b: V3, sag: number, n: number, colors: readonly string[] = ['#ffcf7a', '#ff9d5c', '#ffd98a', '#ff8f6a']): Part[] {
  const p: Part[] = [{ name: 'верёвка', mesh: rope(Array.from({ length: 13 }, (_, i) => hangs(a, b, sag, i / 12)), 4, (_t, w) => [Math.cos(w) * 0.011, Math.sin(w) * 0.011]), mat: 'leather', col: '#6b4a34', ...loose }], g = new Bunch(), cap = new Bunch();
  for (let i = 0; i < n; i++) { const q = hangs(a, b, sag, (i + 0.5) / n), F = X(q), c = linear(colors[i % colors.length]); g.add(lathe([[0.03, -0.2, 1], [0.075, -0.165, 1], [0.088, -0.115, 1], [0.075, -0.065, 1], [0.03, -0.03, 1]], 8, F), c); cap.add(lathe([[0.034, -0.035, 0.8, 0.6], [0.034, -0.01, 1, 0.6], [0.001, 0.005, 1]], 6, F), linear(BRASS)); cap.add(lathe([[0.001, -0.225, 1], [0.034, -0.21, 1, 0.6], [0.034, -0.19, 0.8, 0.6]], 6, F), linear(BRASS)); }
  p.push(g.part({ name: 'фонарики', glow: 'lantern', mat: undefined, group: undefined, sway: undefined }), cap.part({ name: 'колпачки', mat: 'metal', group: undefined, sway: undefined }));
  return p;
}
/** Флажки треугольниками. */
export function bunting(a: V3, b: V3, sag: number, n: number, colors: readonly string[] = PARTY, size = 0.15): Part[] {
  const d = V.sub(b, a), t = Math.atan2(-d[2], d[0]), m = new Bunch();
  for (let i = 0; i < n; i++) { const q = hangs(a, b, sag, (i + 0.5) / n), c = linear(colors[i % colors.length]), F = X(q, [0.12 * Math.sin(i * 2.1), t, 0.06 * Math.sin(i * 1.7)]), e = empty(); for (const s of [1, -1]) { const g = e.pos.length / 3; for (const [x, y] of [[-size * 0.62, 0], [size * 0.62, 0], [0, -size * 1.5]]) { e.pos.push(...M.pt(F, [x, y, s * 0.004])); e.nor.push(...M.dir(F, [0, 0.35, s])); e.paint.push(x, y, 0); e.ao.push(1); e.edge.push(0.2); e.gap.push(0); } e.idx.push(...(s > 0 ? [g, g + 2, g + 1] : [g, g + 1, g + 2])); } m.add(e, c); }
  return [{ name: 'верёвка', mesh: rope(Array.from({ length: 13 }, (_, i) => hangs(a, b, sag, i / 12)), 4, (_t, w) => [Math.cos(w) * 0.01, Math.sin(w) * 0.01]), mat: 'leather', col: '#a88c5c', ...loose }, m.part({ name: 'флажки', tuck: true, mat: 'cloth', group: undefined, sway: undefined })];
}
/** Столб с перекладиной и камнями у ног. */
export const post = (x: number, z: number, h: number, R: Rng, w = 0.07, col = WOOD.mid): Part[] => [board(w, (h + 0.2) / 2, w, X([x, (h - 0.2) / 2, z], [R.r(-0.008, 0.008), R.r(-0.1, 0.1), R.r(-0.008, 0.008)]), { name: 'столб', col, taper: 0.12, b: w * 0.3, loose: true }), ...[0, 1, 2].map((i): Part => { const a = i * 2.1 + x, r = R.r(0.09, 0.13); return { name: 'камень', n: at(fell(r, r * 0.7, r, 11, 0.02, i + 2, 0.4), [x + Math.cos(a) * w * 1.9, 0.03, z + Math.sin(a) * w * 1.9]), mat: 'stone', col: R.pick(SLATE), h: 0.026, tris: 60, loose: true }; })];
/** Горшок с растением. */
export function pot(x: number, y: number, z: number, s: number, R: Rng, col = '#b5613c', leaf = '#4f8f3f'): Part[] {
  const F = X([x, y, z], [0, R.r(0, 6), 0], s), b = new Bunch(), dark = V.mul(linear(leaf), 0.5), lite = V.mul(linear(leaf), 1.3);
  for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.1 + 0.16 * R(), h = 0.22 + 0.22 * R(), d: V3 = [Math.cos(a), 0, Math.sin(a)]; b.add(ribbon([M.pt(F, [d[0] * 0.03, 0.24, d[2] * 0.03]), M.pt(F, [d[0] * r * 0.6, 0.24 + h * 0.75, d[2] * r * 0.6]), M.pt(F, [d[0] * r * 1.5, 0.24 + h, d[2] * r * 1.5]), M.pt(F, [d[0] * r * 2.1, 0.2 + h * 0.8, d[2] * r * 2.1])], 0.05 * s, [0, 1, 0], { prof: (t) => Math.sin(Math.PI * Math.min(0.97, t * 0.85 + 0.12)), nor: [0, 1, 0] }), dark, lite); }
  return [{ name: 'горшок', mesh: lathe([[0.1, 0, 0.5, 0.4], [0.15, 0.2, 0.9, 0.3], [0.175, 0.205, 1, 0.8], [0.175, 0.26, 1, 0.8], [0.14, 0.26, 0.7, 0.6], [0.13, 0.22, 0.4], [0.001, 0.23, 0.5]], 10, F), mat: 'horn', col, ...loose }, b.part({ name: 'листья', mat: 'moss', group: undefined, sway: undefined })];
}
/** Огранённый кристалл вдоль Y. */
export function shard(F: Frame, r: number, h: number, col: string, o: Part = {}): Part {
  const m: Mesh = { pos: [], nor: [], paint: [], ao: [], edge: [], gap: [], idx: [] };
  const low: V3[] = [], mid: V3[] = [], tip: V3 = [r * 0.12, h, r * 0.08];
  for (let i = 0; i < 6; i++) { const a = -i * 1.0472 + 0.2, k = r * (0.9 + 0.12 * (i % 2)); low.push([Math.cos(a) * k * 0.8, -h * 0.08, Math.sin(a) * k * 0.8]); mid.push([Math.cos(a) * k * 1.06, h * (0.56 + 0.07 * (i % 3)), Math.sin(a) * k * 1.06]); }
  const face = (P: readonly V3[], ao: readonly number[]): void => {
    const b = m.pos.length / 3, n = V.norm(V.cross(V.sub(P[1], P[0]), V.sub(P[2], P[0])));
    P.forEach((q, i) => { const w = M.pt(F, q); m.pos.push(...w); m.paint.push(...w); m.nor.push(...V.norm(V.sub(M.pt(F, V.add(q, n)), w))); m.ao.push(ao[i]); m.edge.push(ao[i] * 0.45); m.gap.push(0); });
    m.idx.push(b, b + 1, b + 2); if (P.length > 3) m.idx.push(b, b + 2, b + 3);
  };
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; face([low[i], low[j], mid[j], mid[i]], [0.45, 0.45, 0.9, 0.9]); face([mid[i], mid[j], tip], [0.9, 0.9, 1]); }
  return { name: 'кристалл', mesh: m, mat: 'gem', col, shine: 0.2, ...loose, ...o };
}
export const cluster = (x: number, y: number, z: number, s: number, cols: readonly string[], R: Rng, n = 5): Part[] => Array.from({ length: n }, (_, i) => { const a = i * 2.4 + R.r(-0.3, 0.3), q = i ? 0.35 + 0.25 * R() : 0, h = s * (i ? R.r(0.5, 0.75) : 1.05); return shard(X([x + Math.cos(a) * s * 0.26 * Math.min(1, i), y, z + Math.sin(a) * s * 0.26 * Math.min(1, i)], [Math.sin(a) * q, 0, -Math.cos(a) * q]), s * (i ? 0.12 : 0.16), h, cols[i % cols.length]); });
/** Свисающая ткань-навес полосами: от верхнего края к нижнему. */
export function awning(F: Frame, w: number, len: number, drop: number, cols: readonly [string, string], n: number): Part[] {
  const p: Part[] = [], a = Math.atan2(drop, len), L = Math.hypot(drop, len);
  for (let i = 0; i < n; i++) { const x = -w + ((2 * i + 1) * w) / n, c = cols[i % 2]; p.push(board(w / n + 0.001, L / 2, 0.014, mul(F, X([x, -drop / 2, len / 2], [a - Q, 0, 0])), { name: 'полог', mat: 'cloth', col: c, tuck: true, b: 0.006 }), board(w / n - 0.004, 0.085, 0.012, mul(F, X([x, -drop - 0.075, len + 0.005], [0.1, 0, 0])), { name: 'фестон', mat: 'cloth', col: c, tuck: true, taper: -0.0, b: 0.02 })); }
  return p;
}
/** Полотно с обеих сторон. */
export const cloth2 = (fn: (u: number, v: number) => V3, nu: number, nv: number): Mesh => join(sheet(fn, nu, nv, { hem: 0.012 }), sheet((u, v) => fn(1 - u, v), nu, nv, { hem: 0.012 }));
/** Мазок сияющего круга на земле. */
export const disc = (F: Frame, r: number, o: Part, n = 24): Part => ({ name: 'круг', mesh: lathe([[r, 0, 1, 0], [r * 0.5, 0.004, 1, 0], [0.001, 0.006, 1, 0]], n, F), ...loose, noAO: true, ...o });
export const sphere = (r: number, F: Frame, o: Part): Part => ({ name: 'шар', mesh: lathe(Array.from({ length: 7 }, (_, i): V3 => { const a = -Q + (i / 6) * Math.PI; return [Math.max(0.001, Math.cos(a) * r), Math.sin(a) * r, mix(0.7, 1, i / 6), 0.2]; }), 10, F), ...loose, ...o });
export const meshOf = (...m: Mesh[]): Mesh => join(...m);
export { ball, box, curve };
