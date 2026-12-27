import type { Sim } from '../../core/api.ts';
import type { PerkBehaviour } from '../../core/hooks.ts';
import { blow, status } from '../../core/make.ts';
import { hypot } from '../../core/math.ts';
import type { Actor, Hit, Mods, Perk, Stat, StatusId } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { extra, flown, modeOf, ricochet } from './rebound.ts';

const num = (id: string, stat: string, p: Perk): number => data.charms[id].levels[stat][p.level - 1];

/** Bonus charm: [stat, table column]. */
const stats = (id: string, ...rows: [Stat, string][]): PerkBehaviour => ({
  mods(_s, _me, p, m: Mods) { for (const [stat, from] of rows) m[stat] += num(id, from, p); },
});
type Kind = 'melee' | 'ranged';
/** Conditional bonus: these add up among themselves and multiply the rest. */
const when = (id: string, kind: Kind, test: (s: Sim, me: Actor, target: Actor, hit: Hit) => boolean): PerkBehaviour => ({
  dealing(s, me, p, hit, target) { if (hit.blow.kind === kind && test(s, me, target, hit)) hit.cond += num(id, 'damage', p); },
});

/** Shot distance: the projectile's own path, the hero may have moved since. Without a projectile and for beam neighbors, counted from the hero. */
function range(s: Sim, me: Actor, a: Actor, hit: Hit): number {
  const shot = hit.via ? s.w.shots.find((it) => it.id === hit.via) : undefined;
  return (shot && !(hit.secondary && modeOf(shot) === 'beam') ? flown(shot) : null) ?? hypot(a.x - me.x, a.z - me.z);
}
const life = (s: Sim, a: Actor): number => { const b = (a.body && s.actor(a.body)) || a; return b.hp / b.maxHp; };

/**
 * Hit damage for fire and poison: without the target's Light and armor (they apply on every tick), with shield and the censer's future smolder.
 * lit: whether the target had Light before the hit, a neighbor charm of the same hit may have applied it.
 */
function strength(hit: Hit, target: Actor, lit: boolean): number {
  let whole = 1;
  for (const st of hit.blow.statuses) if (st.id === 'smolder') whole += st.power || data.statuses.smolder.power;
  return ((hit.amount + hit.absorbed) * whole) / (lit ? 1 + data.statuses.light.power : 1) / Math.max(0.1, 1 - target.mods.taken);
}
/** A hit applies a status by chance. */
const inflict = (id: string, kind: Kind, what: StatusId, power = 0): PerkBehaviour => ({
  dealing(s, _me, p, hit, target) { if (!hit.secondary && hit.blow.kind === kind) p.data.lit = s.combat.has(target, 'light') ? 1 : 0; },
  dealt(s, me, p, hit, target) {
    if (hit.secondary || hit.blow.kind !== kind || target.hp <= 0) return;
    s.combat.status(target, status({ id: what, chance: num(id, 'chance', p), power }), me.id, strength(hit, target, p.data.lit === 1));
  },
});

const thorns = blow({ tag: 'charm.thorns', kind: 'thorns', scale: 'raw', base: 1, secondary: true, hitsAir: true });

const melee: Record<string, PerkBehaviour> = {
  sharp: stats('sharp', ['meleeDamage', 'damage']),
  tempo: stats('tempo', ['attackSpeed', 'speed']),
  // Crit and area not via mods: shots would get those too.
  precise: { dealing(_s, _me, p, hit) { if (hit.blow.kind === 'melee') hit.critChance += num('precise', 'crit', p); } },
  finale: when('finale', 'melee', (_s, _me, _a, hit) => hit.blow.last),
  coal: inflict('coal', 'melee', 'fire', data.charms.coal.levels.fire[0]),
  frost: inflict('frost', 'melee', 'cold'),
  venom: inflict('venom', 'melee', 'poison'),
  sweep: { ...stats('sweep', ['meleeDamage', 'damage']), swingStart(_s, _me, p, act) { act.area += num('sweep', 'area', p); } },
  'life-spark': { swingDone(s, me, p, act) { if (act.data.targets > 0) s.combat.heal(me, me.maxHp * num('life-spark', 'heal', p), 'hit'); } },
  execute: when('execute', 'melee', (s, _me, a) => life(s, a) < data.charms.execute.levels.below[0]),
  opener: when('opener', 'melee', (s, _me, a) => life(s, a) > data.charms.opener.levels.above[0]),
  'lantern-steel': {
    ...stats('lantern-steel', ['flashGain', 'gain']),
    flash(s, _me, p) { p.data.until = s.w.time + num('lantern-steel', 'time', p); },
    dealing(s, _me, p, hit) { if (hit.blow.kind === 'melee' && (p.data.until ?? 0) > s.w.time) hit.cond += num('lantern-steel', 'damage', p); },
  },
};

const ranged: Record<string, PerkBehaviour> = {
  aim: stats('aim', ['rangedDamage', 'damage']),
  // Discs are caught, not stocked: an extra disc is enough for them, nothing flies beyond the stock.
  stock: { ...stats('stock', ['ammo', 'ammo']), ammoGain(_s, _me, p, ctx) { ctx.amount *= 1 + num('stock', 'back', p); } },
  ricochet: ricochet((p) => num('ricochet', 'chance', p), data.charms.ricochet.levels.share[0]),
  pierce: extra((p) => num('pierce', 'share', p), data.charms.pierce.levels.targets[0]),
  fuel: inflict('fuel', 'ranged', 'fire', data.charms.fuel.levels.fire[0]),
  'ice-tip': inflict('ice-tip', 'ranged', 'cold'),
  farsight: when('farsight', 'ranged', (s, me, a, hit) => range(s, me, a, hit) > data.charms.farsight.levels.from[0]),
  'quick-hands': stats('quick-hands', ['shotSpeed', 'speed']),
  mark: inflict('mark', 'ranged', 'light'),
};

const armor: Record<string, PerkBehaviour> = {
  tough: stats('tough', ['health', 'health']),
  temper: stats('temper', ['taken', 'taken']),
  'light-step': stats('light-step', ['move', 'move']),
  nimble: stats('nimble', ['dodgeRate', 'rate']),
  'second-wind': stats('second-wind', ['regen', 'regen'], ['sparkHeal', 'spark']),
  thorns: {
    taken(s, me, p, hit, source) {
      if (hit.secondary || hit.blow.kind !== 'melee' || !source || source.team === me.team) return;
      s.combat.hit(source, thorns, { source: me.id, team: me.team, x: me.x, z: me.z, mul: (hit.amount + hit.absorbed) * num('thorns', 'share', p) });
    },
  },
  mastery: stats('mastery', ['artifactRate', 'rate']),
  bounty: stats('bounty', ['embers', 'embers']),
  calm: stats('calm', ['statusTime', 'time']),
};

export const charms: Record<string, PerkBehaviour> = Object.fromEntries(
  Object.entries({ ...melee, ...ranged, ...armor }).map(([id, b]) => [`charm.${id}`, b]),
);
