import type { Module } from '../../core/api.ts';
import { pick } from '../../core/rng.ts';
import { data } from '../../data/index.ts';
import { foeHealth } from '../../data/formulas.ts';

const HP = { small: 300, normal: 450, heavy: 560 };

/** Заглушка T16: одно свойство «Быстрый». */
export const elite: Module<'elite'> = {
  name: 'elite',
  api: (s) => ({
    make(a, props) {
      if (a.rank === 'plain') {
        a.rank = 'elite';
        a.hp = a.maxHp = HP[a.weight] * foeHealth(a.power);
        a.r *= 1.25;
      }
      for (const id of props) s.addPerk(a, id);
    },
    roll: (count) => Array.from({ length: Math.min(1, count) }, () => `elite.${pick(s.w.rng.level, Object.keys(data.elites))}`),
  }),
  content: { perks: { 'elite.fast': { mods: (_s, _me, _p, m) => { m.move += data.elites.fast.numbers.rate; m.attackSpeed += data.elites.fast.numbers.rate; } } } },
};
