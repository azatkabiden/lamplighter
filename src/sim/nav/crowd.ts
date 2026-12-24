import { cos, hypot, sin } from '../../core/math.ts';
import type { Grid } from './grid.ts';
import { HERE } from './paths.ts';
import type { Agent } from './paths.ts';

/** На столько секунд вперёд существо видит столкновение. */
const AHEAD = 0.9;
/** Личное место сверх радиусов, м. */
const ELBOW = 0.08;
/** Что пробуем: поворот от желаемого направления, доля скорости, цена. Дешёвые первыми: остальные чаще отсекаются. */
const TRIES = [[0, 1], [0.45, 1], [-0.45, 1], [0, 0.5], [0.45, 0.5], [-0.45, 0.5], [0, 0], [0.9, 1], [-0.9, 1], [1.4, 1], [-1.4, 1], [2, 1], [-2, 1]].map(([a, k]) => {
  const c = cos(a), n = sin(a);
  // Стоять чуть хуже, чем медленно идти. Равных обходят справа, чтобы двое не качались в одну сторону.
  return { c, n, k, extra: Math.sqrt((c * k - 1) * (c * k - 1) + n * k * n * k) + (k ? 0 : 0.7) + (a < 0 ? 0.04 : 0) };
});

/** Тела шага: числа по столбцам, чтобы не ходить по объектам в парных циклах. Живёт один шаг. */
export function makeCrowd() {
  let size = 0;
  const col = (): Float64Array => new Float64Array(size);
  const c = {
    n: 0,
    x: col(), z: col(), r: col(), vx: col(), vz: col(),
    /** Обратная масса: 0 не сдвинуть. */
    w: col(),
    /** 0 — ни с кем не сталкивается, 1 — на земле, 2 — в воздухе. */
    layer: col(),
    /** Хочет идти, иначе стоит и другим не уступает. */
    going: col(), dx: col(), dz: col(), gx: col(), gz: col(),
    /** Дошёл или ждёт за дошедшими. */
    settled: col(), soft: col(),
  };
  const names = ['x', 'z', 'r', 'vx', 'vz', 'w', 'layer', 'going', 'dx', 'dz', 'gx', 'gz', 'settled', 'soft'] as const;
  return Object.assign(c, {
    reset(n: number): void {
      c.n = n;
      if (n <= size) return;
      size = n + 32;
      for (const k of names) c[k] = col();
    },
  });
}
export type Crowd = ReturnType<typeof makeCrowd>;

/** Дошёл до своего места и встал так далеко от цели, что перед ним ещё поместятся: он не сдвинется, ждать за ним нечего. */
export const aloof = (c: Crowd, i: number, j: number, left: number): boolean => c.settled[j] === HERE && left > c.r[j] + 2 * c.r[i] + 0.6;

/** ahead: сколько кому идти, near: ближе скольких метров к цели стоящий без дела занимает место. Впереди стоит тот, кто ближе к той же цели и уже никуда не идёт: место занято, пора ждать. */
export function mustQueue(c: Crowd, i: number, dx: number, dz: number, ahead: (j: number) => number, slack: number, near: (j: number) => number): boolean {
  const goalLeft = ahead(i) + slack;
  for (let j = 0; j < c.n; j++) {
    if (j === i || c.layer[j] !== c.layer[i]) continue;
    const px = c.x[j] - c.x[i], pz = c.z[j] - c.z[i], reach = c.r[i] + c.r[j] + 0.35, dd = px * px + pz * pz;
    if (dd > reach * reach || px * dx + pz * dz < 0.25 * Math.sqrt(dd)) continue;
    if (c.going[j] && !c.settled[j]) continue;
    if (c.going[j]) {
      const gx = c.gx[j] - c.gx[i], gz = c.gz[j] - c.gz[i];
      if (gx * gx + gz * gz >= 2.25) continue;
      const left = ahead(j);
      if (left < goalLeft && !aloof(c, i, j, left)) return true;
    } else {
      // Стоящий без цели (бьёт, ждёт) занимает место сам по себе, только если он у цели.
      const tx = c.gx[i] - c.x[j], tz = c.gz[i] - c.z[j], d = Math.sqrt(tx * tx + tz * tz);
      if (d < goalLeft && d < near(j)) return true;
    }
  }
  return false;
}

