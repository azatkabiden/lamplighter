import type { Module, Sim } from '../../core/api.ts';
import type { Difficulty } from '../../core/types.ts';
import { abyssRules } from '../../data/formulas.ts';

declare module '../../core/api.ts' {
  interface DifficultyApi {
    /**
     * Rules d or harder apply. Ready flag for bosses: a new Night attack runs when has('night'),
     * a new Darkness attack when has('dark'), and Darkness has both. The fight framework itself sets short breathers on Darkness.
     */
    has(d: Difficulty): boolean;
  }
}

const ORDER: Difficulty[] = ['dusk', 'night', 'dark'];

/** In the Abyss the floor decides the rules, in the trial they're already in the run difficulty. */
function rules(s: Sim): Difficulty {
  const floor = s.abyss.depth();
  return floor > 0 ? abyssRules(floor) : s.w.run.difficulty;
}

/**
 * Night and Darkness rules. Followed by: ai (flanking, shooter retreat, mixed-kind combos, Darkness windup), elite (how many
 * traits and which), boss (breathers), level (how many elites), loot (which legendaries). Numbers in data.rules.DIFFICULTY.
 * What's not there is put on all foes as trait difficulty.<rules>, if it's in the registry.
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
