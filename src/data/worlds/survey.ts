import type { Vec, Wall } from '../../core/types.ts';
import { hypot, PI, cos, sin } from '../../core/math.ts';
import type { PieceDef } from '../types.ts';
import { tag } from './format.ts';
import { edges, groundOnMap, wallOnMap } from './place.ts';
import { flood, pointOf, raster, snap, trace } from './raster.ts';
import type { Raster } from './raster.ts';

/** Запас вокруг середины прохода: 3 м ширины, тяжёлый элитный проходит кругом. */
export const WIDE = 1.45, BODY = 0.6;
/** Дальше этого от дороги место обязано вести к награде. */
export const DEAD_END = 15, REWARD_NEAR = 8;
export const REWARDS = ['chest', 'secret', 'note', 'rescue'];

type Spot = PieceDef['layouts'][number]['spots'][number];
export const solidOf = (s: Spot): number => (s.kind === 'chest' || s.kind === 'rescue' ? 0.5 : s.tags?.includes('solid') ? tag(s.tags, 'r', 0.5) : 0);
/** Отрезок двери, ворот или постройки: длина w поперёк взгляда face. */
export function bar(s: { x: number; z: number; face?: number; tags?: readonly string[] }, r: number, width = tag(s.tags, 'w', 4)): Wall {
  const a = (s.face ?? 0) + PI / 2, h = Math.max(0, width / 2 - r), u = cos(a) * h, v = sin(a) * h;
  return { x: s.x - u, z: s.z - v, x2: s.x + u, z2: s.z + v, r, low: false };
}
export const DOOR = 0.5;

/** Кусок без поворота: проходимость с закрытыми краями и тайниками. */
export interface Survey {
  shut: Raster;
  /** Точка в 2 м от каждого выхода. */
  mouths: Vec[];
  /** Дорога от каждого выхода по широким местам и по местам героя. */
  wide: Int32Array[];
  body: Int32Array[];
}
const HOME = { x: 0, z: 0, quarter: 0, mirror: false } as const;

export function pieceRaster(p: PieceDef, layout: number, open: PieceDef['exits'], doors = true): Raster {
  const at = { ...HOME, x: p.w / 2, z: p.d / 2, w: p.w, d: p.d }, list = p.layouts[layout].spots;
  const walls = [...p.walls, ...edges(p, open)].map((w) => wallOnMap(at, w));
  for (const s of list) {
    const r = solidOf(s);
    if (r) walls.push({ x: s.x, z: s.z, x2: s.x, z2: s.z, r, low: false });
    if (s.kind === 'door' && doors) walls.push(bar(s, DOOR));
  }
  return raster({ x0: 0, z0: 0, x1: p.w, z1: p.d }, walls, p.grounds.map((g) => groundOnMap(at, g)));
}

const INWARD = { n: [0, 1], e: [-1, 0], s: [0, -1], w: [1, 0] } as const;
export const mouth = (e: PieceDef['exits'][number], deep = 2.25): Vec => ({ x: e.x + INWARD[e.side][0] * deep, z: e.z + INWARD[e.side][1] * deep });

const known = new WeakMap<PieceDef, Survey[]>();
export function survey(p: PieceDef, layout: number): Survey {
  let list = known.get(p);
  if (!list) known.set(p, list = []);
  if (list[layout]) return list[layout];
  const shut = pieceRaster(p, layout, []), mouths = p.exits.map((e) => mouth(e));
  const from = (min: number): Int32Array[] => mouths.map((m) => { const k = snap(shut, m.x, m.z, min, 1.5); return flood(shut, min, k < 0 ? [] : [k]); });
  return (list[layout] = { shut, mouths, wide: from(WIDE), body: from(BODY) });
}

/** Дорога внутри куска между выходами. */
export function road(p: PieceDef, layout: number, from: number, to: number): { cells: number[]; length: number } {
  const s = survey(p, layout), m = s.mouths[to], k = snap(s.shut, m.x, m.z, WIDE, 1.5, s.wide[from]);
  return k < 0 ? { cells: [], length: -1 } : { cells: trace(s.shut, s.wide[from], k), length: s.wide[from][k] / 10 };
}

/** Концы тупиков: места дальше DEAD_END от дороги, дальше всех соседей. */
export function deadEnds(r: Raster, cells: Iterable<number>): Vec[] {
  const dist = flood(r, BODY, cells), out: Vec[] = [], order: number[] = [];
  for (let k = 0; k < dist.length; k++) if (dist[k] > DEAD_END * 10) order.push(k);
  order.sort((a, b) => dist[b] - dist[a] || a - b);
  for (const k of order) {
    const p = pointOf(r, k);
    if (!out.some((o) => hypot(o.x - p.x, o.z - p.z) < REWARD_NEAR * 1.5)) out.push(p);
  }
  return out;
}
