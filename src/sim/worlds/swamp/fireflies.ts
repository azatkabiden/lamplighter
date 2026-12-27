import type { PropBehaviour, Sim } from '../../../core/api.ts';
import { cos, hypot, sin } from '../../../core/math.ts';
import type { GameMap, Prop, Vec } from '../../../core/types.ts';
import { tag } from '../../../data/worlds/format.ts';

/** Swarm notices the lantern within SEE m, flies SPEED m/s, waits for a straggler beyond WAIT m, settles after BORED s of loneliness. */
const SEE = 4.5, SPEED = 3.6, WAIT = 4.5, BORED = 6, REST = 5;
const GLOW = { idle: 4, lead: 6.5 };

const far = (a: Vec, b: Vec): number => hypot(a.x - b.x, a.z - b.z);

/** Computed from the map and unchanging: not put into the world. */
const fords = new WeakMap<GameMap, Record<string, Vec[]>>();
/** Ford: swarm spot and all swamp.ford steps of its piece, each next the nearest to the last. */
export function fordOf(s: Sim, p: Prop): Vec[] {
  let list = fords.get(s.map);
  if (!list) fords.set(s.map, list = {});
  if (list[p.spot]) return list[p.spot];
  const home = s.map.spots.find((q) => q.id === p.spot), way: Vec[] = home ? [{ x: home.x, z: home.z }] : [];
  const left = home ? s.map.spots.filter((q) => q.kind === 'decor' && q.tags.includes('swamp.ford') && tag(q.tags, 'room', 0) === tag(home.tags, 'room', 0)) : [];
  while (left.length) {
    const from = way[way.length - 1], next = left.reduce((a, q) => (far(q, from) < far(a, from) ? q : a));
    way.push({ x: next.x, z: next.z });
    left.splice(left.indexOf(next), 1);
  }
  return (list[p.spot] = way);
}

function fly(p: Prop, to: Vec, speed: number, dt: number): boolean {
  const dx = to.x - p.x, dz = to.z - p.z, d = hypot(dx, dz), v = Math.min(speed, d / dt);
  p.vx = d > 0.01 ? (dx / d) * v : 0; p.vz = d > 0.01 ? (dz / d) * v : 0;
  return d < 0.15;
}
function settle(s: Sim, p: Prop): void {
  p.vx = p.vz = 0;
  p.light = GLOW.idle;
  p.data.rest = s.w.time + REST;
  s.level.setProp(p, 'idle');
}

/**
 * 2-3: the swarm flies ahead of the lantern along the ford from shore to shore and waits for the straggler. data.at: point it flies to, data.dir: which way the count goes.
 * Without a ford on the map the swarm stays ahead of the hero over the nearest solid spot.
 */
export const fireflies: PropBehaviour = {
  step(s, p, dt) {
    const me = s.hero.actor(), d = p.data, ford = fordOf(s, p), alive = me.hp > 0;
    // The swarm doesn't settle on a raft.
    d.raft = 1;
    if (p.state === 'idle') {
      p.light = GLOW.idle;
      if (!alive || s.w.time < (d.rest ?? 0) || far(me, p) > SEE) return;
      if (ford.length > 1) {
        d.dir = far(me, ford[0]) <= far(me, ford[ford.length - 1]) ? 1 : -1;
        d.at = d.dir > 0 ? 0 : ford.length - 1;
      }
      d.seen = s.w.time;
      p.light = GLOW.lead;
      s.level.setProp(p, 'lead');
      s.emit('cue', { id: 'swamp.fireflies', actor: 0, x: p.x, z: p.z, value: p.r });
      return;
    }
    const gap = far(me, p);
    if (alive && gap < WAIT + 3) d.seen = s.w.time;
    if (s.w.time - d.seen > BORED) {
      // Fell behind for good: the swarm returns to the shore nearest the hero and waits there.
      const home = ford.length > 1 ? (far(me, ford[0]) <= far(me, ford[ford.length - 1]) ? ford[0] : ford[ford.length - 1]) : p;
      if (fly(p, home, SPEED * 1.5, dt)) { settle(s, p); d.rest = 0; }
      return;
    }
    if (ford.length < 2) { fly(p, s.nav.nearest(me.x + cos(me.face) * 2.6, me.z + sin(me.face) * 2.6, me.r), SPEED * 1.5, dt); return; }
    if (gap > WAIT) { p.vx = p.vz = 0; return; }
    if (!fly(p, ford[d.at], SPEED, dt)) return;
    if (ford[d.at + d.dir]) d.at += d.dir; else if (gap < 2.5) settle(s, p);
  },
  // A flash wakes the swarm from afar.
  hit(_s, p, hit) { if (hit.blow.kind === 'flash') p.data.rest = 0; },
};
