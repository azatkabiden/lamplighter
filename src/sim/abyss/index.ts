import type { Module } from '../../core/api.ts';

/** Заглушка T88: запускает условия вылазки. */
export const abyss: Module<'abyss'> = {
  name: 'abyss',
  api: (s) => ({ depth: () => (s.w.run.kind === 'abyss' ? Number(s.w.run.level.split('-')[1]) : 0) }),
  start(s) {
    for (const id of s.w.run.conditions) {
      const c = s.reg.conditions[id];
      if (c?.hero) s.addPerk(s.hero.actor(), c.hero);
      c?.start?.(s);
    }
  },
  steps: { world: (s, dt) => { for (const id of s.w.run.conditions) s.reg.conditions[id]?.step?.(s, dt); } },
  on: {
    spawn(s, e) {
      const a = s.actor(e.actor);
      if (a?.team === 'foe') for (const id of s.w.run.conditions) { const foe = s.reg.conditions[id]?.foe; if (foe) s.addPerk(a, foe); }
    },
  },
};
