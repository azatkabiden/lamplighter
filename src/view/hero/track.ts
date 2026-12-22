// Поза героя как набор чисел и движение как ключи. Время ключа: −1 начало замаха, 0 касание, 1 конец. Поэтому удар совпадает с данными при любой длительности.
import { solve, euler, type Pose, type Skeleton, type World } from '../anim/skeleton.ts';
import { cross, len, norm, perp, sub, vec, type Vec } from '../anim/vec.ts';
import { fromMatrix } from '../anim/skeleton.ts';
import { REST } from './rig.ts';

type P3 = readonly [number, number, number];
/** Ключ. Точки и направления в осях героя: +Z вперёд, +X влево, Y вверх, метры и радианы. Чего нет, берётся из прошлого ключа. */
export type Key = {
  at: number;
  /** Таз: сдвиг и углы (наклон вперёд, поворот влево, завал). */
  hips?: P3; hipTurn?: P3;
  /** Наклон корпуса поверх таза и головы поверх корпуса. */
  lean?: P3; head?: P3;
  /** Вещь в правой руке: центр ладони, ось рукояти к рабочей части, куда смотрит бьющая сторона. */
  right?: { at: P3; dir: P3; face?: P3 };
  /** Левая рука: ладонь и ось рукояти (у фонаря это ручка дужки). */
  left?: { at: P3; dir: P3 };
  /** Где стоят стопы: x, z, разворот. Герой сам переступит. */
  stand?: { L: P3; R: P3 };
  /** Стопы без земли, в осях таза: x, y, z, наклон носка. free = 1 включает. */
  tuck?: { L: readonly number[]; R: readonly number[] }; free?: number;
  /** 1: левая рука на второй точке оружия. */
  second?: number;
  /** 1: фонарь на крюке за спиной. */
  hook?: number;
  /** 1: рабочая часть удара, пределы хвата шире. */
  hit?: number;
  /** Оборот кувырка, рад; веки закрыты 0…1; фонарь относит вбок 0…1. */
  roll?: number; blink?: number; fling?: number;
};
export const C = { hips: 0, hipTurn: 3, lean: 6, head: 9, right: 12, rightQ: 16, left: 20, leftD: 24, stand: 27, tuck: 33, free: 41, second: 42, hook: 43, hit: 44, roll: 45, blink: 46, fling: 47, size: 48 } as const;
export type State = Float32Array;
export const state = (): State => { const s = new Float32Array(C.size); s[C.rightQ + 3] = 1; return s; };
/** Числа, которые нужно держать единичными: кватернион и направления. */
const UNIT: readonly [number, number][] = [[C.rightQ, 4], [C.right, 3], [C.left, 3], [C.leftD, 3]];
const unify = (s: State): State => { for (const [o, n] of UNIT) { let l = 0; for (let i = 0; i < n; i++) l += s[o + i] ** 2; l = Math.sqrt(l) || 1; for (let i = 0; i < n; i++) s[o + i] /= l; } return s; };
const flip = (a: State, b: State): number => (a[C.rightQ] * b[C.rightQ] + a[C.rightQ + 1] * b[C.rightQ + 1] + a[C.rightQ + 2] * b[C.rightQ + 2] + a[C.rightQ + 3] * b[C.rightQ + 3] < 0 ? -1 : 1);
export function mixState(out: State, a: State, b: State, t: number): State {
  const s = flip(a, b);
  for (let i = 0; i < C.size; i++) out[i] = a[i] + (b[i] * (i >= C.rightQ && i < C.rightQ + 4 ? s : 1) - a[i]) * t;
  return unify(out);
}
/** Точка хвата в осях груди: хранится лучом от плеча, поэтому между ключами рука идёт дугой. */
export function gripOf(out: Vec, s: State, right: boolean): Vec {
  const o = right ? C.right : C.left, r = s[o + 3];
  out[0] = (right ? -1 : 1) * REST.shoulder[0] + s[o] * r; out[1] = REST.shoulder[1] + s[o + 1] * r; out[2] = REST.shoulder[2] + s[o + 2] * r;
  return out;
}

/** Туловище по состоянию: таз, поясница, грудь, голова. */
export function torso(s: State, p: Pose, k: Skeleton): void {
  const { hips, spine, chest, head } = k.index, H = hips * 8;
  euler(p, H, s[C.hipTurn], s[C.hipTurn + 1], s[C.hipTurn + 2]);
  for (let i = 0; i < 3; i++) p[H + 4 + i] = s[C.hips + i];
  euler(p, spine * 8, s[C.lean] * 0.45, s[C.lean + 1] * 0.4, s[C.lean + 2] * 0.45);
  euler(p, chest * 8, s[C.lean] * 0.55, s[C.lean + 1] * 0.6, s[C.lean + 2] * 0.55);
  euler(p, head * 8, s[C.head], s[C.head + 1], s[C.head + 2]);
}

