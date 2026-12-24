// Второй облик постройки: зеркальный и в других красках. Форма общая, поэтому место на карте то же.
import { define, flip, V, type Color, type Mesh, type Part, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';

const turned = (a: readonly number[]): number[] => a.map((v, i) => (i % 3 ? v : -v));
const over = (m: Mesh): Mesh => ({ ...m, pos: turned(m.pos), nor: turned(m.nor), idx: m.idx.map((_, i) => m.idx[i - (i % 3) + 2 - (i % 3)]) });
/** Деталь по другую сторону от x = 0. */
const reflect = (p: Part): Part => {
  const c = p.col, s = p.sway, u = p.paint;
  return { ...p, n: p.n && flip(p.n), mesh: p.mesh && over(p.mesh), col: typeof c === 'function' ? (x, y, z, up, i) => c(-x, y, z, up, i) : c, sway: s && ((x, y, z) => s(-x, y, z)), paint: u && ((x, y, z) => u(-x, y, z)) };
};
/** Почти симметричные детали остаются как есть: отражать их незачем, а тонкая сетка у них от этого рвётся. */
const EVEN = new Set(['нутро', 'щебень']);
/** Краски по имени детали: список чередуется, число умножает прежний цвет. */
export type Paints = Readonly<Record<string, readonly string[] | V3>>;
const isList = (v: readonly string[] | V3): v is readonly string[] => typeof v[0] === 'string';
export const twin = (of: Defined, paints: Paints, side = false): Defined => define({
  ...of, parts: (lod) => of.parts(lod).flat().map((q, i) => {
    const p = side && !EVEN.has(q.name ?? '') ? reflect(q) : q, k = p.glow ? undefined : paints[p.name ?? ''], c = p.col;
    // камни вокруг отражены и режут коробку иначе: грубой сетки ей мало
    if (!k) return side && p.name === 'нутро' ? { ...p, h: 0.06, tris: 80 } : p;
    // сдвиг по простому числу: соседние доски не повторяются полосами
    const col: Color = isList(k) ? k[(i * 7 + (i >> 2)) % k.length] : typeof c === 'function' ? (x, y, z, up, n) => V.mul(c(x, y, z, up, n), 1).map((v, a) => v * k[a]) as unknown as V3 : c as Color;
    return { ...p, col };
  }),
});
