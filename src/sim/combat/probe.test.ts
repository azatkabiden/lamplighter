import type { HitFrom, Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import { blow } from '../../core/make.ts';
import type { Actor, Blow } from '../../core/types.ts';
import { emptyInput, quiet } from '../examples/fight.ts';
import type { SimOptions } from '../sim.ts';

/** Shared by combat tests: an empty arena without walls and targets with a thousand health. */
export function arena(o: SimOptions = {}): Sim {
  // Boss target: the boss module needs its behavior.
  const s = quiet({ ...o, extra: [...(o.extra ?? []), { bosses: { dummy: { phases: [], think() {} } } }] });
  s.map.walls.length = 0;
  return s;
}
export const mine = (s: Sim, o: Partial<HitFrom> = {}): HitFrom => ({ source: s.w.hero.id, team: 'hero', x: 0, z: 0, ...o });
export const theirs = (o: Partial<HitFrom> = {}): HitFrom => ({ source: 0, team: 'foe', x: 3, z: 0, ...o });
export function dummy(s: Sim, x = 3, z = 0, o: Partial<Actor> = {}): Actor {
  return Object.assign(s.ai.spawn('dummy', x, z), { hp: 1000, maxHp: 1000 }, o);
}
/** No random crit. */
export const plain = (o: Partial<Blow> = {}): Blow => blow({ tag: 'try', scale: 'raw', base: 100, critBonus: -1, ...o });
export function run(s: Sim, seconds: number, each?: () => void): GameEvent[] {
  const seen: GameEvent[] = [];
  for (let n = Math.round(seconds * 60); n > 0; n--) { s.step(emptyInput()); seen.push(...s.events); each?.(); }
  return seen;
}
export const near = (a: number, b: number, e = 1e-9): boolean => Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
