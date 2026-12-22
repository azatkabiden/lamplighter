/** Общее для проб дальнего боя, самих проб здесь нет. Имя .test.ts: только тестам можно брать из соседних модулей. */
import type { Content, ShotSpec, Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import type { EventOf, EventType, GameEvent } from '../../core/events.ts';
import { blow, buttons } from '../../core/make.ts';
import type { Actor, Blow, Button, Item, Shot } from '../../core/types.ts';
import { growth } from '../../data/formulas.ts';
import { emptyInput, quiet } from '../examples/fight.ts';
import { makeItem } from '../loot/index.ts';
import type { SimOptions } from '../sim.ts';

/** Рост вещи Силы 1: все доли ниже считаются от чисел таблицы. */
export const UNIT = growth(1);
/** Без случайного крита. */
const calm: Content = { perks: { 'try.calm': { mods(_s, _me, _p, m) { m.critChance -= 1; } } } };

export const options = (o: SimOptions = {}): SimOptions => ({ ...o, extra: [calm, ...(o.extra ?? [])] });
/** Пустая арена без стен, в руках family. */
export function range(family: string, o: SimOptions = {}, legend = ''): Sim {
  const s = quiet(options(o));
  s.map.walls.length = 0;
  s.addPerk(s.hero.actor(), 'try.calm');
  wear(s, family, 1, legend);
  return s;
}
export function wear(s: Sim, family: string, power = 1, legend = ''): Item {
  const it = makeItem(s.w.profile, 'ranged', family, power, 'common', legend);
  s.w.profile.bag.push(it);
  s.command({ type: 'equip', uid: it.uid });
  return it;
}
export function dummy(s: Sim, x: number, z = 0, o: Partial<Actor> = {}): Actor {
  return Object.assign(s.ai.spawn('dummy', x, z), { hp: 1e5, maxHp: 1e5 }, o);
}
export const held = (...on: Button[]): Record<Button, boolean> => ({ ...buttons(false), ...Object.fromEntries(on.map((b) => [b, true])) });
/** Шаги: нажатия только в первом. Возвращает события. */
export function run(s: Sim, steps: number, i: Partial<Input> = {}, each?: () => void): GameEvent[] {
  const seen: GameEvent[] = [];
  for (let n = 0; n < steps; n++) {
    s.step({ ...emptyInput(), ...i, pressed: n ? [] : (i.pressed ?? []) });
    seen.push(...s.events);
    each?.();
  }
  return seen;
}
export const tap = (s: Sim, i: Partial<Input> = {}): GameEvent[] => run(s, 1, { pressed: ['ranged'], ...i });
export const of = <K extends EventType>(list: GameEvent[], type: K): EventOf<K>[] => list.filter((e) => e.type === type) as unknown as EventOf<K>[];
/** Урон по цели в числах таблицы, с точностью до миллионной. */
export const hurt = (list: GameEvent[], a: Actor): number[] => of(list, 'hit').filter((e) => e.target === a.id).map((e) => Math.round((e.amount / UNIT) * 1e6) / 1e6);
export const sum = (list: number[]): number => Math.round(list.reduce((n, v) => n + v, 0) * 1e6) / 1e6;

export const dry = (o: Partial<Blow> = {}): Blow => blow({ tag: 'try', kind: 'ranged', scale: 'raw', base: 10, hitsAir: true, critBonus: -1, ...o });
/** Снаряд врага или ловушки. */
export const shot = (s: Sim, o: Partial<ShotSpec> = {}): Shot => s.ranged.fire({ def: 'try', owner: 0, team: 'hero', x: 0, z: 0, face: 0, speed: 20, blow: dry(), ...o });
