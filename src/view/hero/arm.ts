// Рука держит вещь: по точке и оси рукояти находятся поворот кисти вокруг рукояти и место локтя. Правила и числа из docs/GRIP.md.
import { joint, rotate } from '../anim/ik.ts';
import { clamp, copy, cross, dot, len, mad, norm, perp, put, smooth, sub, vec, type Vec } from '../anim/vec.ts';
import { ARM, REST } from './rig.ts';

/** Пределы в градусах. Поза обязана держаться внутри них. */
export const LIMITS = { rest: [60, 120], hit: [45, 135], flex: 50, radial: 20, ulnar: 35, twist: 80, elbow: [35, 170] } as const;
export type Angles = {
  /** Между предплечьем и рукоятью. */ grip: number;
  /** Сгиб кисти. */ flex: number;
  /** Наклон кисти: больше нуля к мизинцу, меньше к большому пальцу. */ side: number;
  /** Поворот предплечья. */ twist: number;
  /** Между плечом и предплечьем. */ elbow: number;
};
export type Arm = {
  readonly side: 1 | -1;
  /** Куда смотрела кисть и угол локтя вокруг линии плечо–кисть: помнятся между кадрами, поэтому рука не прыгает. */
  readonly ref: Vec; phi: number; fresh: boolean;
  /** Насколько ручка фонаря повёрнута от подсказанной: по кругу она свободна. */
  yaw: number;
  readonly shoulder: Vec; readonly elbow: Vec; readonly wrist: Vec;
  /** Оси кисти: к пальцам, вдоль рукояти к большому пальцу, из ладони. */
  readonly x: Vec; readonly y: Vec; readonly z: Vec;
  readonly angles: Angles; cost: number;
  /** Насколько вещь тоньше кулака: она лежит ближе к ладони. */
  thin: number;
  /** Насколько цель дальше вытянутой руки: 1 и меньше достаёт. */
  stretch: number;
};
export const arm = (side: 1 | -1): Arm => ({ side, ref: vec(0, 1, 0), phi: 0, fresh: true, yaw: 0, shoulder: vec(), elbow: vec(), wrist: vec(), x: vec(), y: vec(), z: vec(), angles: { grip: 90, flex: 0, side: 0, twist: 0, elbow: 90 }, cost: 0, thin: 0, stretch: 0 });

const DEG = 180 / Math.PI, POLE = norm(vec(), [0.55, -0.75, -0.45]), UP: Vec = [0, 1, 0], FRONT: Vec = [0, 0, 1];
const a = vec(), b = vec(), pole = vec(), f = vec(), u = vec(), n = vec(), t = vec(), E = vec(), W = vec(), X = vec(), Z = vec(), v = vec();
const acos = (c: number): number => Math.acos(clamp(c, -1, 1)) * DEG, over = (x: number, m: number): number => (x > m ? (x - m) ** 2 : 0);

/** Клин ключицы: плечо подаётся за дальней вещью. */
const CLAV: Vec = [0.08, 1.09, 0], REACH = ARM.upper + ARM.fore;
function shoulderFor(o: Arm, grip: Vec): void {
  put(o.shoulder, REST.shoulder[0] * o.side, REST.shoulder[1], REST.shoulder[2]);
  sub(v, grip, o.shoulder);
  const d = len(v), k = 0.055 * smooth(0.34, 0.62, d);
  mad(o.shoulder, o.shoulder, v, k / (d || 1));
  put(t, CLAV[0] * o.side, CLAV[1], CLAV[2]);
  sub(v, o.shoulder, t);
  const l = Math.hypot(REST.shoulder[0] - CLAV[0], REST.shoulder[1] - CLAV[1], REST.shoulder[2] - CLAV[2]);
  mad(o.shoulder, t, norm(v), l);
}
/** Поставить кисть на рукоять: psi вокруг оси d. */
function place(o: Arm, grip: Vec, d: Vec, psi: number): void {
  perp(a, o.ref, d);
  cross(b, d, a);
  const c = Math.cos(psi), s = Math.sin(psi);
  put(X, a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s);
  cross(Z, X, d);
  if (o.side < 0) put(Z, -Z[0], -Z[1], -Z[2]);
  mad(W, grip, X, -ARM.palm);
  mad(W, W, Z, o.thin - ARM.back);
}
/** Цена положения: удобство плюс штраф за выход из пределов. margin запас, градусы. */
function price(o: Arm, d: Vec, phi: number, hit: boolean, margin: number): number {
  const S = o.shoulder, D = Math.hypot(W[0] - S[0], W[1] - S[1], W[2] - S[2]);
  let c = 0;
  if (D > REACH - 2e-3) c += 4e4 * (D - REACH + 2e-3) ** 2 + 60 * (D - REACH + 2e-3);
  sub(v, W, S); norm(v);
  put(t, POLE[0] * o.side, POLE[1], POLE[2]);
  perp(t, t, v);
  rotate(pole, t, v, phi);
  joint(E, S, W, ARM.upper, ARM.fore, pole);
  norm(f, sub(f, W, E)); norm(u, sub(u, S, E));
  const A = o.angles, fy = dot(f, d);
  A.grip = acos(fy);
  A.flex = Math.atan2(dot(f, Z), dot(f, X)) * DEG;
  A.side = Math.asin(clamp(fy, -1, 1)) * DEG;
  A.elbow = acos(dot(u, f));
  perp(n, u, f); perp(t, d, f);
  A.twist = acos(dot(n, t));
  const [lo, hi] = hit ? LIMITS.hit : LIMITS.rest, m = margin;
  c += (A.flex / 28) ** 2 + (A.side > 0 ? A.side / 30 : A.side / 16) ** 2 + (A.twist / 60) ** 2 + 1.2 * (1 - Math.cos(phi));
  c += 0.6 * (over(lo + m, A.grip) + over(A.grip, hi - m) + over(Math.abs(A.flex), LIMITS.flex - m) + over(A.side, LIMITS.ulnar - m) + over(-A.side, LIMITS.radial - m * 0.6) + over(A.twist, LIMITS.twist - m) + over(A.elbow, LIMITS.elbow[1] - m * 0.4) + over(LIMITS.elbow[0] + m, A.elbow));
  // локоть не заходит в грудь
  return c + 900 * Math.max(0, 0.02 - o.side * (E[0] - S[0]) - 0.06) + 500 * Math.max(0, 0.2 - Math.hypot(E[0], E[2] * 1.2)) * (E[1] > 0.6 && E[1] < 1.15 ? 1 : 0);
}
const RING = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const;

