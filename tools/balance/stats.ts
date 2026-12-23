/** Оценка: значение и полуширина 95% интервала. */
export interface Est { v: number; err: number; n: number; /** Разброс одного прогона, доля значения. */ cv: number }
const Z = 1.96;
export const mean = (l: readonly number[]): number => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
export const median = (l: readonly number[]): number => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : NaN; };
const spread = (l: readonly number[]): number => { const m = mean(l); return Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, l.length - 1)); };
/** Поправка на малое число прогонов: приближение квантиля Стьюдента. */
const tail = (n: number): number => (n < 2 ? Infinity : Z * (1 + 2.4 / (n - 1)));

export function est(l: readonly number[]): Est {
  const v = mean(l), sd = spread(l);
  return { v, err: sd === 0 ? 0 : (tail(l.length) * sd) / Math.sqrt(l.length), n: l.length, cv: v ? sd / Math.abs(v) : 0 };
}
/** Отношение средних. Прогоны парные: у обеих сборок одно зерно, одни места и волны, поэтому общий разброс уходит. */
export function ratio(a: readonly number[], b: readonly number[]): Est {
  const n = Math.min(a.length, b.length), ma = mean(a.slice(0, n)), mb = mean(b.slice(0, n)), v = ma / mb;
  const e = est(a.slice(0, n).map((x, i) => (x - v * b[i]) / mb));
  return { v, err: e.err, n, cv: spread(a.slice(0, n).map((x, i) => (x - v * b[i]) / mb)) / v };
}
/** Сколько прогонов нужно, чтобы отличие в part заметить в 8 случаях из 10 и не чаще 1 из 20 увидеть там, где его нет. */
export const needed = (cv: number, part = 0.05): number => Math.max(2, Math.ceil(((Z + 0.84) * cv / part) ** 2));

/**
 * Мера BALANCE: время зачистки ÷ доля выживания. Полгибели в запасе: иначе десять удачных боёв дали бы ровно 100%.
 * Погрешность парной меры берётся складным ножом по зёрнам.
 */
export interface Fought { time: number; deaths: number }
export const costOf = (l: readonly Fought[]): number => mean(l.map((f) => f.time)) / ((l.filter((f) => !f.deaths).length + 0.5) / (l.length + 1));
export function costRatio(a: readonly Fought[], b: readonly Fought[]): Est {
  const n = Math.min(a.length, b.length), v = costOf(a.slice(0, n)) / costOf(b.slice(0, n)), blocks = Math.min(20, n);
  const without = Array.from({ length: blocks }, (_, k) => { const keep = <T>(l: readonly T[]): T[] => l.slice(0, n).filter((_x, i) => i % blocks !== k); return costOf(keep(a)) / costOf(keep(b)); });
  const m = mean(without), sd = Math.sqrt(((blocks - 1) / blocks) * without.reduce((q, x) => q + (x - m) ** 2, 0));
  return { v, err: n < 4 ? Infinity : tail(blocks) * sd, n, cv: (sd * Math.sqrt(n)) / v };
}
/** Погрешность любой меры по нескольким парным рядам: складной нож по зёрнам. */
export function together(rows: readonly (readonly number[])[], of: (rows: number[][]) => number): Est {
  const n = Math.min(...rows.map((r) => r.length)), all = rows.map((r) => r.slice(0, n)), v = of(all), blocks = Math.min(20, n);
  const without = Array.from({ length: blocks }, (_, k) => of(all.map((r) => r.filter((_x, i) => i % blocks !== k)))), m = mean(without);
  const sd = n < 2 ? Infinity : Math.sqrt(((blocks - 1) / blocks) * without.reduce((q, x) => q + (x - m) ** 2, 0));
  return { v, err: n < 2 ? Infinity : tail(blocks) * sd, n, cv: (sd * Math.sqrt(n)) / v };
}
/** 95% интервал доли по Уилсону: k удач из n. */
export function share(k: number, n: number): { lo: number; hi: number; v: number } {
  const z = Z * Z, p = k / n, mid = (p + z / (2 * n)) / (1 + z / n), half = (Z * Math.sqrt((p * (1 - p)) / n + z / (4 * n * n))) / (1 + z / n);
  return { v: p, lo: mid - half, hi: mid + half };
}
/** Согласие двух порядков, от −1 до 1. */
export function agree(a: readonly number[], b: readonly number[]): number {
  const rank = (l: readonly number[]): number[] => l.map((x) => l.filter((y) => y < x).length), x = rank(a), y = rank(b), mx = mean(x), my = mean(y);
  return mean(x.map((v, i) => (v - mx) * (y[i] - my))) / Math.sqrt(mean(x.map((v) => (v - mx) ** 2)) * mean(y.map((v) => (v - my) ** 2)));
}
