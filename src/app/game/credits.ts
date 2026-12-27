// Credits: once per save, in camp after the last beacon. The debt lives in progress and is written together with the beacon:
// close the game on the way home, and the credits play on the next entry to camp.
import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';

const LAST = '5-3';
declare module '../../core/types.ts' { interface ProfileParts { /** due: not shown yet. No section: the last beacon was not reached, or was reached before the section existed. */ credits?: 'due' | 'seen' } }

/** The last beacon lit for the first time. Call before writing. */
export function owe(s: Sim, e: GameEvent): void {
  if (e.type === 'beacon' && e.first && e.level === LAST) s.w.profile.parts.credits ??= 'due';
}
export const owed = (s: Sim): boolean => s.w.run.kind === 'camp' && s.w.profile.parts.credits === 'due';
export const paid = (s: Sim): void => { s.w.profile.parts.credits = 'seen'; };
