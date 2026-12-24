import { hypot } from '../../src/core/math.ts';
import type { Sim } from '../../src/core/api.ts';
import type { EventMap, GameEvent } from '../../src/core/events.ts';
import { data } from '../../src/data/index.ts';
import { COMBAT, FOES, HERO } from '../../src/data/rules.ts';

/** Лечение по видам: не больше обещанного data, и обещанное пришло. Здоровье меняют только объявленные удары и лечение. */
const CAP = COMBAT.caps, EPS = 1e-6;
/** Круги лечат дважды в секунду, покой раз в полсекунды. */
const PULSE = 0.5;
/** Тёплый камень и круг Рассвета под ногами разом. */
const ZONES = data.lenses.sunrise.numbers.heal * PULSE, STONE = data.artifacts['warm-stone'].numbers.heal * PULSE;
/** Сколько враг лечит себя или соседа за раз, долей здоровья. На возврате героя элитные и стражи лечатся больше. */
const FOE = { other: Math.max(0.1, data.foes.svechkoduv.numbers.heal), hit: { plain: data.elites.vampire.numbers.heal, big: data.elites.vampire.numbers.bossHeal } };
/** Споры леса лечат раз в полсекунды. */
const SPORES = data.levels['1-2'].numbers.heal * 0.5;
/** Щит врага, долей здоровья: нить Свечкодува или свойство «Щит светом». */
const SHIELD = Math.max(data.foes.svechkoduv.numbers.shield, data.elites['light-shield'].numbers.shield);

