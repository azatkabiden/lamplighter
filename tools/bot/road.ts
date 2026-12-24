import type { Sim } from '../../src/core/api.ts';
import { hypot } from '../../src/core/math.ts';
import type { Vec } from '../../src/core/types.ts';
import { HERO } from '../../src/data/rules.ts';
import { CELL, makeGrid, onPlatform } from '../../src/sim/nav/grid.ts';
import { passable, snap, straighten } from '../../src/sim/nav/search.ts';
import { DIRS, STAY } from './words.ts';

const R = HERO.radius;
/** Прямой шаг и шаг наискосок в целых: очередь по стоимостям без кучи. */
const STRAIGHT = 5, SLANT = 7, WALL = 3, RING = SLANT + WALL + 1;
const UNIT = CELL / STRAIGHT;

/**
 * Дороги по тому, что бот уже видел. Сетка своя, на том же коде, что у nav: вопросы бота не трогают мир и его кеши,
 * поэтому запись ввода без бота даёт ту же игру.
 */
export function makeRoad(s: Sim, before: Uint8Array | null) {
  const g = makeGrid(s, s.map), { cols, count } = g;
  const known = before?.length === count ? before : new Uint8Array(count);
  const cost = new Int32Array(count).fill(-1), from = new Int32Array(count);
  const steps = [1, -1, cols, -cols, cols + 1, cols - 1, -cols + 1, -cols - 1];
  const rings: number[][] = Array.from({ length: RING }, () => []);
  const touched: number[] = [];
  /** Клетки у края известного, ближние первыми. */
  const edge: number[] = [];
  const N = { x: 0, z: 0 };

  const road = {
    known,
    sync(): void { g.sync(); },
    /** Открыть прямоугольник: кусок на мини-карте или то, что на экране. see — видно ли точку. */
    reveal(x0: number, z0: number, x1: number, z1: number, see?: (x: number, z: number) => boolean): void {
      const a = g.cellAt(x0, z0), b = g.cellAt(x1, z1), w = (b % cols) - (a % cols);
      for (let row = a; row <= b; row += cols) for (let c = row; c <= row + w; c++) if (!known[c] && (!see || see(g.cellX(c), g.cellZ(c)))) known[c] = 1;
    },
    /** Разлить путь от точки по известному. far — не дальше, м. Возвращает, сошлось ли хоть одно начало. */
    flood(at: Vec, far = 1e6): boolean {
      for (const c of touched) cost[c] = -1;
      touched.length = edge.length = 0;
      const start = snap(g, at.x, at.z, R, false, 2.5);
      if (start < 0) return false;
      for (const ring of rings) ring.length = 0;
      rings[0].push(start);
      cost[start] = 0; from[start] = -1;
      touched.push(start);
      const limit = far / UNIT;
      let left = 1;
      for (let v = 0; left > 0 && v <= limit; v++) {
        const ring = rings[v % RING];
        for (let i = 0; i < ring.length; i++) {
          const c = ring[i];
          left--;
          if (cost[c] !== v) continue;
          let rim = false;
          for (let k = 0; k < 8; k++) {
            const to = c + steps[k];
            if (!known[to]) { rim ||= k < 4; continue; }
            // Наискосок только если свободны обе соседние: угол не срезать.
            if (!passable(g, to, R, false) || (k > 3 && (!passable(g, c + (k === 4 || k === 6 ? 1 : -1), R, false) || !passable(g, c + (k < 6 ? cols : -cols), R, false)))) continue;
            const next = v + (k > 3 ? SLANT : STRAIGHT) + (g.clear[to] < R + 0.4 ? WALL : 0);
            if (cost[to] >= 0 && cost[to] <= next) continue;
            if (cost[to] < 0) touched.push(to);
            cost[to] = next; from[to] = c;
            rings[next % RING].push(to);
            left++;
          }
          if (rim) edge.push(c);
        }
        ring.length = 0;
      }
      return true;
    },
    /** Длина пути после flood, −1 — не дойти. near — на сколько можно не дойти до самой точки. */
    length(x: number, z: number, near = 1): number { const c = road.cell(x, z, near); return c < 0 ? -1 : cost[c] * UNIT; },
    /** Ближайшая к точке клетка, куда дошёл flood. */
    cell(x: number, z: number, near: number): number {
      const k = Math.floor(near / CELL) + 1, at = g.cellAt(x, z), cx = at % cols, cz = Math.floor(at / cols);
      let best = -1, dist = near + 1e-9;
      for (let dz = -k; dz <= k; dz++) for (let dx = -k; dx <= k; dx++) {
        if (cx + dx < 0 || cz + dz < 0 || cx + dx >= cols || cz + dz >= g.rows) continue;
        const c = at + dz * cols + dx;
        if (cost[c] < 0) continue;
        const d = hypot(g.cellX(c) - x, g.cellZ(c) - z);
        if (d < dist) { dist = d; best = c; }
      }
      return best;
    },
    at: (c: number): Vec => ({ x: g.cellX(c), z: g.cellZ(c) }),
    edge: (): readonly number[] => edge,
    /** Есть ли рядом с точкой ещё не виденное. */
    dim(x: number, z: number): boolean { const c = g.cellAt(x, z); return steps.some((d, k) => k < 4 && !known[c + d]); },
    /** Клетки, куда дошёл flood. */
    reached: (): readonly number[] => touched,
    far: (c: number): number => cost[c] * UNIT,
    /** Точки пути к клетке после flood. */
    path(to: number, at: Vec): Vec[] {
      const cells: number[] = [];
      for (let c = to; c >= 0; c = from[c]) cells.push(c);
      const flat = straighten(g, cells.reverse(), at.x, at.z, R, false), out: Vec[] = [];
      for (let i = 0; i < flat.length; i += 2) out.push({ x: flat[i], z: flat[i + 1] });
      return out;
    },
    /** Пройти по прямой. На едущей платформе земли под сеткой нет, там меряем борта. */
    open(ax: number, az: number, bx: number, bz: number): boolean {
      const me = s.hero.actor(), deck = me.platform ? s.platform(me.platform) : null;
      if (deck?.moving) return onPlatform({ ...deck, hw: deck.hw - R, hd: deck.hd - R }, bx, bz);
      return g.open(ax, az, bx, bz, R, false);
    },
    /** Чист ли прострел. low — считать и низкие стены: через них не ударить. */
    clear: (ax: number, az: number, bx: number, bz: number, low: boolean): boolean => g.ray(ax, az, bx, bz, low, N) === 1,
    /** Из восьми сторон та, что ближе к нужной и свободна. */
    steer(x: number, z: number, wx: number, wz: number, look = 0.6): number {
      const len = hypot(wx, wz);
      if (len < 0.05) return STAY;
      const pick = (free: (nx: number, nz: number) => boolean): number => {
        let best = STAY, score = 0.1;
        for (let d = 0; d < 9; d++) {
          if (d === STAY) continue;
          const v = (DIRS[d].x * wx + DIRS[d].z * wz) / len;
          if (v > score && free(x + DIRS[d].x * look, z + DIRS[d].z * look)) { score = v; best = d; }
        }
        return best;
      }, best = pick((nx, nz) => road.open(x, z, nx, nz));
      // Втиснулся в щель (сундук у стены): по сетке закрыто даже место под ногами, а игра выпускает. Мерим вдвое тоньше.
      return best === STAY && !road.open(x, z, x, z) ? pick((nx, nz) => g.open(x, z, nx, nz, R / 2, false)) : best;
    },
    grid: g,
  };
  return road;
}
export type Road = ReturnType<typeof makeRoad>;
