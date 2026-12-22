import { cos, sin } from '../../core/math.ts';
import type { Grid } from './grid.ts';
import type { Agent } from './paths.ts';

/** На столько секунд вперёд существо видит столкновение. */
const AHEAD = 0.9;
/** Личное место сверх радиусов, м. */
const ELBOW = 0.08;
const TURNS = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2, -2].map((a) => ({ c: cos(a), n: sin(a), slow: Math.abs(a) < 0.5, left: a < 0 ? 0.04 : 0 }));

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
    going: col(), dx: col(), dz: col(), gx: col(), gz: col(), stop: col(), left: col(),
    /** Дошёл или ждёт за дошедшими. */
    settled: col(), soft: col(),
  };
  const names = ['x', 'z', 'r', 'vx', 'vz', 'w', 'layer', 'going', 'dx', 'dz', 'gx', 'gz', 'stop', 'left', 'settled', 'soft'] as const;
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

/** Впереди стоит тот, кто ближе к той же цели и уже никуда не идёт: место занято, пора ждать. */
export function mustQueue(c: Crowd, i: number, dx: number, dz: number, goalLeft: number): boolean {
  for (let j = 0; j < c.n; j++) {
    if (j === i || c.layer[j] !== c.layer[i]) continue;
    const px = c.x[j] - c.x[i], pz = c.z[j] - c.z[i], reach = c.r[i] + c.r[j] + 0.35, dd = px * px + pz * pz;
    if (dd > reach * reach || px * dx + pz * dz < 0.25 * Math.sqrt(dd)) continue;
    if (c.going[j] && !c.settled[j]) continue;
    if (c.going[j]) {
      const gx = c.gx[j] - c.gx[i], gz = c.gz[j] - c.gz[i];
      if (c.left[j] < goalLeft && gx * gx + gz * gz < 2.25) return true;
    } else {
      // Стоящий без цели (бьёт, ждёт) занимает место сам по себе, только если он у цели.
      const tx = c.gx[i] - c.x[j], tz = c.gz[i] - c.z[j], d = Math.sqrt(tx * tx + tz * tz);
      if (d < goalLeft && d < 3) return true;
    }
  }
  return false;
}

const picks = new Int32Array(24);
/**
 * Выбрать скорость: ближе всего к желаемой, без столкновений и без метаний. Пробует дюжину направлений.
 * Идущие навстречу делят поворот поровну, стоящего обходит тот, кто идёт. patience: чем дольше застрял, тем слабее уступает.
 */