/** Решить руку в осях груди: grip центр ладони, d ось рукояти к большому пальцу. axis: вокруг неё рукоять свободна (дужка фонаря вокруг отвеса). В кадре ищет рядом с прошлым ответом, поэтому движение плавное. */
export function hold(o: Arm, grip: Vec, d: Vec, hit: boolean, dt: number, axis: Vec | null = null): Arm {
  shoulderFor(o, grip);
  norm(hint, d);
  if (!axis) o.yaw = 0;
  let dir = axis ? rotate(o.y, hint, axis, o.yaw) : copy(o.y, hint);
  if (o.fresh) copy(o.ref, Math.abs(dir[1]) < 0.9 ? UP : FRONT);
  let psi = 0, phi = o.phi, yaw = o.yaw, best = Infinity;
  const stay = o.fresh ? 0 : 0.036 / Math.max(dt, 1 / 240), phi0 = phi, yaw0 = yaw;
  const tryAt = (p: number, q: number, r: number): void => {
    if (Math.abs(q) > 1.6 || Math.abs(r) > 1.7) return;
    if (axis) dir = rotate(o.y, hint, axis, r);
    place(o, grip, dir, p);
    const c = price(o, dir, q, hit, 9) + stay * (p * p + (q - phi0) ** 2 + (r - yaw0) ** 2) + 0.35 * r * r;
    if (c < best) { best = c; psi = p; phi = q; yaw = r; }
  };
  if (o.fresh) for (let i = 0; i < 48; i++) for (let j = -7; j <= 7; j++) tryAt((i / 48) * Math.PI * 2, j * 0.18, yaw);
  else tryAt(psi, phi, yaw);
  for (let k = 0, s = o.fresh ? 0.08 : 0.2; k < (o.fresh ? 9 : 5); k++, s *= 0.5) {
    const p = psi, q = phi, r = yaw;
    for (const [i, j] of RING) tryAt(p + i * s, q + j * s, r);
    if (axis) { const p1 = psi, q1 = phi; for (const e of [s, -s]) { tryAt(p1, q1, r + e); tryAt(p1 + e, q1, r + e); tryAt(p1 - e, q1, r + e); } }
  }
  o.phi = phi; o.yaw = yaw; o.fresh = false;
  if (axis) dir = rotate(o.y, hint, axis, yaw);
  place(o, grip, dir, psi);
  o.cost = price(o, dir, phi, hit, 0);
  put(o.wrist, W[0], W[1], W[2]); put(o.elbow, E[0], E[1], E[2]); put(o.x, X[0], X[1], X[2]); put(o.z, Z[0], Z[1], Z[2]);
  copy(o.ref, X);
  o.stretch = Math.hypot(W[0] - o.shoulder[0], W[1] - o.shoulder[1], W[2] - o.shoulder[2]) / REACH;
  return o;
}
const hint = vec();
/** Углы внутри пределов. */
export const inside = (A: Angles, hit: boolean, margin = 0): boolean => {
  const [lo, hi] = hit ? LIMITS.hit : LIMITS.rest, m = margin;
  return A.grip >= lo + m && A.grip <= hi - m && Math.abs(A.flex) <= LIMITS.flex - m && A.side <= LIMITS.ulnar - m && -A.side <= LIMITS.radial && A.twist <= LIMITS.twist - m && A.elbow >= LIMITS.elbow[0] + m && A.elbow <= LIMITS.elbow[1];
};
