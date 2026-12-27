import type { PlatformBehaviour, Sim } from '../../../core/api.ts';
import { cos, hypot, sin, TAU } from '../../../core/math.ts';
import type { Actor, Platform, Vec } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

/** What carries the hero across a whole piece with a fight: raft, gondola, tram. */
export interface FerryPlan {
  /** Map name and mechanic name: the ride sketch lives under the short name. Cues derive from id: .board, .go, .land. */
  map: string; id: string;
  /** Seconds for the first trip and how many times shorter on replay. */
  time: number; repeat: number;
  /** Who climbs: a wave every EVERY s. */
  waves: string[][];
  /** cue SPLASH s before a foe and at its appearance; it's also a timer. */
  omen: string; climb: string;
  /** Whether it can go now. No: stands with or without the hero. */
  ready?(s: Sim, p: Platform): boolean;
}
export interface Ferry { behaviour: PlatformBehaviour; climb(s: Sim, t: { x: number; z: number; data: Record<string, number> }): void; /** Map platforms wait at the first point. */ moor(s: Sim): void; /** Every tick: stepped off a moored one. */ ashore(s: Sim): void }
/** How long before departure, s; speed of empty and replay trip, m/s; foes aboard. */
const BOARD = 0.8, FAST = 4, GROUP = 200;
/** First wave, gap, silence before the end, sign before appearance, s. */
const FIRST = 3, EVERY = 11, QUIET = 8, SPLASH = 0.9;
/** An empty raft goes to shore if the hero stands by water no farther than this. */
const CALL = 12;

/** This level is already passed on this difficulty or it's not the campaign: the voyage is twice shorter. */
export function repeated(s: Sim): boolean {
  const { run, profile } = s.w, def = data.levels[run.level];
  return run.kind !== 'campaign' || !def || profile.beacons[run.difficulty] > def.number;
}
export const lengthOf = (path: readonly Vec[]): number => path.reduce((sum, p, i) => sum + (i ? hypot(p.x - path[i - 1].x, p.z - path[i - 1].z) : 0), 0);
/** Hero on deck. Taken to a campfire: their platform number is still the old one, and the sides would pull them back, so check the spot. */
export function riding(s: Sim, p: Platform): boolean {
  const me = s.hero.actor();
  if (me.platform !== p.id) return false;
  if (hypot(me.x - p.x, me.z - p.z) > hypot(p.hw, p.hd) + 1) { me.platform = 0; return false; }
  return me.hp > 0;
}
const far = (a: Vec, b: Vec): number => hypot(a.x - b.x, a.z - b.z);

/** Spots by the side: pick the ones farthest from the hero. */
function rim(p: Platform, i: number): Vec {
  const a = p.face + ((i + 0.5) / 8) * TAU, k = 0.95 / Math.max(Math.abs(cos(a - p.face)) / (p.hw - 0.3), Math.abs(sin(a - p.face)) / (p.hd - 0.3));
  return { x: p.x + cos(a) * k, z: p.z + sin(a) * k };
}