/** Цена разворота. */
const BACK = 1.5;
/** Соседи того, кто сейчас думает: место от него, радиус, скорость. */
const MAX = 16;
const nx = new Float64Array(MAX), nz = new Float64Array(MAX), nc = new Float64Array(MAX), nvx = new Float64Array(MAX), nvz = new Float64Array(MAX), share = new Float64Array(MAX);
/**
 * Выбрать скорость: ближе всего к желаемой, без столкновений и без метаний. Пробует дюжину направлений.
 * Идущие навстречу делят поворот поровну, стоящего обходит тот, кто идёт. patience: чем дольше застрял, тем слабее уступает.
 */
export function steer(c: Crowd, g: Grid, i: number, ag: Agent, dx: number, dz: number, v: number, left: number, patience: number, fly: boolean): void {
  const x = c.x[i], z = c.z[i], r = c.r[i], vx = c.vx[i], vz = c.vz[i], near = v * AHEAD * 1.3 + r, layer = c.layer[i], goal = left < 1e8;
  let n = 0;
  for (let j = 0; j < c.n && n < MAX; j++) {
    const px = c.x[j] - x, pz = c.z[j] - z, R = c.r[j], reach = near + R;
    if (px > reach || px < -reach || pz > reach || pz < -reach || j === i || c.layer[j] !== layer) continue;
    const dd = px * px + pz * pz, sum = r + R + ELBOW;
    // Тот, кто сзади и не задевает, не мешает.
    if (dd > reach * reach || (px * dx + pz * dz < -0.3 * R && dd > sum * sum)) continue;
    // Цель внутри чужого тела: к нему и идём.
    const tx = c.gx[i] - c.x[j], tz = c.gz[i] - c.z[j];
    if ((goal && tx * tx + tz * tz < R * R) || (c.soft[i] && c.soft[j])) continue;
    const both = c.going[j] === 1 && c.settled[j] === 0;
    nx[n] = px; nz[n] = pz; nc[n] = dd - sum * sum;
    nvx[n] = both ? vx + c.vx[j] : c.vx[j]; nvz[n] = both ? vz + c.vz[j] : c.vz[j];
    share[n++] = both ? 2 : 1;
  }
  const walls = g.clear[g.cellAt(x, z)] <= r + v * 0.4 + 0.4, shore = !fly && g.risky(x, z);
  const wx = dx * v, wz = dz * v;
  // Впереди никого и ничего: обычный случай в поле.
  if (!n && !walls && !shore) { ag.tx = wx; ag.tz = wz; return; }
  const limit = Math.min(AHEAD, left / v + 0.1), urge = 2.6 * patience;
  let best = 1e9, bx = 0, bz = 0;
  for (let t = 0; t < TRIES.length; t++) {
    const { c: tc, n: tn, k, extra } = TRIES[t], cx = (wx * tc - wz * tn) * k, cz = (wx * tn + wz * tc) * k;
    const ox = cx - ag.tx, oz = cz - ag.tz;
    // Отклонение от желаемого у каждой попытки постоянно, поэтому считано заранее.
    let cost = extra + (0.3 * Math.sqrt(ox * ox + oz * oz)) / v;
    // Развернуться на ходу дорого: сначала постоять. Иначе в толкотне мечется туда-сюда.
    if (cx * ag.tx + cz * ag.tz < 0) cost += BACK;
    if (cost >= best) continue;
    if (k > 0 && (walls || shore)) {
      // Дальше полуметра смотреть нельзя: взгляд перескочит тонкую стену.
      const look = Math.min(0.3, 0.5 / (v * k)), qx = x + cx * look, qz = z + cz * look, room = walls ? g.room(qx, qz) - r : 1;
      if (room < 0) cost += Math.min(1.5, -room * 5);
      if (shore) { const cell = g.cellAt(qx, qz); if (g.deadly[g.top[cell]] === 1 && !g.deck[cell]) cost += 2; }
    }
    let worst = cost;
    for (let q = 0; q < n && worst < best; q++) {
      const rx = share[q] * cx - nvx[q], rz = share[q] * cz - nvz[q], b = nx[q] * rx + nz[q] * rz;
      if (b <= 0) continue;
      let at = 0;
      if (nc[q] > 0) {
        const a = rx * rx + rz * rz, disc = b * b - a * nc[q];
        if (disc <= 0) continue;
        at = (b - Math.sqrt(disc)) / a;
      }
      if (at < limit) worst = Math.max(worst, cost + urge * (1 - at / AHEAD));
    }
    if (worst < best) { best = worst; bx = cx; bz = cz; }
  }
  ag.tx = bx;
  ag.tz = bz;
}

