import type { Sim } from '../../core/api.ts';
import { hypot } from '../../core/math.ts';
import type { Id, Vec } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';
import { HERO } from '../../data/rules.ts';
import { makeGrid } from './grid.ts';
import type { Grid } from './grid.ts';
import { makeSearch, regions, snap, straighten } from './search.ts';
import type { Search } from './search.ts';

/** Memory of a walking foe. Saved, so short: standing ones and the hero don't need it, numbers rounded, the rest recomputed. */
export interface Agent {
  /** Remaining detour points in a row (x, z, …). Empty: walks straight. made: when laid. */
  path: number[]; made: number;
  /** Where it wants to go and what speed it chose. */
  dx: number; dz: number; tx: number; tz: number;
  /** Average progress speed. */
  gain: number;
  rest: typeof GOING | typeof HERE | typeof QUEUED;
  /** Request it thought about last time. */
  mode: 'dir' | 'to'; mx: number; mz: number;
  /** Since when it waits behind an idle one. 0: not waiting. */
  idle: number;
  trouble: Trouble | null;
}
/** Walking; arrived; waiting behind those arrived earlier. */
export const GOING = 0, HERE = 1, QUEUED = 2;
/** Jam or no path. */
export interface Trouble {
  /** Straight movement forbidden until this time: already got stuck going straight. */
  detour: number;
  /** Don't request a new path earlier. */
  again: number;
  /** Until this time it passes a head-on one by squeezing. */
  soft: number;
  /** Standing bodies the path goes around: x, z, radius in a row. */
  avoid: number[];
}
export const trouble = (ag: Agent): Trouble => (ag.trouble ??= { detour: 0, again: 0, soft: 0, avoid: [] });
/** To hundredths and thousandths: short in saves, unnoticeable in motion. */
export const cm = (v: number): number => Math.floor(v * 100 + 0.5) / 100;
export const mm = (v: number): number => Math.floor(v * 1000 + 0.5) / 1000;

interface Job { id: Id; from: number; to: number; r: number; fly: boolean; avoid: number[]; n: number }
export interface NavState {
  /** Passability fingerprint of the last tick. */
  sign: number;
  agents: Record<Id, Agent>;
  queue: Id[];
  job: Job | null;
  /** Areas with no way out: a cell inside and radius. No search from them outward. */
  sealed: { cell: number; r: number; fly: boolean }[];
  /** Until this time a fallen hero won't step into water themselves. */
  dry: number;
  /** Zones and objects standing on platforms, and the first id the last tick hasn't seen. */
  cargo: Id[]; next: Id;
}
declare module '../../core/types.ts' { interface ModuleState { nav: NavState } }

export const blankState = (): NavState => ({ sign: 0, agents: {}, queue: [], job: null, sealed: [], dry: 0, cargo: [], next: 0 });
const blankAgent = (): Agent => ({ path: [], made: 0, dx: 0, dz: 0, tx: 0, tz: 0, gain: 0, rest: GOING, mode: 'to', mx: 0, mz: 0, idle: 0, trouble: null });

/** Search cells per tick for all: keeps the worst tick bounded. */
const BUDGET = 600;
const HURRY = 1.2;
const RETRY = 2, SEALED_MAX = 6;

export type Paths = ReturnType<typeof makePaths>;

