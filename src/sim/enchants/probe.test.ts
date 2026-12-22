/** Общее для проб чар, самих проб здесь нет. Имя .test.ts: только тестам можно брать из соседних модулей. */
import type { HitFrom, Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import type { GameEvent } from '../../core/events.ts';
import { blow, buttons } from '../../core/make.ts';
import type { Actor, Blow, Button, Item, Rarity, RunSpec, Slot } from '../../core/types.ts';
import { emptyInput, quiet } from '../examples/fight.ts';
import type { SimOptions } from '../sim.ts';

export const options: SimOptions = { extra: [{
  bosses: { dummy: { phases: [], think() {} } },
  // Без случайного крита.
  perks: { 'try.steady': { mods(_s, _me, _p, m) { m.critChance -= 1; } } },
}] };
/** Пустая арена: стен нет, случайного уровня нет. */
export function arena(spec: Partial<RunSpec> = {}, o: SimOptions = {}): Sim {
  const s = quiet({ ...o, extra: [...options.extra!, ...(o.extra ?? [])] }, spec);
  s.map.walls.length = 0;
  return s;
}
export const near = (a: number, b: number, eps = 1e-6): boolean => Math.abs(a - b) <= eps * Math.max(1, Math.abs(b));

type Charms = Record<string, number>;
export function item(s: Sim, slot: Slot, family: string, charms: Charms = {}, rarity: Rarity = 'common', power = 1): Item {
  const p = s.w.profile;
  const it: Item = {
    uid: `t${p.nextUid++}`, slot, family, legend: '', rarity, power, upgrades: 0, invested: 0, locked: false, fresh: false, temporary: false,
    charms: Object.entries(charms).map(([id, level]) => ({ options: [id, 'другая'], pick: 0, level: level as 0 | 1 | 2 | 3 })),
  };
  p.bag.push(it);
  return it;
}
/** Надеть и дать прибавкам собраться. */
export function wear(s: Sim, slot: Slot, family: string, charms: Charms = {}, rarity: Rarity = 'common'): Item {
  const it = item(s, slot, family, charms, rarity);
  s.command({ type: 'equip', uid: it.uid });
  run(s, 1);
  return it;
}
export function foe(s: Sim, x: number, z = 0, o: Partial<Actor> = {}): Actor {
  return Object.assign(s.ai.spawn('dummy', x, z), { hp: 1e6, maxHp: 1e6 }, o);
}
export const mine = (s: Sim, o: Partial<HitFrom> = {}): HitFrom => ({ source: s.w.hero.id, team: 'hero', x: s.hero.actor().x, z: s.hero.actor().z, ...o });
/** Удар героя без случайного крита, растёт от оружия Силы 1. */
export const swing = (o: Partial<Blow> = {}): Blow => blow({ tag: 'try', kind: 'melee', scale: 'melee', base: 100, critBonus: -1, ...o });
export const arrow = (o: Partial<Blow> = {}): Blow => swing({ kind: 'ranged', scale: 'ranged', ...o });

export const held = (...on: Button[]): Record<Button, boolean> => ({ ...buttons(false), ...Object.fromEntries(on.map((b) => [b, true])) });
export function run(s: Sim, steps: number, i: Partial<Input> = {}): GameEvent[] {
  const seen: GameEvent[] = [];
  for (let n = 0; n < steps; n++) {
    s.step({ ...emptyInput(), ...i, pressed: n ? [] : (i.pressed ?? []), commands: n ? [] : (i.commands ?? []) });
    seen.push(...s.events);
  }
  return seen;
}
export const dealt = (list: GameEvent[], target: number, tag?: string): number =>
  list.reduce((sum, e) => sum + (e.type === 'hit' && e.target === target && (!tag || e.tag === tag) ? e.amount : 0), 0);
