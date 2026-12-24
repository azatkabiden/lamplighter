import type { ArtifactDef, CharmDef, LensDef, PotionDef } from './types.ts';
import { byId } from './units.ts';

type Steps = [number, number, number];
const charm = (slot: CharmDef['slot']) => (id: string, name: string, about: string, levels: Record<string, Steps>): CharmDef => ({ id, name, slot, levels, about });
const m = charm('melee'), r = charm('ranged'), a = charm('armor');
const flat = (v: number): Steps => [v, v, v];

/** В about имя в скобках заменяется числом ступени из levels. */
export const charms = byId<CharmDef>([
  m('sharp', 'Острота', 'Урон +{damage}.', { damage: [0.05, 0.1, 0.15] }),
  m('tempo', 'Темп', 'Скорость ударов +{speed}.', { speed: [0.05, 0.1, 0.15] }),
  m('precise', 'Точность', 'Шанс крита +{crit}.', { crit: [0.1, 0.2, 0.3] }),
  m('finale', 'Финал', 'Последний удар серии +{damage}.', { damage: [0.12, 0.24, 0.36] }),
  m('coal', 'Уголь', '{chance} ударов поджигают на 90% урона удара.', { chance: [0.15, 0.25, 0.35], fire: flat(0.9) }),
  m('frost', 'Иней', '{chance} ударов дают заряд холода.', { chance: [0.15, 0.25, 0.35] }),
  m('venom', 'Отрава', '{chance} ударов дают заряд яда.', { chance: [0.1, 0.2, 0.3] }),
  m('sweep', 'Размах', 'Площадь +{area}, урон +{damage}.', { area: [0.06, 0.12, 0.18], damage: [0.02, 0.04, 0.05] }),
  m('life-spark', 'Искра жизни', 'Взмах, задевший врага, возвращает {heal} здоровья.', { heal: [0.003, 0.005, 0.007] }),
  m('execute', 'Казнь', 'По врагам ниже 30% здоровья +{damage}.', { damage: [0.15, 0.3, 0.45], below: flat(0.3) }),
  m('opener', 'Первый удар', 'По врагам выше 80% здоровья +{damage}.', { damage: [0.2, 0.4, 0.6], above: flat(0.8) }),
  m('lantern-steel', 'Фонарная сталь', 'Вспышка копится на {gain} быстрее, после неё 5 с урон +{damage}.', { gain: [0.1, 0.2, 0.3], damage: [0.15, 0.3, 0.45], time: flat(5) }),

  r('aim', 'Меткость', 'Урон +{damage}.', { damage: [0.06, 0.12, 0.18] }),
  r('stock', 'Запасливость', 'Запас +{ammo}, заряды возвращаются на {back} быстрее.', { ammo: [0.15, 0.3, 0.45], back: [0.1, 0.2, 0.3] }),
  r('ricochet', 'Рикошет', '{chance}, что снаряд отскочит в соседа до 5 м с 50% урона.', { chance: [0.15, 0.3, 0.45], radius: flat(5), share: flat(0.5) }),
  r('pierce', 'Пробой', 'Пробивает ещё одну цель с {share} урона.', { share: [0.4, 0.6, 0.8], targets: flat(1) }),
  r('fuel', 'Горючее', '{chance} выстрелов поджигают на 40% урона выстрела.', { chance: [0.4, 0.7, 1], fire: flat(0.4) }),
  r('ice-tip', 'Ледяной наконечник', '{chance} выстрелов дают холод.', { chance: [0.2, 0.35, 0.5] }),
  r('farsight', 'Дальнозоркость', 'Дальше 6 м урон +{damage}.', { damage: [0.08, 0.15, 0.2], from: flat(6) }),
  r('quick-hands', 'Быстрые руки', 'Темп и натяжение +{speed}.', { speed: [0.07, 0.14, 0.21] }),
  r('mark', 'Метка', '{chance} попаданий вешают Свет.', { chance: [0.25, 0.5, 1] }),

  a('tough', 'Крепость', 'Здоровье +{health}.', { health: [0.06, 0.12, 0.18] }),
  a('temper', 'Закалка', 'Получаемый урон −{taken}.', { taken: [0.04, 0.08, 0.12] }),
  a('light-step', 'Лёгкий шаг', 'Бег +{move}.', { move: [0.03, 0.06, 0.09] }),
  a('nimble', 'Увёртка', 'Перекат восстанавливается на {rate} быстрее.', { rate: [0.1, 0.2, 0.3] }),
  a('second-wind', 'Второе дыхание', 'Вне боя {regen} здоровья в секунду, искры лечат на {spark} больше.', { regen: [0.005, 0.01, 0.015], spark: [0.2, 0.4, 0.6] }),
  a('thorns', 'Шипы', 'Возвращает {share} ближнего урона.', { share: [0.25, 0.5, 0.75] }),
  a('mastery', 'Мастерство', 'Перезарядка артефактов −{rate}.', { rate: [0.05, 0.1, 0.15] }),
  a('bounty', 'Щедрость', 'Угольки +{embers}.', { embers: [0.04, 0.08, 0.12] }),
  a('calm', 'Спокойствие', 'Состояния на тебе короче на {time}.', { time: [0.15, 0.3, 0.45] }),
]);

