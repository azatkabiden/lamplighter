import type { Module } from '../../core/api.ts';

/** Заглушка T89. */
export const trials: Module<'trials'> = { name: 'trials', api: (s) => ({ active: () => s.w.run.kind === 'trial' }) };
