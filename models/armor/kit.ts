// Общий крой брони. Комплект это обычная одежда героя (hero/body) в других красках плюс накладные детали отсюда: латы, наплечники, стёжка, плащи, ремни, ранцы.
//   suit({ size, parts: () => [dress(tunic(), { туника: '#...' }), shoulder({...}), …] })
// Тело под одеждой прежнее, поэтому хват и удары, подобранные по герою, остаются в силе. Легенды строятся из тех же частей.
import { ANKLE, BONES, KNEE, REST } from '../../src/view/hero/rig.ts';
import { at, ball, clamp, cone, curve, cut, define, disp, drape, ell, flip, M, mix, node, pleat, rope, sheet, smax, ss, sub, TAU, tm, torus, U, V, type Color, type Frame, type Part, type Sdf, type Skin, type V3 } from '../kit/index.ts';
import type { Mesh } from '../kit/sheet.ts';
import type { Defined } from '../kit/define.ts';
import { BOOT, GAUNTLET, SLEEVE, TORSO, TROUSER } from '../hero/body.model.ts';
import { cape as capeSkin, cloak as cloakSkin, leg, skirt, sleeve, torso } from '../hero/skin.ts';

const { shoulder: S, elbow: E, wrist: W, f: DIR } = REST, F = TORSO.f;
export const METAL = { gold: '#dba23d', brass: '#c98f3c', steel: '#8b95a8', dark: '#4d5468', copper: '#b8683a' } as const;

/** Предел брони: вместе с головой герой не дороже 25 000. */
const LIMIT = 14400;
/** Ужать детали до предела поровну. Кулаки не трогаем: по ним проверен хват; мелочь и готовые сетки тоже остаются. */
function thrifty(list: Part[]): Part[] {
  const cost = (p: Part): number => (p.ghost ? 0 : p.mesh ? p.mesh.idx.length / 3 : (p.tris ?? 0)) * (p.mirror ? 2 : 1), firm = (p: Part): boolean => !p.n || /перчат|краг/.test(p.name ?? '') || (p.tris ?? 0) < 120;
  const fixed = list.filter(firm).reduce((a, p) => a + cost(p), 0), rest = list.filter((p) => !firm(p)).reduce((a, p) => a + cost(p), 0), k = Math.min(1, (LIMIT - 120 - fixed) / rest);
  return k === 1 ? list : list.map((p) => (firm(p) ? p : { ...p, tris: Math.floor(p.tris! * k) }));
}
/** Броня целиком. size ширина, высота, глубина: наплечники и плащи их меняют. */
export const suit = (o: { size?: [number, number, number]; parts: () => (Part | Part[])[] }): Defined =>
  define({ kind: 'hero', tris: LIMIT + 10, size: o.size ?? [1.34, 1.2, 0.9], bones: BONES, reach: 1.2, options: { ground: 0, symmetric: true }, parts: () => thrifty(o.parts().flat()) });

/** Части обычной одежды в своих красках: имя детали → цвет или правки, '' убрать. */
export const dress = (list: readonly Part[], tones: Readonly<Record<string, string | Part>>): Part[] => list.flatMap((p) => {
  const t = tones[p.name!] ?? {};
  return t === '' ? [] : [{ ...p, ...(typeof t === 'string' ? { col: t } : t) }];
});
/** Без вышитой каймы: у обычной вещи край простой. */
export const plain = { paint: (x: number, y: number, z: number): V3 => [x, 0.5 + y, z] } satisfies Part;

/** То же для ткани полотнищ: её узор ищет край ещё и по третьей координате. */
export const flat = { paint: (x: number, y: number): V3 => [x, 0.5 + y, 2] } satisfies Part;

