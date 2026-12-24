// Титры: один раз на сохранение, в лагере после последнего маяка. Долг лежит в прогрессе и пишется вместе с маяком:
// закрыли игру по дороге домой, титры пойдут при следующем входе в лагерь.
import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';

const LAST = '5-3';
declare module '../../core/types.ts' { interface ProfileParts { /** due: ещё не показаны. Нет раздела: до последнего маяка не дошли или дошли до появления раздела. */ credits?: 'due' | 'seen' } }

/** Последний маяк зажжён впервые. Звать до записи. */
export function owe(s: Sim, e: GameEvent): void {
  if (e.type === 'beacon' && e.first && e.level === LAST) s.w.profile.parts.credits ??= 'due';
}
export const owed = (s: Sim): boolean => s.w.run.kind === 'camp' && s.w.profile.parts.credits === 'due';
export const paid = (s: Sim): void => { s.w.profile.parts.credits = 'seen'; };
