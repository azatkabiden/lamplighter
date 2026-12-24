import type { ConditionBehaviour, Content, Sim } from '../../core/api.ts';
import { blow } from '../../core/make.ts';
import type { PerkBehaviour } from '../../core/hooks.ts';
import { FOREVER } from '../../core/types.ts';
import { data } from '../../data/index.ts';

declare module '../../core/api.ts' {
  interface ConditionBehaviour {
    /** Каждый шаг, когда прибавки героя уже собраны: множитель поверх всех прибавок. */
    mods?(s: Sim): void;
  }
}

/** То, что условия помнят. */
export interface Weather {
  /** Долгая ночь: когда свет был полным. */
  litAt: number;
  /** Видимость без условий и та, что поставлена отсюда: так слышно, когда её меняет механика мира. */
  sight: number; set: number;
}

const n = (id: string): Record<string, number> => data.conditions[id].numbers;
const crowd = n('crowd'), fog = n('fog'), hot = n('hotheads'), echo = n('echo'), night = n('long-night');
const blast = blow({ tag: 'condition.hotheads', element: 'fire', base: hot.damage, area: true });
/** Зону с таким видом картинка не рисует. Бьёт она как прежде. */
const UNSEEN = 'prism-ray';

/** Видно не дальше limit. Метель и темнота штолен могут быть теснее: остаётся меньшее. */
function dim(s: Sim, limit: number): void {
  const { env, mod } = s.w, m = mod.abyss;
  if (env.sight !== m.set) m.sight = env.sight;
  m.set = env.sight = Math.min(m.sight, limit);
}
/** Радиус света Долгой ночи сейчас. */
export function glow(s: Sim): number {
  const gone = Math.min(1, (s.w.time - s.w.mod.abyss.litAt) / night.time);
  return (night.from - (night.from - night.to) * gone) * (1 + s.hero.actor().mods.light);
}

/**
 * Двенадцать условий. Толпу, Железо и Кочевников считает генератор карты, Мену раскладывает enchants, искры Голода роняет loot:
 * здесь им нужно только имя. Условия одни для Бездны и испытаний.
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
  // Стрелкам дальность режет та же видимость: из темноты они не бьют.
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
      // Само эхо третьей атакой не считается.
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
      // Взрыв Вспыльчивых предупреждает только кругом: позы у погибшего нет.
      if (z.def !== 'warn' || z.blow?.tag === blast.tag) return;
      z.def = UNSEEN;
      if (z.until >= FOREVER) z.until = z.hitAt + 0.1;
    },
  },
};
export const content: Content = { conditions, perks };
