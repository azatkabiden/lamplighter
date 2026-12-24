// Слова заставки и титров. Подпись к картинке показывается всё её время.
import { bosses } from '../bosses.ts';
import { worlds } from '../levels.ts';

const names = (list: Readonly<Record<string, { name: string }>>): string[] => Object.values(list).map((x) => x.name);

/** Подписи четырёх картинок заставки, по порядку. */
export const intro: readonly string[] = [
  'Раньше маяки держали тепло. Зажигал их один фонарщик.',
  'К свету перестали выходить. Он всё равно шёл. Один.',
  'Потом погас последний маяк.',
  'Но фонарь ещё тёплый.',
];

/** Блок титров: заголовок и строки под ним. */
export interface Credit { head: string; lines: readonly string[] }
export const credits: { title: string; list: readonly Credit[]; end: string } = {
  title: 'Фонарщик',
  list: [
    { head: 'У костра сидят', lines: ['Захар, кузнец', 'Галка, торговка', 'Мята, травница', 'Искра, огранщица', 'Тихон, проводник'] },
    { head: 'Греются', lines: ['Уголёк', 'Пенка', 'Сугроб', 'Свечка'] },
    { head: 'Маяки снова горят', lines: names(worlds) },
    { head: 'Больше не гасят', lines: names(bosses) },
    { head: 'Свободное место держали для', lines: ['Игната, смотрителя'] },
    { head: 'Огонь зажигал', lines: ['тот, кто поднял фонарь'] },
  ],
  end: 'Свет держится, когда у огня собираются.',
};
/** Слова Игната у костра: пока подходит и когда сел. */
export const seat: readonly [ask: string, thanks: string] = ['Место свободно?', '…Спасибо.'];
/** Подсказка пропуска. */
export const skip = 'Держи любую клавишу, чтобы пропустить';
