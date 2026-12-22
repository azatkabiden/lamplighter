import type { Actor, Id } from '../../core/types.ts';

/** Урон одного выстрела по каждой цели: осколки и отскоки идут в общий счёт. */
export interface ShotSum { swing: Id; full: number; ids: Id[]; sums: number[] }
export interface CombatState {
  /** Лечение героя по шагам за последнюю секунду, в долях здоровья: от ударов и всё ограниченное. */
  healTick: number; healHit: number[]; healAll: number[];
  /** Остаток искры здоровья, не влезший в потолок этой секунды. */
  healLater: number;
  shots: ShotSum[]; shotNext: number;
  /** Погибшие, чьи зоны ещё живы: по ним считается урон, будто хозяин на месте. */
  ghosts: Actor[];
}
declare module '../../core/types.ts' { interface ModuleState { combat: CombatState } }

export const blankState = (): CombatState => ({
  healTick: 0, healHit: Array.from({ length: 60 }, () => 0), healAll: Array.from({ length: 60 }, () => 0), healLater: 0, shots: [], shotNext: 0, ghosts: [],
});

/** Время складывается из дробей, поэтому «пора» сверяется с запасом. */
export const EPS = 1e-6;
export const isBig = (a: Actor): boolean => a.rank === 'guard' || a.rank === 'boss';