/** Насколько перекрытие исправляется за проход: быстро, но без рывка. */
const FIX = 0.06;
/** Пары шага подряд: i, j. */
const pairs: number[] = [];
/**
 * Развести перекрывшихся в два приёма: part находит пары, push двигает. Новые места сразу в x, z, чтобы поправки от нескольких соседей не складывались с перебором.
 * Скорость внутрь соседа гасится, чужая не прибавляется.
 */
export function part(c: Crowd): void {
  const { n, x, z, r } = c;
  let m = 0;
  // Близкие пары ищем один раз: за шаг далёкие не успеют сойтись.
  for (let i = 0; i < n; i++) {
    const layer = c.layer[i];
    if (!layer) continue;
    for (let j = i + 1; j < n; j++) {
      const dx = x[j] - x[i], dz = z[j] - z[i], R = r[i] + r[j] + 4 * FIX;
      if (dx * dx + dz * dz < R * R && c.layer[j] === layer) { pairs[m++] = i; pairs[m++] = j; }
    }
  }
  pairs.length = m;
}
/** Кто ещё протискивается сквозь соседа: им рано твердеть, иначе вытолкнет рывком. */
export function inside(c: Crowd, keep: (i: number) => void): void {
  for (let q = 0; q < pairs.length; q += 2) {
    const i = pairs[q], j = pairs[q + 1];
    if (c.soft[i] && c.soft[j] && hypot(c.x[j] - c.x[i], c.z[j] - c.z[i]) < c.r[i] + c.r[j]) { keep(i); keep(j); }
  }
}
/** Один проход по найденным парам. false: все на своих местах. */
export function push(c: Crowd): boolean {
  const { x, z, r } = c;
  let any = false;
  for (let q = 0; q < pairs.length; q += 2) {
    const i = pairs[q], j = pairs[q + 1], dx = x[j] - x[i], dz = z[j] - z[i], R = r[i] + r[j], dd = dx * dx + dz * dz, sum = c.w[i] + c.w[j];
    if (dd >= R * R || !sum) continue;
    const d = Math.sqrt(dd), over = R * (c.soft[i] && c.soft[j] ? 0.45 : 1) - d;
    if (over <= 1e-4) continue;
    const ux = d > 1e-6 ? dx / d : 1, uz = d > 1e-6 ? dz / d : 0, k = Math.min(over, 2 * FIX) / sum;
    x[i] -= ux * k * c.w[i]; z[i] -= uz * k * c.w[i];
    x[j] += ux * k * c.w[j]; z[j] += uz * k * c.w[j];
    const vi = c.vx[i] * ux + c.vz[i] * uz, vj = c.vx[j] * ux + c.vz[j] * uz, ci = vi - Math.max(0, vj), cj = vj - Math.min(0, vi);
    if (ci > 0) { c.vx[i] -= ux * ci; c.vz[i] -= uz * ci; }
    if (cj < 0) { c.vx[j] -= ux * cj; c.vz[j] -= uz * cj; }
    any = true;
  }
  return any;
}
