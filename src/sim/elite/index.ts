import type { Module, Sim } from '../../core/api.ts';
import { cos, sin, TAU } from '../../core/math.ts';
import { int, pick } from '../../core/rng.ts';
import type { Actor, Difficulty, Rank } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { foeHealth } from '../../data/formulas.ts';
import { ABYSS, DIFFICULTY, FOES } from '../../data/rules.ts';
import { BASE, hasPerk, isBig } from './common.ts';
import { death } from './death.ts';
import { fight, lead } from './fight.ts';

const RULE = FOES.elite, ORDER: Difficulty[] = ['dusk', 'night', 'dark'];

/** Мелкий элитный приходит с тремя простыми. В бой они идут за ним: data.escort. */
function escort(s: Sim, a: Actor): void {
  for (let i = 0; i < RULE.escort && s.ai.alive() < FOES.alive; i++) {
    const at = s.nav.nearest(a.x + cos((i / RULE.escort) * TAU) * 1.4, a.z + sin((i / RULE.escort) * TAU) * 1.4, 0.4);
    s.ai.spawn(a.def, at.x, at.z, { power: a.power, team: a.team, group: a.ai.group, face: a.face }).data.escort = a.id;
  }
}

/** Простой становится элитным. Место с готовым rank: 'elite' (половина двойника) свиты не зовёт. */
function raise(s: Sim, a: Actor): void {
  const fresh = a.rank === 'plain';
  a.rank = 'elite';
  a.hp = a.maxHp = RULE.health[a.weight] * foeHealth(a.power);
  a.r *= RULE.scale;
  s.addPerk(a, BASE);
  if (fresh && a.weight === 'small' && !a.master) escort(s, a);
}

/** Сколько свойств положено по сложности; на боссах Бездны по этажу. */
function share(s: Sim, rank: Rank): number {
  const rule = DIFFICULTY[s.difficulty.rules()];
  if (rank === 'boss' && s.w.run.kind === 'abyss') return s.abyss.depth() === ABYSS.shadowFloor ? ABYSS.shadowTraits : ABYSS.bossTraits;
  return rank === 'boss' || rank === 'guard' ? rule.big : int(s.w.rng.level, ...rule.traits);
}

function follow(s: Sim): void {
  for (const a of s.w.actors) {
    if (!a.data.escort) continue;
    const head = s.actor(a.data.escort), calm = a.ai.state === 'idle' || a.ai.state === 'sleep';
    if (head && !head.dead && calm && head.ai.state !== 'chase') continue;
    if (head && !head.dead && calm) { a.ai.state = 'chase'; a.ai.since = s.w.time; }
    a.data.escort = 0;
  }
}

/**
 * Элитные. make(a, свойства): простой получает ранг, здоровье, рост, урон и свиту; стражу и боссу только вешает
 * разрешённые им свойства. roll(сколько, ранг): случайные совместимые свойства, доступные по правилам сложности;
 * roll(-1, ранг) сам берёт положенное число.
 */
export const elite: Module<'elite'> = {
  name: 'elite',
  api: (s) => ({
    make(a, props) {
      const big = isBig(a);
      if (!big && !hasPerk(a, BASE)) raise(s, a);
      for (const id of props) {
        const row = data.elites[id.slice('elite.'.length)];
        if (!row) throw new Error(`Нет свойства элитного ${id}`);
        if ((!big || row.bossAllowed) && !hasPerk(a, id)) s.addPerk(a, id);
      }
    },
    roll(count, rank) {
      const now = ORDER.indexOf(s.difficulty.rules()), big = rank === 'guard' || rank === 'boss', out: string[] = [];
      let pool = Object.values(data.elites).filter((e) => ORDER.indexOf(e.from) <= now && (!big || e.bossAllowed));
      for (let n = count < 0 ? share(s, rank) : count; n > 0 && pool.length; n--) {
        const e = pick(s.w.rng.level, pool);
        out.push(`elite.${e.id}`);
        pool = pool.filter((o) => o !== e && !e.forbids.includes(o.id) && !o.forbids.includes(e.id));
      }
      return out;
    },
  }),
  steps: { mods: lead, think: follow },
  content: {
    perks: { [BASE]: { mods: (_s, _me, _p, m) => { m.damage += RULE.damage - 1; } }, ...fight.perks, ...death.perks },
    attacks: fight.attacks,
    zones: fight.zones,
  },
};
