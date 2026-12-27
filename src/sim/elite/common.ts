import type { Sim } from '../../core/api.ts';
import type { Actor } from '../../core/types.ts';

/** Trait common to all elites. No "elite." prefix so it isn't in the trait list. */
export const BASE = 'elite-base';
export const isBig = (a: Actor): boolean => a.rank === 'guard' || a.rank === 'boss';
export const hasPerk = (a: Actor, id: string): boolean => a.perks.some((p) => p.id === id);

/** Who it hits now. null: asleep, stunned, underground, in phase-change invulnerability or the fight ended in peace (data.peace). */
export function foeOf(s: Sim, me: Actor): Actor | null {
  const { state } = me.ai;
  if ((state !== 'chase' && state !== 'boss') || me.tempo === 0 || me.layer !== 'ground' || me.wardUntil > s.w.time || me.data.peace) return null;
  return s.ai.target(me);
}
