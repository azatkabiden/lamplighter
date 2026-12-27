import type { Actor } from '../core/types.ts';

const CELL = 4;
/** How far an actor could have moved since the last bucketing. */
const SLACK = 1;
const key = (x: number, z: number): number => (Math.floor(x / CELL) + 2048) * 4096 + Math.floor(z / CELL) + 2048;

export function makeGrid() {
  const cells = new Map<number, Actor[]>();
  const shared: Actor[] = [];
  let maxR = 0;
  const grid = {
    dirty: true,
    near(actors: Actor[], x: number, z: number, r: number, out: Actor[] = shared): Actor[] {
      if (grid.dirty) {
        grid.dirty = false;
        maxR = 0;
        for (const c of cells.values()) c.length = 0;
        for (const a of actors) {
          if (a.r > maxR) maxR = a.r;
          const k = key(a.x, a.z);
          let c = cells.get(k);
          if (!c) cells.set(k, (c = []));
          c.push(a);
        }
      }
      out.length = 0;
      const reach = r + maxR + SLACK;
      for (let cx = Math.floor((x - reach) / CELL); cx <= Math.floor((x + reach) / CELL); cx++) {
        for (let cz = Math.floor((z - reach) / CELL); cz <= Math.floor((z + reach) / CELL); cz++) {
          const c = cells.get((cx + 2048) * 4096 + cz + 2048);
          if (!c) continue;
          for (const a of c) {
            const dx = a.x - x, dz = a.z - z, d = r + a.r;
            if (!a.dead && dx * dx + dz * dz <= d * d) out.push(a);
          }
        }
      }
      return out;
    },
  };
  return grid;
}
