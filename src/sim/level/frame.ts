import { chance, int, pick } from '../../core/rng.ts';
import type { RngState } from '../../core/rng.ts';
import type { Placed } from '../../core/types.ts';
import type { PieceDef } from '../../data/types.ts';
import { CELL } from '../../data/worlds/format.ts';
import { BUILD } from '../../data/worlds/norms.ts';
import { farExits, road, SEAM } from '../../data/worlds/survey.ts';

/** Frame: which pieces stand where and which exits connect them. All on an 8 m grid. */

/** Compass side as a number: 0 east, 1 south, 2 west, 3 north. */
type Dir = 0 | 1 | 2 | 3;
const DX = [1, 0, -1, 0], DZ = [0, 1, 0, -1], SIDE = { e: 0, s: 1, w: 2, n: 3 } as const;
interface Port { x: number; z: number; dir: Dir }
interface Pose { piece: PieceDef; quarter: 0 | 1 | 2 | 3; mirror: boolean; w: number; d: number; ports: Port[] }
export interface Node { role: string; pose: Pose; x: number; z: number; layout: number; ins: number[]; outs: number[]; next: number[] }

export function shuffle<T>(rng: RngState, list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = int(rng, 0, i); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** A layout this piece doesn't have on the map yet: the same clearing doesn't appear twice. */
export function freshLayout(rng: RngState, before: readonly Node[], piece: PieceDef): number {
  const used = before.filter((n) => n.pose.piece === piece).map((n) => n.layout);
  return pick(rng, piece.layouts.map((_, i) => i).filter((i) => !used.includes(i)));
}

function pose(piece: PieceDef, quarter: 0 | 1 | 2 | 3, mirror: boolean): Pose {
  let w = piece.w / CELL, d = piece.d / CELL;
  const clip = (v: number, n: number): number => Math.min(n - 1, Math.floor(v / CELL));
  let ports = piece.exits.map((e): Port => {
    const x = clip(e.x, w), dir = SIDE[e.side];
    return mirror ? { x: w - 1 - x, z: clip(e.z, d), dir: (dir % 2 ? dir : 2 - dir) as Dir } : { x, z: clip(e.z, d), dir };
  });
  for (let q = 0; q < quarter; q++) {
    const deep = d;
    ports = ports.map((p) => ({ x: deep - 1 - p.z, z: p.x, dir: ((p.dir + 1) % 4) as Dir }));
    [w, d] = [d, w];
  }
  return { piece, quarter, mirror, w, d, ports };
}
const cache = new WeakMap<PieceDef, Pose[]>();
function poses(piece: PieceDef): Pose[] {
  let list = cache.get(piece);
  if (!list) cache.set(piece, list = ([0, 1, 2, 3] as const).flatMap((q) => [pose(piece, q, false), pose(piece, q, true)]));
  return list;
}

/** How a piece connects two cells: by exit sides and the offset between them. */
interface Link { pose: Pose; from: number; to: number }
const ties = new WeakMap<PieceDef, Map<number, Link[]>>();
const tieKey = (from: Dir, to: Dir, dx: number, dz: number): number => from * 4 + to + (dx + 8) * 16 + (dz + 8) * 512;
function links(piece: PieceDef): Map<number, Link[]> {
  let map = ties.get(piece);
  if (map) return map;
  ties.set(piece, map = new Map());
  for (const pose of poses(piece)) pose.ports.forEach((a, from) => pose.ports.forEach((b, to) => {
    if (from === to) return;
    const key = tieKey(a.dir, b.dir, b.x - a.x, b.z - a.z), list = map.get(key);
    if (list) list.push({ pose, from, to }); else map.set(key, [{ pose, from, to }]);
  }));
  return map;
}
/** The road won't reach farther than one 40 × 32 piece, straight-line cells. */
const REACH = 8;

export interface Pools { entry: PieceDef[]; passage: PieceDef[]; fight: PieceDef[]; fork: PieceDef[]; special: PieceDef[]; arena: PieceDef[] }
const POOL: Record<string, keyof Pools> = { entry: 'entry', rest: 'passage', calm: 'passage', fork: 'fork', special: 'special', arena: 'arena' };
/** Piece with a crossing: entered from the near shore, exits to the far one. */
function fits(piece: PieceDef, port: number, out: boolean): boolean {
  let far = banks.get(piece);
  if (!far) banks.set(piece, far = farExits(piece));
  return !far.length || far.includes(port) === out;
}
const banks = new WeakMap<PieceDef, number[]>();
/** Search cells per attempt: beyond that it's faster to restart. */
const PATIENCE = 150;

export function frame(rng: RngState, pools: Pools, roles: readonly string[], calm: number): Node[] {
  for (let n = 0; n < 1000; n++) {
    const nodes = attempt(rng, pools, roles, calm);
    if (nodes) return nodes;
  }
  throw new Error('The frame does not fit together: the pieces have too few exits or their sizes are too alike');
}

function attempt(rng: RngState, pools: Pools, roles: readonly string[], calm: number): Node[] | null {
  const nodes: Node[] = [], taken = new Set<number>();
  let left = PATIENCE;
  const cell = (x: number, z: number): number => (x + 512) * 1024 + z + 512;
  const each = (n: { x: number; z: number; pose: Pose }, fn: (key: number) => void): void => { for (let i = 0; i < n.pose.w; i++) for (let j = 0; j < n.pose.d; j++) fn(cell(n.x + i, n.z + j)); };
  const free = (n: { x: number; z: number; pose: Pose }): boolean => {
    for (let i = 0; i < n.pose.w; i++) for (let j = 0; j < n.pose.d; j++) if (taken.has(cell(n.x + i, n.z + j))) return false;
    return true;
  };
  const put = (role: string, pose: Pose, x: number, z: number): Node => {
    const n: Node = { role, pose, x, z, layout: freshLayout(rng, nodes, pose.piece), ins: [], outs: [], next: [] };
    nodes.push(n);
    each(n, (k) => taken.add(k));
    return n;
  };
  const drop = (count: number): void => { while (nodes.length > count) { each(nodes.at(-1)!, (k) => taken.delete(k)); nodes.pop(); } };
  const beyond = (n: Node, port: number): { x: number; z: number; dir: Dir } => {
    const p = n.pose.ports[port];
    return { x: n.x + p.x + DX[p.dir], z: n.z + p.z + DZ[p.dir], dir: p.dir };
  };
  const spare = (n: Node): number[] => n.pose.ports.map((_, i) => i).filter((i) => !n.ins.includes(i) && !n.outs.includes(i));
  /** Free exits you can go on through; out false: ones you can enter through. */
  const open = (n: Node, out = true): number[] => shuffle(rng, spare(n).filter((i) => { const b = beyond(n, i); return fits(n.pose.piece, i, out) && !taken.has(cell(b.x, b.z)); }));
  const link = (a: Node, i: number, b: Node, j: number): void => { a.outs.push(i); a.next.push(nodes.indexOf(b)); b.ins.push(j); };
  const unlink = (a: Node, b: Node): void => { a.outs.pop(); a.next.pop(); b.ins.pop(); };

  /**
   * A piece of the role: those not yet on the map first. Fight ones don't repeat, others no more often than they have layouts,
   * and never right after themselves: after is the piece we come from.
   */
  const choice = (role: string, after: PieceDef): PieceDef[] => {
    const pool = pools[POOL[role] ?? 'fight'], used = (p: PieceDef): number => nodes.filter((n) => n.pose.piece === p).length;
    const list = shuffle(rng, pool).filter((p) => p !== after && used(p) < (pool === pools.fight ? 1 : p.layouts.length));
    return list.sort((a, b) => used(a) - used(b));
  };
  /** All ways to attach a piece to an exit. */
  function* joins(role: string, from: Node, at: { x: number; z: number; dir: Dir }): Generator<{ pose: Pose; x: number; z: number; port: number }> {
    for (const p of choice(role, from.pose.piece)) for (const o of shuffle(rng, poses(p))) for (const port of shuffle(rng, o.ports.map((_, i) => i))) {
      if (o.ports[port].dir !== (at.dir + 2) % 4 || !fits(p, port, false)) continue;
      const it = { pose: o, x: at.x - o.ports[port].x, z: at.z - o.ports[port].z, port };
      if (free(it)) yield it;
    }
  }

  function chain(from: number): boolean {
    if (from === roles.length) return true;
    if (roles[from] === 'loop') return loop(from);
    const prev = nodes.at(-1)!, size = nodes.length;
    for (const out of open(prev)) if (prev.role !== 'special' || detour(out) >= BUILD.detour) for (const j of joins(roles[from], prev, beyond(prev, out))) {
      if (left-- <= 0) return false;
      const n = put(roles[from], j.pose, j.x, j.z);
      link(prev, out, n, j.port);
      if (chain(from + 1)) return true;
      unlink(prev, n);
      drop(size);
    }
    return false;
  }

  /** Fork already placed: dangerous and calm roads meet at the unique place. */
  function loop(from: number): boolean {
    const fork = nodes.at(-1)!, size = nodes.length;
    for (const a of open(fork)) for (const d of joins('danger', fork, beyond(fork, a))) {
      if (left-- <= 0) return false;
      const danger = put('danger', d.pose, d.x, d.z);
      link(fork, a, danger, d.port);
      for (const out of open(danger)) for (const j of joins('special', danger, beyond(danger, out))) {
        if (left-- <= 0) return false;
        const special = put('special', j.pose, j.x, j.z);
        link(danger, out, special, j.port);
        for (const b of open(fork)) for (const s of open(special, false)) {
          if (!bridge(fork, b, special, s, calm)) continue;
          if (open(special).some((o) => detour(o) >= BUILD.detour) && chain2(from + 1, special)) return true;
          unbridge(fork, special, size + 2);
        }
        unlink(danger, special);
        drop(size + 1);
      }
      unlink(fork, danger);
      drop(size);
    }
    return false;
  }
  /** How much longer the calm road is than the dangerous one: from the fork entrance to the out exit of the unique place. */
  function detour(out: number): number {
    const of = (role: string): Node[] => nodes.filter((n) => n.role === role), [fork] = of('fork'), [special] = of('special');
    const leg = (n: Node, a: number, b: number): number => road(n.pose.piece, n.layout, a, b).length;
    const [danger, calm] = ['danger', 'calm'].map((role, i) => of(role).reduce((sum, n) => sum + leg(n, n.ins[0], n.outs[0]) + SEAM, leg(fork, fork.ins[0], fork.outs[i]) + leg(special, special.ins[i], out)));
    return calm - danger;
  }
  /** The path goes on from the unique place, which isn't last in the list. */
  function chain2(from: number, special: Node): boolean {
    const at = nodes.indexOf(special), tail = nodes.splice(at + 1);
    // The calm road comes before the unique place: list order is path order.
    nodes.splice(at, 0, ...tail);
    renumber([...nodes.slice(0, at), special, ...tail]);
    if (chain(from)) return true;
    nodes.splice(at, nodes.length - at, special, ...tail);
    renumber([...nodes.slice(0, at), ...tail, special]);
    return false;
  }
  function renumber(old: Node[]): void {
    for (const n of nodes) n.next = n.next.map((i) => nodes.indexOf(old[i]));
  }
  function bridge(from: Node, out: number, to: Node, into: number, count: number): boolean {
    const at = beyond(from, out), end = beyond(to, into), size = nodes.length, dx = end.x - at.x, dz = end.z - at.z;
    if (Math.abs(dx) + Math.abs(dz) > REACH * count) return false;
    if (count === 1) {
      if (Math.abs(dx) > 7 || Math.abs(dz) > 7) return false;
      const key = tieKey(((at.dir + 2) % 4) as Dir, ((end.dir + 2) % 4) as Dir, dx, dz);
      for (const p of choice('calm', from.pose.piece)) for (const l of shuffle(rng, links(p).get(key) ?? [])) {
        const x = at.x - l.pose.ports[l.from].x, z = at.z - l.pose.ports[l.from].z;
        if (!free({ pose: l.pose, x, z })) continue;
        const n = put('calm', l.pose, x, z);
        link(from, out, n, l.from);
        link(n, l.to, to, into);
        return true;
      }
      return false;
    }
    for (const j of joins('calm', from, at)) {
      if (left-- <= 0) return false;
      const n = put('calm', j.pose, j.x, j.z);
      link(from, out, n, j.port);
      for (const last of open(n)) if (bridge(n, last, to, into, count - 1)) return true;
      unlink(from, n);
      drop(size);
    }
    return false;
  }
  function unbridge(fork: Node, special: Node, size: number): void {
    fork.outs.pop(); fork.next.pop(); special.ins.pop();
    drop(size);
  }

  const first = pick(rng, poses(pick(rng, pools[POOL[roles[0]] ?? 'fight'])));
  put(roles[0], first, 0, 0);
  return chain(1) ? nodes : null;
}

export const placed = (n: Node): Placed => {
  const { piece, quarter, mirror, w, d } = n.pose;
  return { piece: piece.id, x: (n.x + w / 2) * CELL, z: (n.z + d / 2) * CELL, quarter, mirror, w: piece.w, d: piece.d, layout: n.layout, role: n.role };
};

/** Run makeup: entrance, 2–3 fights, campfire, fork, unique place, elite, campfire, arena. */
export function campaignRoles(rng: RngState): { roles: string[]; calm: number } {
  const fights = int(rng, 2, 3), calm = fights === 3 || chance(rng, 0.3) ? 1 : 2;
  return { roles: ['entry', ...Array<string>(fights).fill('fight'), 'rest', 'fork', 'loop', 'elite', 'rest', 'arena'], calm };
}
