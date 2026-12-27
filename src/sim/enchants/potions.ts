import type { Content, Sim } from '../../core/api.ts';
import type { EventMap } from '../../core/events.ts';
import type { PerkBehaviour, PotionCtx } from '../../core/hooks.ts';
import type { Actor } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { stateOf } from './state.ts';

/** No more than SIPS sips, but no more often than once per 0.1 s. */
const SIPS = 16, EVERY = 0.1;

export function drink(s: Sim): boolean {
  const me = s.hero.actor(), id = s.w.profile.potion, def = data.potions[id];
  if (!s.ready('potion') || me.hp <= 0 || (me.hp >= me.maxHp && !(me.mods.potionFull > 0))) { s.emit('denied', { what: 'potion' }); return false; }
  const ctx: PotionCtx = { id, heal: def.heal, time: def.time, cooldown: def.numbers.cooldown - me.mods.potionFlat };
  s.fire(me, 'potion', ctx);
  s.cooldown('potion', ctx.cooldown);
  s.emit('potion', { id });
  const every = Math.max(EVERY, ctx.time / SIPS), left = Math.max(1, Math.floor(ctx.time / every + 0.5));
  stateOf(s).drink = { id, share: ctx.heal / left, left, every, next: s.w.time + every };
  s.reg.potions[id].drink(s, me);
  return true;
}

export function sip(s: Sim): void {
  const st = stateOf(s), d = st.drink, me = s.hero.actor();
  if (!d) return;
  if (me.hp <= 0) { st.drink = null; return; }
  if (s.w.time < d.next - 1e-6) return;
  d.next += d.every;
  s.combat.heal(me, me.maxHp * d.share, 'potion');
  if (--d.left <= 0) st.drink = null;
}

/** A hit interrupts Long Tea. Fire, poison and puddles don't count. */
export function spill(s: Sim, e: EventMap['hit']): void {
  const st = stateOf(s);
  if (e.target !== s.w.hero.id || !st.drink || !data.potions[st.drink.id].numbers.breaks || e.kind === 'status' || e.kind === 'zone' || e.amount + e.absorbed <= 0) return;
  st.drink = null;
  const me = s.hero.actor();
  s.emit('cue', { id: 'potion.broken', actor: me.id, x: me.x, z: me.z, value: 0 });
}

/** Timed trait. Drink again: duration resets, not doubles. */
function buff(s: Sim, me: Actor, id: string, time: number): void {
  s.dropPerk(me, id);
  s.addPerk(me, id);
  me.perks.find((p) => p.id === id)!.data.until = s.w.time + time;
}
const passing = (b: PerkBehaviour): PerkBehaviour => ({ ...b, step(s, me, p) { if (p.data.until <= s.w.time) s.dropPerk(me, p.id); } });
const mint = data.potions['mint-ice'].numbers, boiler = data.potions.boiler.numbers;

export const potions: Content = {
  potions: {
    resin: { drink() {} },
    'mint-ice': { drink(s, me) { s.combat.cleanse(me); buff(s, me, 'potion.mint-ice', mint.immune); } },
    boiler: { drink(s, me) { buff(s, me, 'potion.boiler', boiler.speedTime); } },
    'long-tea': { drink() {} },
  },
  perks: {
    'potion.mint-ice': passing({ statusOn(_s, _me, _p, spec) { spec.chance = 0; } }),
    'potion.boiler': passing({ mods(_s, _me, _p, m) { m.move += boiler.move; } }),
  },
};