// ───────────── Детали по туловищу
/** Точка на туловище: угол от лица (к левой руке плюс), высота, отступ наружу. */
export function on(a: number, y: number, k = 0): number[] {
  const x = Math.sin(a), z = Math.cos(a);
  let r = 0.6;
  for (let i = 0; i < 80; i++) { const d = F(x * r, y, z * r) - k; if (d < 0.0005) break; r -= d * 0.7; }
  return [x * r, y, z * r];
}
/** Оси детали, лежащей на туловище: Y вверх, Z наружу. */
export const seat = (a: number, y: number, k = 0, roll = 0): Frame => { const e = 0.02, p = on(a, y, k), up = V.norm(V.sub(on(a, y + e, k), on(a, y - e, k))), X = M.frame(p, up, [Math.sin(a), 0, Math.cos(a)]), Q = roll ? M.mul(X, M.euler([0, 0, 0], [0, 0, roll])) : X; return Q; };
/** Слой поверх туловища там, где mask < 0: до off + thick наружу. Внутри он сплошной, невидимое срежет сборка: тонкая скорлупа рвётся. */
export const layer = (mask: Sdf['f'], thick: number, off = 0, k = 0.007): Sdf => node((x, y, z) => { const d = F(x, y, z); return smax(smax(d - off - thick, -0.035 - d, 0.004), mask(x, y, z), k); }, [0, 0.85, 0], 0.55);
/** Кайма по краю той же маски. */
export const edge = (mask: Sdf['f'], w: number, thick: number, off = 0): Sdf => layer((x, y, z) => Math.abs(mask(x, y, z) + w) - w, thick, off, 0.005);
export const ringMask = (lo: number, hi: number): Sdf['f'] => (_x, y) => Math.abs(y - (lo + hi) / 2) - (hi - lo) / 2;
/** Пояс из кожи со строчкой. */
export const belt = (lo: number, hi: number, col: string, o: Part & { off?: number } = {}): Part => { const { off = 0, ...rest } = o, m = (lo + hi) / 2, w = (hi - lo) / 2; return { name: 'пояс', n: layer(ringMask(lo, hi), 0.024, off), mat: 'strap', paint: (x, y, z) => [x + z, w - Math.abs(y - m), 0], col, h: 0.0092, tris: 340, wear: 0.014, asym: true, skin: torso, ...rest }; };
/** Ремень наискось. dir куда смотрит его плоскость, h высота, на которой он пересекает середину. */
export const sash = (dir: V3, h: number, w: number, col: string, o: Part & { off?: number } = {}): Part => {
  const { off = 0, ...rest } = o, d = V.norm(dir), t = (x: number, y: number, z: number): number => x * d[0] + (y - h) * d[1] + z * d[2];
  return { name: 'ремень', n: layer((x, y, z) => smax(Math.abs(t(x, y, z)) - w, 0.765 - y, 0.01), 0.02, off), mat: 'strap', paint: (x, y, z) => [x * d[1] - y * d[0], w - Math.abs(t(x, y, z)), 0], col, h: 0.0105, tris: 320, wear: 0.012, asym: true, skin: torso, ...rest };
};
/** Своя юбка вместо подола туники: от пояса до low, внизу радиус wide. Ниже 0,4 не опускать: ноги её не ведут. */
export function kilt(o: { low: number; wide: number; col: Color; top?: number; waves?: readonly [number, number]; zig?: number } & Omit<Part, 'col'>): Part {
  const { low, wide, col, top = 0.76, waves = [7, 0.02], zig = 0, ...rest } = o, mid = (low + top) / 2;
  const R = (x: number, y: number, z: number): number => { const a = Math.atan2(x, z), t = clamp((top - y) / (top - low)); return mix(0.205, wide, t ** 0.6) + waves[1] * Math.sin(a * waves[0] + 0.9 * Math.sin(a * 2 + 1)) * ss(top - 0.04, low, y); };
  const bottom = (x: number, z: number): number => low + zig * Math.abs(((Math.atan2(x, z) * 6) / Math.PI + 20.5) % 2 - 1);
  const n = node((x, y, z) => { const d = Math.hypot(x, z * 1.17) - R(x, y, z); return smax(smax(smax(d * 0.8, y - top, 0.02), bottom(x, z) - y, 0.012), -smax((d + 0.028) * 0.8, y - top + 0.14, 0.02), 0.008); }, [0, mid, 0], Math.hypot(wide + 0.03, (top - low) / 2 + 0.02), 1.3);
  return { name: 'юбка', n, mat: 'tunic', paint: (x, y, z) => [x, y - low, z * 1.17], col, h: 0.0115, tris: 900, wear: 0.03, soft: [0.01, 0.8], cull: 0.03, asym: true, skin: skirt, ...rest };
}
/** Куртка без подола туники, со своим рельефом: стёжка валиками, кольца. */
export const jacket = (g: Sdf['f'] | null, amp: number, o: Part): Part => {
  const chest = node((x, y, z) => smax(F(x, y, z) - 0.006, 0.7 - y, 0.02), [0, 0.95, 0], 0.4);
  return { name: 'куртка', n: g ? disp(chest, g, amp) : chest, mat: 'tunic', ...plain, h: 0.0105, tris: 1500, wear: 0.03, soft: [0.008, 0.5], cull: 0.03, asym: true, skin: torso, ...o };
};
/** Рельеф стёжки: валики высотой step по y, на рукаве по его длине. */
export const quilt = (step: number, deep: number): Sdf['f'] => (_x, y) => deep * (1 - 2 * Math.abs(Math.sin((y * Math.PI) / step)) ** 0.6);
/** Рукав героя толще на fat, со своим рельефом вдоль руки. */
export const thickSleeve = (fat: number, g: ((t: number) => number) | null, amp: number, o: Part): Part => {
  const along = (x: number, y: number, z: number): number => { const q = [x, y, z], a = V.dot(V.sub(q, S), REST.u); return a < REST_UP ? a : REST_UP + V.dot(V.sub(q, E), DIR); }, base = SLEEVE.f;
  const n = node((x, y, z) => base(x, y, z) - fat * ss(0.2, 0.12, along(x, y, z) - REST_UP) - (g ? g(along(x, y, z)) : 0), SLEEVE.c, SLEEVE.r + fat + amp);
  return { name: 'рукава', n, mat: 'tunic', ...plain, h: 0.0135, tris: 620, wear: 0.03, soft: [0.01, 0.6], cull: 0.02, skin: sleeve, mirror: true, ...o };
};
const REST_UP = V.len(V.sub(E, S));