export function steer(c: Crowd, g: Grid, i: number, ag: Agent, dx: number, dz: number, v: number, left: number, patience: number, fly: boolean): void {
  const x = c.x[i], z = c.z[i], r = c.r[i], vx = c.vx[i], vz = c.vz[i], sight = v * AHEAD * 1.6 + r + ELBOW;
  let n = 0;
  for (let j = 0; j < c.n && n < picks.length; j++) {
    if (j === i || c.layer[j] !== c.layer[i]) continue;
    const px = c.x[j] - x, pz = c.z[j] - z, reach = sight + c.r[j];
    if (px * px + pz * pz > reach * reach) continue;
    // Цель внутри чужого тела: к нему и идём.
    const tx = c.gx[i] - c.x[j], tz = c.gz[i] - c.z[j];
    if (left < 1e8 && tx * tx + tz * tz < c.r[j] * c.r[j]) continue;
    if (c.soft[i] && c.soft[j]) continue;
    picks[n++] = j;
  }
  const walls = !(g.clear[g.cellAt(x, z)] > r + v * 0.4 + 0.4), shore = !fly && g.risky(x, z);
  // Впереди никого и ничего: обычный случай в поле.
  if (!n && !walls && !shore) { ag.tx = dx * v; ag.tz = dz * v; return; }
  const limit = Math.min(AHEAD, left / v + 0.1);
  let best = 1e9, bx = 0, bz = 0;
  const attempt = (ux: number, uz: number, k: number, extra: number): void => {
    const cx = ux * v * k, cz = uz * v * k;
    let cost = extra + (Math.sqrt((cx - dx * v) * (cx - dx * v) + (cz - dz * v) * (cz - dz * v)) + 0.3 * Math.sqrt((cx - ag.tx) * (cx - ag.tx) + (cz - ag.tz) * (cz - ag.tz))) / v;
    if (cost >= best) return;
    if (k > 0 && (walls || shore)) {
      const qx = x + cx * 0.3, qz = z + cz * 0.3, room = walls ? g.room(qx, qz) - r : 1;
      if (room < 0) cost += Math.min(1.5, -room * 5);
      if (shore) { const cell = g.cellAt(qx, qz); if (g.deadly[g.top[cell]] === 1 && !g.deck[cell]) cost += 2; }
    }
    let hit = 0;
    for (let q = 0; q < n; q++) {
      const j = picks[q], px = c.x[j] - x, pz = c.z[j] - z, R = r + c.r[j] + ELBOW;
      const both = c.going[j] === 1 && c.settled[j] === 0;
      const rx = both ? 2 * cx - vx - c.vx[j] : cx - c.vx[j], rz = both ? 2 * cz - vz - c.vz[j] : cz - c.vz[j];
      const b = px * rx + pz * rz;
      if (b <= 0) continue;
      const cc = px * px + pz * pz - R * R;
      let t = 0;
      if (cc > 0) {
        const a = rx * rx + rz * rz, disc = b * b - a * cc;
        if (disc <= 0) continue;
        t = (b - Math.sqrt(disc)) / a;
      }
      if (t < limit) hit = Math.max(hit, 1 - t / AHEAD);
    }
    cost += 2.6 * patience * hit;
    if (cost < best) { best = cost; bx = cx; bz = cz; }
  };
  for (const t of TURNS) {
    const ux = dx * t.c - dz * t.n, uz = dx * t.n + dz * t.c;
    attempt(ux, uz, 1, t.left);
    if (t.slow) attempt(ux, uz, 0.5, t.left);
  }
  attempt(0, 0, 0, 0.7);
  ag.tx = bx;
  ag.tz = bz;
}

/** Насколько перекрытие исправляется за проход: быстро, но без рывка. */
const FIX = 0.06;
/**
 * Развести перекрывшихся: новые места сразу в x, z, чтобы поправки от нескольких соседей не складывались с перебором.
 * Скорость внутрь соседа гасится, чужая не прибавляется. false: все на своих местах.
 */
export function part(c: Crowd): boolean {
  let any = false;
  for (let i = 0; i < c.n; i++) {
    const layer = c.layer[i], ri = c.r[i];
    if (!layer) continue;
    for (let j = i + 1; j < c.n; j++) {
      const dx = c.x[j] - c.x[i], R = ri + c.r[j];
      if (dx >= R || dx <= -R || c.layer[j] !== layer) continue;
      const dz = c.z[j] - c.z[i], dd = dx * dx + dz * dz;
      if (dd >= R * R) continue;
      const sum = c.w[i] + c.w[j];
      if (!sum) continue;
      const d = Math.sqrt(dd), over = R * (c.soft[i] && c.soft[j] ? 0.45 : 1) - d;
      if (over <= 1e-4) continue;
      const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0, k = Math.min(over, 2 * FIX) / sum;
      c.x[i] -= nx * k * c.w[i]; c.z[i] -= nz * k * c.w[i];
      c.x[j] += nx * k * c.w[j]; c.z[j] += nz * k * c.w[j];
      const vi = c.vx[i] * nx + c.vz[i] * nz, vj = c.vx[j] * nx + c.vz[j] * nz;
      const ci = vi - Math.max(0, vj), cj = vj - Math.min(0, vi);
      if (ci > 0) { c.vx[i] -= nx * ci; c.vz[i] -= nz * ci; }
      if (cj < 0) { c.vx[j] -= nx * cj; c.vz[j] -= nz * cj; }
      any = true;
    }
  }
  return any;
}
