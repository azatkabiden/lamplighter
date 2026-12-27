import { FOREVER } from '../../core/types.ts';
import type { Ground, Vec, Wall } from '../../core/types.ts';
import { atan2, hypot, PI, cos, sin } from '../../core/math.ts';
import { HERO } from '../rules.ts';
import type { PieceDef } from '../types.ts';
import { tag } from './format.ts';
import { edges, groundOnMap, wallOnMap } from './place.ts';
import { drowned, flood, indexOf, nooks, pockets, pointOf, raster, snap, snapAll, visible, ways } from './raster.ts';
import type { Raster } from './raster.ts';

/** Margin around a passage middle: 3 m wide, a heavy elite passes around. */
export const WIDE = 1.45, BODY = 0.6;
/** Farther than DEAD_END from the road a spot must lead to a reward. */
export const DEAD_END = 15, REWARD_NEAR = 8;
/** Half width from which a place is a glade, not a passage. */
const OPEN = 2.5;
export const REWARDS = ['chest', 'secret', 'note', 'rescue'];

type Spot = PieceDef['layouts'][number]['spots'][number];
export const solidOf = (s: Spot): number => (s.kind === 'chest' || s.kind === 'rescue' ? 0.5 : s.tags?.includes('solid') ? tag(s.tags, 'r', 0.5) : 0);
/** Segment of a door, gate or building: length w across the view face. */
export function bar(s: { x: number; z: number; face?: number; tags?: readonly string[] }, r: number, width = tag(s.tags, 'w', 4)): Wall {
  const a = (s.face ?? 0) + PI / 2, h = Math.max(0, width / 2 - r), u = cos(a) * h, v = sin(a) * h;
  return { x: s.x - u, z: s.z - v, x2: s.x + u, z2: s.z + v, r, low: false };
}
export const DOOR = 0.5;
/** Building wall block: w across the view, d along. */
export const blockOf = (s: Parameters<typeof bar>[0]): Wall => bar(s, tag(s.tags, 'd', 2) / 2);
/** From one piece's mouth to the neighbor's: 2.25 m on each side. */
export const SEAM = 4.5;

/** Unrotated piece: passability with closed edges and stashes. */
export interface Survey {
  shut: Raster;
  /** Point 2 m from each exit. */
  mouths: Vec[];
  /** Road from an exit over wide spots and hero spots. Computed when asked. */
  wide(exit: number): Int32Array;
  body(exit: number): Int32Array;
  roads: Map<number, { cells: number[]; length: number }>;
}
const HOME = { x: 0, z: 0, quarter: 0, mirror: false } as const;

/** Everything standing on layout spots that blocks. */
function solids(list: readonly Spot[], doors: boolean, radius: (s: Spot) => number): Wall[] {
  const walls: Wall[] = [];
  for (const s of list) {
    const r = radius(s);
    if (r) walls.push({ x: s.x, z: s.z, x2: s.x, z2: s.z, r, low: false });
    if (s.kind === 'block') walls.push(blockOf(s));
    if (s.kind === 'door' && doors) walls.push(bar(s, DOOR));
  }
  return walls;
}

type Marked = { kind: string; x: number; z: number; tags?: readonly string[] };
/** Crossing: a platform marked ferry. You cannot reach the far side on foot, so for road checks a floor lies along its path. */
export function ferries(spots: readonly Marked[]): { path: Vec[]; floors: Ground[] }[] {
  return spots.filter((s) => s.kind === 'platform' && s.tags?.includes('ferry')).map((s) => {
    const label = s.tags!.filter((t) => !t.includes('='))[1], width = tag(s.tags, 'w', 4);
    const stops = spots.filter((q) => q.kind === 'path' && q.tags?.includes(label) && tag(q.tags, 'room', -1) === tag(s.tags, 'room', -1)).sort((a, b) => tag(a.tags, 'n', 0) - tag(b.tags, 'n', 0));
    const path = [s, ...stops].map(({ x, z }) => ({ x, z }));
    const floors = path.slice(1).map((b, i): Ground => {
      const a = path[i];
      return { kind: 'floor', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, hw: (hypot(b.x - a.x, b.z - a.z) + width) / 2, hd: width / 2, face: atan2(b.z - a.z, b.x - a.x), level: FOREVER };
    });
    return { path, floors };
  });
}
/** Exits on the far bank of a crossing: the ferry cannot be called from them, so the piece is only passed toward them. */
export function farExits(p: PieceDef): number[] {
  const [f] = ferries(p.layouts[0]?.spots ?? []);
  if (!f) return [];
  const gap = (a: Vec, b: Vec): number => hypot(a.x - b.x, a.z - b.z);
  return p.exits.flatMap((e, i) => (gap(e, f.path.at(-1)!) < gap(e, f.path[0]) ? [i] : []));
}
/** Grounds of an unrotated piece with the floor under the crossing. */
const soil = (p: PieceDef): Ground[] => {
  const at = { ...HOME, x: p.w / 2, z: p.d / 2, w: p.w, d: p.d };
  return [...p.grounds.map((g) => groundOnMap(at, g)), ...ferries(p.layouts[0]?.spots ?? []).flatMap((f) => f.floors)];
};

