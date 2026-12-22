import type { Module } from '../../core/api.ts';

/** Заглушка T90: счётчики. Достижения смотрят только на события и счётчики. */
export const meta: Module<'meta'> = {
  name: 'meta',
  api: (s) => ({ count(id, add) { const c = s.w.profile.counters; c[id] = (c[id] ?? 0) + add; } }),
  on: {
    kill(s, e) {
      if (e.source !== s.w.hero.id) return;
      s.w.run.kills++;
      s.meta.count('kills', 1);
      s.w.profile.seenFoes[e.def] = (s.w.profile.seenFoes[e.def] ?? 0) + 1;
    },
  },
};
