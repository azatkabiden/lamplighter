// Общее для легендарной брони: шляпы на голове героя, огни, перья, рога, то, что держится на спине. Одежда из models/armor/kit.ts.
import { at, ball, box, clamp, cone, curve, cut, ell, hexMix, M, node, smax, ss, tm, torus, tube, U, V, type Part, type Sdf, type V3 } from '../../kit/index.ts';
import { hood as heroHood } from '../../hero/head.model.ts';
import { HEAD } from '../../hero/palette.ts';
import { dress as tone, onBack } from '../../armor/kit.ts';

export type Parts = (Part | Part[])[];
/** Чего у легенды нет в обычной одежде. */
export const NO = { туника: '', планка: '', пуговица: '', сумка: '', клапан: '', застёжка: '', кошель: '', шнурок: '', ремень: '' } as const;

// ───────────── Цвет
/** Цвет по высоте: [высота, цвет] снизу вверх. */
export const grade = (...stops: readonly (readonly [number, string])[]) => (_x: number, y: number): V3 => {
  let i = 0; while (i < stops.length - 2 && y > stops[i + 1][0]) i++;
  const [a, p] = stops[i], [b, q] = stops[i + 1]; return hexMix(p, q, clamp((y - a) / (b - a))) as V3;
};
/** Зубцы края: n штук глубиной deep, sharp острота. */
export const teeth = (n: number, deep: number, sharp = 1) => (u: number): number => deep * Math.abs(((u * n) % 1) * 2 - 1) ** sharp;

// ───────────── Голова. Ноль в середине лица: X влево, Y вверх, Z вперёд. Волосы это эллипсоид 0,243 × 0,268, чёлка начинается на 0,2
export const onHat = (n: Sdf, o: Part): Part => ({ X: HEAD, local: true, bone: 'head', mat: 'leather', h: 0.0105, tris: 300, wear: 0.016, asym: true, loose: true, ...o, n: at(n, HEAD.t) });
/** Шапка: купол r со срезом: спереди выше бровей (front), сзади по затылку (back). */
export const cap = (r: V3, front = 0.15, back = -0.08, y = 0.03): Sdf => { const s = (front - back) / 0.52, l = Math.hypot(1, s), d = back + 0.28 * s; return cut(0.014, at(ell(r[0], r[1], r[2]), [0, y, -0.035]), [[0, -1 / l, s / l, -d / l]]); };
/** Оставить только выше y. */
export const cut3 = (n: Sdf, y: number): Sdf => cut(0.01, n, [[0, -1, 0, -y]]);
/** Ободок по срезу той же шапки. */
export const rim = (r: V3, front: number, back: number, w: number, thick: number, y = 0.03): Sdf => { const s = (front - back) / 0.52, l = Math.hypot(1, s), d = back + 0.28 * s, e = ell(r[0], r[1], r[2]); return node((x, Y, z) => smax(Math.abs((Y - s * z - d) / l - w) - w, e.f(x, Y - y, z + 0.035) - thick, 0.008), [0, y, -0.035], Math.max(...r) + thick); };
/** Поля шляпы: радиус R спереди, с боков и сзади уже: там стоит оружие. Высота y, curl(угол от лица) насколько край загнут вверх. */
export const brim = (R: number, y: number, curl: (a: number) => number, t = 0.011): Sdf => node((x, Y, z) => { const q = Math.hypot(x * (R / 0.305), (z + 0.03) * (z < -0.03 ? R / 0.325 : 1)), a = Math.atan2(x, z + 0.03), k = ss(0.22, R, q); return smax((Math.abs(Y - y - curl(a) * k * k) - t) * 0.75, q - R, 0.008); }, [0, y + 0.04, -0.03], R + 0.12, 1.2);
/** Капюшон героя другого цвета: у нескольких легенд он остаётся, но с ушами, рогами, гребнем. */
export const hood = (col: Part['col'], tassel: string, o: Part = {}): Part[] => tone(heroHood(), { капюшон: { col, loose: true, ...o }, кисточка: { col: tassel, loose: true } });
/** Ухо зверя: плоский конус, мех внутри отдельной деталью. s сторона. */
export const ear = (s: number, at0: V3, h: number, w: number, tilt: number): Sdf => { const X = M.euler([at0[0] * s, at0[1], at0[2]], [-0.12, 0, -tilt * s]); return tm(node((x, y, z) => { const t = clamp(y / h), r = w * (1 - t) ** 0.75 * (0.85 + 0.35 * Math.sin(t * 2.4)); return smax((Math.hypot(x, z * 1.7) - r) * 0.7, -y - 0.05, 0.01); }, [0, h / 2, 0], h * 0.75), X); };

