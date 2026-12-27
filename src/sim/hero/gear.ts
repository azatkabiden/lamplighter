import type { Sim } from '../../core/api.ts';
import type { CommandMap } from '../../core/commands.ts';
import { emptyMods } from '../../core/make.ts';
import { round } from '../../core/math.ts';
import type { Actor, Mods, Slot } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { FLASH, HERO } from '../../data/rules.ts';
import { growth, RARITY } from '../../data/formulas.ts';

export const SLOTS: readonly Slot[] = ['melee', 'ranged', 'armor'];

export const flashMax = (m: Mods): number => FLASH.cost * (1 + m.flashFlat);

/** Health from armor and bonuses, the fraction is kept. */
export function health(s: Sim, me: Actor, m: Mods): void {
  const item = s.hero.weapon('armor');
  const max = HERO.health * (item ? data.armor[item.family].health * growth(item.power) * RARITY[item.rarity] : 1) * (1 + m.health);
  if (max !== me.maxHp) { me.hp = (me.hp / me.maxHp) * max; me.maxHp = max; }
}

/** Traits by what's worn. Remaining ones aren't removed: their perk.data counters stay intact. */
export function refresh(s: Sim): void {
  const me = s.hero.actor(), h = s.w.hero;
  const want = SLOTS.flatMap((slot) => {
    const item = s.hero.weapon(slot);
    return item ? s.enchants.perksOf(item).map((p) => ({ ...p, from: item.uid })) : [];
  });
  for (const p of me.perks) if (p.from && !want.some((w) => w.id === p.id && w.from === p.from)) s.dropPerk(me, p.id, p.from);
  for (const w of want) {
    const p = me.perks.find((o) => o.id === w.id && o.from === w.from);
    if (p) p.level = w.level;
    else s.addPerk(me, w.id, w.level, w.from);
  }
  // The item may have changed on pause, and me.mods gather only next tick.
  const m = emptyMods();
  s.fire(me, 'mods', m);
  health(s, me, m);
  const bow = s.hero.weapon('ranged'), max = bow ? round(data.ranged[bow.family].ammo * (1 + m.ammo)) : 0;
  if (max !== h.ammoMax) { h.ammo = h.ammoMax ? (h.ammo / h.ammoMax) * max : max; h.ammoMax = max; }
  h.flash = Math.min(h.flash, flashMax(m));
}

/** Equip only from the bag, armor only out of combat. The slot of a trial-issued item is closed until it ends. */
export function equip(s: Sim, c: CommandMap['equip']): void {
  const { bag, worn } = s.w.profile, item = bag.find((it) => it.uid === c.uid);
  const closed = bag.some((it) => it.temporary && it.slot === item?.slot && it !== item);
  if (!item || closed || (item.slot === 'armor' && s.hero.inCombat())) return s.emit('denied', { what: 'equip' });
  if (worn[item.slot] === item.uid) return;
  if (item.slot === 'melee') s.melee.cancel('swap');
  if (item.slot === 'ranged') s.ranged.cancel();
  const h = s.w.hero, had = h.ammo;
  worn[item.slot] = item.uid;
  item.fresh = false;
  refresh(s);
  // Otherwise swapping via a low-stock weapon would speed up charge return.
  if (item.slot === 'ranged' && s.hero.inCombat()) h.ammo = Math.min(h.ammo, had);
  s.emit('equipped', { slot: item.slot, uid: item.uid });
}
