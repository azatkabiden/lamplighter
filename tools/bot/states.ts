import type { Sim } from '../../src/core/api.ts';
import type { EventMap, GameEvent } from '../../src/core/events.ts';
import type { Id, StatusId } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';

/** Statuses: how long they last, how hard they burn, how often they tick. Durations and shares from data. */
const T = data.statuses, TICK = 0.5, EPS = 1e-6, STEP = 1 / 60;
/** Longer than table: Heat, Tide, Glow Jar, deafened Antlerback and gas at the Toad's maw. */
const LONGER: Partial<Record<StatusId, number>> = { fire: data.lenses.heat.numbers.time, slow: data.lenses.tide.numbers.time, light: data.artifacts['glow-jar'].numbers.time, stun: 4, 'chill-immune': T.frozen.time + T['chill-immune'].time };
/** These hold no less than the duration: no other source with a shorter one. */
const SURE = new Set<StatusId>(['fire', 'poison', 'cold', 'frozen', 'smolder']);
/** Share of hit damage fire and poison deal per second, the largest of all sources. */
const RATE: Partial<Record<StatusId, number>> = {
  fire: Math.max(data.charms.coal.levels.fire[0], data.charms.fuel.levels.fire[0], T.fire.power) / T.fire.time,
  poison: T.poison.power, smolder: T.smolder.power / T.smolder.time,
};
/** A status is removed early: medicine, return, phase change and fight end. */
const CLEANSE = new Set(['potion', 'revive', 'phase', 'bossEnd', 'bossStart', 'travel']);

interface Mark { until: number; power: number; stacks: number; since: number; burnt: number; last: number }

/** How many times more than the visible number the hit itself weighed: the censer hits only part at once, but ignites and smolders from the whole. */
const whole = (e: EventMap['hit']): number => (e.amount + e.absorbed) / (e.tag === 'censer' ? data.melee.censer.numbers.now : 1);
/** Largest status strength after this tick's hits. */
function renewed(id: StatusId, m: Mark, target: Id, armor: number, events: readonly GameEvent[]): number {
  let power = m.power, stacks = m.stacks;
  for (const e of events) {
    if (e.type === 'hit' && e.target === target && e.kind !== 'status') power = Math.max(power, (whole(e) / armor) * (RATE[id] ?? 0));
    if (e.type === 'status' && e.target === target && e.status === id && e.on) stacks = Math.max(stacks, e.stacks);
  }
  return power * stacks;
}

