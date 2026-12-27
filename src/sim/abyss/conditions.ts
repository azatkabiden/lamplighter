import type { ConditionBehaviour, Content, Sim } from '../../core/api.ts';
import { blow } from '../../core/make.ts';
import type { PerkBehaviour } from '../../core/hooks.ts';
import { FOREVER } from '../../core/types.ts';
import { data } from '../../data/index.ts';

declare module '../../core/api.ts' {
  interface ConditionBehaviour {
    /** Every tick, after hero bonuses are collected: a multiplier over all bonuses. */
    mods?(s: Sim): void;
  }
}

/** What conditions remember. */
export interface Weather {
  /** Long Night: when the light was full. */
  litAt: number;
  /** Visibility without conditions and the one set from here: so it is noticed when world mechanics change it. */
  sight: number; set: number;
}

const n = (id: string): Record<string, number> => data.conditions[id].numbers;
const crowd = n('crowd'), fog = n('fog'), hot = n('hotheads'), echo = n('echo'), night = n('long-night');
const blast = blow({ tag: 'condition.hotheads', element: 'fire', base: hot.damage, area: true });
/** The picture does not draw a zone of this kind. It hits as before. */
const UNSEEN = 'prism-ray';

/** Visible no farther than limit. Blizzard and mine darkness may be tighter: the smaller stays. */
function dim(s: Sim, limit: number): void {
  const { env, mod } = s.w, m = mod.abyss;
  if (env.sight !== m.set) m.sight = env.sight;
  m.set = env.sight = Math.min(m.sight, limit);
}
/** Long Night light radius now. */
export function glow(s: Sim): number {
  const gone = Math.min(1, (s.w.time - s.w.mod.abyss.litAt) / night.time);
  return (night.from - (night.from - night.to) * gone) * (1 + s.hero.actor().mods.light);
}

/**
 * Twelve conditions. Crowd, Iron and Nomads are computed by the map generator, Swap is laid out by enchants, Hunger sparks dropped by loot:
 * here only their name is needed. Conditions are the same for the Abyss and trials.
 */
const conditions: Record<string, ConditionBehaviour> = {
  draught: { mods(s) { const m = s.hero.actor().mods; m.flashGain = (1 + m.flashGain) * n('draught').flashGain - 1; } },
  crowd: { foe: 'condition.crowd' },
  iron: {},
  fog: { step(s) { dim(s, fog.sight); s.w.env.shootRange = Math.min(s.w.env.shootRange, fog.shoot); } },
  'black-ice': { start(s) { s.w.env.accel = n('black-ice').time; } },
  hotheads: { foe: 'condition.hotheads' },
  hunger: {},
  echo: { foe: 'condition.echo' },
  nomads: {},
  // Shooters' range is cut by the same visibility: they do not shoot from the dark.
  'long-night': { step(s) { dim(s, glow(s)); } },
  swap: {},
  silence: { foe: 'condition.silence' },
};

const perks: Record<string, PerkBehaviour> = {
  'condition.crowd': { equip(_s, me) { if (me.weight === 'small' && me.rank === 'plain') { me.hp *= 1 - crowd.health; me.maxHp *= 1 - crowd.health; } } },
  'condition.hotheads': {
    died(s, me) {
      const hitAt = s.w.time + hot.delay;
      s.addZone({ def: 'warn', owner: me.id, team: me.team, x: me.x, z: me.z, shape: { r: hot.radius }, hitAt, until: hitAt + 0.3, blow: blast });
    },
  },
  'condition.echo': {
    swingDone(s, me, p, act) {
      // The echo itself does not count as a third attack.
      if (act.swing === p.data.echo) return;
      p.data.n = (p.data.n ?? 0) + 1;
      if (p.data.n % echo.every) return;
      s.ai.repeat(me, act, echo.delay);
      p.data.echo = s.w.mod.ai.echoes.at(-1)!.act.swing;
    },
  },
  'condition.silence': {
    mods: (_s, _me, _p, m) => { m.windup += n('silence').windup; },
    zoneMade(_s, _me, _p, z) {
      // Hotheads' blast warns only with a circle: the dead have no pose.
      if (z.def !== 'warn' || z.blow?.tag === blast.tag) return;
      z.def = UNSEEN;
      if (z.until >= FOREVER) z.until = z.hitAt + 0.1;
    },
  },
};
export const content: Content = { conditions, perks };