/** Queued pathfinding. An unfinished search is recorded in the world as a tick number: after loading it repeats to the same spot. */
export function makePaths(s: Sim) {
  let g: Grid | null = null, seen = 0;
  let live: Search | null = null, liveJob: Job | null = null, spare: Search | null = null;
  let masks: Uint8Array[] = [];
  /** Connected areas of a walker and flyer of hero size. Computed when asked. */
  let land: Int32Array | null = null, sky: Int32Array | null = null;

  const state = (): NavState => (s.w.mod.nav ??= blankState());

  const it = {
    state,
    agent: (id: Id): Agent => (state().agents[id] ??= blankAgent()),
    /** Grid true for now. */
    grid(): Grid {
      if (!g?.fits(s.map)) { g = makeGrid(s, s.map); live = spare = null; seen = 0; } else g.sync();
      if (seen !== g.version) { seen = g.version; masks = []; land = sky = liveJob = null; }
      return g;
    },
    /** Map only: temporaries may lag. Enough for rays. */
    still: (): Grid => (g?.fits(s.map) ? g : it.grid()),
    /** Once a tick: notice a new wall and compute some paths. */
    step(): void {
      const st = state(), grid = it.grid(), sign = grid.sign();
      if (sign !== st.sign) {
        st.sign = sign;
        st.sealed = [];
        masks = [];
        if (st.job) st.job.n = 0;
        for (const id of Object.keys(st.agents)) { const ag = st.agents[Number(id)]; if (ag.trouble) ag.trouble.again = 0; if (ag.path.length) it.ask(Number(id)); }
      }
      pump(grid, st);
    },
    ask(id: Id): void {
      const st = state();
      if (st.job?.id !== id && !st.queue.includes(id)) st.queue.push(id);
    },
    /** Whether there's a way between cells. */
    joined(a: number, b: number, fly: boolean): boolean {
      const grid = it.grid(), map = fly ? (sky ??= regions(grid, HERO.radius, true)) : (land ??= regions(grid, HERO.radius, false));
      return map[a] === map[b];
    },
    /** Where to land from from aiming at to: no jumping over a wall with no way through. Then the last reachable spot on the segment. */
    landing(from: Vec, to: Vec, r: number, fly: boolean): Vec {
      const grid = it.grid();
      if (grid.open(from.x, from.z, to.x, to.z, r, fly)) return to;
      const a = snap(grid, from.x, from.z, HERO.radius, fly, 2);
      if (a < 0) return to;
      const len = hypot(to.x - from.x, to.z - from.z);
      for (let d = len; d > 0; d -= 0.25) {
        const x = from.x + ((to.x - from.x) * d) / len, z = from.z + ((to.z - from.z) * d) / len;
        if (d < len && !s.nav.free(x, z, r)) continue;
        const c = snap(grid, x, z, HERO.radius, fly, 1);
        if (c >= 0 && it.joined(a, c, fly) && !grid.blocked(x, z, grid.cellX(c), grid.cellZ(c))) return { x, z };
      }
      return { x: from.x, z: from.z };
    },
    distance(from: Vec, to: Vec): number {
      const r = HERO.radius, grid = it.grid(), straight = hypot(to.x - from.x, to.z - from.z);
      if (grid.open(from.x, from.z, to.x, to.z, r, false)) return straight;
      const a = snap(grid, from.x, from.z, r, false, 2), b = snap(grid, to.x, to.z, r, false, 2);
      if (a < 0 || b < 0 || !it.joined(a, b, false)) return FOREVER;
      spare ??= makeSearch(grid);
      spare.start(a, b, r, false, 1);
      if (spare.run(FOREVER) !== 'found') return FOREVER;
      const path = straighten(grid, spare.trail(), from.x, from.z, r, false);
      let x = from.x, z = from.z, sum = 0;
      path[path.length - 2] = to.x; path[path.length - 1] = to.z;
      for (let i = 0; i < path.length; i += 2) { sum += hypot(path[i] - x, path[i + 1] - z); x = path[i]; z = path[i + 1]; }
      return sum;
    },
  };

  /** Already known there's no way from a to b. */
  function closed(grid: Grid, a: number, b: number, r: number, fly: boolean): boolean {
    const { sealed } = state();
    for (let i = masks.length; i < sealed.length; i++) {
      spare ??= makeSearch(grid);
      spare.start(sealed[i].cell, -1, sealed[i].r, sealed[i].fly, 1);
      spare.run(FOREVER);
      masks.push(mask(grid, spare));
    }
    return sealed.some((e, i) => r >= e.r && fly === e.fly && masks[i][a] === 1 && masks[i][b] === 0);
  }
  function mask(grid: Grid, from: Search): Uint8Array {
    const out = new Uint8Array(grid.count);
    for (let c = 0; c < out.length; c++) if (from.reached(c)) out[c] = 1;
    return out;
  }

  function pump(grid: Grid, st: NavState): void {
    let left = BUDGET;
    // Each request costs something: start and end checks aren't free.
    while (left > 0) {
      if (!st.job) {
        const id = st.queue.shift();
        if (id === undefined) return;
        left -= 30;
        const a = s.actor(id), ag = st.agents[id];
        if (!a || !ag || a.dead || a.move.mode !== 'to') continue;
        const fly = a.layer === 'air', from = snap(grid, a.x, a.z, a.r, fly, a.r + 2), to = snap(grid, a.move.x, a.move.z, a.r, fly, a.r + 2);
        if (from < 0 || to < 0 || closed(grid, from, to, a.r, fly)) { fail(ag); continue; }
        st.job = { id, from, to, r: a.r, fly, avoid: ag.trouble?.avoid ?? [], n: 0 };
      }
      const job = st.job;
      if (liveJob !== job) {
        live ??= makeSearch(grid);
        live.start(job.from, job.to, job.r, job.fly, HURRY, job.avoid);
        liveJob = job;
        if (job.n) live.run(job.n);
      }
      const result = live!.run(left);
      if (result === 'more') { job.n += live!.spent(); return; }
      left -= live!.spent();
      finish(grid, st, job, result === 'found');
      st.job = liveJob = null;
    }
  }

  function fail(ag: Agent): void {
    ag.path = [];
    Object.assign(trouble(ag), { avoid: [], again: cm(s.w.time + RETRY) });
  }
  function finish(grid: Grid, st: NavState, job: Job, found: boolean): void {
    const a = s.actor(job.id), ag = st.agents[job.id];
    if (!found) {
      closed(grid, job.from, job.to, job.r, job.fly);
      st.sealed.push({ cell: job.from, r: job.r, fly: job.fly });
      masks.push(mask(grid, live!));
      if (st.sealed.length > SEALED_MAX) { st.sealed.shift(); masks.shift(); }
    }
    if (!a || !ag) return;
    if (!found) { fail(ag); return; }
    const path = straighten(grid, live!.trail(), a.x, a.z, job.r, job.fly, job.avoid), n = path.length;
    ag.path = path;
    ag.made = cm(s.w.time);
    // The last point is the target itself, if reachable.
    const x = n > 2 ? path[n - 4] : a.x, z = n > 2 ? path[n - 3] : a.z;
    if (grid.open(x, z, a.move.x, a.move.z, job.r, job.fly)) { path[n - 2] = a.move.x; path[n - 1] = a.move.z; }
    for (let i = 0; i < n; i++) path[i] = cm(path[i]);
  }
  return it;
}
