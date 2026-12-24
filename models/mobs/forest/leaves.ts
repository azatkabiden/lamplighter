// Листва и грибы на лесных Угасших. Лист сеткой в восемь треугольников: сотня листьев дешевле одной рубленой детали.
import { at, cone, cut, fell, hex, join, M, mix, rng, ss, strip, tm, U, V, type Mesh, type Part, type V3 } from '../../kit/index.ts';

/** Черепица из листьев по эллипсоиду: середина, полуоси, сколько, длина. skip выкидывает место по направлению. */
export function foliage(C: V3, r: V3, n: number, len: number, seed: number, color: string, o: Partial<Part> & { skip?: (d: V3) => boolean } = {}): Part {
  n = Math.round(n);
  const R = rng(seed), base = hex(color), out: Mesh[] = [], tone: number[][] = [], { skip, ...rest } = o;
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, s = Math.sqrt(1 - y * y), a = i * 2.39996 + R.r(-0.3, 0.3), d: V3 = [Math.cos(a) * s, y, Math.sin(a) * s], l = len * R.r(0.8, 1.25), k = R.r(0.7, 1.15) * mix(0.55, 1.3, ss(-0.6, 0.9, y)), w = R.r(-0.02, 0.05);
    const p = [C[0] + d[0] * r[0], C[1] + d[1] * r[1], C[2] + d[2] * r[2]], fall = V.norm(V.add(V.mul(d, 0.6), [R.r(-0.3, 0.3), -0.6 + 0.3 * y, R.r(-0.3, 0.3)])), up = V.norm(V.add(d, [0, 0.3, 0]));
    if (skip?.(d)) continue;
    out.push(strip([V.add(p, V.mul(d, -0.03)), V.add(V.add(p, V.mul(fall, l * 0.45)), V.mul(up, l * 0.2)), V.add(p, V.mul(fall, l))], l * 0.34, up, { prof: (t) => [0.4, 1, 0.05][Math.round(t * 2)], fold: 0.3, ao: 0.6 }));
    for (let j = 0; j < 9; j++) { const q = k * (0.75 + 0.35 * Math.floor(j / 3)); tone.push([(base[0] + w) * q, base[1] * q, base[2] * q]); }
  }
  return { name: 'листья', mesh: join(...out), asym: true, mat: 'leaf', col: (_x, _y, _z, _up, i) => tone[i], ...rest };
}
/** Гриб: ножка и шляпка, на шляпке светящиеся пятна. Место, размер, наклон. */
export function shrooms(list: readonly { p: V3; s: number; tilt?: V3 }[], o: Partial<Part> & { cap?: string } = {}): Part[] {
  const { cap = '#8f3f86', ...rest } = o, h = Math.min(0.0155, Math.max(0.0062, Math.min(...list.map((q) => q.s)) * 0.062)), X = list.map((q) => M.euler(q.p, q.tilt ?? [0, 0, 0], q.s));
  return [
    { name: 'ножки', n: U(0, X.map((x) => tm(cone([0, -0.15, 0], [0, 0.75, 0], 0.26, 0.2), x))), asym: true, mat: 'horn', col: '#d8cfe0', h, tris: 40 * list.length, wear: 0.014, ...rest },
    { name: 'шляпки', n: U(0, X.map((x, i) => tm(cut(0.06, fell(0.75, 0.62, 0.75, 16, 0.09, i + 3), [[0, -1, 0, 0.02]]), M.mul(x, M.euler([0, 0.7, 0]))))), asym: true, mat: 'mush', col: cap, h, tris: 90 * list.length, wear: 0.02, ...rest },
    { name: 'пятнышки', n: U(0, X.flatMap((x) => [[0.3, 0.3], [2.5, 0.6], [4.5, 0.55], [1.3, 0.95]].map(([a, e]) => tm(at(fell(0.2, 0.09, 0.2, 9, 0.06, 3), [0, 0, 0]), M.mul(x, M.frame([Math.sin(a) * Math.sin(e) * 0.7, 0.7 + Math.cos(e) * 0.575, Math.cos(a) * Math.sin(e) * 0.7], [Math.sin(a) * Math.sin(e), Math.cos(e) * 1.2, Math.cos(a) * Math.sin(e)])))))), asym: true, mat: 'plain', glow: 'spot', noAO: true, col: '#43d9e6', h: h * 0.72, tris: 120 * list.length, cull: 0.02, ...rest },
  ];
}
