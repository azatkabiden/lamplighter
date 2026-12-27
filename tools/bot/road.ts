import type { Sim } from '../../src/core/api.ts';
import { hypot } from '../../src/core/math.ts';
import type { Vec } from '../../src/core/types.ts';
import { HERO } from '../../src/data/rules.ts';
import { CELL, makeGrid, onPlatform } from '../../src/sim/nav/grid.ts';
import { passable, snap, straighten } from '../../src/sim/nav/search.ts';
import { DIRS, STAY } from './words.ts';

const R = HERO.radius;
/** Straight and diagonal step in integers: a cost queue without a heap. */
const STRAIGHT = 5, SLANT = 7, WALL = 3, RING = SLANT + WALL + 1;
const UNIT = CELL / STRAIGHT;

/**
 * Roads by what the bot has seen. Own grid on the same code as nav: the bot's queries don't touch the world and its caches,
 * so an input record without the bot gives the same game.
 */
export function makeRoad(s: Sim, before: Uint8Array | null) {
  const g = makeGrid(s, s.map), { cols, count } = g;
  const known = before?.length === count ? before : new Uint8Array(count);
  const cost = new Int32Array(count).fill(-1), from = new Int32Array(count);
  const steps = [1, -1, cols, -cols, cols + 1, cols - 1, -cols + 1, -cols - 1];
  const rings: number[][] = Array.from({ length: RING }, () => []);
  const touched: number[] = [];
  /** Cells at the edge of the known, nearest first. */
  const edge: number[] = [];
  const N = { x: 0, z: 0 };

  const road = {
    known,
    sync(): void { g.sync(); },
    /** Reveal a rectangle: minimap chunk or what's on screen. see — whether a point is visible. */
    reveal(x0: number, z0: number, x1: number, z1: number, see?: (x: number, z: number) => boolean): void {
      const a = g.cellAt(x0, z0), b = g.cellAt(x1, z1), w = (b % cols) - (a % cols);
      for (let row = a; row <= b; row += cols) for (let c = row; c <= row + w; c++) if (!known[c] && (!see || see(g.cellX(c), g.cellZ(c)))) known[c] = 1;
    },
    /** Flood a path from a point over the known. far — no farther, m. Returns whether any start connected. */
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
            // Diagonal only if both neighbors are free: don't cut corners.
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
    /** Path length after flood, −1 unreachable. near — how short of the point is acceptable. */
    length(x: number, z: number, near = 1): number { const c = road.cell(x, z, near); return c < 0 ? -1 : cost[c] * UNIT; },
    /** Cell nearest the point that flood reached. */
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
    /** Whether something unseen is near the point. */
    dim(x: number, z: number): boolean { const c = g.cellAt(x, z); return steps.some((d, k) => k < 4 && !known[c + d]); },
    /** Cells flood reached. */
    reached: (): readonly number[] => touched,
    far: (c: number): number => cost[c] * UNIT,
    /** Path points to a cell after flood. */
    path(to: number, at: Vec): Vec[] {
      const cells: number[] = [];
      for (let c = to; c >= 0; c = from[c]) cells.push(c);
      const flat = straighten(g, cells.reverse(), at.x, at.z, R, false), out: Vec[] = [];
      for (let i = 0; i < flat.length; i += 2) out.push({ x: flat[i], z: flat[i + 1] });
      return out;
    },
    /** Go straight. On a moving platform there's no ground under the grid, measure by its sides. */
    open(ax: number, az: number, bx: number, bz: number): boolean {
      const me = s.hero.actor(), deck = me.platform ? s.platform(me.platform) : null;
      if (deck?.moving) return onPlatform({ ...deck, hw: deck.hw - R, hd: deck.hd - R }, bx, bz);
      return g.open(ax, az, bx, bz, R, false);
    },
    /** Whether the line of fire is clear. low — count low walls too: you can't hit through them. */
    clear: (ax: number, az: number, bx: number, bz: number, low: boolean): boolean => g.ray(ax, az, bx, bz, low, N) === 1,
    /** Of eight directions the free one closest to desired. */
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
      // Squeezed into a slot (chest by wall): the grid says even the spot underfoot is closed, but the game lets out. Measure half as thin.
      return best === STAY && !road.open(x, z, x, z) ? pick((nx, nz) => g.open(x, z, nx, nz, R / 2, false)) : best;
    },
    grid: g,
  };
  return road;
}
export type Road = ReturnType<typeof makeRoad>;
