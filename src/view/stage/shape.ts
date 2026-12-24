// Силуэт модели: по нему сцена узнаёт, что вещь закрывает героя. Меряется по сетке, руками ничего задавать не надо.
import type { Blocker } from '../camera/index.ts';
import { UNIT, type Model } from '../render/model.ts';

/** Все размеры в метрах модели, середина в (cx, cz). Вдоль длинной стороны тянется отрезок ±x или ±z. */
export interface Shape { cx: number; cz: number; x: number; z: number; r: number; top: number; /** Доля r на каждом этаже снизу вверх. */ wide: readonly number[] }

const FLOORS = 10;
/** Кончики веток редкие: силуэт чуть уже самых дальних точек. */
const TIPS = 0.92;
const known = new WeakMap<Model, Shape>();

export function shapeOf(model: Model): Shape {
  const old = known.get(model);
  if (old) return old;
  const lod = model.lods[Math.min(1, model.lods.length - 1)], groups = [lod?.solid, lod?.leaf].filter((g) => g !== undefined);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, top = 0;
  for (const { position: p } of groups) for (let i = 0; i < p.length; i += 4) {
    x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); top = Math.max(top, p[i + 1]); z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]);
  }
  const none = x1 < x0, hx = none ? 0 : ((x1 - x0) / 2) * UNIT, hz = none ? 0 : ((z1 - z0) / 2) * UNIT, cx = none ? 0 : ((x0 + x1) / 2) * UNIT, cz = none ? 0 : ((z0 + z1) / 2) * UNIT;
  const x = hx > hz * 1.35 ? hx - hz : 0, z = hz > hx * 1.35 ? hz - hx : 0, rows = new Array<number>(FLOORS).fill(0);
  top *= UNIT;
  const away = (p: Int16Array, i: number): number => Math.hypot(Math.max(0, Math.abs(p[i] * UNIT - cx) - x), Math.max(0, Math.abs(p[i + 2] * UNIT - cz) - z));
  const floor = (y: number): number => Math.min(FLOORS - 1, Math.max(0, Math.floor((y / top) * FLOORS)));
  if (top > 0) for (const { position: p, index } of groups) for (let t = 0; t < index.length; t += 3) for (let k = 0; k < 3; k++) {
    // ребро проходит этажи целиком: у ствола точки только внизу и вверху
    let a = index[t + k] * 4, b = index[t + ((k + 1) % 3)] * 4;
    if (p[a + 1] > p[b + 1]) [a, b] = [b, a];
    const ya = p[a + 1] * UNIT, yb = p[b + 1] * UNIT, ra = away(p, a), rb = away(p, b), from = floor(ya), to = floor(yb);
    for (let f = from; f <= to; f++) {
      const u = to === from ? 0 : Math.min(1, Math.max(0, (((f + 0.5) * top) / FLOORS - ya) / (yb - ya)));
      rows[f] = Math.max(rows[f], from === to ? Math.max(ra, rb) : f === from ? ra : f === to ? rb : ra + (rb - ra) * u);
    }
  }
  const r = Math.max(0.01, ...rows), shape = { cx, cz, x, z, r: r * TIPS, top, wide: rows.map((v) => v / r) };
  known.set(model, shape);
  return shape;
}

/** Ниже метра и тоньше ладони вещь героя не прячет. */
export const hides = (s: Shape, size: number): boolean => s.top * size > 1 && s.r * size > 0.12;

/** Преграда из модели, поставленной в (x, z) с поворотом turn. y: на сколько модель поднята. long: своя полудлина вдоль X, если вещь собрана из копий. */
export function blockerOf(s: Shape, id: number, x: number, z: number, turn: number, size: number, y = 0, long = s.x * size): Blocker {
  const c = Math.cos(turn), n = Math.sin(turn), mx = x + (s.cx * c + s.cz * n) * size, mz = z + (s.cz * c - s.cx * n) * size, dx = long * c + s.z * size * n, dz = s.z * size * c - long * n;
  return { id, x: mx - dx, z: mz - dz, x2: mx + dx, z2: mz + dz, r: s.r * size, y0: y, y1: y + s.top * size, wide: s.wide };
}
