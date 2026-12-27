import type { Module, Sim } from '../../core/api.ts';
import { charms } from './charms.ts';
import { flash, lenses, onHit, onKill } from './lenses.ts';
import { charmLevel, charmPick, charmsReset, perksOf, points, recut, recutPick } from './points.ts';
import { drink, potions, sip, spill } from './potions.ts';
import { blank } from './state.ts';

/** Out-of-combat health trickles once every this many ticks. */
const REGEN = 30;
function regen(s: Sim, dt: number): void {
  const me = s.hero.actor(), share = me.mods.regen;
  if (share > 0 && s.w.tick % REGEN === 0 && me.hp > 0 && !s.hero.inCombat()) s.combat.heal(me, me.maxHp * share * REGEN * dt, 'regen');
}

/** Charms, points, recut, potions, flash and lenses. */
export const enchants: Module<'enchants'> = {
  name: 'enchants',
  api: (s) => ({
    perksOf: (item) => perksOf(s, item),
    points: () => points(s),
    flash: () => flash(s),
    drink: () => drink(s),
  }),
  start(s) { s.w.mod.enchants = blank(); },
  steps: { act(s, dt) { sip(s); regen(s, dt); } },
  on: {
    kill: onKill,
    hit(s, e) { onHit(s, e); spill(s, e); },
  },
  commands: {
    charmPick, charmLevel, charmsReset, recut, recutPick,
    // Mint changes the potion in camp, a lens can be changed anywhere out of combat.
    potion(s, c) {
      const p = s.w.profile;
      if (s.w.run.kind !== 'camp' || !p.potions.includes(c.id) || !s.reg.potions[c.id]) return s.emit('denied', { what: 'potion' });
      p.potion = c.id;
    },
    lens(s, c) {
      const p = s.w.profile;
      if (s.hero.inCombat() || !p.lenses.includes(c.id) || !s.reg.lenses[c.id]) return s.emit('denied', { what: 'lens' });
      p.lens = c.id;
    },
  },
  content: {
    perks: { ...charms, ...potions.perks },
    potions: potions.potions,
    lenses: lenses.lenses,
    zones: lenses.zones,
  },
};