// ───────────── Плечи и руки: левые, правые отражаются
/** Плечо: X наружу, Y вверх и наружу. Рука поднимает его наполовину. */
export const PAD: Frame = M.euler([S[0] + 0.03, S[1] - 0.005, S[2]], [0, 0, -0.62]);
export const padSkin = (): Skin => ['arm.L', 'clav.L', 0.6];
/** Купол: эллипсоид [rx, ry, rz] выше low. Сплошной, внутрь уходит рука. */
export const dome = (r: V3, low: number, k = 0.012): Sdf => { const a = ell(r[0], r[1], r[2]); return node((x, y, z) => smax(a.f(x, y, z), low - y, k), [0, 0, 0], Math.max(...r)); };
/** Деталь в осях плеча. */
export const onPad = (n: Sdf, o: Part): Part => ({ mat: 'metal', h: 0.0088, tris: 200, wear: 0.014, mirror: true, skin: padSkin, ...o, n: tm(n, PAD), X: PAD });
/** Наплечник из пластин: каждая следующая ниже и шире. col металл или кожа, trim кайма по нижнему краю. */
export function shoulder(o: { r?: number; plates?: number; col: string; trim?: string; mat?: Part['mat']; asym?: boolean } & Part): Part[] {
  const { r = 0.158, plates = 2, col, trim, mat = 'metal', name = 'наплечник', ...rest } = o, out: Part[] = [];
  for (let i = 0; i < plates; i++) {
    const R: V3 = [r + i * 0.012, r * 0.92 - i * 0.004, r * 1.02 + i * 0.008], low = 0.03 - i * 0.05, X: V3 = [i * 0.008, -i * 0.014, 0];
    out.push(onPad(at(dome(R, low), X), { name, mat, col, tris: i ? 230 : 300, ...rest }));
    if (trim) { const q = Math.sqrt(1 - (low / R[1]) ** 2); out.push(onPad(at(node((x, y, z) => (Math.hypot((Math.hypot(x / R[0], z / R[2]) - q) * R[0], y - low) - 0.0105) * 0.9, [0, low, 0], R[2] + 0.02), X), { name: 'кайма наплечника', col: trim, h: 0.0085, tris: 250, wear: 0.01, ...rest })); }
  }
  return out;
}
/** Наруч поверх рукава между локтем и крагой. */
export function bracer(col: string, o: Part = {}): Part {
  const a = V.add(E, V.mul(DIR, 0.055)), b = V.add(W, V.mul(DIR, -0.055)), X = M.frame(a, DIR), L = V.len(V.sub(b, a));
  return { name: 'наручи', n: tm(cut(0.012, cone([0, 0, 0], [0, L, 0], 0.132, 0.119), [[0, 1, 0, L], [0, -1, 0, 0]]), X), X, mat: 'metal', col, h: 0.0105, tris: 240, wear: 0.014, skin: sleeve, mirror: true, cull: 0.02, ...o };
}

