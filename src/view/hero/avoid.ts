// Вещь в руке обходит тело и землю: движение задаёт путь, а здесь он чуть отодвигается, если вещь задела бы голову, грудь, ногу или пол.
import { UNIT, type Model } from '../render/model.ts';
import type { Body } from '../anim/chain.ts';
import { clamp, cross, put, vec, type Vec } from '../anim/vec.ts';

/** Крайние точки вещи в её осях, подряд x, y, z. */
export type Guard = Float32Array;
/** Выбрать n самых разнесённых точек поверхности модели. */
export function guard(m: Model, n = 220): Guard {
  const all: Vec[] = [], far: number[] = [], out = new Float32Array(n * 3);
  for (const g of Object.values(m.lods[0])) {
    const from = all.length;
    for (let i = 0; i < g.position.length; i += 4) all.push([g.position[i] * UNIT, g.position[i + 1] * UNIT, g.position[i + 2] * UNIT]);
    // середины граней: широкая грань задевает голову серединой, а не углами
    for (let i = 0; i < g.index.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => all[from + g.index[i + k]]); all.push([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]); }
  }
  // сначала углы (самые дальние по 26 направлениям), потом равномерно по поверхности
  const mid = [0, 1, 2].map((c) => (Math.min(...all.map((p) => p[c])) + Math.max(...all.map((p) => p[c]))) / 2), ways: Vec[] = [];
  for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const c of [-1, 0, 1]) if (a || b || c) ways.push([a, b, c]);
  const top = (d: Vec): number => { let i = 0, v = -Infinity; all.forEach((p, j) => { const e = (p[0] - mid[0]) * d[0] + (p[1] - mid[1]) * d[1] + (p[2] - mid[2]) * d[2]; if (e > v) { v = e; i = j; } }); return i; };
  // тонким местам нужны точки чаще: шаг пропорционален толщине вещи на этой высоте
  const thick = new Map<number, number>(), row = (p: Vec): number => Math.round(p[1] / 0.06);
  for (const p of all) thick.set(row(p), Math.max(thick.get(row(p)) ?? 0, Math.hypot(p[0], p[2])));
  const fine = all.map((p) => 1 / (0.05 + thick.get(row(p))!) ** 1.2);
  for (let i = 0; i < all.length; i++) far.push(Infinity);
  let next = 0;
  for (let k = 0; k < n; k++) {
    if (k < ways.length) next = top(ways[k]);
    const q = all[next];
    out.set(q, k * 3); next = 0;
    for (let i = 0; i < all.length; i++) { far[i] = Math.min(far[i], ((all[i][0] - q[0]) ** 2 + (all[i][1] - q[1]) ** 2 + (all[i][2] - q[2]) ** 2) * fine[i]); if (far[i] > far[next]) next = i; }
  }
  return out;
}

const P = vec(), N = vec(), A = vec(), T = vec();
/**
 * at и q (место и поворот вещи в осях героя) правятся на месте. hard: какие капсулы обходить.
 * turnable 0…1: насколько вещь можно повернуть вокруг ладони, остальное сдвиг руки. floor: высота пола в осях героя.
 */
export function avoid(at: Vec, q: number[], g: Guard, body: Body, hard: readonly number[], turnable: number, floor: number, gap = 0.03): void {
  for (let pass = 0; pass < 16; pass++) {
    let deep = 0;
    const [x, y, z, w] = q;
    for (let i = 0; i < g.length; i += 3) {
      const X = g[i], Y = g[i + 1], Z = g[i + 2], a = 2 * (y * Z - z * Y), b = 2 * (z * X - x * Z), c = 2 * (x * Y - y * X), ax = X + w * a + y * c - z * b, ay = Y + w * b + z * a - x * c, az = Z + w * c + x * b - y * a, px = at[0] + ax, py = at[1] + ay, pz = at[2] + az;
      if (floor + gap - py > deep) { deep = floor + gap - py; put(N, 0, 1, 0); put(A, ax, ay, az); }
      for (const k of hard) {
        const u = body.at[k], v = body.to[k], r = body.list[k].r + gap, dx = v[0] - u[0], dy = v[1] - u[1], dz = v[2] - u[2], t = clamp(((px - u[0]) * dx + (py - u[1]) * dy + (pz - u[2]) * dz) / (dx * dx + dy * dy + dz * dz || 1)), ex = px - u[0] - dx * t, ey = py - u[1] - dy * t, ez = pz - u[2] - dz * t, l = Math.sqrt(ex * ex + ey * ey + ez * ez);
        if (r - l > deep) { deep = r - l; const m = l || 1; put(N, ex / m, ey / m, ez / m); put(A, ax, ay, az); }
      }
    }
    if (deep < 1e-4) return;
    // поворот вокруг ладони двигает точку поперёк плеча A, остаток добирает рука
    cross(T, A, N);
    const s = T[0] ** 2 + T[1] ** 2 + T[2] ** 2, share = turnable * clamp(s / 0.03), k = s > 1e-6 ? (deep * share) / s : 0, h = Math.min(0.25, k * Math.sqrt(s)) / (Math.sqrt(s) || 1);
    spin(q, T[0] * h, T[1] * h, T[2] * h);
    const m = deep * (1 - share) + (share ? deep * 0.12 : 0);
    put(P, N[0] * m, N[1] * m, N[2] * m); at[0] += P[0]; at[1] += P[1]; at[2] += P[2];
  }
}
/** Свободна ли вещь: ни одна точка не в теле и не в полу. */
export function clear(at: Vec, q: number[], g: Guard, body: Body, hard: readonly number[], floor: number, gap = 0.02): boolean {
  const [x, y, z, w] = q;
  for (let i = 0; i < g.length; i += 3) {
    const X = g[i], Y = g[i + 1], Z = g[i + 2], a = 2 * (y * Z - z * Y), b = 2 * (z * X - x * Z), c = 2 * (x * Y - y * X), px = at[0] + X + w * a + y * c - z * b, py = at[1] + Y + w * b + z * a - x * c, pz = at[2] + Z + w * c + x * b - y * a;
    if (py < floor + gap) return false;
    for (const k of hard) { const u = body.at[k], v = body.to[k], r = body.list[k].r + gap, dx = v[0] - u[0], dy = v[1] - u[1], dz = v[2] - u[2], t = clamp(((px - u[0]) * dx + (py - u[1]) * dy + (pz - u[2]) * dz) / (dx * dx + dy * dy + dz * dz || 1)); if ((px - u[0] - dx * t) ** 2 + (py - u[1] - dy * t) ** 2 + (pz - u[2] - dz * t) ** 2 < r * r) return false; }
  }
  return true;
}
/** q = малый поворот r (рад по осям) умножить на q. */
function spin(q: number[], x: number, y: number, z: number): void {
  const [a, b, c, d] = q, X = x / 2, Y = y / 2, Z = z / 2, nx = a + X * d + Y * c - Z * b, ny = b - X * c + Y * d + Z * a, nz = c + X * b - Y * a + Z * d, nw = d - X * a - Y * b - Z * c, l = Math.hypot(nx, ny, nz, nw);
  q[0] = nx / l; q[1] = ny / l; q[2] = nz / l; q[3] = nw / l;
}
