import type { PlatformBehaviour, Sim } from '../../../core/api.ts';
import { cos, hypot, sin, TAU } from '../../../core/math.ts';
import type { Platform, Vec } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { repeated, riding } from '../common/ferry.ts';

export const CAGE = 'mines.cage';
const N = data.levels['3-1'].numbers;
const far = (a: Vec, b: Vec): number => hypot(a.x - b.x, a.z - b.z);
/** Stand in the cage before departure, s; speed with fight and empty, m/s; knock before foes appear, s; first stop group. */
const BOARD = 0.8, SLOW = 1.6, FAST = 5, KNOCK = 1, GROUP = 210;
const CREW = [['shard', 'shard', 'shard', 'flitter'], ['stonemason', 'shard', 'shard', 'flitter'], ['stonemason', 'flitter', 'flitter', 'shard', 'shard']];
/** An empty cage goes to the hero if they stand by the shaft no farther than this. */
const CALL = 10;

/** The cage waits at the first point. raft: that's what trial pieces call it. */
export function hang(s: Sim): void {
  for (const p of s.w.platforms) if ((p.def === 'cage' || p.def === 'raft') && p.path.length > 1) { p.def = CAGE; p.moving = p.closed = false; p.at = 0; }
}
/** How many fights on the way: at each point after the first, but at most stops. */
const stopsOf = (p: Platform): number => Math.min(N.stops, p.path.length - 1);
/** One who ran farther than AWAY from the cage isn't held by it. */
const AWAY = 16;
const fighting = (s: Sim, p: Platform): boolean => p.data.stop > 0 && (s.w.time < p.data.ready || s.w.actors.some((a) => a.ai.group === GROUP + p.data.stop && a.team === 'foe' && !a.dead && far(a, p) < AWAY));

function go(s: Sim, p: Platform, way: 1 | -1, closed: boolean): void {
  p.data.way = way;
  p.data.stop = 0;
  p.at += way;
  p.moving = true;
  p.closed = closed;
  p.speed = closed && !p.data.done ? SLOW / (repeated(s) ? N.repeat : 1) : FAST;
  s.emit('cue', { id: 'mines.cage.go', actor: 0, x: p.x, z: p.z, value: way });
}
/** Stop stop: knocking on walls, then they come from all sides. Half as many on level replay. */
function knock(s: Sim, p: Platform, stop: number): void {
  const list = CREW[(stop - 1) % CREW.length], n = -Math.floor(-list.length * (repeated(s) ? N.repeat : 1)), me = s.hero.actor();
  p.data.fought = stop;
  p.data.ready = s.w.time + KNOCK + 0.1;
  for (let i = 0; i < n; i++) {
    const a = p.face + ((i + 0.5) / n) * TAU, d = Math.max(p.hw, p.hd) + 2, foe = data.foes[list[i]];
    let at = s.nav.nearest(p.x + cos(a) * d, p.z + sin(a) * d, foe.r);
    // No platform on this side: they come from where there is one, but not onto the hero's head.
    for (let k = 1; k < 8 && (far(at, me) < 1.6 || s.nav.distance(me, at) > 12); k++) at = s.nav.nearest(p.x + cos(a + (k / 8) * TAU) * d, p.z + sin(a + (k / 8) * TAU) * d, foe.r);
    s.after(KNOCK, 'mines.crew', { x: at.x, z: at.z, data: { stop, n: i } });
    s.emit('cue', { id: 'mines.knock', actor: 0, x: at.x, z: at.z, value: KNOCK });
  }
}
export function crew(s: Sim, t: { x: number; z: number; data: Record<string, number> }): void {
  const a = s.ai.spawn(CREW[(t.data.stop - 1) % CREW.length][t.data.n], t.x, t.z, { group: GROUP + t.data.stop });
  a.ai.state = 'chase';
  s.emit('cue', { id: 'mines.crew', actor: a.id, x: a.x, z: a.z, value: a.r });
}

/** 3-1 cage: boarded, went, a fight at each stop, goes on by itself when all are beaten and the hero is inside. */
export const cage: PlatformBehaviour = {
  step(s, p) {
    const me = s.hero.actor(), d = p.data, aboard = riding(s, p), last = p.path.length - 1;
    if (p.moving) { if (p.closed && !aboard) { p.closed = false; p.speed = FAST; } return; }
    if (fighting(s, p)) {
      // Hero taken to a campfire: the cage doesn't wait, the fight resumes when they return.
      if (far(me, p) < AWAY) return;
      d.stop = 0;
    }
    if (d.stop) {
      if (d.stop >= stopsOf(p)) d.done = 1;
      s.emit('cue', { id: 'mines.cage.clear', actor: 0, x: p.x, z: p.z, value: d.stop });
      d.stop = 0;
      if (d.done && p.at === last) d.aboard = aboard ? 1 : 0;
    }
    if (!aboard) {
      d.wait = d.aboard = 0;
      // Comes back for the hero wherever it stuck. To the far end only after fights: stops are counted from the first point.
      const end = !d.done || far(me, p.path[0]) < far(me, p.path[last]) ? 0 : last;
      if (me.hp > 0 && p.at !== end && far(me, p.path[end]) < CALL && far(me, p.path[end]) < far(me, p.path[p.at])) go(s, p, end ? 1 : -1, false);
      return;
    }
    // One won mid-fight doesn't carry away: you could only retreat onto it.
    if (d.done && s.hero.inCombat()) { d.wait = 0; return; }
    if (d.aboard) return;
    d.wait ||= s.w.time + BOARD;
    if (s.w.time < d.wait) return;
    d.wait = 0;
    // Didn't reach the end: always forward, else to the other end.
    go(s, p, p.at === last ? -1 : p.at === 0 || !d.done ? 1 : d.way > 0 ? 1 : -1, true);
  },
  arrive(s, p) {
    const d = p.data, last = p.path.length - 1, aboard = riding(s, p);
    s.emit('cue', { id: 'mines.cage.stop', actor: 0, x: p.x, z: p.z, value: p.at });
    if (aboard && p.closed && !d.done && p.at > 0 && p.at <= stopsOf(p)) {
      p.closed = false;
      d.stop = p.at;
      if ((d.fought ?? 0) < p.at) knock(s, p, p.at);
      return;
    }
    const next = p.at + d.way;
    if (next >= 0 && next <= last && (aboard || far(s.hero.actor(), p) > 3)) { p.at = next; p.moving = true; return; }
    d.aboard = p.closed && aboard ? 1 : 0;
    p.closed = false;
  },
};