// ───────────── Огни
/** Свет сам по себе. Вид eye: цвет свой и горит в любую погоду, а lamp в холодном мире гаснет, magic всегда лиловый. */
export const light = (o: Part): Part => ({ glow: 'eye', col: '#ffd27a', h: 0.0095, tris: 90, asym: true, loose: true, ...o, mat: undefined });
/** Язык пламени от нуля вверх, высота h, толщина r, lean наклон кончика. */
export const flame = (h: number, r: number, lean: V3 = [0.02, 0, 0]): Sdf => tube(curve([[0, 0, 0], [-lean[0] * 0.6, h * 0.35, -lean[2] * 0.4], [lean[0] * 0.5, h * 0.7, lean[2] * 0.5], [lean[0] * 1.6, h, lean[2] * 1.4]], 8) as V3[], [0.75, 1, 0.98, 0.84, 0.64, 0.44, 0.26, 0.12, 0.05].slice(0, 9).map((k) => k * r));
/** Фонарик: крышка, донце, четыре стойки. Середина в нуле, полувысота h. Свет ставить отдельно, glass(h, r). */
export const cage = (h: number, r: number): Sdf => U(0.003, at(ell(r * 1.12, 0.02, r * 1.12), [0, -h, 0]), cut3(at(ell(r * 1.3, r * 0.85, r * 1.3), [0, h - 0.004, 0]), h - 0.004), at(torus(r * 0.3, r * 0.12), [0, h + r * 0.98, 0], [Math.PI / 2, 0, 0]), ...[0, 1, 2, 3].map((i) => { const a = i * 1.571 + 0.785, x = Math.sin(a) * r * 0.95, z = Math.cos(a) * r * 0.95; return tube([[x, -h, z], [x, h, z]], Math.max(0.011, r * 0.13)); }));
export const glass = (h: number, r: number): Sdf => ell(r * 0.72, h * 0.88, r * 0.72);
/** Звезда лицом к Z: R луч, n лучей. */
export const star = (R: number, t: number, n = 5): Sdf => node((x, y, z) => { const k = (Math.PI * 2) / n, a = Math.abs((((Math.atan2(x, y) % k) + k * 1.5) % k) - k / 2), q = Math.hypot(x, y), r = R * 0.45, px = q * Math.sin(a), py = q * Math.cos(a), ex = r * Math.sin(k / 2), ey = r * Math.cos(k / 2) - R, l = Math.hypot(ex, ey); return smax((px * -ey + (py - R) * ex) / l, Math.abs(z) - t, 0.004) * 0.8; }, [0, 0, 0], R + 0.01);
/** Линия света по точкам. */
export const line = (P: readonly V3[], r: number): Sdf => tube(P, r);

// ───────────── Природа
/** Перо или лист: длина вдоль Y от нуля, ширина w, к кончику уже, конец отогнут на bend. */
export const leaf = (h: number, w: number, t = 0.014, bend = 0): Sdf => { const e = ell(w, h / 2, t * 1.25); return node((x, y, z) => { const u = clamp(y / h); return e.f(x * (0.86 + 0.5 * u * u), y - h / 2, z - bend * u * u) * 0.75; }, [0, h / 2, bend / 2], h * 0.6 + Math.abs(bend)); };
/** Кристалл шестигранный от нуля вверх. */
export const crystal = (h: number, r: number): Sdf => node((x, y, z) => { let d = -9; for (let i = 0; i < 6; i++) { const a = i * 1.0472 + 0.3, q = x * Math.cos(a) + z * Math.sin(a); d = Math.max(d, q - r, (q + (y - h) * 0.55) * 0.876); } return Math.max(d, -y - 0.04); }, [0, h / 2, 0], h * 0.7 + r);
/** Пучок кристаллов: [x, y, z, наклон x, наклон z, высота, радиус]. */
export const crystals = (list: readonly (readonly number[])[]): Sdf => U(0, list.map(([x, y, z, a, b, h, r]) => tm(crystal(h, r), M.euler([x, y, z], [a, 0, b]))));

// ───────────── Спина. Оси ранца: Y вверх, Z назад, X к правой руке
/** Доска со скруглённым верхом: полуширина w, от -h до h. */
export const slab = (w: number, h: number, t: number, k = 0.012): Sdf => node((x, y, z) => { const top = y > h - w ? Math.hypot(x, y - h + w) - w : Math.abs(x) - w; return smax(smax(top, -h - y, k), Math.abs(z) - t, k); }, [0, 0, 0], Math.hypot(w, h) + t);
export const backLight = (n: Sdf, o: Part = {}): Part => ({ ...onBack(n, { glow: 'eye', col: '#ffd27a', h: 0.0095, tris: 90, loose: true, ...o }), mat: undefined });
export { at, ball, box, cone, ell, M, tm, torus, tube, U, V };
