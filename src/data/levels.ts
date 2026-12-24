import type { World5 } from '../core/types.ts';
import type { LevelDef, UnlockDef, WorldDef } from './types.ts';
import { byId } from './units.ts';

const DUSK = [1, 4, 7, 10, 14, 17, 20, 23, 26, 29, 32, 36, 39, 42, 45];
/** number: порядок уровня с 0. */
const level = (number: number, world: World5, name: string, special: string, guard: string, boss: string, rescue = '', numbers: Record<string, number> = {}, pieces: string[] = []): LevelDef => ({
  id: `${Math.floor(number / 3) + 1}-${(number % 3) + 1}`, number, name, world, special, guard, boss, rescue, numbers,
  power: { dusk: DUSK[number], night: 45 + 2.5 * number, dark: 80 + 2.5 * number },
  pieces,
});

/** pieces заполняют тикеты миров. repeat: во сколько раз короче плот, клеть и лавина на повторе уровня. */
export const levels = byId<LevelDef>([
  // Уроки лежат в первом куске, поэтому вход у 1-1 один: docs/STORY.md, «Обучение».
  { ...level(0, 'forest', 'Старая тропа', 'Телега Захара опрокинута', 'kosolap', '', 'zahar', { quiet: 16 }), entry: 'forest.oldfire' },
  level(1, 'forest', 'Грибная низина', 'Шляпки пружинят, споры лечат на свету', 'matka', '', 'galka', { push: 4, heal: 0.02 }),
  level(2, 'forest', 'Сторожка лесника', 'Зажги четыре сторожевых огня из шести', '', 'stump', '', { fires: 6, need: 4 }),
  level(3, 'swamp', 'Гнилые мостки', 'Держи плот 60 с', 'omutnik', '', 'myata', { time: 60, repeat: 0.5 }),
  level(4, 'swamp', 'Затонувшая часовня', 'Три колокола опускают воду и открывают гати', 'zvonar', '', '', { bells: 3 }),
  level(5, 'swamp', 'Светлячковый омут', 'Светлячки показывают брод', '', 'toad'),
  level(6, 'mines', 'Подъёмник', 'Клеть: три остановки, три боя', 'prikazchik', '', 'iskra', { stops: 3, repeat: 0.5 }),
  level(7, 'mines', 'Поющая жила', 'Повтори мелодию из 4 нот, и стена разойдётся', 'hor', '', '', { notes: 4 }),
  level(8, 'mines', 'Глубокий забой', 'Переведи стрелку и пробей завал вагонеткой', '', 'drill'),
  level(9, 'pass', 'Канатная станция', 'Бой в едущем вагончике', 'konduktor', '', 'tihon'),
  level(10, 'pass', 'Белый скат', 'Лавина идёт 40 с, спасают укрытия', 'lavinschik', '', '', { time: 40, repeat: 0.5 }),
  level(11, 'pass', 'Обсерватория', 'Поверни 3 зеркала на ледяную дверь', '', 'owl', '', { mirrors: 3 }),
  level(12, 'city', 'Нижние улицы', 'Трамвай едет, когда включён его свет', 'dvornik', ''),
  level(13, 'city', 'Часовая площадь', 'Стрелка часов метёт площадь', 'bliznetsy', '', '', { ten: 3, close: 0.8 }),
  { ...level(14, 'city', 'Башня', 'Этажи прежних миров, по бою на каждом', '', 'snuffer', '', {},
    // Башня: ни воды, ни рельсов, каждый кусок годится под парапет и вид вниз. Мансард нет: они уже есть в 5-2, а соседям положено делить не больше половины боёв.
    ['gatehouse', 'landing', 'dovecote', 'backyard', 'arcade', 'alleys', 'yard', 'market', 'roofs', 'terraces'].map((id) => `city.${id}`)), entry: 'city.gatehouse' },
]);

export const worlds = byId<WorldDef>([
  { id: 'forest', name: 'Сумеречный лес', boss: 'stump', foes: ['kustar', 'rogach', 'sporovik'], about: 'Кусты прячут врагов и тебя. Вспышка выдаёт всех.', numbers: {} },
  { id: 'swamp', name: 'Туманные топи', boss: 'toad', foes: ['utopets', 'golovastik', 'gnilushka'], about: 'Мелкая вода замедляет, пузыри газа взрываются от огня.',
    numbers: { shallowSlow: 0.25, gasRadius: 3, gasDamage: 14 } },
  { id: 'mines', name: 'Кристальные штольни', boss: 'drill', foes: ['oskolok', 'kamenschik', 'letuchka'], about: 'Темно. Удар зажигает кристалл, вагонетки сбивают всех.',
    numbers: { sight: 9, crystalTime: 12, cartFoe: 0.4, cartElite: 0.1, cartBig: 0.06, cartHero: 0.25, rockDamage: 14 } },
  { id: 'pass', name: 'Снежный перевал', boss: 'owl', foes: ['snezhnik', 'ledorub', 'vyuga'], about: 'Порывы толкают и копят холод, жаровни греют и поджигают оружие.',
    numbers: { gustFrom: 20, gustTo: 30, gustTime: 3, wind: 2, brazierFire: 8 } },
  { id: 'city', name: 'Город погасших окон', boss: 'snuffer', foes: ['ten', 'maneken', 'fonarnik'], about: 'Живая тень повторяет твой удар. В свете окна её нет.',
    numbers: { shadowDelay: 1.5, shadowDamage: 10, shadowEvery: 2, windowWeaken: 0.15, windowTime: 20, hold: 1 } },
]);
/** Враги, которые встречаются везде. */
export const COMMON_FOES = ['shoroh', 'plevun', 'schitnik', 'svechkoduv'];

/** Что открывается, когда уровень пройден впервые. Ключи вида 'вид:что'; на сложности difficulty. */
export const unlocks: UnlockDef[] = [
  { level: '1-1', difficulty: 'dusk', gives: ['camp:map', 'person:zahar', 'service:upgrade', 'service:scrap', 'decor:flags', 'decor:bench'] },
  { level: '1-2', difficulty: 'dusk', gives: ['person:galka', 'service:shop'] },
  // Переплавка: BALANCE, «Угольки».
  { level: '1-3', difficulty: 'dusk', gives: ['lens:heat', 'world:swamp', 'camp:dummy', 'service:transfer'] },
  { level: '2-1', difficulty: 'dusk', gives: ['person:myata', 'service:potions', 'shop:artifacts'] },
  { level: '2-3', difficulty: 'dusk', gives: ['lens:tide', 'world:mines'] },
  { level: '3-1', difficulty: 'dusk', gives: ['person:iskra', 'service:recut'] },
  { level: '3-3', difficulty: 'dusk', gives: ['lens:prism', 'world:pass'] },
  { level: '4-1', difficulty: 'dusk', gives: ['person:tihon', 'service:trials'] },
  { level: '4-3', difficulty: 'dusk', gives: ['lens:rime', 'world:city'] },
  { level: '5-3', difficulty: 'dusk', gives: ['lens:sunrise', 'difficulty:night', 'service:abyss', 'person:ignat'] },
  { level: '5-3', difficulty: 'night', gives: ['difficulty:dark'] },
];