// ───────────── Ноги
const SHIN = V.norm(V.sub(KNEE, ANKLE)), LEG = M.frame(ANKLE, SHIN);
/** Чашка на колене. */
export const knee = (col: string, o: Part = {}): Part => { const X = M.frame(V.add(KNEE, [0, 0.01, 0.02]), SHIN); return { name: 'наколенники', n: tm(cut(0.012, ell(0.102, 0.092, 0.104), [[0, 0, -1, -0.03]]), X), X, mat: 'metal', col, h: 0.0098, tris: 170, wear: 0.014, skin: () => ['thigh.L', 'shin.L', 0.4], mirror: true, ...o }; };
/** Поножи: щиток на голени поверх голенища. */
export const greave = (col: string, o: Part = {}): Part => ({ name: 'поножи', n: tm(cut(0.012, node((x, y, z) => { const r = Math.hypot(x, z) - 0.116 - y * 0.14; return smax(r - 0.008, Math.abs(y - 0.11) - 0.085 + 0.9 * Math.abs(x) * ss(0.1, 0.2, y) * 0.4, 0.008); }, [0, 0.11, 0], 0.2), [[0, 0, -1, -0.012]]), LEG), X: LEG, mat: 'metal', col, h: 0.0098, tris: 220, wear: 0.014, bone: 'shin.L', mirror: true, ...o });
/** Обмотка голени вместо отворотов. */
export const wraps = (col: string, o: Part = {}): Part => ({ name: 'обмотки', n: tm(node((x, y, z) => { const a = Math.atan2(x, z), u = (y + a * 0.008) / 0.045; return smax((Math.hypot(x, z) - 0.112 - 0.1 * y - 0.007 * Math.abs(Math.sin(u * Math.PI)) ** 0.5) * 0.9, Math.abs(y - 0.13) - 0.085, 0.012); }, [0, 0.13, 0], 0.2), LEG), X: LEG, mat: 'cloth', ...flat, col, h: 0.0105, tris: 360, wear: 0.016, cull: 0.02, tuck: true, skin: leg, mirror: true, ...o });

