// Что растёт на утонувших: пряди водорослей, кувшинки, тянущаяся рука.
import { at, cut, fell, hex, join, limb, M, mix, rng, rope, ss, strip, TAU, tm, U, V, type Frame, type Mesh, type Part, type Skin, type V3 } from '../../kit/index.ts';
import { chain, CLAW, FUR, lock } from '../common/beast.ts';

/** Пряди: [x, y, z, длина], свисают наружу от core и вниз. curl: насколько отходят от тела, м. */
export function weeds(list: readonly V3[], core: V3, w: number, seed: number, o: Partial<Part> & { low?: string; high?: string; curl?: number } = {}): Part {
  const { low = '#24503f', high = '#6fa04c', curl = 0.07, ...rest } = o, R = rng(seed), a = hex(low), b = hex(high), tone: V3[] = [];
  const mesh = join(...list.map(([x, y, z, l]) => {
    const n = V.norm([x - core[0], 0.02, z - core[2]]), side = V.norm([n[2], 0, -n[0]]), bend = R.r(-0.09, 0.09), k = R.r(0.85, 1.15), shade = R.r(0.75, 1.2);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) tone.push(V.mul(V.mix(b, a, i / 3), shade));
    return strip([0, 0.35, 0.7, 1].map((t) => V.add(V.add([x, y - l * k * t, z], V.mul(n, curl * Math.sin(t * 2.6) + 0.012)), V.mul(side, bend * t))), w * R.r(0.8, 1.25), n, { prof: (t) => Math.max(0.12, lock(t)), fold: 0.3, ao: 0.6 });
  }));
  return { name: 'водоросли', mesh, asym: true, mat: 'leaf', col: (_x, _y, _z, _up, i) => tone[i] ?? b, ...rest };
}
/** Кувшинка: лист с вырезом и цветок из лепестков-листков. */
export const lily = (p: V3, r: V3, s: number, o: Partial<Part> = {}): Part[] => {
  const X = M.euler(p, r, s), petal = (i: number, n: number, l: number, h: number): Mesh => { const a = (i / n) * TAU + l; return strip([[0, 0.05], [0.6, 0.35 * h], [1, h]].map(([t, y]) => M.pt(X, [Math.sin(a) * l * t, y, Math.cos(a) * l * t])), 0.2 * s, M.dir(X, [-Math.sin(a) * 0.6, 1, -Math.cos(a) * 0.6]), { prof: (t) => [0.4, 1, 0.08][Math.round(t * 2)], fold: 0.3, ao: 0.75 }); };
  return [
    { name: 'лист', n: tm(cut(0.02, fell(0.8, 0.1, 0.8, 16, 0.04, 4), [[0.35, 0, 0.94, 0.62]]), X), asym: true, mat: 'moss', col: '#3f7f4a', h: 0.034 * s, tris: 150, wear: 0.016, ...o },
    { name: 'цветок', mesh: join(...[0, 1, 2, 3, 4, 5, 6].map((i) => petal(i, 7, 0.52, 0.32)), ...[0, 1, 2, 3, 4].map((i) => petal(i, 5, 0.3, 0.5))), asym: true, loose: true, mat: 'plain', col: (_x, _y, _z, _up, i) => V.mix(hex('#c65f9a'), hex('#ffe3f0'), Math.floor((i % 9) / 3) / 2), ...o },
  ];
};
/**
 * Рука, которая тянется: всё предплечье поделено между fore и hand, поэтому сдвиг кисти вытягивает его ровно, как резину.
 * Кости arm, fore, hand. Кисть большая, с перепонками.
 */
export function reachArm(sh: V3, el: V3, ha: V3, r: V3, size: number, o: { root?: string; side?: string; palm?: V3; fingers?: number } = {}): Part[] {
  const id = o.side ?? '', bones = [`arm${id}.L`, `fore${id}.L`, `hand${id}.L`] as const, d = V.norm(V.sub(ha, el)), L = V.len(V.sub(ha, el)), base = chain(o.root ?? 'body', [bones[0], sh, el, 0.07], [bones[1], el, ha, 0.06]);
  const skin = (x: number, y: number, z: number): Skin => { const t = V.dot(V.sub([x, y, z], el), d) / L; return t > 0.12 ? [bones[1], bones[2], 1 - ss(0.12, 0.95, t)] : base(x, y, z); };
  const X = M.frame(V.add(ha, V.mul(d, 0.05 * size)), d, o.palm ?? [0, 0.3, 1], size), n = o.fingers ?? 4, spread = (i: number): number => ((i - (n - 1) / 2) / (n - 1)) * 1.5;
  const finger = (i: number): V3[] => { const a = spread(i); return [[Math.sin(a) * 0.09, 0.05, 0], [Math.sin(a) * 0.21, 0.05 + Math.cos(a) * 0.15, 0.03], [Math.sin(a) * 0.27, 0.05 + Math.cos(a) * 0.29, 0.1]]; };
  const list = Array.from({ length: n }, (_, i) => finger(i));
  return [
    { name: 'лапы', n: U(0.03, limb(sh, el, r[0], r[1], 7, 0.02), limb(el, ha, r[1] * 1.05, r[2], 7, 0.02)), mirror: true, mat: 'skin', col: FUR.limb, h: 0.0175 * Math.sqrt(size), facets: 60, bev: 0.012, cull: 0.05, skin },
    { name: 'кисти', n: tm(U(0.02, fell(0.115, 0.1, 0.075, 12, 0.025, 2), list.flatMap((q) => [limb(q[0], q[1], 0.04, 0.033, 6, 0.01), limb(q[1], q[2], 0.034, 0.024, 6, 0.01)]), limb([0.08, 0, 0.02], [0.2, 0.03, 0.13], 0.036, 0.024, 6, 0.01)), X), X, mirror: true, mat: 'skin', col: FUR.high, h: 0.0145 * size, tris: 60 * n + 110, wear: 0.02, cull: 0.03, bone: bones[2] },
    { name: 'когти', n: tm(U(0, list.map((q) => { const e = V.norm(V.sub(q[2], q[1])); return limb(V.add(q[2], V.mul(e, -0.02)), V.add(V.add(q[2], V.mul(e, 0.09)), [0, -0.01, 0.05]), 0.022, 0.005, 5, 0.004); })), X), mirror: true, mat: 'horn', col: CLAW, h: 0.0092 * Math.sqrt(size), tris: (size > 1.3 ? 56 : 30) * n, wear: 0.012, cull: 0.02, bone: bones[2] },
  ];
}
/** Плавная смена краски по высоте. */
export const wet = (y0: number, y1: number, low: string, high: string) => (_x: number, y: number): V3 => V.mix(hex(low), hex(high), mix(0, 1, ss(y0, y1, y)));
export const shell = (p: V3, r: V3, s: number): ReturnType<typeof tm> => at(fell(0.42, 0.46, 0.42, 9, 0.06, 2), p, r, s);
/** Верёвка кольцами: каждое кольцо лежит в плоскости XZ своей рамки, r его радиусы. */
export const cord = (rings: readonly (readonly [Frame, number, number])[], w: number, o: Partial<Part> = {}): Part => ({ name: 'верёвка', mesh: join(...rings.map(([X, a, b]) => rope(Array.from({ length: 15 }, (_, i): V3 => { const q = (i / 14) * TAU; return M.pt(X, [Math.sin(q) * a, 0, Math.cos(q) * b]); }), 5, (_t, q) => [Math.cos(q) * w, Math.sin(q) * w, 0.9], { closed: true, up: M.dir(X, [0, 1, 0]) }))), asym: true, loose: true, mat: 'leather', col: '#b59a68', ...o });
