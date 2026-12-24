import type { Module, Sim } from '../../core/api.ts';
import type { Difficulty } from '../../core/types.ts';
import { abyssRules } from '../../data/formulas.ts';

declare module '../../core/api.ts' {
  interface DifficultyApi {
    /**
     * Действуют правила d или труднее. Готовый признак для боссов: новая атака Ночи идёт при has('night'),
     * новая атака Тьмы при has('dark'), и на Тьме есть обе. Короткие передышки на Тьме ставит сам каркас боя.
     */
    has(d: Difficulty): boolean;
  }
}

const ORDER: Difficulty[] = ['dusk', 'night', 'dark'];

/** В Бездне правила решает этаж, в испытании они уже в сложности вылазки. */
function rules(s: Sim): Difficulty {
  const floor = s.abyss.depth();
  return floor > 0 ? abyssRules(floor) : s.w.run.difficulty;
}

/**
 * Правила Ночи и Тьмы. Кто им следует: ai (обход сбоку, отступление стрелков, связки разных видов, замах Тьмы), elite (сколько
 * свойств и каких), boss (передышки), level (сколько элитных), loot (какие легендарные). Числа в data.rules.DIFFICULTY.
 * Чего там нет, вешается всем врагам чертой difficulty.<правила>, если она есть в реестре.
 */
export const difficulty: Module<'difficulty'> = {
  name: 'difficulty',
  api: (s) => ({ rules: () => rules(s), has: (d) => ORDER.indexOf(rules(s)) >= ORDER.indexOf(d) }),
  on: {
    spawn(s, e) {
      const a = s.actor(e.actor), id = `difficulty.${rules(s)}`;
      if (a?.team === 'foe' && s.reg.perks[id]) s.addPerk(a, id);
    },
  },
};
