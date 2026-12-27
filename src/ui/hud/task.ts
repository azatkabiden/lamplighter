import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import type { Platform, Prop, Vec } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { tasks } from '../../data/tasks.ts';
import type { TaskId } from '../../data/tasks.ts';

/** Current level task. need 0: nothing to count. left: how long more to ride or run, s. */
export interface Task {
  id: TaskId; have: number; need: number; left: number; done: boolean;
  /** Nearest undone: mark and map lead here. null: nowhere to lead. */
  at: Vec | null;
  /** Hero at a special spot or obstacle. */
  near: boolean;
}
interface Step { id: TaskId; done: boolean; have?: number; need?: number; left?: number; at?: Vec | null; room: number; /** Can't get to the beacon without it. */ must?: boolean }
type Reader = (s: Sim, me: Vec) => Step | null;

const NEAR = 11;
const roomOf = (p: Prop): number => p.data.room ?? 0;
const far = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.z - b.z);
const all = (s: Sim, def: string): Prop[] => s.w.props.filter((p) => p.def === def && !p.dead);
const closest = <T extends Vec>(list: readonly T[], me: Vec): T | null => list.reduce<T | null>((a, b) => (a && far(a, me) <= far(b, me) ? a : b), null);
/** Map piece under a point. */
function roomAt(s: Sim, at: Vec): number {
  return s.map.pieces.findIndex((p) => { const flat = p.quarter % 2 === 0; return Math.abs(at.x - p.x) <= (flat ? p.w : p.d) / 2 && Math.abs(at.z - p.z) <= (flat ? p.d : p.w) / 2; });
}

/** Help the resident: the object holds them while idle. */
const free = (id: TaskId, def: string): Reader => (s) => { const [p] = all(s, def); return p ? { id, done: p.state !== 'idle', at: p, room: roomAt(s, p) } : null; };
const ride = (id: TaskId, p: Platform, s: Sim): Step => ({ id, done: !!p.data.done, left: p.moving && p.data.held ? Math.max(0, p.data.end - s.w.time) : 0, at: p, room: roomAt(s, p.path[0]) });
const ferry = (id: TaskId, def: string): Reader => (s) => { const p = s.w.platforms.find((q) => q.def === def && !q.dead); return p ? ride(id, p, s) : null; };