const closed = new WeakMap<PieceDef, Raster>();
export function pieceRaster(p: PieceDef, layout: number, open: PieceDef['exits'], doors = true, radius: (s: Spot) => number = solidOf): Raster {
  const at = { ...HOME, x: p.w / 2, z: p.d / 2, w: p.w, d: p.d }, list = p.layouts[layout].spots;
  const box = { x0: 0, z0: 0, x1: p.w, z1: p.d };
  // Piece walls and water do not change: for a closed piece they are computed once.
  let base = open.length ? undefined : closed.get(p);
  if (!base) {
    base = raster(box, [...p.walls, ...edges(p, open)].map((w) => wallOnMap(at, w)), soil(p));
    if (!open.length) closed.set(p, base);
  }
  return raster(box, solids(list, doors, radius), [], 0, base);
}

const INWARD = { n: [0, 1], e: [-1, 0], s: [0, -1], w: [1, 0] } as const;
export const mouth = (e: PieceDef['exits'][number], deep = 2.25): Vec => ({ x: e.x + INWARD[e.side][0] * deep, z: e.z + INWARD[e.side][1] * deep });

const known = new WeakMap<PieceDef, Survey[]>();
export function survey(p: PieceDef, layout: number): Survey {
  let list = known.get(p);
  if (!list) known.set(p, list = []);
  if (list[layout]) return list[layout];
  const shut = pieceRaster(p, layout, []), mouths = p.exits.map((e) => mouth(e));
  const from = (min: number): (exit: number) => Int32Array => {
    const done: Int32Array[] = [];
    return (exit) => { const m = mouths[exit]; if (done[exit]) return done[exit]; return (done[exit] = flood(shut, min, snapAll(shut, m.x, m.z, min, 1.5))); };
  };
  return (list[layout] = { shut, mouths, wide: from(WIDE), body: from(BODY), roads: new Map() });
}

/** Cell free radius from which src/sim/nav leads the hero's path over it. */
export const PATH = HERO.radius + 0.02;
/** Piece pockets when of the chests only taken stand. A stash is checked both closed and open. */
export function nooksOf(p: PieceDef, layout: number, taken: readonly Spot[]): Vec[] {
  const at = { ...HOME, x: p.w / 2, z: p.d / 2, w: p.w, d: p.d }, list = p.layouts[layout].spots, own = [...p.walls, ...edges(p, [])].map((w) => wallOnMap(at, w));
  const grounds = soil(p), radius = (s: Spot): number => (taken.includes(s) ? 0.5 : s.kind === 'chest' || s.kind === 'rescue' ? 0 : solidOf(s));
  return (list.some((s) => s.kind === 'door') ? [true, false] : [true]).flatMap((doors) => {
    const walls = [...own, ...solids(list, doors, radius)], r = raster({ x0: 0, z0: 0, x1: p.w, z1: p.d }, walls, []), bad = drowned(r, grounds);
    return nooks(r, (k) => r.clear[k] >= PATH && !bad[k], p.exits.map((e) => { const m = mouth(e); return indexOf(r, m.x, m.z); }), walls, bad);
  });
}

/** Road inside a piece between exits. */
export function road(p: PieceDef, layout: number, from: number, to: number): { cells: number[]; length: number } {
  const s = survey(p, layout), m = s.mouths[to], key = from * 8 + to, old = s.roads.get(key);
  if (old) return old;
  const dist = s.wide(from), k = snap(s.shut, m.x, m.z, WIDE, 1.5, dist), way = k < 0 ? { cells: [], length: -1 } : { cells: ways(dist, s.wide(to), snapAll(s.shut, s.mouths[from].x, s.mouths[from].z, WIDE, 1.5)), length: dist[k] / 10 };
  s.roads.set(key, way);
  return way;
}

/**
 * Dead ends: a pocket farther than DEAD_END from the road with one entrance. If you can go around a stone, it is not a dead end.
 * A far corner of an open glade seen from the road is not a dead end either.
 */
export function deadEnds(r: Raster, road: readonly number[]): Vec[] {
  const dist = flood(r, BODY, road), far = DEAD_END * 10, out: Vec[] = [];
  const list = pockets(r, (k) => dist[k] > far, (k) => dist[k] >= 0 && dist[k] <= far).filter((p) => p.mouths === 1);
  if (!list.length) return out;
  const roomy = flood(r, OPEN, road.flatMap((k) => { const p = pointOf(r, k), n = snap(r, p.x, p.z, OPEN, 3); return n < 0 ? [] : [n]; }));
  for (const { cells } of list) {
    const end = pointOf(r, cells.reduce((a, b) => (dist[b] > dist[a] ? b : a)));
    const open = snap(r, end.x, end.z, OPEN, 4, roomy) >= 0;
    if (!open || !road.some((c) => visible(r, pointOf(r, c), end))) out.push(end);
  }
  return out;
}
