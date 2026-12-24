// План карты для картинки: расстояния до стен, воды, дороги, места боя; дорога; раскладка стен и россыпи. Чистый расчёт без Three, поэтому проверяется в Node.
import type { GameMap, Ground, Wall } from '../../core/types.ts';
import type { Around, ScatterLook, WallPiece } from './types.ts';

/** Шаг сетки, м; сколько места вокруг карты видно камере, м; дальше FAR расстояние не меряем. */
export const STEP = 0.5, MARGIN = 26, FAR = 99;
type Map = Pick<GameMap, 'bounds' | 'walls' | 'grounds' | 'spots' | 'pieces'>;

const smooth = (t: number): number => t * t * (3 - 2 * t);
/** Дробь 0…1 из целых: одинаковая от запуска к запуску. */
export function hash(a: number, b: number, c = 0): number {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x: number, z: number, seed = 0): number {
  const i = Math.floor(x), j = Math.floor(z), u = smooth(x - i), v = smooth(z - j);
  const a = hash(i, j, seed), b = hash(i + 1, j, seed), c = hash(i, j + 1, seed), d = hash(i + 1, j + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Расстояние от точки до отрезка. */
export function toLine(x: number, z: number, w: { x: number; z: number; x2: number; z2: number }): number {
  const dx = w.x2 - w.x, dz = w.z2 - w.z, l = dx * dx + dz * dz, t = l ? Math.min(1, Math.max(0, ((x - w.x) * dx + (z - w.z) * dz) / l)) : 0;
  return Math.sqrt((x - w.x - dx * t) ** 2 + (z - w.z - dz * t) ** 2);
}
/** До края повёрнутого прямоугольника, внутри меньше нуля. */
function toRect(g: Pick<Ground, 'x' | 'z' | 'hw' | 'hd' | 'face'>, x: number, z: number): number {
  const c = Math.cos(g.face), s = Math.sin(g.face), dx = x - g.x, dz = z - g.z, a = Math.abs(dx * c + dz * s) - g.hw, b = Math.abs(dz * c - dx * s) - g.hd;
  return Math.sqrt(Math.max(a, 0) ** 2 + Math.max(b, 0) ** 2) + Math.min(Math.max(a, b), 0);
}
/** Полстороны мостика: он закрывает перемычку 4 × 4 м. */
const DECK = 2.15;
const WET = new Set(['deep', 'shallow', 'pit', 'lava', 'ice']);
/** Места, где дерутся, стоят и ходят: там растительность реже. */
const BUSY = new Set(['foe', 'boss', 'chest', 'rest', 'start', 'beacon', 'npc', 'note', 'lever', 'rescue', 'exit', 'prop', 'descent', 'deadlamp', 'platform']);
/** Места с утоптанной площадкой. */
const TRODDEN = new Set(['rest', 'start', 'boss', 'beacon', 'rescue', 'npc']);

export type Plan = ReturnType<typeof makePlan>;
/** margin: земли вокруг карты. С высоты видно дальше. */
export function makePlan(map: Map, margin = MARGIN) {
  const { bounds: b } = map, x0 = b.x0 - margin, z0 = b.z0 - margin, w = Math.ceil((b.x1 - b.x0 + 2 * margin) / STEP) + 1, h = Math.ceil((b.z1 - b.z0 + 2 * margin) / STEP) + 1;
  const field = (v = FAR): Float32Array => new Float32Array(w * h).fill(v);
  const wall = field(), water = field(), road = field(), busy = field(), pad = field(), outside = field(), pit = field();
  const decks = map.spots.filter((s) => s.kind === 'decor' && s.tags.some((t) => t.endsWith('bridge'))).map((s) => ({ x: s.x, z: s.z, c: Math.cos(s.face), s: Math.sin(s.face), hw: DECK, hd: DECK }));
  // доски поверх воды и рельсы: трава сквозь них не растёт
  for (const g of map.grounds) if (g.kind === 'floor' || g.kind === 'rail') decks.push({ x: g.x, z: g.z, c: Math.cos(g.face), s: Math.sin(g.face), hw: g.hw + 0.1, hd: g.hd + 0.1 });
  // листы кровли 8×4 м в городе: по крыше ходят, но на ней ничего не растёт
  for (const s of map.spots) if (s.kind === 'decor' && s.tags.some((q) => q.startsWith('city.roof.'))) decks.push({ x: s.x, z: s.z, c: Math.cos(s.face), s: Math.sin(s.face), hw: 2.1, hd: 4.1 });
  /** Пройти клетки рядом с местом. */
  const around = (ax: number, az: number, bx: number, bz: number, r: number, f: (k: number, x: number, z: number) => void): void => {
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - x0) / STEP)), i1 = Math.min(w - 1, Math.ceil((Math.max(ax, bx) + r - x0) / STEP)), j0 = Math.max(0, Math.floor((Math.min(az, bz) - r - z0) / STEP)), j1 = Math.min(h - 1, Math.ceil((Math.max(az, bz) + r - z0) / STEP));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * w + i, x0 + i * STEP, z0 + j * STEP);
  };
  const least = (to: Float32Array, k: number, d: number): void => { if (d < to[k]) to[k] = d; };

  for (const q of map.walls) around(q.x, q.z, q.x2, q.z2, q.r + 7, (k, x, z) => least(wall, k, toLine(x, z, q) - q.r));
  for (const g of map.grounds) {
    const r = Math.hypot(g.hw, g.hd) + 7, wet = WET.has(g.kind);
    if (!wet && g.kind !== 'floor') continue;
    // суша поверх воды это остров или мост
    around(g.x, g.z, g.x, g.z, r, (k, x, z) => { const d = toRect(g, x, z); water[k] = wet ? Math.min(water[k], d - 0.2) : Math.max(water[k], -d); if (g.kind === 'pit' || g.kind === 'lava') least(pit, k, d - 0.2); });
  }
  for (const s of map.spots) {
    if (BUSY.has(s.kind)) around(s.x, s.z, s.x, s.z, 8, (k, x, z) => least(busy, k, Math.hypot(x - s.x, z - s.z)));
    if (TRODDEN.has(s.kind)) around(s.x, s.z, s.x, s.z, 8, (k, x, z) => least(pad, k, Math.hypot(x - s.x, z - s.z)));
  }
  for (const p of map.pieces) {
    const turned = p.quarter % 2 === 1, pw = turned ? p.d : p.w, pd = turned ? p.w : p.d;
    around(p.x, p.z, p.x, p.z, Math.max(pw, pd) / 2 + margin + 1, (k, x, z) => least(outside, k, Math.max(0, Math.max(Math.abs(x - p.x) - pw / 2, Math.abs(z - p.z) - pd / 2))));
  }
  /** Доля пути 0…1 у ближних кусков: порядок в списке это порядок пути. */
  const way = (x: number, z: number): number => {
    let sum = 0, all = 0;
    map.pieces.forEach((p, i) => { const turned = p.quarter % 2 === 1, d = Math.max(0, Math.abs(x - p.x) - (turned ? p.d : p.w) / 2, Math.abs(z - p.z) - (turned ? p.w : p.d) / 2), k = 1 / (1 + d * d) ** 2; sum += k * i; all += k; });
    return all ? sum / all / Math.max(1, map.pieces.length - 1) : 0;
  };
  const lines = roads(map, (x, z) => at(wall, x, z), (x, z) => at(water, x, z));
  for (const l of lines) for (let i = 1; i < l.length; i++) { const q = { x: l[i - 1][0], z: l[i - 1][1], x2: l[i][0], z2: l[i][1] }; around(q.x, q.z, q.x2, q.z2, 8, (k, x, z) => least(road, k, toLine(x, z, q))); }

  /** Значение поля в точке, сглажено между узлами. */
  function at(f: Float32Array, x: number, z: number): number {
    const u = Math.min(w - 1.001, Math.max(0, (x - x0) / STEP)), v = Math.min(h - 1.001, Math.max(0, (z - z0) / STEP)), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, k = j * w + i;
    return (f[k] * (1 - s) + f[k + 1] * s) * (1 - t) + (f[k + w] * (1 - s) + f[k + w + 1] * s) * t;
  }
  const here = { x: 0, z: 0, wall: 0, water: 0, road: 0, busy: 0, outside: 0, patch: 0, deck: false, pit: false };
  return {
    x0, z0, w, h, margin, wall, water, road, busy, pad, outside, pit, lines, at, way,
    /** Что вокруг точки. Объект один на все вызовы. */
    around(x: number, z: number): Around {
      here.x = x; here.z = z; here.wall = at(wall, x, z); here.water = at(water, x, z); here.road = at(road, x, z); here.busy = at(busy, x, z); here.outside = at(outside, x, z);
      here.patch = smooth(Math.min(1, Math.max(0, noise(x * 0.16, z * 0.16, 5) * 1.5 - 0.25)));
      here.pit = here.water < 7 && at(pit, x, z) <= here.water + 0.1;
      here.deck = false;
      for (const b of decks) { const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.c + dz * b.s) < b.hw && Math.abs(dz * b.c - dx * b.s) < b.hd) here.deck = true; }
      return here;
    },
  };
}

