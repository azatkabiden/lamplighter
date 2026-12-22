import type { Module } from '../../core/api.ts';

declare module '../../core/types.ts' {
  interface ModuleState { trials: { date: string; now: number } }
}

/** Заглушка T89: помнит присланные часы. */
export const trials: Module<'trials'> = {
  name: 'trials',
  api: (s) => ({ active: () => s.w.run.kind === 'trial' }),
  start(s) { s.w.mod.trials = { date: '', now: 0 }; },
  commands: { clock(s, c) { s.w.mod.trials = { date: c.date, now: c.now }; } },
};