export function statusRules() {
  const marks = new Map<string, Mark>(), keyOf = (id: Id, st: StatusId): string => `${id} ${st}`;

  return {
    look(s: Sim): void {
      const now = s.w.time, seen = new Set<string>();
      for (const a of s.w.actors) for (const st of a.statuses) {
        const key = keyOf(a.id, st.id), was = marks.get(key), again = seen.has(key);
        seen.add(key);
        // There can be several smolders and slows: strength adds, duration by the longest.
        marks.set(key, { until: Math.max(st.until, again ? was!.until : 0), power: st.power + (again ? was!.power : 0), stacks: st.stacks, since: was?.since ?? now, burnt: was?.burnt ?? now, last: was?.last ?? -9 });
      }
      for (const key of marks.keys()) if (!seen.has(key)) marks.delete(key);
    },
    /** Fire, poison or smolder tick: no more than status strength per half second plus remainder, and no more than two per second. */
    tick(s: Sim, e: EventMap['hit'], clean: number, lit: number, armor: number, events: readonly GameEvent[]): string {
      const now = s.w.time;
      const id = e.tag.slice('status.'.length) as StatusId, m = marks.get(keyOf(e.target, id));
      if (!m) return clean > EPS ? `${e.tag} on ${e.targetDef} without a status` : '';
      // Charge could be added this same tick, before the tick damage.
      const st = s.actor(e.target)?.statuses.find((o) => o.id === id);
      // The tick finished the target, and the new status can't be read: only this tick's hit could raise strength.
      const fresh = st ? st.power * st.stacks : s.actor(e.target) ? 0 : renewed(id, m, e.target, armor, events);
      const most = Math.max(m.power * m.stacks, fresh) * (TICK + 0.2) * lit;
      if (clean > most * 1.01 + EPS && id !== 'smolder') return `${e.tag} on ${e.targetDef} ${clean.toFixed(2)} per tick, by status strength no more than ${most.toFixed(2)}`;
      if (id !== 'smolder' && now - m.last < TICK - 2 * STEP && m.until > now + 2 * STEP) return `${e.tag} on ${e.targetDef} ticked after ${(now - m.last).toFixed(2)} s`;
      m.last = m.burnt = now;
      return '';
    },
    check(s: Sim, events: readonly GameEvent[]): string {
      const now = s.w.time, hero = s.w.hero.id, clean = events.some((e) => CLEANSE.has(e.type)), hurt = new Map<Id, number>();
      for (const e of events) if (e.type === 'hit' && e.kind !== 'status') hurt.set(e.target, Math.max(hurt.get(e.target) ?? 0, whole(e)));
      for (const a of s.w.actors) {
        if (a.dead) continue;
        for (const st of a.statuses) {
          const row = T[st.id], left = st.until - now, was = marks.get(keyOf(a.id, st.id)), short = 1 - Math.min(0.9, a.mods.statusTime);
          const most = Math.max(row.time, LONGER[st.id] ?? 0);
          if (left > most + 2 * STEP) return `${st.id} on ${a.def} for another ${left.toFixed(1)} s, by the data ${most}`;
          if (!was && SURE.has(st.id) && left < (a.id === hero ? row.heroTime || row.time : row.time) * short - 2 * STEP) return `${st.id} on ${a.def} ${left.toFixed(1)} s in total, by the data ${row.time}`;
          if (st.stacks > row.max) return `${st.id} on ${a.def}: stacks ${st.stacks}, limit ${row.max}`;
          // Strength grows only from this tick's hit. One not finished and covered by a threshold lost less than the hit weighed, and the threshold itself may be gone this tick with a phase change.
          const rate = RATE[st.id], hit = hurt.get(a.id);
          // "Wasp Sting" poisons by itself on roll: poison strength isn't from this tick's hit.
          const stung = st.id === 'poison' && events.some((e) => e.type === 'cue' && e.id === 'legend.wasp' && e.actor === a.id);
          if (rate && hit && !stung && !events.some((e) => e.type === 'phase') && (!was || st.power > was.power * (1 + EPS)) && a.hp > a.hpFloor + EPS && events.filter((e) => e.type === 'hit' && e.target === a.id).length === 1) {
            const cap = (hit * rate) / Math.max(0.1, 1 - Math.max(-1, a.mods.taken));
            if (st.power > cap * 1.01) return `${st.id} on ${a.def} burns ${st.power.toFixed(2)} per second from a hit of ${hit.toFixed(1)}, by the data no more than ${cap.toFixed(2)}`;
          }
          // Burns but doesn't damage. Underground, in invulnerability and at a health threshold no damage.
          if ((st.id === 'fire' || st.id === 'poison') && was) {
            if (a.wardUntil > now || a.layer === 'under' || a.tempo < 0 || a.hp <= a.hpFloor + EPS || st.power < 0.05) was.burnt = now;
            if (now - was.burnt > 3 * TICK) return `${st.id} on ${a.def} already ${(now - was.since).toFixed(1)} s, but no damage`;
          }
        }
        for (const id of ['fire', 'poison', 'light'] as const) {
          const was = marks.get(keyOf(a.id, id));
          if (was && was.until > now + 2 * STEP && !clean && !a.statuses.some((st) => st.id === id)) return `${id} on ${a.def} wore off ${(was.until - now).toFixed(1)} s early`;
        }
      }
      // Removed and re-applied the same tick ticks on a new count.
      for (const e of events) if (e.type === 'status' && !e.on) marks.delete(keyOf(e.target, e.status));
      return '';
    },
  };
}