// ───────────── Дорога

type Line = [number, number][];
/** Дороги внутри кусков: от первого открытого выхода (или входа в уровень) ко всем остальным. Идёт посередине прохода, а не вдоль стены. */
function roads(map: Map, wall: (x: number, z: number) => number, water: (x: number, z: number) => number): Line[] {
  // глубина, провал и лава без брода и настила: по ним дорогу не рисуют
  const drowned = (x: number, z: number): boolean => {
    if (water(x, z) > -0.8) return false;
    const here = map.grounds.filter((g) => toRect(g, x, z) <= 0);
    return !here.length || here.some((g) => g.kind !== 'shallow');
  };
  const out: Line[] = [], roomOf = (s: { tags: string[] }): string => s.tags.find((t) => t.startsWith('room=')) ?? 'room=0';
  const rooms = new Map<string, { x: number; z: number }[]>();
  for (const s of map.spots) {
    if (!['start', 'exit', 'beacon', 'descent'].includes(s.kind) || (s.kind === 'exit' && s.tags.includes('closed'))) continue;
    const l = rooms.get(roomOf(s)) ?? [];
    if (s.kind === 'start') l.unshift(s); else l.push(s);
    rooms.set(roomOf(s), l);
  }
  for (const [key, ends] of rooms) {
    const p = map.pieces[Number(key.slice(5))];
    if (!p || ends.length < 2) continue;
    const turned = p.quarter % 2 === 1, W = turned ? p.d : p.w, D = turned ? p.w : p.d, X0 = p.x - W / 2, Z0 = p.z - D / 2, cells = W * D, cost = new Float32Array(cells);
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
      const x = X0 + i + 0.5, z = Z0 + j + 0.5, d = wall(x, z), q = water(x, z);
      cost[j * W + i] = d < 0.5 || q < 0.2 ? 60 : 1 + 3 * Math.max(0, 1 - (d - 0.5) / 2.5) + 2 * Math.max(0, 1 - q / 2) + 1.4 * noise(x * 0.18, z * 0.18, 9);
    }
    const cell = (q: { x: number; z: number }): number => Math.min(D - 1, Math.max(0, Math.floor(q.z - Z0))) * W + Math.min(W - 1, Math.max(0, Math.floor(q.x - X0)));
    const from = flow(cost, W, D, cell(ends[0]));
    for (const e of ends.slice(1)) {
      const way: Line = [[e.x, e.z]];
      for (let k = from[cell(e)], n = 0; k >= 0 && n < cells; k = from[k], n++) way.push([X0 + (k % W) + 0.5, Z0 + Math.floor(k / W) + 0.5]);
      way.push([ends[0].x, ends[0].z]);
      // Сглаживание срезает углы: у поворота ручья берём все клетки пути, так дорога держится берега.
      let line = soften(way, 3);
      if (dense(line).some(([x, z]) => drowned(x, z))) line = soften(way, 1);
      // Сухого пути нет (шахтный ствол под клетью): дорога обрывается у края и идёт дальше с того берега.
      const all = dense(line);
      if (!all.some(([x, z]) => drowned(x, z))) { out.push(line); continue; }
      let run: Line = [];
      for (const q of [...all, null]) {
        if (q && !drowned(q[0], q[1])) { run.push(q); continue; }
        if (run.length > 1) out.push(run);
        run = [];
      }
    }
  }
  return out;
}
/** Куда шагнуть из клетки, чтобы дешевле всего прийти в начало. */
function flow(cost: Float32Array, W: number, D: number, start: number): Int32Array {
  const n = W * D, best = new Float32Array(n).fill(1e9), from = new Int32Array(n).fill(-1), open: number[] = [start];
  best[start] = 0;
  while (open.length) {
    let m = 0;
    for (let i = 1; i < open.length; i++) if (best[open[i]] < best[open[m]]) m = i;
    const k = open[m];
    open[m] = open[open.length - 1]; open.pop();
    const x = k % W, z = (k - x) / W;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const X = x + dx, Z = z + dz;
      if ((!dx && !dz) || X < 0 || Z < 0 || X >= W || Z >= D) continue;
      const q = Z * W + X, c = best[k] + cost[q] * (dx && dz ? 1.414 : 1);
      if (c < best[q] - 1e-4) { if (best[q] > 1e8) open.push(q); best[q] = c; from[q] = k; }
    }
  }
  return from;
}
/** Та же ломаная точками не реже чем через STEP. */
function dense(l: Line): Line {
  return l.flatMap(([x, z], i) => {
    if (!i) return [[x, z] as [number, number]];
    const [ax, az] = l[i - 1], n = Math.max(1, Math.ceil(Math.hypot(x - ax, z - az) / STEP));
    return Array.from({ length: n }, (_, k): [number, number] => [ax + ((x - ax) * (k + 1)) / n, az + ((z - az) * (k + 1)) / n]);
  });
}
/** Убрать ступеньки: каждая every-я точка и среднее по соседям, концы на месте. */
function soften(l: Line, every: number): Line {
  let p = l.filter((_, i) => i % every === 0 || i === l.length - 1);
  for (let k = 0; k < 3; k++) p = p.map((q, i) => (i && i < p.length - 1 ? [(p[i - 1][0] + 2 * q[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * q[1] + p[i + 1][1]) / 4] : q));
  return p;
}

// ───────────── Стены

/** Поставленный кусок: номер вида, место, поворот и ось. */
export type Laid = { piece: number; x: number; z: number; turn: number; size: number; high: number; /** половина длины для преграды */ half: number; deep: number };
const pick = (list: readonly WallPiece[], r: number): number => {
  let left = r * list.reduce((s, p) => s + (p.weight ?? 1), 0);
  for (let i = 0; i < list.length; i++) { left -= list[i].weight ?? 1; if (left < 0) return i; }
  return list.length - 1;
};
/** Разложить куски вдоль стены. Толстая стена закрывается с двух сторон, середину занимает россыпь. */
export function layWall(q: Wall, list: readonly WallPiece[], seed: number): Laid[] {
  const out: Laid[] = [], dx = q.x2 - q.x, dz = q.z2 - q.z, len = Math.sqrt(dx * dx + dz * dz), ux = len ? dx / len : 1, uz = len ? dz / len : 0, turn = Math.atan2(-uz, ux);
  const deep = list.reduce((s, p) => s + p.deep, 0) / list.length, rows = deep > q.r * 1.3 ? [0] : [-(q.r - deep / 2), q.r - deep / 2];
  rows.forEach((side, row) => {
    const inset = list[0].inset ?? 0, total = len + 2 * q.r * (rows.length > 1 ? 0.75 : 0.85) - 2 * inset;
    let at = 0, n = 0;
    const run: number[] = [];
    while (at < total - 0.3 * deep && n < 200) { const i = pick(list, hash(seed, row * 97 + n++, 1)); run.push(i); at += list[i].long; }
    // все куски чуть теснее или реже, чтобы длина сошлась
    const k = total / Math.max(at, 0.01), size = Math.min(1.12, Math.max(0.8, k));
    let s = (len - total) / 2;
    run.forEach((i, m) => {
      const p = list[i], half = (p.long * k) / 2, mid = s + half, back = hash(seed, row * 97 + m, 2) < 0.5;
      s += 2 * half;
      out.push({ piece: i, x: q.x + ux * mid - uz * side, z: q.z + uz * mid + ux * side, turn: turn + (back ? Math.PI : 0) + (hash(seed, row * 97 + m, 3) - 0.5) * 0.08, size: size * (0.96 + 0.08 * hash(seed, row * 97 + m, 4)), high: p.high, half, deep: p.deep });
    });
  });
  return out;
}

// ───────────── Россыпь

/** Строки x, z, размер, поворот, наклон x, наклон z, цвет, номер модели. */
export const ROW = 8;
export function scatter(plan: Plan, look: ScatterLook, seed: number, models: number, area?: { x0: number; z0: number; x1: number; z1: number }): Float32Array {
  const step = Math.sqrt(100 / Math.max(0.01, look.per)), out: number[] = [], near = look.apart ?? 0, [small, big] = look.size ?? [0.85, 1.15], tint = look.tint ?? 0.12, lean = look.lean ?? 0;
  const X0 = area?.x0 ?? plan.x0, Z0 = area?.z0 ?? plan.z0, X1 = area?.x1 ?? plan.x0 + (plan.w - 1) * STEP, Z1 = area?.z1 ?? plan.z0 + (plan.h - 1) * STEP;
  const cell = Math.max(near, 0.01), taken = new Map<number, number[]>(), key = (x: number, z: number): number => Math.floor(x / cell) * 65536 + Math.floor(z / cell);
  const crowded = (x: number, z: number): boolean => {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = taken.get(key(x + i * cell, z + j * cell)); if (l) for (let k = 0; k < l.length; k += 2) if ((l[k] - x) ** 2 + (l[k + 1] - z) ** 2 < near * near) return true; }
    return false;
  };
  for (let j = Math.floor(Z0 / step); j * step < Z1; j++) for (let i = Math.floor(X0 / step); i * step < X1; i++) {
    const x = (i + hash(i, j, seed)) * step, z = (j + hash(i, j, seed + 1)) * step;
    if (hash(i, j, seed + 2) >= look.thick(plan.around(x, z))) continue;
    if (near) { if (crowded(x, z)) continue; const k = key(x, z), l = taken.get(k); if (l) l.push(x, z); else taken.set(k, [x, z]); }
    out.push(x, z, small + (big - small) * hash(i, j, seed + 3), hash(i, j, seed + 4) * Math.PI * 2, (hash(i, j, seed + 5) - 0.5) * 2 * lean, (hash(i, j, seed + 6) - 0.5) * 2 * lean, 1 + (hash(i, j, seed + 7) - 0.5) * 2 * tint, Math.floor(hash(i, j, seed + 8) * models));
  }
  return Float32Array.from(out);
}
