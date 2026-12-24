import type { Sim } from '../../core/api.ts';
import type { Difficulty, Profile } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { DIFFICULTY } from '../../data/rules.ts';
import { count, icons, picture, svg, WORDS } from '../kit/index.ts';

const VERBS: Record<string, string> = {
  chest: 'Открыть', rest: 'Отдохнуть', note: 'Прочитать', stash: 'Забрать', mound: 'Копать', lever: 'Потянуть', deadlamp: 'Зажечь', rescue: 'Помочь', offer: 'Протянуть фонарь', descent: 'Спуститься', beacon: 'Зажечь маяк',
  watchfire: 'Зажечь', 'forest.firepit': 'Разжечь', 'forest.lift': 'Поднять', 'forest.cocoon': 'Разрезать', 'swamp.rescue': 'Помочь', 'swamp.bell': 'Ударить', 'mines.rescue': 'Помочь', 'mines.signal': 'Пустить', 'mines.switch': 'Перевести',
  'mines.singer.0': 'Тронуть', 'mines.singer.1': 'Тронуть', 'mines.singer.2': 'Тронуть', 'mines.singer.3': 'Тронуть',
  'pass.brazier': 'Разжечь', 'pass.rescue': 'Помочь', 'pass.mirror': 'Повернуть', 'city.window': 'Зажечь', 'city.tram-light': 'Включить свет',
  'owl.brazier': 'Разжечь', 'city.lamp': 'Зажечь', 'snuffer.offer': 'Протянуть фонарь',
};
/** Слово у клавиши действия. Свой предмет уровня называет его строкой data.text['use.<предмет>']. */
export const verb = (def: string): string => data.text[`use.${def}`] ?? VERBS[def] ?? 'Действие';

export const difficultyName = (d: Difficulty): string => DIFFICULTY[d].name;
export function placeName(run: Sim['w']['run']): string {
  if (run.kind === 'camp') return 'Лагерь';
  if (run.kind === 'abyss') return `Бездна, этаж ${run.level.replace(/\D/g, '')}`;
  const name = data.levels[run.level]?.name ?? 'Неизвестное место';
  return run.kind === 'trial' ? `Испытание: ${name}` : name;
}

const PEOPLE: Record<string, [name: string, what: string]> = {
  zahar: ['Захар', 'Кузнец ждёт у костра'], galka: ['Галка', 'Торговка приехала в лагерь'], myata: ['Мята', 'Травница заварила чай'], iskra: ['Искра', 'Огранщица разложила стёкла'], tihon: ['Тихон', 'Проводник греется у огня'], ignat: ['Игнат', 'Смотритель сел у костра'],
};
const SERVICES: Record<string, [string, string]> = {
  'service:upgrade': ['Улучшение вещей', 'У Захара'], 'service:scrap': ['Разбор вещей', 'В сумке и у Захара'], 'service:transfer': ['Переплавка', 'У Захара'], 'service:shop': ['Лавка', 'У Галки'], 'service:potions': ['Новые зелья', 'У Мяты'],
  'shop:artifacts': ['Артефакты в лавке', 'У Галки'], 'service:recut': ['Перековка чар', 'У Искры'], 'service:trials': ['Испытания дня', 'У Тихона'], 'service:abyss': ['Бездна', 'Спуск у Игната'],
  'camp:map': ['Карта мира', 'На доске в лагере'], 'camp:dummy': ['Чучело', 'На поляне'], 'slot:2': ['Второе место для артефакта', 'В инвентаре'], 'slot:3': ['Третье место для артефакта', 'В инвентаре'],
};
export interface Line { icon: HTMLElement; title: string; text: string }
/** Кто сел к костру, рассказывают титры. */
export const LATE: readonly string[] = ['person:ignat', 'service:abyss'];
/** До титров об этом молчат карта, «Открылось» и итоги. */
export const secret = (p: Profile, key: string): boolean => LATE.includes(key) && (p.parts.credits === 'due' || !p.unlocked.includes(key));
const sign = (id: string): HTMLElement => svg(icons[id], 'picture p48');
/** Значки того, что открылось. Нет в списке: молоточек. */
const SIGNS: Record<string, string> = { 'service:scrap': 'ember', 'service:transfer': 'level', 'service:shop': 'bag', 'service:potions': 'resin', 'shop:artifacts': 'artifact', 'service:recut': 'lens', 'service:trials': 'clock', 'service:abyss': 'skull', 'camp:map': 'world', 'camp:dummy': 'sword', 'slot:2': 'artifact', 'slot:3': 'artifact' };

/** Строка «открылось» по ключу из campaign.news: 'person:zahar', 'lens:heat', 'achievement:dodger'. null: игроку такое не показывают. */
export function newsLine(key: string): Line | null {
  const [kind, id] = key.split(':'), known = SERVICES[key];
  if (known) return { icon: sign(SIGNS[key] ?? 'tool'), title: known[0], text: known[1] };
  switch (kind) {
    case 'reward': return { icon: sign('ember'), title: 'Награда дня', text: `${count(Number(id), WORDS.ember)} и редкая вещь` };
    case 'key': return { icon: sign('key'), title: 'Ключ от сундука Тихона', text: 'Все три испытания дня пройдены. Сундук у доски' };
    case 'person': return PEOPLE[id] ? { icon: picture('person', id, 48), title: PEOPLE[id][0], text: PEOPLE[id][1] } : null;
    case 'lens': return data.lenses[id] ? { icon: picture('lens', id, 48), title: `Линза «${data.lenses[id].name}»`, text: data.lenses[id].about } : null;
    case 'artifact': return data.artifacts[id] ? { icon: picture('artifact', id, 48), title: data.artifacts[id].name, text: data.artifacts[id].about } : null;
    case 'world': return id in data.worlds ? { icon: sign('world'), title: data.worlds[id as keyof typeof data.worlds].name, text: 'Новая дорога на карте' } : null;
    case 'difficulty': return id in DIFFICULTY ? { icon: sign('skull'), title: `Сложность «${difficultyName(id as Difficulty)}»`, text: 'Враги сильнее, находки лучше' } : null;
    case 'decor': return data.decor[id] ? { icon: sign('star'), title: data.decor[id].name, text: 'Украшение лагеря' } : null;
    case 'achievement': return data.achievements[id] ? { icon: sign('star'), title: `«${data.achievements[id].name}»`, text: data.achievements[id].about } : null;
    default: return null;
  }
}
/** Что важнее, то выше: награда и люди, дела лагеря, вещи, дороги. Достижения и украшения последними. */
const ORDER = ['reward', 'key', 'person', 'service', 'camp', 'shop', 'slot', 'lens', 'artifact', 'world', 'difficulty', 'achievement'];
/** Все строки «Что нового» по важности. Украшения делят одну. */
export function newsLines(keys: readonly string[]): Line[] {
  const rank = (key: string): number => { const i = ORDER.indexOf(key.split(':')[0]); return i < 0 ? ORDER.length : i; };
  const decor = keys.filter((k) => k.startsWith('decor:') && newsLine(k)), rest = decor.length > 1 ? keys.filter((k) => !decor.includes(k)) : keys;
  const lines = [...rest].sort((a, b) => rank(a) - rank(b)).map(newsLine).filter((l) => !!l);
  if (decor.length > 1) lines.push({ icon: sign('star'), title: 'Украшения лагеря', text: decor.map((k) => data.decor[k.slice(6)].name).join(', ') });
  return lines;
}
