import type { Module } from '../../core/api.ts';

/** Заглушка T85: каждому врагу вешает черту difficulty.<правила>, если она есть. */
export const difficulty: Module<'difficulty'> = {
  name: 'difficulty',
  api: (s) => ({ rules: () => s.w.run.difficulty }),
  on: {
    spawn(s, e) {
      const a = s.actor(e.actor), id = `difficulty.${s.difficulty.rules()}`;
      if (a?.team === 'foe' && s.reg.perks[id]) s.addPerk(a, id);
    },
  },
};
