import type { Module, Sim } from '../../core/api.ts';
import { blow, shape } from '../../core/make.ts';
import type { Item } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { CHARGE } from '../../data/formulas.ts';

const plain = blow({ tag: 'flash', kind: 'flash', scale: 'hero', base: data.lenses.plain.damage, push: data.lenses.plain.push, area: true, hitsAir: true });

/** Чары, семейство, комплект и легенда вещи: черты с приставками. Нет поведения — вещь работает без особенности. */
function perksOf(s: Sim, item: Item) {
  const ids = [{ id: `${item.slot === 'armor' ? 'kit' : 'family'}.${item.family}`, level: 1 }];
  if (item.legend) ids.push({ id: `legend.${item.legend}`, level: 1 });
  for (const c of item.charms) if (c.pick >= 0 && c.level > 0) ids.push({ id: `charm.${c.options[c.pick as 0 | 1]}`, level: c.level });
  return ids.filter((p) => s.reg.perks[p.id]);
}

const spent = (item: Item): number => item.charms.reduce((sum, c) => sum + (c.level * (c.level + 1)) / 2, 0);
const level = (id: string, stat: string, n: number): number => data.charms[id].levels[stat][n - 1];

/** Заглушка T19: две чары, обычная линза, Живица. */
export const enchants: Module<'enchants'> = {
  name: 'enchants',
  api: (s) => ({
    perksOf: (item) => perksOf(s, item),
    points() { const p = s.w.profile; return p.level - 1 - [...p.bag, ...p.chest, ...p.wagon].reduce((sum, it) => sum + spent(it), 0); },
    flash() {
      const h = s.w.hero, me = s.hero.actor(), lens = s.w.profile.lens;
      const ctx = { lens, x: me.x, z: me.z, r: 5, base: 60, cost: 100 };
      if (h.flash < ctx.cost || !s.ready('flash')) { s.emit('denied', { what: 'flash' }); return false; }
      h.flash -= ctx.cost;
      s.cooldown('flash', 8);
      s.melee.cancel('flash');
      s.fire(me, 'flash', ctx);
      s.emit('flash', { x: me.x, z: me.z, r: ctx.r, lens });
      s.reg.lenses[lens].flash(s, me, ctx.r);
      return true;
    },
    drink() {
      const me = s.hero.actor(), id = s.w.profile.potion;
      if (!s.ready('potion') || me.hp >= me.maxHp) { s.emit('denied', { what: 'potion' }); return false; }
      const def = data.potions[id], ctx = { id, heal: def.heal, time: def.time, cooldown: def.numbers.cooldown - me.mods.potionFlat };
      s.fire(me, 'potion', ctx);
      s.cooldown('potion', ctx.cooldown);
      s.emit('potion', { id });
      for (let i = 1; i <= 10; i++) s.after((ctx.time * i) / 10, 'potion.heal', { owner: me.id, data: { share: ctx.heal / 10 } });
      return true;
    },
  }),
  on: { kill(s, e) { s.hero.addFlash((e.rank === 'elite' ? CHARGE.elite : e.rank === 'plain' ? CHARGE[e.weight] : 0) * e.charge); } },
  commands: {
    charmPick(s, c) {
      const charm = s.loot.find(c.uid)?.charms[c.place];
      if (!charm || charm.level > 0) return s.emit('denied', { what: 'charmPick' });
      charm.pick = c.option;
    },
    charmLevel(s, c) {
      const charm = s.loot.find(c.uid)?.charms[c.place], cost = (n: number) => (n * (n + 1)) / 2;
      if (!charm || charm.pick < 0 || s.hero.inCombat() || cost(c.level) - cost(charm.level) > s.enchants.points()) return s.emit('denied', { what: 'charmLevel' });
      charm.level = c.level;
      s.hero.refresh();
    },
  },
  content: {
    perks: {
      'charm.sharp': { mods: (_s, _me, p, m) => { m.meleeDamage += level('sharp', 'damage', p.level); } },
      'charm.tough': { mods: (_s, _me, p, m) => { m.health += level('tough', 'health', p.level); } },
      'kit.cloak': { mods: (_s, _me, _p, m) => { m.flashGain += 0.15; } },
    },
    lenses: { plain: { flash(s, me, r) { s.combat.strike(shape({ r }), me.x, me.z, 0, plain, { source: me.id, team: me.team, x: me.x, z: me.z, swing: s.newId() }); } } },
    timers: { 'potion.heal'(s, t) { const a = s.actor(t.owner); if (a && a.hp > 0) s.combat.heal(a, a.maxHp * t.data.share, 'potion'); } },
  },
};
