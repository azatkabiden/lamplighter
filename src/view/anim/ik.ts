// Рука и нога из двух костей: по началу, цели и направлению колена или локтя находится поворот обеих костей.
import { fromMatrix } from './skeleton.ts';
import { clamp, cross, dot, len, mad, norm, perp, put, sub, vec, type Vec } from './vec.ts';

/** Положение сустава. pole: куда смотрит сустав. Слишком далёкая цель подтягивается, это видно по возвращённому растяжению > 1. */
export function joint(out: Vec, from: Vec, to: Vec, a: number, b: number, pole: Vec): number {
  sub(D, to, from);
  const d = len(D), r = clamp(d, Math.abs(a - b) + 1e-4, a + b - 1e-4);
  norm(D);
  const q = (a * a - b * b + r * r) / (2 * r), h = Math.sqrt(Math.max(0, a * a - q * q));
  mad(out, from, D, q);
  mad(out, out, perp(N, pole, D), h);
  return d / (a + b);
}
const D = vec(), N = vec();

/** Опора кости: ось вдоль кости и нормаль сгиба в покое. Столбцы: ось, нормаль, их произведение. */
export type Basis = readonly [Vec, Vec, Vec];
export const basis = (axis: Vec, normal: Vec): Basis => { const a = norm(vec(), axis), n = perp(vec(), normal, a); return [a, n, cross(vec(), a, n)]; };

const m = new Array<number>(9), a = vec(), n = vec(), c = vec();
/** Мировой поворот 3×3 (по строкам), который переводит опору покоя в оси axis, normal. */
export function aim(out: number[], rest: Basis, axis: Vec, normal: Vec): number[] {
  norm(a, axis);
  perp(n, normal, a);
  cross(c, a, n);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) out[i * 3 + j] = a[i] * rest[0][j] + n[i] * rest[1][j] + c[i] * rest[2][j];
  return out;
}
/** Мировой поворот rot в местный кватернион кости: снять поворот родителя (матрица 3×4 кости parent). */
export function toLocal(out: Float32Array, o: number, rot: number[], world: ArrayLike<number>, parent: number): void {
  const t = parent * 12;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i * 3 + j] = world[t + i] * rot[j] + world[t + 4 + i] * rot[3 + j] + world[t + 8 + i] * rot[6 + j];
  fromMatrix(out, o, m);
}
/** Повернуть v вокруг единичной оси k. */
export function rotate(out: Vec, v: Vec, k: Vec, angle: number): Vec {
  const s = Math.sin(angle), q = Math.cos(angle), d = dot(k, v) * (1 - q), x = k[1] * v[2] - k[2] * v[1], y = k[2] * v[0] - k[0] * v[2], z = k[0] * v[1] - k[1] * v[0];
  return put(out, v[0] * q + x * s + k[0] * d, v[1] * q + y * s + k[1] * d, v[2] * q + z * s + k[2] * d);
}
