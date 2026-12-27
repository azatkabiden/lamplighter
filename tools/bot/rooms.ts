import type { Sim } from '../../src/core/api.ts';
import type { GameEvent } from '../../src/core/events.ts';
import type { Id } from '../../src/core/types.ts';
import { ROOM } from '../../src/data/worlds/norms.ts';
import { within } from '../../src/data/worlds/place.ts';
import type { Fault } from './ledger.ts';

/** How many ticks an event may lag, and after how many seconds near the hero a guardian fight must start. */
const LATE = 5, SOON = 3;
/** What opens a stash door and in what state. */
const KEYS: Record<string, string> = { lever: 'open', crack: 'open', deadlamp: 'lit' };

/** Level progress: gates, stash doors, guardian, beacon, waves. */
export function makeRooms() {
  let shut = 0, wait = 0, paid = 0;
  /** Who entered the fight in each chunk: plan spots by waves and how many foes already stood up. */
  const out = new Map<number, number>();
  /** Doors that should already stand open. */
  const opened = new Map<Id, string>();

  function check(s: Sim, events: readonly GameEvent[]): string {
    const { run, walls, mod } = s.w, me = s.hero.actor(), { rooms } = mod.level;
    // Only an ongoing fight with a living hero holds the gates.
    const busy = me.hp > 0 && rooms.some((r) => r.state === 'fight'), gate = walls.find((w) => w.def === 'gate' && !w.dead);
    shut = gate && !busy ? shut + 1 : 0;
    if (shut > LATE) return `the gate at (${gate!.x.toFixed(1)}, ${gate!.z.toFixed(1)}) is closed, but there is no fight`;

    for (const e of events) {
      if (e.type !== 'prop' || !KEYS[e.def] || KEYS[e.def] !== e.state) continue;
      const room = s.prop(e.prop)?.data.room;
      for (const id of rooms[room ?? -1]?.doors ?? []) opened.set(id, e.def);
    }
    // The wave is all out: foes in place or still queued.
    for (const e of events) {
      if (e.type !== 'spawn') continue;
      // One dead the same tick (walked into a blast) is no longer in the world: chunk by place.
      const a = s.actor(e.actor), room = a ? (a.master ? -1 : a.ai.group - 10) : s.map.pieces.findIndex((p) => within(p, e.x, e.z));
      if (room >= 0) out.set(room, (out.get(room) ?? 0) + 1);
    }
    for (const e of events) {
      // Beacon lit: by sim rule a started fight ends with those already out.
      if (e.type !== 'wave' || e.state !== 'clear' || run.done) continue;
      const room = Number(e.room), planned = s.map.spots.filter((p) => p.kind === 'foe' && p.tags.includes(`room=${room}`) && Number(p.tags.find((t) => t.startsWith('wave='))?.slice(5) ?? 1) <= e.wave).length;
      if (planned > (out.get(room) ?? 0)) return `fight ${e.wave} in piece ${room} is over, but of ${planned} foes ${out.get(room) ?? 0} came out`;
    }
    for (const w of walls) if (!w.dead && opened.has(w.id)) return `${opened.get(w.id)} triggered, but door ${w.def} is closed`;

    // Approached the guardian: fight starts.
    const at = s.map.pieces.findIndex((p) => within(p, me.x, me.z, ROOM.gate + 1.5)), spot = at >= 0 && me.hp > 0 && ['asleep', 'ready'].includes(rooms[at]?.state) && s.map.spots.some((p) => p.kind === 'boss' && p.tags.includes(`room=${at}`) && p.tags.some((t) => !t.includes('=')));
    wait = spot ? wait + 1 : 0;
    if (wait > SOON * 60) return `the hero has been ${SOON} s in the arena, but the guardian did not appear`;
    for (const e of events) if (e.type === 'bossStart' && !s.actor(e.actor)) return `fight with ${e.def} announced, but it isn't there`;

    // Guardian or boss fallen: beacon lit.
    if (run.kind === 'campaign' && events.some((e) => e.type === 'kill' && e.reward > 0 && (e.rank === 'guard' || e.rank === 'boss'))) paid = 1;
    if (paid && !run.done && ++paid > LATE) return 'guardian defeated, but the beacon did not light';
    if (run.done || run.over) paid = 0;
    if (events.some((e) => e.type === 'beacon') && !run.done) return 'beacon announced, but the run is not complete';
    return '';
  }

  return {
    /** same: the same level came back from file, the ones out already counted. */
    enter(same: boolean): void { shut = wait = paid = 0; opened.clear(); if (!same) out.clear(); },
    after(s: Sim, events: readonly GameEvent[]): Fault {
      const what = check(s, events);
      return what ? { kind: 'room', what } : null;
    },
  };
}