// ───────────── Полотна
/** Роспись полотна тканью туники: у неё подкладка своего цвета, а не красная, как у плаща героя. */
const lined = (m: Mesh, band: boolean): Mesh => ({ ...m, paint: m.paint.map((_, i, P) => { const k = i - (i % 3), a = P[k] / 0.27; return [0.27 * Math.sin(a), band ? Math.min(P[k + 1], P[k + 2] > 7 ? 9 : P[k + 2]) / 1.15 : 0.5 + P[k + 1], 0.27 * Math.cos(a)][i % 3]; }) });
/** Полотно готовой сеткой. own: подкладка своего цвета. */
const spread = (m: Mesh, band: boolean, own: boolean): Part => (own ? { mesh: lined(m, band), mat: 'tunic', loose: true } : { mesh: m, mat: 'cloth', loose: true, ...(band ? {} : flat) });
const both = (n: Sdf): Sdf[] => [n, flip(n)];
const ARMS = [...both(SLEEVE), ...both(GAUNTLET)], BODY = U(0.06, TORSO, ARMS), ALL = U(0.07, TORSO, ARMS, both(TROUSER), both(BOOT)), LEGS = U(0.07, TORSO, both(TROUSER), both(BOOT));
/** Полы от пояса: спереди и у пояса держатся за таз, сзади внизу летят вместе с плащом. */
const coatSkin = (_x: number, y: number, z: number): Skin => ['cloak3', 'hips', ss(0.68, 0.4, y) * ss(0.12, -0.2, z)];
/** Полотно за спиной. coat: полы от пояса, own: подкладка своего цвета. Остальное: open угол от лица, откуда оно начинается у плеч; low низ; wide, deep размах внизу; hem(u) подрезает край. band: вышитая кайма. */
export function cloak(o: { col: Color; open?: number; low?: number; wide?: number; deep?: number; waves?: number; hem?: (u: number) => number; band?: boolean; own?: boolean; coat?: boolean; top?: number; nu?: number } & Omit<Part, 'col'>): Part {
  const { coat = false, own = coat, col, open = 2.3, low = 0.2, wide = 0.52, deep = 0.4, waves = 4.5, hem, band = false, top = 1.12, nu = 40, ...rest } = o, NV = 11;
  const at0 = (u: number, v: number): number[] => {
    const a0 = mix(open, coat ? open - 0.28 : Math.max(2.02, open - 0.28), ss(0.2, 0.55, v)), a = mix(a0, TAU - a0, u), g = v ** 1.25, w = Math.sin(u * TAU * waves + 0.8 * Math.sin(u * 9 + 1)) * 0.8 + 0.25 * Math.sin(u * TAU * 8 + 2), k = 0.045 * g * w, end = low + (hem ? hem(u) : 0);
    return [Math.sin(a) * (mix(0.27, wide, g) + k), mix(top, end, v) + 0.012 * w * g, Math.cos(a) * (mix(0.17, deep, g) + k) - 0.03 - 0.04 * v * v, 1 - 0.5 * clamp(0.35 - w * 0.7) * ss(0.1, 0.8, v)];
  };
  const over: Sdf['f'] = coat ? LEGS.f : (x, y, z) => ALL.f(x, y, z) + 0.03 * ss(0.82, 0.95, y);
  return { name: 'плащ', ...spread(sheet(drape(at0, over, coat ? 0.032 : 0.034, nu, NV), nu, NV, { hem: 0.011, hemN: 4, curv: 1.8 }), band, own), col, asym: true, tuck: true, skin: coat ? coatSkin : cloakSkin, ...rest };
}
/** Пелерина на плечах: front половина разреза спереди, long длина, jag зубцы края [сколько, глубина]. */
export function mantlet(o: { col: Color; front?: number; long?: number; wide?: number; jag?: readonly [number, number]; band?: boolean; gap?: number; nu?: number; waves?: number; own?: boolean } & Omit<Part, 'col'>): Part {
  const { own = false, col, front = 0.4, long = 0.26, wide = 0.42, jag, band = false, gap = 0.03, nu = 56, waves = 1, ...rest } = o, NV = 7;
  const at0 = (u: number, v: number): number[] => {
    const a = mix(front, TAU - front, u), m = Math.min(a, TAU - a), w = pleat(a, 6) * waves, k = 0.019 * w * ss(0.1, 1, v), j = jag ? jag[1] * (1 - Math.abs(((u * jag[0]) % 1) * 2 - 1)) : 0;
    return [Math.sin(a) * (mix(0.15, wide, ss(0, 0.75, v) * 0.8 + v * 0.2) + k), 1.185 - 0.02 * ss(0, 0.35, v) - (long + j) * v * v - 0.05 * v + (0.14 * Math.exp(-(((m - 1.05) / 0.42) ** 2)) + 0.01 * w) * v * v, Math.cos(a) * (mix(0.14, 0.31, v) + k) - 0.01, 1 - 0.42 * clamp(0.3 - w * 0.7) * ss(0.2, 1, v)];
  };
  return { name: 'накидка', tag: 'накидка', ...spread(sheet(drape(at0, BODY.f, gap, nu, NV, { rows: (v) => v ** 0.85, up: 0.55 }), nu, NV, { hem: 0.01, hemN: 4, curv: 1.6 }), band, own), col, asym: true, tuck: true, skin: capeSkin, ...rest };
}
/** Полотнище на поясе: сюрко, фартук. a угол середины, w полуширина у пояса и внизу, от top до low. */
export function panel(o: { col: Color; a?: number; w: readonly [number, number]; top?: number; low: number; band?: boolean; point?: number; gap?: number } & Omit<Part, 'col'>): Part {
  const { col, a = 0, w, top = 0.78, low, band = false, point = 0, gap = 0.012, ...rest } = o, NU = 10, NV = 10, c = Math.cos(a), s = Math.sin(a);
  const at0 = (u: number, v: number): number[] => {
    const q = u * 2 - 1, x = q * mix(w[0], w[1], v), y = mix(top, low - point * (1 - Math.abs(q)), v), k = 0.075 * ss(0.68, 0.44, y), sag = 0.006 * Math.sin(q * 5 + 1) * v;
    let z = 0.55; const Y = Math.max(y, 0.5); for (let i = 0; i < 70; i++) { const d = F(x * c + z * s, Y, -x * s + z * c) - gap; if (d < 0.0006) break; z -= d * 0.7; }
    z += k + sag;
    return [x * c + z * s, y, -x * s + z * c, 1];
  };
  return { name: 'полотнище', mesh: sheet(at0, NU, NV, { hem: 0.009, hemN: 4, curv: 1.6 }), mat: 'cloth', ...(band ? {} : flat), col, asym: true, tuck: true, skin: (x, y, z) => (y > 0.68 ? torso(x, y, z) : ['hips', x > 0 ? 'thigh.L' : 'thigh.R', 1 - 0.62 * ss(0.69, 0.5, y) * ss(-0.02, 0.09, Math.abs(x))]), ...rest };
}

