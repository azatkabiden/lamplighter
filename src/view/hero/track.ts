// Поза героя как набор чисел и движение как ключи. Время ключа: −1 начало замаха, 0 касание, 1 конец. Поэтому удар совпадает с данными при любой длительности.
import { solve, euler, type Pose, type Skeleton, type World } from '../anim/skeleton.ts';
import { cross, dot, mad, norm, perp, vec, wrap, type Vec } from '../anim/vec.ts';
import { arm } from './arm.ts';
import { BAIL_R } from './hands.ts';
import { plan, type Place, type Plan } from './plan.ts';
import { GRIP_R } from './rig.ts';

type P3 = readonly [number, number, number];
/** Ключ. Точки и направления в осях героя: +Z вперёд, +X влево, Y вверх, метры и радианы. Чего нет, берётся из прошлого ключа; рука, которой нет, плавно идёт от прошлого своего ключа к следующему. */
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
  /** 1: фонарь должен висеть на крюке у бедра. Рука сама отнесёт его туда и сама вернётся за ним (lamp.ts): путь руки к крюку в ключах не нужен. */
  hook?: number;
  /** 1: рабочая часть удара, пределы хвата шире. */
  hit?: number;
  /** Оборот кувырка, рад; веки закрыты 0…1; фонарь относит вбок 0…1. */
  roll?: number; blink?: number; fling?: number;
};
/** Где что лежит в состоянии. Рука это плечо (3), поворот плечевой кости (4), сгиб локтя, поворот, наклон, сгиб кисти; grip: поворот оружия вокруг рукояти в кулаке. */
export const C = { hips: 0, hipTurn: 3, lean: 6, head: 9, right: 12, left: 23, spin: 34, stand: 35, tuck: 41, free: 49, second: 50, hook: 51, hit: 52, roll: 53, blink: 54, fling: 55, size: 56 } as const;
export type State = Float32Array;
/** Где в состоянии кватернионы плечевых костей. */
const QUATS = [C.right + 3, C.left + 3] as const;
export const state = (): State => blank(new Float32Array(C.size));
export function blank(s: State): State { s.fill(0); for (let k = 0; k < 2; k++) s[QUATS[k] + 3] = 1; return s; }
function unify(s: State): State { for (let k = 0; k < 2; k++) { const o = QUATS[k]; let l = 0; for (let i = 0; i < 4; i++) l += s[o + i] * s[o + i]; l = Math.sqrt(l) || 1; for (let i = 0; i < 4; i++) s[o + i] /= l; } return s; }
const flip = (a: State, b: State, o: number): number => (a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3] < 0 ? -1 : 1);
/** t доля пути тела, arms доля пути рук: вещь не перелетает за три кадра, даже если тело уже катится. via: свободная поза рук перед собой; далёкий переход идёт дугой через неё, а не сквозь тело. */
export function mixState(out: State, a: State, b: State, t: number, arms = t, via: State | null = null): State {
  for (let i = 0; i < C.size; i++) out[i] = a[i] + (b[i] - a[i]) * ((i >= C.right && i < C.stand) ? arms : i === C.second ? (b[i] < a[i] ? Math.min(1, arms * (1 + 0.6 * b[C.fling])) : arms) : t);
  for (let k = 0; k < 2; k++) { const o = QUATS[k]; if (flip(a, b, o) < 0) for (let i = o; i < o + 4; i++) out[i] = a[i] - (b[i] + a[i]) * arms; }
  out[C.spin] = a[C.spin] + wrap(b[C.spin] - a[C.spin]) * arms;
  unify(out);
  if (via) for (let k = 0; k < 2; k++) {
    const o = QUATS[k] - 3, q = QUATS[k], far = 1 - Math.abs(a[q] * b[q] + a[q + 1] * b[q + 1] + a[q + 2] * b[q + 2] + a[q + 3] * b[q + 3]), m = 4 * arms * (1 - arms) * Math.min(0.75, far * 3), sg = flip(out, via, q);
    for (let i = o; i < o + 11; i++) out[i] += (via[i] * (i >= q && i < q + 4 ? sg : 1) - out[i]) * m;
  }
  return unify(out);
}