const artifact = (id: string, name: string, cooldown: number, about: string, numbers: Record<string, number>, joke = ''): ArtifactDef => ({ id, name, cooldown, about, joke, numbers });
/** damage и урон в секунду для Силы 0. reach: как далеко можно бросить, 0 под собой. */
export const artifacts = byId<ArtifactDef>([
  artifact('top', 'Волчок-приманка', 21, 'Крутится 5 с и отвлекает врагов в 7 м, кроме боссов.', { reach: 6, radius: 7, time: 5 }, 'Проще смотреть, чем драться.'),
  artifact('bell', 'Ледяной колокол', 22, '3 заряда холода всем в 5 м.', { radius: 5, stacks: 3 }, 'Звонить осторожно.'),
  artifact('fireflies', 'Светлячки', 25, '4 помощника на 8 с.', { count: 4, damage: 4, time: 8, radius: 7 }, 'Работают за свет и спасибо.'),
  artifact('hook', 'Крюк', 10, 'Мелких тянет к тебе, к крупным тянет тебя.', { reach: 9, time: 0.3 }, 'Кто тяжелее, тот и прав.'),
  artifact('thunder-jar', 'Банка грома', 16, 'Молния прыгает на 4 врагов.', { reach: 9, damage: 60, targets: 4, falloff: 0.2, radius: 6 }, 'Банку не трясти. Ну, потряси.'),
  artifact('tar', 'Бочонок смолы', 18, 'Лужа 4 м на 8 с замедляет и горит от огня.', { reach: 8, radius: 4, time: 8, slow: 0.3, burn: 5, damage: 7 }, 'Отстирывается к следующей весне.'),
  artifact('owl-feather', 'Перо совы', 20, '4 с бега +30%, перекаты не тратятся.', { time: 4, move: 0.3 }, 'Сова потеряла. Сова ищет.'),
  artifact('mirror', 'Зеркальце', 15, '1,5 с отражает снаряды и половину ближнего урона.', { time: 1.5, melee: 0.5 }, 'Кто кидал, тому и прилетит.'),
  artifact('seed', 'Семечко', 24, 'В 2 м перед тобой вырастает куст-стена 5 м на 6 с.', { distance: 2, length: 5, thickness: 0.8, time: 6 }, 'Растёт быстрее лагерных слухов.'),
  artifact('hourglass', 'Песочные часы', 35, '3 с враги и снаряды вдвое медленнее, стражи и боссы на 20%.', { time: 3, slow: 0.5, boss: 0.2 }, 'Песок не спешит. Враги тоже.'),
  artifact('warm-stone', 'Тёплый камень', 30, 'Круг 4 м под тобой на 6 с лечит 3% в секунду.', { reach: 0, radius: 4, time: 6, heal: 0.03 }, 'Кот признал. Проверка пройдена.'),
  artifact('drum', 'Барабан', 28, '8 с скорость ударов +25%.', { time: 8, speed: 0.25 }, 'Соседи против. Это и есть враги.'),
  artifact('burrow', 'Кротовая нора', 14, 'Две норы на 12 с: вошёл в одну, вышел из другой.', { time: 12, reach: 10 }, 'Крот не против, вытри лапы.'),
  artifact('glow-jar', 'Банка светлячков', 20, 'Бросок: в круге 5 м враги под Светом 6 с.', { radius: 5, time: 6, reach: 10 }, 'Жильцы просят дырочки в крышке.'),
]);

/** Круг вспышки и цена заряда: FLASH в rules. */
export const lenses = byId<LensDef>([
  { id: 'plain', name: 'Обычная линза', boss: '', damage: 60, push: 2, about: 'Отталкивает врагов.', numbers: {} },
  { id: 'heat', name: 'Жар', boss: 'stump', damage: 45, push: 0, about: 'Поджигает на 4 с.', numbers: { time: 4 } },
  { id: 'tide', name: 'Прилив', boss: 'toad', damage: 35, push: 5, about: 'Отбрасывает на 5 м и замедляет на 4 с.', numbers: { time: 4, slow: 0.3 } },
  { id: 'prism', name: 'Призма', boss: 'drill', damage: 45, push: 0, about: '5 лучей, отражаются от стен один раз.', numbers: { rays: 5, bounce: 1, perTarget: 2, reach: 12, width: 0.6 } },
  { id: 'rime', name: 'Иней', boss: 'owl', damage: 25, push: 0, about: 'Сразу 4 заряда холода.', numbers: { stacks: 4 } },
  { id: 'sunrise', name: 'Рассвет', boss: 'snuffer', damage: 30, push: 0, about: 'Круг света 5 с лечит 3% в секунду.', numbers: { time: 5, heal: 0.03 } },
]);

/** Перезарядка у всех 25 с. */
export const potions = byId<PotionDef>([
  { id: 'resin', name: 'Живица', heal: 0.6, time: 1, about: 'Лечит 60% за секунду.', numbers: { cooldown: 25 } },
  { id: 'mint-ice', name: 'Мятный лёд', heal: 0.4, time: 1, about: 'Лечит 40%, снимает и 6 с не пускает состояния.', numbers: { cooldown: 25, immune: 6 } },
  { id: 'boiler', name: 'Кипяток', heal: 0.35, time: 1, about: 'Лечит 35%, 5 с бег +20%.', numbers: { cooldown: 25, move: 0.2, speedTime: 5 } },
  { id: 'long-tea', name: 'Долгий чай', heal: 0.8, time: 8, about: 'Лечит 80% за 8 с, прерывается ударом.', numbers: { cooldown: 25, breaks: 1 } },
]);
