import type { Difficulty } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { DIFFICULTY } from '../../data/rules.ts';
import { num } from '../kit/index.ts';
import type { Card, Entered, Place } from './host.ts';

export const LEVELS = Object.values(data.levels).sort((a, b) => a.number - b.number);
export const difficultyName = (d: Difficulty): string => DIFFICULTY[d]?.name ?? 'Неизвестная сложность';
const BEACONS = ['маяк', 'маяка', 'маяков'] as const;
export const beacons = (n: number): string => { const t = n % 100, l = n % 10; return `${num(n)}\u00a0${BEACONS[t > 10 && t < 15 ? 2 : l === 1 ? 0 : l > 1 && l < 5 ? 1 : 2]}`; };

/** Какой мир рисовать. Уровень из другой версии игры: лес. */
export const placeOf = (c: Pick<Card, 'kind' | 'level'>): Place => (c.kind === 'camp' ? 'camp' : c.kind === 'abyss' ? 'abyss' : data.levels[c.level]?.world ?? 'forest');
export function cardPlace(c: Pick<Card, 'kind' | 'level'>): string {
  if (c.kind === 'camp') return 'Лагерь';
  if (c.kind === 'abyss') return `Бездна, этаж ${num(Number(c.level.replace(/\D/g, '')))}`;
  return `${c.kind === 'trial' ? 'Испытание: ' : ''}${data.levels[c.level]?.name ?? 'Неизвестное место'}`;
}
/** Время в дороге: 7 мин, 1 ч 12 мин, 131 ч. */
export function spent(seconds: number): string {
  const m = Math.max(0, Math.floor(seconds / 60)), h = Math.floor(m / 60);
  return h >= 100 ? `${num(h)}\u00a0ч` : h ? `${h}\u00a0ч${m % 60 ? ` ${m % 60}\u00a0мин` : ''}` : m ? `${m}\u00a0мин` : 'меньше минуты';
}
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
/** Когда сохранено: «сегодня в 18:05», «12 мая», «12 мая 2025». */
export function when(ms: number, now = Date.now()): string {
  const a = new Date(ms), b = new Date(now), day = (d: Date): number => Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 864e5), ago = day(b) - day(a);
  if (!ms || Number.isNaN(a.getTime())) return 'неизвестно когда';
  const time = `в\u00a0${a.getHours()}:${String(a.getMinutes()).padStart(2, '0')}`;
  if (ago === 0) return `сегодня ${time}`;
  if (ago === 1) return `вчера ${time}`;
  return `${a.getDate()}\u00a0${MONTHS[a.getMonth()]}${a.getFullYear() === b.getFullYear() ? '' : ` ${a.getFullYear()}`}`;
}

/** Почему место не открылось и что делать. */
export const REFUSAL: Record<Exclude<Entered, 'ok'>, { title: string; text: string; again?: boolean }> = {
  busy: { title: 'Место занято другим окном', text: 'Эта игра уже открыта в другом окне. Закрой его и попробуй снова: прогресс цел.', again: true },
  future: { title: 'Сохранение новее игры', text: 'Его записала более новая версия. Обнови игру, и оно откроется. Файл не тронут.' },
  broken: { title: 'Сохранение испорчено', text: 'Ни файл, ни его копии не читаются. Место можно освободить на экране сохранений.' },
  error: { title: 'Файл не читается', text: 'Диск не отдал сохранение. Оно может быть цело: попробуй ещё раз.', again: true },
  empty: { title: 'Место уже пусто', text: 'Сохранение удалили в другом окне. Можно начать здесь новую игру.' },
  taken: { title: 'Место уже занято', text: 'В нём появилось сохранение из другого окна. Оно не тронуто.' },
};
