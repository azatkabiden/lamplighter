// Where firefly flocks stay: by shores and lanterns. Computed once on level open, no Three.
import type { GameMap } from '../../core/types.ts';
import type { Shores } from './shores.ts';

/** Two flocks don't stand closer than this many meters. */
export const APART = 4.6;
export type Flock = { x: number; z: number; /** spread, m */ r: number };
const LIT = new Set(['lantern', 'deadlamp', 'rest']);

export function flockSpots(map: Pick<GameMap, 'grounds' | 'spots'>, shores: Pick<Shores, 'depth'>): Flock[] {
  const out: Flock[] = [], put = (x: number, z: number, r: number): void => { if (out.every((f) => Math.hypot(f.x - x, f.z - z) >= APART)) out.push({ x, z, r }); };
  for (const s of map.spots) if (LIT.has(s.kind)) put(s.x, s.z, 1.7);
  for (const g of map.grounds) {
    if (g.kind !== 'deep' && g.kind !== 'shallow') continue;
    const c = Math.cos(g.face), s = Math.sin(g.face), around = 4 * (g.hw + g.hd), n = Math.max(3, Math.round(around / 6.5));
    for (let i = 0; i < n; i++) {
      // rectangle perimeter walk point; neighbors have different spread
      let d = ((i + 0.3 * Math.sin(i * 2.4 + g.x)) / n) * around, a = -g.hw, b = -g.hd;
      d = (d + around) % around;
      if (d < 2 * g.hw) a += d; else if (d < 2 * (g.hw + g.hd)) { a = g.hw; b += d - 2 * g.hw; } else if (d < 4 * g.hw + 2 * g.hd) { a = g.hw - (d - 2 * (g.hw + g.hd)); b = g.hd; } else b = g.hd - (d - 4 * g.hw - 2 * g.hd);
      const x = g.x + a * 0.96 * c - b * 0.96 * s, z = g.z + a * 0.96 * s + b * 0.96 * c;
      // deck and land over water: no shore here
      if ([[0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]].some(([p, q]) => shores.depth(x + p, z + q, 0) > 0.02)) put(x, z, 1.5 + 0.9 * (0.5 + 0.5 * Math.sin(i * 5.1 + g.z)));
    }
  }
  return out;
}
