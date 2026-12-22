import { hypot } from '../../core/math.ts';
import { CELL } from './grid.ts';
import type { Grid } from './grid.ts';

const DIAGONAL = 1.4142135623730951;
/** Клетка под стоящим телом: сквозь пробку идут, только если обход длиннее примерно на 8 м. */
const BODY_COST = 4;
/** Ближе этого к стене клетка дороже: путь держится середины прохода. */
const TIGHT = 0.4, TIGHT_COST = 0.7;

export type Search = ReturnType<typeof makeSearch>;

/** Наименьший свободный радиус клетки для существа r. Меньше 0,27 нельзя: крайние клетки карты закрывают поиск, проверки границ нет. */
const need = (r: number): number => Math.max(0.27, r + 0.02);

/** Можно ли существу r стоять в центре клетки. */
export function passable(g: Grid, c: number, r: number, fly: boolean): boolean {
  return g.clear[c] >= need(r) && (fly || g.deadly[g.top[c]] === 0 || g.deck[c] === 1);
}

/** Ближайшая проходимая клетка в круге limit, −1: нет. */
export function snap(g: Grid, x: number, z: number, r: number, fly: boolean, limit: number): number {
  const at = g.cellAt(x, z), cx = at % g.cols, cz = Math.floor(at / g.cols), reach = Math.floor(limit / CELL) + 1;
  let best = -1, dist = limit;
  for (let ring = 0; ring <= reach && (ring - 1) * CELL <= dist; ring++) {
    for (let dz = -ring; dz <= ring; dz++) for (let dx = -ring; dx <= ring; dx += Math.abs(dz) === ring ? 1 : Math.max(1, 2 * ring)) {
      if (cx + dx < 0 || cz + dz < 0 || cx + dx >= g.cols || cz + dz >= g.rows) continue;
      const c = (cz + dz) * g.cols + cx + dx, d = hypot(g.cellX(c) - x, g.cellZ(c) - z);
      if (d < dist && passable(g, c, r, fly)) { best = c; dist = d; }
    }
  }
  return best;
}

/** Номера связных областей для существа r, 0: стена. Наискосок ходят, только если свободны обе соседние, поэтому хватает четырёх сторон. */
export function regions(g: Grid, r: number, fly: boolean): Int32Array {
  const out = new Int32Array(g.count), stack = new Int32Array(g.count), steps = [1, -1, g.cols, -g.cols];
  for (let c = 0; c < g.count; c++) out[c] = passable(g, c, r, fly) ? -1 : 0;
  for (let start = 0, id = 0; start < g.count; start++) {
    if (out[start] >= 0) continue;
    let n = 1;
    stack[0] = start;
    out[start] = ++id;
    while (n) {
      const c = stack[--n];
      for (const d of steps) if (out[c + d] === -1) { out[c + d] = id; stack[n++] = c + d; }
    }
  }
  return out;
}

