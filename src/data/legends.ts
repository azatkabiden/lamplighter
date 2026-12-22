import type { Legend } from './types.ts';
import { byId } from './units.ts';

type Row = [id: string, name: string, family: string, from: Legend['difficulty'], about: string, numbers: Record<string, number>, joke?: string];
const rows = (slot: Legend['slot'], list: Row[]): Legend[] =>
  list.map(([id, name, family, difficulty, about, numbers, joke = '']) => ({ id, name, slot, family, difficulty, about, joke, numbers }));

/** Доли урона share считаются от урона удара, если не сказано иное. radius, reach в метрах, time, window, cooldown в секундах. */
export const legends = byId<Legend>([
  ...rows('melee', [
    // damage: урон огня в секунду для Силы 0, как у смолы.
    ['forge', 'Горн', 'hammer', 'dusk', 'Третий удар оставляет горящую землю на 4 с.', { radius: 2.5, time: 4, damage: 8 }],
    ['deep-breath', 'Тяжёлый вздох', 'hammer', 'night', 'Держи замах: круг шире, урон до +40%.', { hold: 1.5, radius: 5, damage: 0.4 }],
    ['dawn', 'Рассветный', 'sword', 'dusk', 'Третий удар пускает волну света на 7 м по тем, кого не задел.', { reach: 7, width: 2, speed: 14, share: 0.5 }],
    ['debt', 'Долг', 'sword', 'dark', 'Перекат сквозь атаку: следующий удар вдвое сильнее.', { mul: 2, window: 2 }],
    ['whisper', 'Шёпот и Крик', 'daggers', 'dusk', 'Каждый 6-й удар бьёт ещё раз всех недавно раненных.', { every: 6, share: 0.6, window: 3, radius: 6 }],
    // damage: яд считается как от удара с такой базой.
    ['wasp', 'Осиное жало', 'daggers', 'night', 'Перекат сквозь врага накладывает 2 яда.', { stacks: 2, damage: 10 }],
    ['needle', 'Маячная игла', 'spear', 'dusk', 'Последний удар бросает копьё на 9 м, оно вернётся само.', { reach: 9, speed: 18 }],
    ['hitch', 'Коновязь', 'spear', 'dark', 'Третий удар прибивает врага к земле, соседи получают часть его урона.', { pin: 1.5, share: 0.3, radius: 3 }, 'Кони не жаловались. Кони ушли.'],
    ['harvest', 'Жатва', 'scythe', 'dusk', 'Третий удар притягивает врагов в 5 м.', { radius: 5, stop: 1.5, time: 0.3 }],
    ['moon-sickle', 'Лунный серп', 'scythe', 'night', 'Каждый убитый за удар ускоряет следующий на 8%, до 40%.', { speed: 0.08, max: 0.4 }],
    ['woodcutter', 'Лесоруб', 'axe', 'dusk', 'Удар по одной цели подряд +6%, до 18%.', { damage: 0.06, max: 0.18 }],
    ['two-smokes', 'Два дыма', 'axe', 'dark', 'Третий удар повторяется эхом через 0,4 с.', { delay: 0.4, share: 0.3 }],
    ['easter-smoke', 'Пасхальный дым', 'censer', 'dusk', 'Дым остаётся на 3 с, враги в нём бьют на 15% слабее.', { time: 3, radius: 2.5, weaken: 0.15 }],
    ['constellation', 'Созвездие', 'censer', 'night', 'После серии кадило 3 с летает вокруг.', { time: 3, every: 0.5, share: 0.35, radius: 3.2 }],
    ['ember-fists', 'Жар-кулаки', 'gloves', 'dusk', 'Полная серия поджигает руки: 5 с удары жгут.', { time: 5 }],
    ['thunderclap', 'Гром ладоней', 'gloves', 'dark', 'Последний удар хлопком оглушает в 3 м, раз в 7 с.', { radius: 3, stun: 1, cooldown: 7 }],
  ]),
  ...rows('ranged', [
    ['fan', 'Веер', 'bow', 'dusk', 'Вблизи 5 стрел, дальше 8 м одна точная +25%.', { arrows: 5, share: 0.45, from: 8, damage: 0.25, spread: 0.7 }],
    ['thread', 'Нить', 'bow', 'night', 'Стрелы связывают двух врагов: урон одного достаётся и другому.', { share: 0.3, time: 5, radius: 8 }],
    ['clockmaker', 'Часовщик', 'crossbow', 'dusk', 'Третья очередь подряд не тратит заряд.', { every: 3, window: 2 }],
    ['nail-puller', 'Гвоздодёр', 'crossbow', 'dark', 'Болты застревают, ближний удар взрывает их.', { share: 0.6, max: 6, time: 10 }],
    ['pumpkin', 'Тыквач', 'sling', 'dusk', 'Бомба распадается на 4 малых.', { count: 4, share: 0.35, radius: 1.5, distance: 2 }],
    ['firefly', 'Светляк', 'sling', 'night', 'Бомба сначала светит 2 с и притягивает мелких.', { time: 2, radius: 5, light: 4 }],
    ['wick', 'Фитиль', 'wand', 'dusk', 'Луч поджигает землю под собой на 2 с.', { time: 2, width: 1, damage: 8 }],
    // damage: доля урона луча за секунду.
    ['north-wire', 'Северный провод', 'wand', 'dark', '1,5 с на одной цели: молния по 5 врагам.', { hold: 1.5, targets: 5, damage: 1, radius: 7 }],
    ['moon-pair', 'Луна и Месяц', 'disc', 'dusk', 'Диск 1 с кружит у прицела перед возвратом.', { time: 1, every: 0.5, share: 0.5, radius: 1.5 }],
    ['galka-boomerang', 'Бумеранг Галки', 'disc', 'night', 'Пойманный диск следующим броском +10%, до 30%.', { damage: 0.1, max: 0.3 }],
  ]),
  ...rows('armor', [
    ['first-fire', 'Первый огонь', 'cloak', 'dusk', 'После вспышки 5 с удары светят и лечат на 0,5%.', { time: 5, heal: 0.005 }],
    ['ignat-cloak', 'Плащ Игната', 'cloak', 'dark', 'Вспышку можно держать: два заряда.', { charges: 1 }],
    ['draft', 'Сквозняк', 'jacket', 'dusk', 'Перекат оставляет двойника, враги бьют его 1 с.', { time: 1, radius: 7 }],
    ['blank-letter', 'Письмо без адреса', 'jacket', 'night', '3 с без урона: +10% бега и урона, спадает от удара.', { wait: 3, move: 0.1, damage: 0.1 }],
    ['stone-word', 'Каменное слово', 'shell', 'dusk', 'Стоишь 1 с: −20% урона, пока не сдвинешься.', { wait: 1, taken: 0.2 }],
    ['beacon-door', 'Дверь маяка', 'shell', 'dark', 'Смертельный удар оставляет одно здоровье и 2 с неуязвимости.', { cooldown: 30, safe: 2 }, 'Закрывается с первого раза.'],
    ['evening-bell', 'Вечерний звон', 'chain', 'dusk', 'Отброс ещё и замедляет, раз в 5 с.', { cooldown: 5, slow: 0.3, time: 3 }],
    ['third-blow', 'Третий удар', 'chain', 'night', 'Каждый третий полученный удар возвращает врагу 200%.', { every: 3, share: 2 }],
    ['wolf-shadow', 'Волчья тень', 'hunter', 'dusk', 'Первый выстрел после переката +40%.', { damage: 0.4 }],
    ['good-hunt', 'Добрая охота', 'hunter', 'dark', 'Убитый выстрелом возвращает 2 заряда.', { ammo: 2 }],
    ['mint-wind', 'Мятный ветер', 'herbalist', 'dusk', 'Зелье лечит и снимает состояния волной, замедляя врагов.', { radius: 5, slow: 0.3, time: 3 }],
    ['tea-for-two', 'Чай на двоих', 'herbalist', 'night', 'Зелье можно пить с полным здоровьем: щит 30% на 8 с.', { shield: 0.3, time: 8 }],
    ['last-lamp', 'Последняя лампа', 'miner', 'dusk', 'Ниже 30% здоровья вокруг свет: враги в нём бьют на 20% слабее.', { below: 0.3, radius: 4, weaken: 0.2 }],
    ['bedrock', 'Порода', 'miner', 'dark', 'Каждый элитный за вылазку +4% здоровья, до 20%.', { health: 0.04, max: 0.2 }],
    ['short-circuit', 'Короткое замыкание', 'mantle', 'dusk', 'Применение артефакта пускает искру по 4 врагам.', { targets: 4, damage: 25, radius: 7 }],
    ['fox-stars', 'Созвездие лиса', 'mantle', 'night', 'Третий артефакт за 10 с перезаряжается сразу.', { count: 3, window: 10, cooldown: 20 }, 'Хвост считается за три звезды.'],
  ]),
]);
