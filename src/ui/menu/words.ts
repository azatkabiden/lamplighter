import { t } from '../../core/text.ts';
import { forms, language } from '../../core/text.ts';
import type { Difficulty } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { DIFFICULTY } from '../../data/rules.ts';
import { count, dayOf, num } from '../kit/index.ts';
import type { Card, Entered, Place } from './host.ts';

export const LEVELS = Object.values(data.levels).sort((a, b) => a.number - b.number);
export const difficultyName = (d: Difficulty): string => DIFFICULTY[d]?.name ?? t('Unknown difficulty');
const BEACONS = forms('beacon', 'beacons');
export const beacons = (n: number): string => count(n, BEACONS);

/** Which world to draw. A level from another game version: forest. */
export const placeOf = (c: Pick<Card, 'kind' | 'level'>): Place => (c.kind === 'camp' ? 'camp' : c.kind === 'abyss' ? 'abyss' : data.levels[c.level]?.world ?? 'forest');
export function cardPlace(c: Pick<Card, 'kind' | 'level'>): string {
  if (c.kind === 'camp') return t('Camp');
  if (c.kind === 'abyss') return t`The Abyss, floor ${num(Number(c.level.replace(/\D/g, '')))}`;
  return `${c.kind === 'trial' ? t('Trial: ') : ''}${data.levels[c.level]?.name ?? t('Unknown place')}`;
}
/** Time on the road: 7 min, 1 h 12 min, 131 h (in Russian). */
export function spent(seconds: number): string {
  const m = Math.max(0, Math.floor(seconds / 60)), h = Math.floor(m / 60);
  return h >= 100 ? t`${num(h)}\u00a0h` : h ? t`${h}\u00a0h${m % 60 ? t` ${m % 60}\u00a0min` : ''}` : m ? t`${m}\u00a0min` : t('less than a minute');
}
/** When saved: "today at 18:05", "May 12", "May 12, 2025" (in Russian). */
export function when(ms: number, now = Date.now()): string {
  const a = new Date(ms), b = new Date(now), day = (d: Date): number => Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 864e5), ago = day(b) - day(a);
  if (!ms || Number.isNaN(a.getTime())) return t('at an unknown time');
  const time = t`at\u00a0${a.getHours()}:${String(a.getMinutes()).padStart(2, '0')}`;
  if (ago === 0) return t`today ${time}`;
  if (ago === 1) return t`yesterday ${time}`;
  return `${dayOf(a.getMonth() + 1, a.getDate())}${a.getFullYear() === b.getFullYear() ? '' : `${language() === 'ru' ? '' : ','} ${a.getFullYear()}`}`;
}

/** Why the slot didn't open and what to do. */
export const REFUSAL: Record<Exclude<Entered, 'ok'>, { title: string; text: string; again?: boolean }> = {
  busy: { title: t('Slot is in use by another window'), text: t('This game is already open in another window. Close it and try again: your progress is safe.'), again: true },
  future: { title: t('Save is newer than the game'), text: t("It was saved by a newer version. Update the game and it will open. The file wasn't touched.") },
  broken: { title: t('Save is damaged'), text: t('Neither the file nor its copies will open. You can free the slot on the saves screen.') },
  error: { title: t("File can't be read"), text: t("The disk didn't give up the save. It may be intact: try again."), again: true },
  empty: { title: t('Slot is already empty'), text: t('The save was deleted in another window. You can start a new game here.') },
  taken: { title: t('Slot is already taken'), text: t("A save from another window has appeared in it. It wasn't touched.") },
};