export function makeHeals() {
  let hp = 0, maxHp = 0;
  /** Недавние доли: ударами и всего, кроме зелья и привала. */
  const recent: { tick: number; hit: number; all: number }[] = [];
  /** Зелье в деле: сколько ещё обещано, к какому времени, чем могло сорваться. */
  let drink: { id: string; left: number; share: number; by: number; full: boolean } | null = null;
  /** Искры, которые ещё не долечили, долей здоровья, и до какого времени ждать первую. */
  let sparks = 0, sparkBy = 0;
  /** До какого времени есть лечащий круг: последний раз он лечит и тут же гаснет. */
  let circle = -1;

  /** same — вернулись в ту же вылазку: начатое зелье долечивает. */
  function enter(s: Sim, same: boolean): void {
    const me = s.hero.actor();
    hp = me.hp; maxHp = me.maxHp; recent.length = 0; sparks = 1; sparkBy = 0;
    if (!same) drink = null;
  }

  function hero(s: Sim, e: EventMap['heal'], events: readonly GameEvent[]): string {
    const me = s.hero.actor(), share = e.amount / me.maxHp, m = me.mods, over = (most: number): string => (share > most * 1.01 + EPS ? `${e.why} вылечило ${(share * 100).toFixed(1)}% за раз, по данным не больше ${(most * 100).toFixed(1)}%` : '');
    if (e.why === 'potion') {
      if (!drink) return 'зелье лечит, а его не пили';
      drink.left -= share;
      return over(drink.share) || (drink.left < -0.01 ? `${drink.id} вылечило больше обещанного на ${(-drink.left * 100).toFixed(1)}%` : '');
    }
    if (e.why === 'rest') return events.some((o) => o.type === 'rest') ? '' : 'привал лечит, а привала нет';
    if (e.why === 'spark') { sparks -= share; sparkBy = 0; return sparks < -0.01 ? 'искры вылечили больше обещанного' : ''; }
    if (e.why === 'zone') return circle >= s.w.time - 0.02 ? over(Math.max(ZONES, STONE, SPORES)) : 'круг лечит, а его нет';
    if (e.why === 'hit') return over(Math.max(...data.charms['life-spark'].levels.heal));
    if (e.why === 'regen') return over(m.regen * PULSE);
    return '';
  }

  function check(s: Sim, events: readonly GameEvent[]): string {
    const me = s.hero.actor(), now = s.w.time, was = hp, top = maxHp, back = events.some((e) => e.type === 'revive' || e.type === 'heroDown' || e.type === 'equipped' || (e.type === 'kill' && e.target === me.id));
    hp = me.hp; maxHp = me.maxHp;
    for (const a of s.w.actors) {
      if (a.hp > a.maxHp * (1 + EPS)) return `у ${a.def} здоровья ${a.hp.toFixed(1)} из ${a.maxHp.toFixed(1)}`;
      if (a.shield > a.maxHp * SHIELD * 1.01) return `у ${a.def} щит ${a.shield.toFixed(1)} при здоровье ${a.maxHp.toFixed(1)}, по данным доля ${SHIELD}`;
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
      if (e.amount > a.maxHp * most * 1.01) return `${a.def} вылечен на ${((e.amount / a.maxHp) * 100).toFixed(1)}% (${e.why}), по данным не больше ${most * 100}%`;
    }
    // Лечение не ждут: полон (хотя бы до удара в этом же шаге), погиб, сорвано ударом или выброшено сменой мира.
    const done = me.hp <= 0 || me.hp + hurt >= me.maxHp * (1 - EPS) || back;
    if (done || (drink && data.potions[drink.id].numbers.breaks && events.some((e) => e.type === 'cue' && e.id === 'potion.broken'))) { if (drink) drink.full = true; sparkBy = 0; }
    if (drink && now > drink.by) {
      const d = drink;
      drink = null;
      if (!d.full && d.left > 0.01) return `${d.id} недолечило ${(d.left * 100).toFixed(0)}% здоровья`;
    }
    if (sparkBy && now > sparkBy) { sparkBy = 0; return 'искра поднята и не лечит'; }
    if (events.some((e) => e.type === 'rest') && !events.some((e) => e.type === 'hit' && e.target === me.id) && me.hp > 0 && me.hp < me.maxHp * (1 - 1e-4)) return `привал не вылечил: ${me.hp.toFixed(1)} из ${me.maxHp.toFixed(1)}`;

    if (all > 0) recent.push({ tick: s.w.tick, hit: hit / me.maxHp, all: all / me.maxHp });
    while (recent.length && recent[0].tick <= s.w.tick - 60) recent.shift();
    const sum = recent.reduce((v, h) => ({ hit: v.hit + h.hit, all: v.all + h.all }), { hit: 0, all: 0 });
    if (sum.all > CAP.heal * 1.001) return `за секунду вылечено ${(sum.all * 100).toFixed(1)}% здоровья, предел ${CAP.heal * 100}%`;
    if (sum.hit > CAP.hitHeal * 1.001) return `ударами за секунду вылечено ${(sum.hit * 100).toFixed(1)}%, предел ${CAP.hitHeal * 100}%`;
    // «Дверь маяка»: смертельный удар оставляет одно здоровье.
    if (events.some((e) => e.type === 'cue' && e.id === 'legend.beacon-door' && e.actor === me.id)) return hp === 1 ? '' : `«Дверь маяка» оставила ${hp.toFixed(2)} здоровья, а не 1`;
    if (top !== maxHp || back) return '';
    return Math.abs(hp - (was + gain - hurt)) > maxHp * 1e-5 ? `было ${was.toFixed(2)}, вылечено ${gain.toFixed(2)}, ранено ${hurt.toFixed(2)}, стало ${hp.toFixed(2)}` : '';
  }

  return {
    enter, check,
    /** Смена вещей хранит долю здоровья. */
    command(s: Sim): string {
      const me = s.hero.actor(), was = hp / maxHp, now = me.hp / me.maxHp, home = s.w.run.kind === 'camp';
      hp = me.hp; maxHp = me.maxHp;
      return !home && now > was + 1e-6 ? `команда вылечила: ${(was * 100).toFixed(1)}% и ${(now * 100).toFixed(1)}%` : '';
    },
  };
}
