import type { Actor, Id } from '../../core/types.ts';

/** Damage of one shot per target: shards and bounces share the count. */
export interface ShotSum { swing: Id; full: number; ids: Id[]; sums: number[] }
export interface CombatState {
  /** Hero healing per tick over the last second, as health fractions: from hits and everything capped. */
  healTick: number; healHit: number[]; healAll: number[];
  /** Remainder of a health spark that didn't fit this second's cap. */
  healLater: number;
  shots: ShotSum[]; shotNext: number;
  /** Dead ones whose zones still live: damage is computed as if the owner were there. */
  ghosts: Actor[];
}
declare module '../../core/types.ts' { interface ModuleState { combat: CombatState } }

export const blankState = (): CombatState => ({
  healTick: 0, healHit: Array.from({ length: 60 }, () => 0), healAll: Array.from({ length: 60 }, () => 0), healLater: 0, shots: [], shotNext: 0, ghosts: [],
});

/** Time adds up from fractions, so "due" is checked with a margin. */
export const EPS = 1e-6;
export const isBig = (a: Actor): boolean => a.rank === 'guard' || a.rank === 'boss';