// ───────────── Мелочи
export const TILT = 0.12;
/** Оси ранца на спине: Y вверх, Z назад. */
export const PACK: Frame = M.euler([0, 0.93, -0.215], [TILT, Math.PI, 0]);
/** Деталь на спине: ничего не гнётся. */
export const onBack = (n: Sdf, o: Part): Part => ({ mat: 'leather', h: 0.0105, tris: 220, wear: 0.018, asym: true, bone: 'chest', ...o, n: tm(n, PACK), X: PACK });
/** Заклёпки и пуговицы на туловище: углы и высоты. */
export const studs = (list: readonly (readonly [number, number])[], r: number, col: string, k = 0.004, o: Part = {}): Part => ({ name: 'заклёпки', n: U(0, list.map(([a, y]) => tm(ell(r, r, r * 0.6), seat(a, y, k)))), mat: 'metal', col, h: Math.min(0.008, r * 0.5), tris: 46 * list.length, wear: 0.008, asym: true, skin: torso, ...o });
/** Медный колокольчик: ушко в нуле, висит вниз. */
export const bell = (r: number): Sdf => U(0.004, node((x, y, z) => { const t = clamp(-y / (r * 1.9)), R = r * (0.42 + 0.35 * ss(0, 0.45, t) + 0.33 * t ** 4), q = Math.hypot(x, z); return smax(smax((q - R) * 0.85, y, r * 0.2), -y - r * 1.9, r * 0.12); }, [0, -r * 0.95, 0], r * 1.6), at(torus(r * 0.28, r * 0.1), [0, r * 0.12, 0], [Math.PI / 2, 0, 0]), at(ball(r * 0.3), [0, -r * 1.98, 0]));
/** Верёвка по точкам: витая, готовой сеткой. */
export const cord = (P: readonly V3[], r: number, col: string, o: Omit<Part, 'n'> & { n?: number; closed?: boolean } = {}): Part => { const { n = 24, closed, ...rest } = o; return { name: 'верёвка', mesh: rope(curve(P, n), 6, (_t, a, i) => { const q = r * (1 + 0.16 * Math.sin(a * 2 + i * 1.3)); return [Math.cos(a) * q, Math.sin(a) * q, 1]; }, { closed }), mat: 'cloth', ...flat, col, asym: true, tuck: true, skin: torso, ...rest }; };