export type Track = { at: number[]; states: State[]; slopes: State[] };
/** Собрать ключи в движение: вещи переводятся в оси груди, дальше они едут вместе с корпусом. */
export function track(k: Skeleton, base: Key, keys: readonly Key[]): Track {
  const p: Pose = new Float32Array(k.count * 8), w: World = new Float32Array(k.count * 12), states: State[] = [];
  for (let i = 0; i < k.count; i++) { p[i * 8 + 3] = 1; p[i * 8 + 7] = 1; }
  let full: Key = base;
  for (const key of keys) {
    full = { ...full, ...key };
    const s = state(), put = (o: number, v: readonly number[] | undefined): void => { if (v) for (let i = 0; i < v.length; i++) s[o + i] = v[i]; };
    put(C.hips, full.hips); put(C.hipTurn, full.hipTurn); put(C.lean, full.lean); put(C.head, full.head);
    if (full.stand) { put(C.stand, full.stand.L); put(C.stand + 3, full.stand.R); }
    if (full.tuck) { put(C.tuck, full.tuck.L); put(C.tuck + 4, full.tuck.R); }
    for (const c of ['free', 'second', 'hook', 'hit', 'roll', 'blink', 'fling'] as const) s[C[c]] = full[c] ?? 0;
    torso(s, p, k);
    solve(k, p, w, 0, k.index.chest + 1);
    const t = k.index.chest * 12, r = k.index.chest * 3, inv = (v: readonly number[], point: boolean): Vec => { const a = v[0] - (point ? w[t + 3] : 0), b = v[1] - (point ? w[t + 7] : 0), c = v[2] - (point ? w[t + 11] : 0); return [w[t] * a + w[t + 4] * b + w[t + 8] * c + (point ? k.rest[r] : 0), w[t + 1] * a + w[t + 5] * b + w[t + 9] * c + (point ? k.rest[r + 1] : 0), w[t + 2] * a + w[t + 6] * b + w[t + 10] * c + (point ? k.rest[r + 2] : 0)]; };
    const grip = (o: number, g: P3, side: number): void => { const v = sub(vec(), inv(g, true), [REST.shoulder[0] * side, REST.shoulder[1], REST.shoulder[2]]); s[o + 3] = len(v); put(o, norm(v)); };
    const R = full.right!, L = full.left!;
    grip(C.right, R.at, -1); grip(C.left, L.at, 1);
    put(C.leftD, norm(inv(L.dir, false)));
    const y = norm(inv(R.dir, false)), x = perp(vec(), inv(R.face ?? [1, 0, 0.01], false), y), z = cross(vec(), x, y), q: number[] = [];
    fromMatrix(q, 0, [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]);
    put(C.rightQ, q);
    const last = states.at(-1);
    if (last && flip(last, s) < 0) for (let i = 0; i < 4; i++) s[C.rightQ + i] *= -1;
    states.push(s);
  }
  const at = keys.map((q) => q.at), n = states.length, slopes = states.map((s, i) => {
    const o = new Float32Array(C.size), a = states[Math.max(0, i - 1)], b = states[Math.min(n - 1, i + 1)], h0 = i ? at[i] - at[i - 1] : 0, h1 = i < n - 1 ? at[i + 1] - at[i] : 0;
    if (h0 && h1) for (let c = 0; c < C.size; c++) { const l = (s[c] - a[c]) / h0, r = (b[c] - s[c]) / h1; if (l * r > 0) o[c] = (3 * (h0 + h1)) / ((2 * h1 + h0) / l + (h1 + 2 * h0) / r); } // без перелёта за ключ
    return o;
  });
  return { at, states, slopes };
}
/** Состояние в момент u. */
export function sample(out: State, t: Track, u: number): State {
  const { at, states, slopes } = t, n = at.length;
  if (u <= at[0] || n === 1) { out.set(states[0]); return out; }
  if (u >= at[n - 1]) { out.set(states[n - 1]); return out; }
  let i = 0;
  while (u > at[i + 1]) i++;
  const h = at[i + 1] - at[i], x = (u - at[i]) / h, x2 = x * x, x3 = x2 * x, a = 2 * x3 - 3 * x2 + 1, b = (x3 - 2 * x2 + x) * h, c = 3 * x2 - 2 * x3, d = (x3 - x2) * h, P = states[i], Q = states[i + 1], U = slopes[i], V = slopes[i + 1];
  for (let k = 0; k < C.size; k++) out[k] = P[k] * a + U[k] * b + Q[k] * c + V[k] * d;
  return unify(out);
}
