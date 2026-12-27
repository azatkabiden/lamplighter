/** Shared by trials of legendary items of any slot, no trials here. Name is .test.ts: only tests may import from neighbor modules. */
import type { Sim } from '../../../core/api.ts';
import type { EventOf, EventType, GameEvent } from '../../../core/events.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { RARITY } from '../../../data/formulas.ts';
import { arena, held, options, run } from '../../enchants/probe.test.ts';
import { makeItem } from '../../loot/index.ts';

export { held, near, run } from '../../enchants/probe.test.ts';
export { options };
export const N = (id: string): Record<string, number> => data.legends[id].numbers;
/** A Power 0 legendary item is this many times stronger than the table. */
export const UNIT = RARITY.legendary;

/** Arena empty, no crit, the hero wears a Power 0 legendary with charms. */
export function hold(id: string, charms: Record<string, number> = {}, s = arena()): Sim {
  const { slot, family } = data.legends[id], item = makeItem(s.w.profile, slot, family, 0, 'legendary', id);
  item.charms = Object.entries(charms).map(([charm, level]) => ({ options: [charm, 'other'], pick: 0, level: level as 0 | 1 | 2 | 3 }));
  s.w.profile.bag.push(item);
  s.command({ type: 'equip', uid: item.uid });
  s.addPerk(s.hero.actor(), 'try.steady');
  s.w.mod.melee.drawn = true;
  run(s, 1);
  return s;
}
/** A boss whose entrance is over: before that it's invulnerable. */
export function boss(s: Sim, x: number): Actor {
  const a = s.boss.start('dummy', x, 0);
  run(s, 200);
  s.place(a, x, 0);
  return Object.assign(a, { hp: 1e6, maxHp: 1e6 });
}
/** Stands, doesn't attack, doesn't die, faces the hero. */
export function doll(s: Sim, x: number, z = 0, o: Partial<Actor> = {}): Actor {
  const a = s.ai.spawn('dummy', x, z, { face: Math.PI, rank: o.rank ?? 'plain' });
  return Object.assign(a, { hp: 1e6, maxHp: 1e6, speed: 0, restUntil: 1e6 }, o);
}
export const only = <K extends EventType>(list: GameEvent[], type: K): EventOf<K>[] => list.filter((e) => e.type === type) as unknown as EventOf<K>[];
export const cues = (list: GameEvent[], id: string): EventOf<'cue'>[] => only(list, 'cue').filter((e) => e.id === `legend.${id}`);
/** Damage to the target from the tag. */
export const from = (list: GameEvent[], a: Actor, tag: string): number[] => only(list, 'hit').filter((e) => e.target === a.id && e.tag === tag).map((e) => e.amount);
/** Holds the attack until n touches happen, then stands after ticks. */
export function strikes(s: Sim, n: number, after = 0, aim = { aimX: 1, aimZ: 0 }): GameEvent[] {
  const seen: GameEvent[] = [];
  for (let k = 0, i = 0; k < n && i < 1200; i++) {
    const now = run(s, 1, { held: held('melee'), ...aim });
    seen.push(...now);
    k += only(now, 'touch').length;
  }
  seen.push(...run(s, after, aim));
  return seen;
}
export const series = (id: string): number => data.melee[data.legends[id].family].hits.length;
