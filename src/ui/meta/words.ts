import type { Difficulty, Profile, World5 } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { num } from '../kit/index.ts';
import type { Forms } from '../kit/index.ts';

export const FORMS = {
  condition: ['условие', 'условия', 'условий'], floor: ['этаж', 'этажа', 'этажей'], gift: ['подарок', 'подарка', 'подарков'],
} satisfies Record<string, Forms>;

/** Название уровня, до которого герой дошёл, иначе только мир: дорогу вперёд книга не выдаёт. */
export function whereLevel(p: Profile, id: string): string {
  const level = data.levels[id];
  return !level ? 'Неизвестно где' : level.number <= p.beacons.dusk ? level.name : data.worlds[level.world].name;
}
export const whereWorld = (w: World5 | 'all'): string => (w === 'all' ? 'На всех дорогах' : data.worlds[w].name);

export const WEIGHT_WORD = { small: 'Мелкий', normal: 'Обычный', heavy: 'Тяжёлый' } as const;
export const DROPS_FROM: Record<Difficulty, string> = { dusk: 'Встречается с Сумерек', night: 'Встречается с Ночи', dark: 'Встречается только на Тьме' };
export const GROUP_WORD: Record<string, string> = { path: 'Путь', fight: 'Бой', items: 'Вещи', explore: 'Исследование', abyss: 'Бездна и испытания' };
export const TRIAL_WORD = ['Лёгкое', 'Среднее', 'Трудное'] as const;

/** Жители в том порядке, в каком приходят к костру. level: где ждут помощи. */
export const PEOPLE: { id: string; name: string; trade: string; about: string; love: string; level: string }[] = [
  { id: 'zahar', name: 'Захар', trade: 'Кузнец', about: 'Огромный, говорит шёпотом: боится разбудить кота. Улучшает вещи, разбирает лишние и переплавляет.', love: 'Металл и кот Уголёк', level: '1-1' },
  { id: 'galka', name: 'Галка', trade: 'Сорока-торговка', about: 'Ростом с ведро. Всё, что продаёт, «почти новое». Новый завоз после каждой завершённой вылазки.', love: 'Скидки и блестящее', level: '1-2' },
  { id: 'myata', name: 'Мята', trade: 'Травница', about: 'Быстрая, забывает закончить фразу. Заваривает четыре зелья, с собой помещается одно.', love: 'Чай и жабы', level: '2-1' },
  { id: 'iskra', name: 'Искра', trade: 'Огранщица', about: 'Точная, считает вслух. Перековывает чары на вещах.', love: 'Числа и музыка', level: '3-1' },
  { id: 'tihon', name: 'Тихон', trade: 'Проводник', about: 'Помнит, какими лавины были раньше. Каждый день находит три испытания.', love: 'Горы и чай из термоса', level: '4-1' },
  { id: 'ignat', name: 'Игнат', trade: 'Смотритель Бездны', about: 'Сухой и мягкий. Держит огонь у спуска, пока ты внизу.', love: 'Тишина и свободное место у костра', level: '5-3' },
];

/** через 3 ч 20 мин, через 5 мин, меньше чем через минуту. */
export function soon(seconds: number): string {
  const m = Math.ceil(seconds / 60), h = Math.floor(m / 60);
  return seconds < 60 ? 'меньше чем через минуту' : h ? `через ${num(h)}\u00a0ч${m % 60 ? ` ${m % 60}\u00a0мин` : ''}` : `через ${m}\u00a0мин`;
}
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
/** 2027-03-08 → 8 марта. */
export function dayName(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return MONTHS[m - 1] && d ? `${d}\u00a0${MONTHS[m - 1]}` : '';
}