export function ferry(o: FerryPlan): Ferry {
  const ready = (s: Sim, p: Platform): boolean => o.ready?.(s, p) ?? true;
  /** Sail to the other end. held: with hero and fight, for all due seconds. */
  function sail(s: Sim, p: Platform, held: boolean, closed: boolean): void {
    p.data.to = p.data.to ? 0 : 1;
    p.data.held = held ? 1 : 0;
    const time = o.time * (repeated(s) ? o.repeat : 1);
    p.speed = held ? lengthOf(p.path) / time : FAST;
    Object.assign(p.data, { from: s.w.time, end: s.w.time + time, next: s.w.time + FIRST, wave: 0, aboard: 0 });
    p.at += p.data.to ? 1 : -1;
    p.moving = true;
    p.closed = closed;
    s.emit('cue', { id: `${o.id}.go`, actor: 0, x: p.x, z: p.z, value: held ? time : 0 });
  }
  function wave(s: Sim, p: Platform): void {
    const me = s.hero.actor(), list = o.waves[p.data.wave++ % o.waves.length], sides = [0, 1, 2, 3, 4, 5, 6, 7].sort((a, b) => far(rim(p, b), me) - far(rim(p, a), me) || a - b);
    list.forEach((_, n) => {
      const at = rim(p, sides[n * 2]);
      s.after(SPLASH + n * 0.25, o.climb, { x: at.x - p.x, z: at.z - p.z, data: { raft: p.id, wave: p.data.wave - 1, n } });
      s.emit('cue', { id: o.omen, actor: 0, x: at.x, z: at.z, value: SPLASH });
    });
  }
  /** A foe climbed over the side. The timer spot is measured from the raft middle: the raft has moved on. */
  function climb(s: Sim, t: { x: number; z: number; data: Record<string, number> }): void {
    const p = s.platform(t.data.raft);
    if (!p?.moving || !p.closed) return;
    const a: Actor = s.ai.spawn(o.waves[t.data.wave % o.waves.length][t.data.n], p.x + t.x, p.z + t.z, { group: GROUP });
    a.ai.state = 'chase';
    a.platform = p.id;
    // One reward per wave however many times you sail again.
    if (t.data.wave < (p.data.paid ?? 0)) a.reward = 0; else p.data.paid = t.data.wave + 1;
    s.emit('cue', { id: o.climb, actor: a.id, x: a.x, z: a.z, value: a.r });
  }

  /** Boarded and off we go. Sides closed till the end, foes climb all the way. */
  const behaviour: PlatformBehaviour = {
    step(s, p) {
      const me = s.hero.actor(), d = p.data, aboard = riding(s, p);
      if (p.moving) {
        if (!p.closed) return;
        // Hero taken to a campfire: fight over, the raft arrives empty.
        if (!aboard) { p.closed = false; p.speed = FAST; d.held = 0; return; }
        if (d.held && s.w.time >= d.next && s.w.time < d.end - QUIET) { d.next = s.w.time + EVERY; wave(s, p); }
        return;
      }
      if (!aboard) {
        d.wait = 0;
        const here = p.path[p.at], there = p.path[d.to ? 0 : p.path.length - 1];
        if (me.hp > 0 && far(me, there) < CALL && far(me, there) < far(me, here) && ready(s, p)) sail(s, p, false, false);
        return;
      }
      // Arrived: step ashore first, then you can go back.
      if (d.aboard) return;
      if (!ready(s, p)) { d.wait = 0; return; }
      if (!d.wait) { d.wait = s.w.time + BOARD; s.emit('cue', { id: `${o.id}.board`, actor: 0, x: p.x, z: p.z, value: BOARD }); }
      if (s.w.time >= d.wait) { d.wait = 0; sail(s, p, !d.done, true); }
    },
    arrive(s, p) {
      const next = p.at + (p.data.to ? 1 : -1), me = s.hero.actor();
      if (next >= 0 && next < p.path.length) { p.at = next; p.moving = true; return; }
      if (p.closed && p.data.held) p.data.done = 1;
      p.data.aboard = p.closed && me.platform === p.id ? 1 : 0;
      p.closed = false;
      s.emit('cue', { id: `${o.id}.land`, actor: 0, x: p.x, z: p.z, value: 0 });
    },
  };
  /** Stepped off a moored raft. */
  function ashore(s: Sim): void {
    const me = s.hero.actor();
    for (const p of s.w.platforms) if (p.def === o.id && p.data.aboard && me.platform !== p.id) p.data.aboard = 0;
  }
  function moor(s: Sim): void {
    for (const p of s.w.platforms) if (p.def === o.map && p.path.length > 1) { p.def = o.id; p.moving = p.closed = false; p.at = 0; }
  }
  return { behaviour, climb, moor, ashore };
}
