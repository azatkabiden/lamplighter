/** Общее для проб героя, самих проб здесь нет. Имя .test.ts: только тестам можно брать из соседних модулей. */
import type { Content, Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import type { GameEvent } from '../../core/events.ts';
import { blow, buttons } from '../../core/make.ts';
import type { Button, Item, Rarity, Slot } from '../../core/types.ts';
import { emptyInput, quiet } from '../examples/fight.ts';

/** Подопечные проб: удар внутри шага, рычаг с удержанием, босс. */
export const probe: Content = {
  timers: {
    'try.hit'(s, t) {
      const { base, heavy, area, status } = t.data;
      s.combat.hit(s.hero.actor(), blow({ tag: 'try', kind: status ? 'status' : 'melee', scale: 'raw', base, heavy: !!heavy, area: !!area }), { source: t.owner, team: 'foe', x: t.x, z: t.z });
    },
    'try.kill'(s, t) { s.combat.kill(s.actor(t.target)!, s.w.hero.id, 'try'); },
  },
  props: { 'test-lever': { hold: 0.5, use(_s, p) { p.uses++; } }, button: { use(_s, p) { p.uses++; } } },
  bosses: { 'try.boss': { phases: [0.5], think() {} } },
};
export const options = { extra: [probe] };
export const arena = (): Sim => quiet(options);

/** Удар по герою в конце следующего шага. */
export const strike = (s: Sim, base: number, more: Record<string, number> = {}, owner = 0): void =>
  void s.after(0, 'try.hit', { owner, x: s.hero.actor().x + 1, z: s.hero.actor().z, data: { base, ...more } });

export const held = (...on: Button[]): Record<Button, boolean> => ({ ...buttons(false), ...Object.fromEntries(on.map((b) => [b, true])) });
/** Шаги: нажатия и команды только в первом. Возвращает события. */
export function run(s: Sim, steps: number, i: Partial<Input> = {}): GameEvent[] {
  const seen: GameEvent[] = [];
  for (let n = 0; n < steps; n++) {
    s.step({ ...emptyInput(), ...i, pressed: n ? [] : (i.pressed ?? []), commands: n ? [] : (i.commands ?? []) });
    seen.push(...s.events);
  }
  return seen;
}
export function item(s: Sim, slot: Slot, family: string, power = 1, rarity: Rarity = 'common'): Item {
  const p = s.w.profile;
  const it: Item = { uid: `i${p.nextUid++}`, slot, family, legend: '', rarity, power, charms: [], upgrades: 0, invested: 0, locked: false, fresh: false, temporary: false };
  p.bag.push(it);
  return it;
}
export function wear(s: Sim, slot: Slot, family: string, power = 1, rarity: Rarity = 'common'): Item {
  const it = item(s, slot, family, power, rarity);
  s.command({ type: 'equip', uid: it.uid });
  return it;
}
