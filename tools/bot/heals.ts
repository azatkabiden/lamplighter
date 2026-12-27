import { hypot } from '../../src/core/math.ts';
import type { Sim } from '../../src/core/api.ts';
import type { EventMap, GameEvent } from '../../src/core/events.ts';
import { data } from '../../src/data/index.ts';
import { COMBAT, FOES, HERO } from '../../src/data/rules.ts';

/** Healing by kind: no more than data promises, and the promised arrived. Health changes only by announced hits and healing. */
const CAP = COMBAT.caps, EPS = 1e-6;
/** Circles heal twice a second, rest once every half second. */
const PULSE = 0.5;
/** Warm Stone and Sunrise circle underfoot at once. */
const ZONES = data.lenses.sunrise.numbers.heal * PULSE, STONE = data.artifacts['warm-stone'].numbers.heal * PULSE;
/** How much a foe heals itself or a neighbor at once, share of health. On hero return elites and guardians heal more. */
const FOE = { other: Math.max(0.1, data.foes.candlesnuff.numbers.heal), hit: { plain: data.elites.vampire.numbers.heal, big: data.elites.vampire.numbers.bossHeal } };
/** Forest spores heal once every half second. */
const SPORES = data.levels['1-2'].numbers.heal * 0.5;
/** Foe shield, share of health: Candlesnuff thread or "Light Shield" trait. */
const SHIELD = Math.max(data.foes.candlesnuff.numbers.shield, data.elites['light-shield'].numbers.shield);

