// Векторы для позы. Результат пишется в out: в кадре ничего не выделяется.
export type Vec = number[];
export const vec = (x = 0, y = 0, z = 0): Vec => [x, y, z];
export const put = (o: Vec, x: number, y: number, z: number): Vec => { o[0] = x; o[1] = y; o[2] = z; return o; };
export const copy = (o: Vec, a: ArrayLike<number>): Vec => put(o, a[0], a[1], a[2]);
/** o = a + b·s */
export const mad = (o: Vec, a: Vec, b: Vec, s: number): Vec => put(o, a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s);
export const sub = (o: Vec, a: Vec, b: Vec): Vec => put(o, a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const lerp = (o: Vec, a: Vec, b: Vec, t: number): Vec => put(o, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
export const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a: Vec): number => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
export const norm = (o: Vec, a: Vec = o): Vec => { const l = len(a) || 1; return put(o, a[0] / l, a[1] / l, a[2] / l); };
export const cross = (o: Vec, a: Vec, b: Vec): Vec => put(o, a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]);
/** Часть v поперёк единичной n, единичной длины. */
export const perp = (o: Vec, v: Vec, n: Vec): Vec => norm(mad(o, v, n, -dot(v, n)));

export const clamp = (x: number, a = 0, b = 1): number => (x < a ? a : x > b ? b : x);
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Угол в −π…π. */
export const wrap = (a: number): number => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
/** Доля пути к цели за dt при скорости k в секунду: одинаково при любой частоте кадров. */
export const ease = (k: number, dt: number): number => 1 - Math.exp(-k * dt);

/** Точка и направление через матрицу 3×4 кости i. */
export const point = (o: Vec, w: ArrayLike<number>, i: number, p: ArrayLike<number>): Vec => { const t = i * 12, x = p[0], y = p[1], z = p[2]; return put(o, w[t] * x + w[t + 1] * y + w[t + 2] * z + w[t + 3], w[t + 4] * x + w[t + 5] * y + w[t + 6] * z + w[t + 7], w[t + 8] * x + w[t + 9] * y + w[t + 10] * z + w[t + 11]); };
export const direction = (o: Vec, w: ArrayLike<number>, i: number, p: Vec): Vec => { const t = i * 12, x = p[0], y = p[1], z = p[2]; return put(o, w[t] * x + w[t + 1] * y + w[t + 2] * z, w[t + 4] * x + w[t + 5] * y + w[t + 6] * z, w[t + 8] * x + w[t + 9] * y + w[t + 10] * z); };
/** Направление обратно в оси кости i. */
export const inverse = (o: Vec, w: ArrayLike<number>, i: number, p: Vec): Vec => { const t = i * 12, x = p[0], y = p[1], z = p[2]; return put(o, w[t] * x + w[t + 4] * y + w[t + 8] * z, w[t + 1] * x + w[t + 5] * y + w[t + 9] * z, w[t + 2] * x + w[t + 6] * y + w[t + 10] * z); };