/** Насколько далеки руки двух состояний: наибольшая разница углов, рад. */
export function apart(a: State, b: State): number { let d = Math.abs(a[C.second] - b[C.second]); for (let k = 0; k < 2; k++) { const o = QUATS[k], s = flip(a, b, o); for (let i = 0; i < 8; i++) d = Math.max(d, Math.abs(a[o + i] - b[o + i] * (i < 4 ? s : 1)) * (i < 4 ? 2 : 1)); } return d; }
/** Сдвинуть руки a вслед за движением: на столько же, на сколько b ушло от прошлого места at. at запоминает новое. */
export function follow(a: State, b: State, at: State, w: number): void {
  for (let k = 0; k < 2; k++) if (flip(a, b, QUATS[k]) < 0) for (let i = 0; i < 4; i++) a[QUATS[k] + i] *= -1;
  for (let k = 0; k < 2; k++) if (flip(at, b, QUATS[k]) < 0) for (let i = 0; i < 4; i++) at[QUATS[k] + i] *= -1;
  for (let i = C.right; i < C.stand; i++) { a[i] += (b[i] - at[i]) * w; at[i] = b[i]; }
  a[C.second] += (b[C.second] - at[C.second]) * w; at[C.second] = b[C.second];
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

export type Track = { at: number[]; states: State[]; slopes: State[]; /** Цена рук в каждом ключе, правой и левой: больше 40 значит, что рука не достаёт или вывернута и зажата в пределы. */ cost: [number, number][] };
/** Собрать ключи в движение: руки решаются здесь, один раз, и дальше едут вместе с корпусом. second: где на рукояти вторая ладонь, м. */
export function track(k: Skeleton, base: Key, keys: readonly Key[], second = 0.3): Track {
  const p: Pose = new Float32Array(k.count * 8), w: World = new Float32Array(k.count * 12), states: State[] = [];
  for (let i = 0; i < k.count; i++) { p[i * 8 + 3] = 1; p[i * 8 + 7] = 1; }
  const cost: [number, number][] = [], R = arm(-1), L = arm(1); L.thin[0] = GRIP_R - BAIL_R;
  const own: { right: boolean; left: boolean }[] = [];
  let full: Key = base, wasR: Place | null = null, wasL: Place | null = null, homeR: Place | null = null, homeL: Place | null = null;
  // начало от стойки: первый ключ ближе к ней, чем к любой другой годной руке
  for (const key of [base, ...keys]) {
    const first = key === base && !wasR;
    full = { ...full, ...key };
    const s = state(), put = (o: number, v: ArrayLike<number> | undefined): void => { if (v) for (let i = 0; i < v.length; i++) s[o + i] = v[i]; };
    put(C.hips, full.hips); put(C.hipTurn, full.hipTurn); put(C.lean, full.lean); put(C.head, full.head);
    if (full.stand) { put(C.stand, full.stand.L); put(C.stand + 3, full.stand.R); }
    if (full.tuck) { put(C.tuck, full.tuck.L); put(C.tuck + 4, full.tuck.R); }
    for (const c of ['free', 'second', 'hook', 'hit', 'roll', 'blink', 'fling'] as const) s[C[c]] = full[c] ?? 0;
    torso(s, p, k);
    solve(k, p, w, 0, k.index.head + 1);
    const t = k.index.chest * 12, r = k.index.chest * 3, inv = (v: ArrayLike<number>, point: boolean): Vec => { const a = v[0] - (point ? w[t + 3] : 0), b = v[1] - (point ? w[t + 7] : 0), c = v[2] - (point ? w[t + 11] : 0); return vec(w[t] * a + w[t + 4] * b + w[t + 8] * c + (point ? k.rest[r] : 0), w[t + 1] * a + w[t + 5] * b + w[t + 9] * c + (point ? k.rest[r + 1] : 0), w[t + 2] * a + w[t + 6] * b + w[t + 10] * c + (point ? k.rest[r + 2] : 0)); };;
    const h = k.index.head * 12, head = inv([w[h + 1] * 0.285 + w[h + 2] * -0.05 + w[h + 3], w[h + 5] * 0.285 + w[h + 6] * -0.05 + w[h + 7], w[h + 9] * 0.285 + w[h + 10] * -0.05 + w[h + 11]], true), up = inv([0, 1, 0], false);
    const gr = inv(full.right!.at, true), dr = norm(inv(full.right!.dir, false)), pr: Plan = plan(R, gr, dr, head, wasR), on = (full.second ?? 0) > 0.5;
    L.thin[0] = on ? 0 : GRIP_R - BAIL_R;
    // вернулся в стойку: та же рука, что и в ней, а не другое решение той же цели
    if (!first && key.lean === base.lean && key.right === base.right && key.left === base.left) { wasR = homeR; wasL = homeL; }
    const pl: Plan = on ? plan(L, mad(vec(), gr, dr, second), dr, head, wasL) : plan(L, inv(full.left!.at, true), norm(inv(full.left!.dir, false)), head, wasL, (full.hook ?? 0) > 0.5 || full.fling ? null : up);
    wasR = pr.place; wasL = pl.place; if (first) { homeR = wasR; homeL = wasL; }
    if (first) continue;
    const two = (key.second ?? 0) > 0.5 || (on && key.right !== undefined);
    own.push({ right: key.right !== undefined || !states.length, left: key.left !== undefined || two || !states.length });
    cost.push([pr.cost, pl.cost]);
    for (const [o, a] of [[C.right, R], [C.left, L]] as const) { put(o, a.shoulder); put(o + 3, a.turn); put(o + 7, [...a.joints]); }
    // бьющая сторона: куда вещь повёрнута вокруг рукояти относительно пальцев
    const X = perp(vec(), inv(full.right!.face ?? [1, 0, 0.01], false), dr), last = states.at(-1);
    s[C.spin] = Math.atan2(-dot(X, cross(vec(), R.x, R.y)), dot(X, R.x));
    if (last) { s[C.spin] = last[C.spin] + wrap(s[C.spin] - last[C.spin]); for (const o of QUATS) if (flip(last, s, o) < 0) for (let i = 0; i < 4; i++) s[o + i] *= -1; }
    states.push(s);
  }
  const at = keys.map((q) => q.at), n = states.length;
  // рука без своего ключа: доля пути между соседними ключами, где она есть
  for (const [side, from, to] of [['right', C.right, C.left], ['left', C.left, C.spin], ['right', C.spin, C.spin + 1]] as const) for (let i = 1; i < n; i++) {
    if (own[i][side]) continue;
    let b = i; while (b < n && !own[b][side]) b++;
    const a = states[i - 1], z = states[Math.min(b, n - 1)], t = b < n ? (at[i] - at[i - 1]) / (at[b] - at[i - 1]) : 0, sg = side === 'right' ? flip(a, z, C.right + 3) : flip(a, z, C.left + 3);
    for (let k = from; k < to; k++) states[i][k] = a[k] + ((b < n ? z[k] * ((k >= C.right + 3 && k < C.right + 7) || (k >= C.left + 3 && k < C.left + 7) ? sg : 1) : a[k]) - a[k]) * t;
    unify(states[i]);
  }
  for (let i = 1; i < n; i++) for (const o of QUATS) if (flip(states[i - 1], states[i], o) < 0) for (let k = 0; k < 4; k++) states[i][o + k] *= -1;
  const slopes = states.map((s, i) => {
    const o = new Float32Array(C.size), a = states[Math.max(0, i - 1)], b = states[Math.min(n - 1, i + 1)], h0 = i ? at[i] - at[i - 1] : 0, h1 = i < n - 1 ? at[i + 1] - at[i] : 0;
    if (h0 && h1) for (let c = 0; c < C.size; c++) { const l = (s[c] - a[c]) / h0, r = (b[c] - s[c]) / h1; if (l * r > 0) o[c] = (3 * (h0 + h1)) / ((2 * h1 + h0) / l + (h1 + 2 * h0) / r); } // без перелёта за ключ
    return o;
  });
  return { at, states, slopes, cost };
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