export function makeHeals() {
  let hp = 0, maxHp = 0;
  /** Recent shares: of hits and everything but potion and campfire. */
  const recent: { tick: number; hit: number; all: number }[] = [];
  /** Potion in action: how much still promised, by when, what could interrupt it. */
  let drink: { id: string; left: number; share: number; by: number; full: boolean } | null = null;
  /** Sparks not yet fully healed, share of health, and how long to wait for the first. */
  let sparks = 0, sparkBy = 0;
  /** Until when a healing circle exists: it heals one last time and fades. */
  let circle = -1;

  /** same — returned to the same run: a started potion finishes healing. */
  function enter(s: Sim, same: boolean): void {
    const me = s.hero.actor();
    hp = me.hp; maxHp = me.maxHp; recent.length = 0; sparks = 1; sparkBy = 0;
    if (!same) drink = null;
  }

  function hero(s: Sim, e: EventMap['heal'], events: readonly GameEvent[]): string {
    const me = s.hero.actor(), share = e.amount / me.maxHp, m = me.mods, over = (most: number): string => (share > most * 1.01 + EPS ? `${e.why} healed ${(share * 100).toFixed(1)}% at once, by the data no more than ${(most * 100).toFixed(1)}%` : '');
    if (e.why === 'potion') {
      if (!drink) return 'the potion heals, but nobody drank it';
      drink.left -= share;
      return over(drink.share) || (drink.left < -0.01 ? `${drink.id} healed ${(-drink.left * 100).toFixed(1)}% more than promised` : '');
    }
    if (e.why === 'rest') return events.some((o) => o.type === 'rest') ? '' : 'the campfire heals, but there is no campfire';
    if (e.why === 'spark') { sparks -= share; sparkBy = 0; return sparks < -0.01 ? 'sparks healed more than promised' : ''; }
    if (e.why === 'zone') return circle >= s.w.time - 0.02 ? over(Math.max(ZONES, STONE, SPORES)) : "the circle heals, but it isn't there";
    if (e.why === 'hit') return over(Math.max(...data.charms['life-spark'].levels.heal));
    if (e.why === 'regen') return over(m.regen * PULSE);
    return '';
  }

  function check(s: Sim, events: readonly GameEvent[]): string {
    const me = s.hero.actor(), now = s.w.time, was = hp, top = maxHp, back = events.some((e) => e.type === 'revive' || e.type === 'heroDown' || e.type === 'equipped' || (e.type === 'kill' && e.target === me.id));
    hp = me.hp; maxHp = me.maxHp;
    for (const a of s.w.actors) {
      if (a.hp > a.maxHp * (1 + EPS)) return `${a.def} has ${a.hp.toFixed(1)} of ${a.maxHp.toFixed(1)} health`;
      if (a.shield > a.maxHp * SHIELD * 1.01) return `${a.def} has shield ${a.shield.toFixed(1)} with health ${a.maxHp.toFixed(1)}, by the data share ${SHIELD}`;
    }
    for (const e of events) {
      if (e.type === 'potion') {
        const p = data.potions[e.id], sips = Math.max(1, Math.round(p.time / Math.max(0.1, p.time / 16)));
        drink = { id: e.id, left: p.heal, share: p.heal / sips, by: now + p.time + 0.2, full: false };
      }
      if (e.type === 'pickup' && e.kind === 'spark') { sparks = Math.max(0, sparks) + HERO.spark.heal * (1 + me.mods.sparkHeal); sparkBy ||= now + 1.2; }
    }
    const near = s.w.zones.some((z) => z.def === 'sunrise' || z.def === 'artifact.warm-stone');
    if (near || s.w.zones.some((z) => z.def === 'spores' && !z.dead && !!z.data.lit && hypot(z.x - s.hero.actor().x, z.z - s.hero.actor().z) <= z.shape.r + 0.3)) circle = now;
    let gain = 0, hurt = 0, hit = 0, all = 0;
    for (const e of events) {
      if (e.type === 'hit' && e.target === me.id) hurt += e.amount;
      if (e.type !== 'heal') continue;
      if (e.target === me.id) {
        const bad = hero(s, e, events);
        if (bad) return bad;
        gain += e.amount;
        if (e.why === 'hit') hit += e.amount;
        if (e.why !== 'potion' && e.why !== 'rest') all += e.amount;
        continue;
      }
      const a = s.actor(e.target);
      if (!a) continue;
      const big = a.rank === 'guard' || a.rank === 'boss', most = e.why === 'hit' ? FOE.hit[big ? 'big' : 'plain'] : events.some((o) => o.type === 'revive') ? (a.rank === 'elite' ? 1 : big ? FOES.boss.reviveHeal : 0) + FOE.other : FOE.other;
      if (e.amount > a.maxHp * most * 1.01) return `${a.def} healed by ${((e.amount / a.maxHp) * 100).toFixed(1)}% (${e.why}), by the data no more than ${most * 100}%`;
    }
    // Healing isn't awaited: full (at least before a hit this same tick), died, interrupted by a hit or thrown away by a world change.
    const done = me.hp <= 0 || me.hp + hurt >= me.maxHp * (1 - EPS) || back;
    if (done || (drink && data.potions[drink.id].numbers.breaks && events.some((e) => e.type === 'cue' && e.id === 'potion.broken'))) { if (drink) drink.full = true; sparkBy = 0; }
    if (drink && now > drink.by) {
      const d = drink;
      drink = null;
      if (!d.full && d.left > 0.01) return `${d.id} underhealed ${(d.left * 100).toFixed(0)}% of health`;
    }
    if (sparkBy && now > sparkBy) { sparkBy = 0; return "the spark is picked up and doesn't heal"; }
    if (events.some((e) => e.type === 'rest') && !events.some((e) => e.type === 'hit' && e.target === me.id) && me.hp > 0 && me.hp < me.maxHp * (1 - 1e-4)) return `the campfire did not heal: ${me.hp.toFixed(1)} of ${me.maxHp.toFixed(1)}`;

    if (all > 0) recent.push({ tick: s.w.tick, hit: hit / me.maxHp, all: all / me.maxHp });
    while (recent.length && recent[0].tick <= s.w.tick - 60) recent.shift();
    const sum = recent.reduce((v, h) => ({ hit: v.hit + h.hit, all: v.all + h.all }), { hit: 0, all: 0 });
    if (sum.all > CAP.heal * 1.001) return `${(sum.all * 100).toFixed(1)}% of health healed in a second, limit ${CAP.heal * 100}%`;
    if (sum.hit > CAP.hitHeal * 1.001) return `${(sum.hit * 100).toFixed(1)}% healed by hits in a second, limit ${CAP.hitHeal * 100}%`;
    // "Beacon Door": a fatal hit leaves one health.
    if (events.some((e) => e.type === 'cue' && e.id === 'legend.beacon-door' && e.actor === me.id)) return hp === 1 ? '' : `“Beacon Door” left ${hp.toFixed(2)} health, not 1`;
    if (top !== maxHp || back) return '';
    return Math.abs(hp - (was + gain - hurt)) > maxHp * 1e-5 ? `was ${was.toFixed(2)}, healed ${gain.toFixed(2)}, wounded ${hurt.toFixed(2)}, became ${hp.toFixed(2)}` : '';
  }

  return {
    enter, check,
    /** Swapping items keeps the health share. */
    command(s: Sim): string {
      const me = s.hero.actor(), was = hp / maxHp, now = me.hp / me.maxHp, home = s.w.run.kind === 'camp';
      hp = me.hp; maxHp = me.maxHp;
      return !home && now > was + 1e-6 ? `the command healed: ${(was * 100).toFixed(1)}% and ${(now * 100).toFixed(1)}%` : '';
    },
  };
}