/** A* по клеткам. Можно считать частями: run отдаёт 'more', пока не хватило бюджета. */
export function makeSearch(g: Grid) {
  const cost = new Float32Array(g.count), from = new Int32Array(g.count);
  /** 2k — клетка открыта в поиске k, 2k + 1 — закрыта. */
  const mark = new Int32Array(g.count);
  const { cols, clear, deadly, top, deck } = g;
  const steps = [1, -1, cols, -cols, cols + 1, cols - 1, -cols + 1, -cols - 1];
  /** Надбавка клетки за тело на ней и список таких клеток. */
  const taken = new Uint8Array(g.count), stamped: number[] = [];
  let heap: number[] = [], keys: number[] = [], size = 0;
  let spent = 0;
  let k = 0, goal = 0, gx = 0, gz = 0, r = 0, min = 0, fly = false, weight = 1;

  function add(c: number, key: number): void {
    let i = size++;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (keys[up] <= key) break;
      keys[i] = keys[up]; heap[i] = heap[up];
      i = up;
    }
    keys[i] = key; heap[i] = c;
  }
  function take(): number {
    const out = heap[0], c = heap[--size], key = keys[size];
    let i = 0;
    for (;;) {
      let kid = 2 * i + 1;
      if (kid >= size) break;
      if (kid + 1 < size && keys[kid + 1] < keys[kid]) kid++;
      if (keys[kid] >= key) break;
      keys[i] = keys[kid]; heap[i] = heap[kid];
      i = kid;
    }
    keys[i] = key; heap[i] = c;
    return out;
  }
  const far = (c: number): number => {
    const x = Math.abs((c % cols) - gx), z = Math.abs(Math.floor(c / cols) - gz);
    return (x > z ? x + (DIAGONAL - 1) * z : z + (DIAGONAL - 1) * x) * CELL * weight;
  };
  const open = (c: number): boolean => clear[c] >= min && (fly || deadly[top[c]] === 0 || deck[c] === 1);

  const it = {
    /** w > 1 быстрее, но путь может быть чуть длиннее. goal = −1: залить всё, куда можно дойти. */
    start(a: number, b: number, radius: number, flying: boolean, w: number, avoid: readonly number[] = []): void {
      k++;
      for (const c of stamped) taken[c] = 0;
      stamped.length = 0;
      for (let i = 0; i < avoid.length; i += 3) {
        const R = avoid[i + 2] + radius, x0 = avoid[i] - R, x1 = avoid[i] + R;
        for (let z = avoid[i + 1] - R; z <= avoid[i + 1] + R; z += CELL) for (let x = x0; x <= x1; x += CELL) {
          const c = g.cellAt(x, z);
          if (hypot(g.cellX(c) - avoid[i], g.cellZ(c) - avoid[i + 1]) < R) { taken[c] = 1; stamped.push(c); }
        }
      }
      goal = b;
      r = radius; min = need(r); fly = flying;
      weight = b < 0 ? 0 : w;
      gx = b < 0 ? 0 : b % cols; gz = b < 0 ? 0 : Math.floor(b / cols);
      size = 0;
      cost[a] = 0;
      from[a] = -1;
      mark[a] = 2 * k;
      add(a, far(a));
    },
    /** Раскрыть не больше budget клеток. */
    run(budget: number): 'more' | 'found' | 'none' {
      const opened = 2 * k, closed = opened + 1;
      spent = 0;
      for (let n = 0; n < budget; n++) {
        if (!size) return 'none';
        const c = take();
        if (mark[c] === closed) { n--; continue; }
        mark[c] = closed;
        spent++;
        if (c === goal) return 'found';
        for (let i = 0; i < 8; i++) {
          const to = c + steps[i];
          if (mark[to] === closed || !open(to)) continue;
          // Наискосок только если свободны обе соседние: угол не срезать.
          if (i > 3 && (!open(c + (i === 4 || i === 6 ? 1 : -1)) || !open(c + (i < 6 ? cols : -cols)))) continue;
          const v = cost[c] + (i > 3 ? DIAGONAL : 1) * CELL * (clear[to] < r + TIGHT ? 1 + TIGHT_COST : 1) + taken[to] * BODY_COST;
          if (mark[to] === opened && cost[to] <= v + 1e-6) continue;
          mark[to] = opened;
          cost[to] = v;
          from[to] = c;
          add(to, v + far(to));
        }
      }
      return 'more';
    },
    /** Сколько клеток раскрыл последний run. */
    spent: (): number => spent,
    /** Клетки от начала к цели после 'found'. */
    trail(): number[] {
      const out: number[] = [];
      for (let c = goal; c >= 0; c = from[c]) out.push(c);
      return out.reverse();
    },
    /** Дошёл ли этот поиск до клетки: после 'none' это вся область, откуда нет выхода. */
    reached: (c: number): boolean => mark[c] === 2 * k + 1,
  };
  return it;
}

/** Задевает ли прямой ход существа r тела из списка (x, z, радиус подряд). */
export function bumps(avoid: readonly number[], x: number, z: number, x2: number, z2: number, r: number): boolean {
  const dx = x2 - x, dz = z2 - z, len = dx * dx + dz * dz;
  for (let i = 0; i < avoid.length; i += 3) {
    const px = avoid[i] - x, pz = avoid[i + 1] - z, t = len > 0 ? Math.max(0, Math.min(1, (px * dx + pz * dz) / len)) : 0;
    // Начало внутри тела значит, что рядом уже стоят: от него можно только отойти.
    if (t > 0 && hypot(px - dx * t, pz - dz * t) < avoid[i + 2] + r - 0.05) return true;
  }
  return false;
}

/** Срезать лишние точки: из каждой идём в самую дальнюю, куда можно по прямой. Числа подряд: x, z, x, z. */
export function straighten(g: Grid, cells: number[], x: number, z: number, r: number, fly: boolean, avoid: readonly number[] = []): number[] {
  const out: number[] = [];
  const open = (c: number): boolean => g.open(x, z, g.cellX(c), g.cellZ(c), r, fly) && !bumps(avoid, x, z, g.cellX(c), g.cellZ(c), r);
  let at = 0;
  while (at < cells.length - 1) {
    let good = at + 1, step = 2;
    // Сначала удвоением, потом делением пополам.
    while (at + step < cells.length && open(cells[at + step])) { good = at + step; step *= 2; }
    let bad = Math.min(cells.length, at + step);
    while (bad - good > 1) {
      const mid = (good + bad) >> 1;
      if (open(cells[mid])) good = mid; else bad = mid;
    }
    at = good;
    x = g.cellX(cells[at]);
    z = g.cellZ(cells[at]);
    out.push(x, z);
  }
  if (!out.length) out.push(g.cellX(cells[0]), g.cellZ(cells[0]));
  return out;
}