/** In path order: the last is done, earlier ones no longer needed. */
const READERS: readonly Reader[] = [
  free('cart', 'forest.lift'),
  (s) => {
    const [web] = all(s, 'forest.cocoon'), who = web && all(s, 'rescue').find((p) => far(p, web) < 2);
    return web ? { id: web.state === 'idle' ? 'cocoon' : 'help', done: web.state !== 'idle' && who?.state !== 'idle', at: web, room: roomAt(s, web) } : null;
  },
  (s, me) => {
    const list = all(s, 'watchfire'), { need } = data.levels['1-3'].numbers, have = list.filter((p) => p.state === 'lit').length;
    return list.length < need ? null : { id: 'fires', have: Math.min(have, need), need, done: have >= need, at: closest(list.filter((p) => p.state === 'idle'), me), room: roomOf(list[0]), must: s.w.walls.some((w) => w.def === 'forest.thorns' && !w.dead) };
  },
  ferry('raft', 'swamp.raft'), free('boat', 'swamp.rescue'),
  (s, me) => {
    const list = all(s, 'swamp.bell'), left = list.filter((p) => !p.data.low);
    return list.length ? { id: 'bells', have: list.length - left.length, need: list.length, done: !left.length, at: closest(left, me), room: roomOf(list[0]) } : null;
  },
  // Swarm settled itself after reaching shore: then it has rest.
  (s) => { const [p] = all(s, 'swamp.fireflies'); return p ? { id: 'swarm', done: p.state === 'idle' && p.data.rest > 0, at: p, room: roomOf(p) } : null; },
  (s) => {
    const p = s.w.platforms.find((q) => q.def === 'mines.cage' && !q.dead), need = p ? Math.min(data.levels['3-1'].numbers.stops, p.path.length - 1) : 0;
    return p ? { ...ride('cage', p, s), left: 0, need, have: p.data.done ? need : Math.max(0, (p.data.fought ?? 0) - (p.data.stop ? 1 : 0)), must: true } : null;
  },
  free('lift', 'mines.rescue'),
  (s, me) => {
    const [room, m] = Object.entries(s.w.mod.mines?.songs ?? {})[0] ?? [];
    return m ? { id: 'song', have: m.at, need: m.melody.length, done: m.at >= m.melody.length, at: closest(s.w.props.filter((p) => p.def.startsWith('mines.singer.') && roomOf(p) === Number(room)), me), room: Number(room) } : null;
  },
  (s) => {
    const [cave] = all(s, 'mines.cavein'), here = (def: string): Prop[] => all(s, def).filter((p) => roomOf(p) === roomOf(cave)), fork = cave && here('mines.fork')[0], lever = cave && here('mines.switch')[0];
    if (!fork || !lever) return null;
    const on = lever.state === 'on';
    return { id: on || cave.state !== 'idle' ? 'wagon' : 'points', done: cave.state !== 'idle', at: on ? closest(here('mines.signal'), fork) : lever, room: roomOf(cave) };
  },
  ferry('gondola', 'pass.gondola'), free('cabin', 'pass.rescue'),
  (s, me) => {
    const p = all(s, 'pass.avalanche').find((q) => !q.data.lead);
    return p ? { id: 'slope', done: !!p.data.done, left: p.data.done || !p.data.end ? 0 : Math.max(0, p.data.end - s.w.time), at: closest(s.map.spots.filter((q) => q.tags.includes('pass.refuge')), me), room: roomOf(p) } : null;
  },
  (s, me) => {
    const [door] = all(s, 'pass.ice-door'), list = door ? all(s, 'pass.mirror').filter((p) => roomOf(p) === roomOf(door)) : [], [scope] = door ? all(s, 'pass.telescope').filter((p) => roomOf(p) === roomOf(door)) : [];
    if (!door || !list.length) return null;
    // By the beam: a mirror is done if it shines into the next new one or the door. Turn the one where the beam went astray.
    const lit = list.filter((p) => p.state === 'lit'), past: Prop[] = [];
    let now = scope && closest(lit, scope);
    while (now) { past.push(now); const to = s.prop(now.data.to); if (to === door) return { id: 'mirrors', have: door.state === 'open' ? list.length : past.length, need: list.length, done: door.state === 'open', at: door, room: roomOf(door) }; if (!to || past.includes(to)) break; now = to; }
    return { id: 'mirrors', have: door.state === 'open' ? list.length : Math.max(0, past.length - 1), need: list.length, done: door.state === 'open', at: now ?? closest(list, me), room: roomOf(door) };
  },
  (s, me) => {
    const p = s.w.platforms.find((q) => q.def === 'city.tram' && !q.dead);
    if (!p) return null;
    const dark = closest(all(s, 'city.tram-light').filter((q) => q.state === 'idle'), me), step = ride('tram', p, s);
    return dark && !p.data.lit ? { ...step, id: 'light', at: dark } : step;
  },
  (s) => { const [p] = all(s, 'city.hand'); return p ? { id: 'clock', done: false, at: null, room: roomOf(p) } : null; },
  (s) => {
    const list = s.w.props.filter((p) => p.def.startsWith('city.portal.') && !p.dead), have = list.filter((p) => p.state === 'done').length;
    return list.length ? { id: 'tower', have, need: list.length, done: have === list.length, at: list.find((p) => p.state === 'lit') ?? null, room: roomOf(list[0]) } : null;
  },
];

/** What to do on the level now. null: it has no task of its own. Walked past an optional one: don't call again. */
export function taskOf(s: Sim): Task | null {
  if (s.w.run.kind === 'camp' || !s.w.mod.level || !s.w.props.length) return null;
  const me = s.hero.actor(), steps = READERS.flatMap((r) => r(s, me) ?? []);
  if (!steps.length) return null;
  const last = steps.map((t) => t.done).lastIndexOf(true), open = steps.slice(last + 1), step = open.length ? open.reduce((a, b) => (a.at && b.at && far(b.at, me) < far(a.at, me) ? b : a)) : steps[last];
  const passed = !step.must && s.w.mod.level.seen.some((room) => room > step.room), { id, done, have = 0, need = 0, left = 0 } = step;
  const thorns = step.must && s.w.walls.some((w) => w.def === 'forest.thorns' && !w.dead && far(me, { x: (w.x + w.x2) / 2, z: (w.z + w.z2) / 2 }) < NEAR);
  return { id, done, have, need, left, at: done || passed ? null : step.at ?? null, near: !done && (thorns || roomAt(s, me) === step.room) };
}

const score = (it: Task): string => (it.left > 0 ? t`${tasks[it.id].score}: ${Math.ceil(it.left)}\u00a0s left` : it.need ? t`${tasks[it.id].score}: ${it.have} of ${it.need}` : '');
/** Task line: count and words. */
export const wordsOf = (t: Task): [score: string, say: string] => [score(t), t.done ? tasks[t.id].done : (t.left > 0 && tasks[t.id].way) || tasks[t.id].say];
