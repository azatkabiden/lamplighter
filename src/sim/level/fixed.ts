import { cos, sin, TAU } from '../../core/math.ts';
import { makeRng, range } from '../../core/rng.ts';
import type { GameMap, Placed, RunSpec, Wall } from '../../core/types.ts';
import { camp } from '../../data/worlds/camp.ts';
import { edges, faceOnMap, groundOnMap, toMap, wallOnMap } from '../../data/worlds/place.ts';

/** Пробная арена 40 × 30 для тестов боя и для миров, у которых ещё нет кусков. */
export function arenaMap(spec: RunSpec, version: number): GameMap {
  const rng = makeRng(spec.seed, 'map');
  const walls: Wall[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + range(rng, 0, 0.5), d = range(rng, 7, 11), x = cos(a) * d, z = sin(a) * d * 0.7;
    walls.push({ x, z, x2: x + range(rng, -2, 2), z2: z + range(rng, -2, 2), r: 0.6, low: false });
  }
  const spot = (id: string, kind: string, x: number, z: number, tags: string[] = []) => ({ id, kind, x, z, face: 0, tags });
  return {
    version, world: 'forest', bounds: { x0: -20, z0: -15, x1: 20, z1: 15 }, walls, grounds: [],
    spots: [spot('start', 'start', 0, 0), spot('rest-1', 'rest', -16, 0), spot('chest-1', 'chest', 16, 0, ['item'])],
    pieces: [{ piece: 'arena', x: 0, z: 0, quarter: 0, mirror: false, w: 40, d: 30, layout: 0, role: 'test' }],
  };
}

export function campMap(version: number): GameMap {
  const at: Placed = { piece: camp.id, x: 0, z: 0, quarter: 0, mirror: false, w: camp.w, d: camp.d, layout: 0, role: 'camp' }, count: Record<string, number> = {};
  return {
    version, world: 'camp', bounds: { x0: -camp.w / 2, z0: -camp.d / 2, x1: camp.w / 2, z1: camp.d / 2 },
    walls: [...camp.walls, ...edges(camp, [])].map((w) => wallOnMap(at, w)),
    grounds: camp.grounds.map((g) => groundOnMap(at, g)),
    spots: camp.layouts[0].spots.map((s) => {
      count[s.kind] = (count[s.kind] ?? 0) + 1;
      return { id: `${s.kind}-${count[s.kind]}`, kind: s.kind, ...toMap(at, s.x, s.z), face: faceOnMap(at, s.face ?? 0), tags: ['room=0', ...(s.tags ?? [])] };
    }),
    pieces: [at],
  };
}
