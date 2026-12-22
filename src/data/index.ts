import type { GameData } from './types.ts';

const deg = (v: number): number => (v * 3.141592653589793) / 180;

/** Образцы строк. Полные таблицы кладёт T04, по файлу на таблицу. */
export const data: GameData = {
  melee: {
    sword: {
      id: 'sword', name: 'Меч', touch: 0.45, walk: 0.4,
      hits: [
        { damage: 15, time: 0.38, reach: 2.2, arc: deg(110), shape: 'sector' },
        { damage: 15, time: 0.38, reach: 2.2, arc: deg(110), shape: 'sector' },
        { damage: 22, time: 0.54, reach: 2.2, arc: deg(143), shape: 'sector' },
      ],
    },
    spear: {
      id: 'spear', name: 'Копьё', touch: 0.45, walk: 0.4,
      hits: [
        { damage: 18, time: 0.42, reach: 3.4, arc: deg(25), shape: 'sector' },
        { damage: 18, time: 0.42, reach: 3.4, arc: deg(25), shape: 'sector' },
        { damage: 26, time: 0.56, reach: 3.4, arc: deg(25), shape: 'sector' },
      ],
    },
  },
  ranged: {
    bow: { id: 'bow', name: 'Лук', mode: 'draw', damage: 20, drawnDamage: 44, time: 0.55, drawTime: 0.9, burst: 1, ammo: 12, ammoPerSwing: 0.5, speed: 24, range: 16, spread: 0, spreadMoving: 0, area: 0 },
  },
  armor: {
    cloak: { id: 'cloak', name: 'Плащ фонарщика', health: 1, move: 0 },
    shell: { id: 'shell', name: 'Панцирь смотрителя', health: 1.3, move: -0.08 },
    mantle: { id: 'mantle', name: 'Мантия искр', health: 0.85, move: 0 },
  },
  legends: {
    hitch: { id: 'hitch', name: 'Коновязь', slot: 'melee', family: 'spear', difficulty: 'dark', about: 'Третий удар прибивает врага к земле, соседи получают часть его урона.', joke: 'Кони не жаловались. Кони ушли.', numbers: { pin: 1.5, share: 0.3, radius: 3 } },
    'beacon-door': { id: 'beacon-door', name: 'Дверь маяка', slot: 'armor', family: 'shell', difficulty: 'dark', about: 'Смертельный удар оставляет одно здоровье и 2 с неуязвимости.', joke: 'Закрывается с первого раза.', numbers: { cooldown: 30, safe: 2 } },
    'fox-stars': { id: 'fox-stars', name: 'Созвездие лиса', slot: 'armor', family: 'mantle', difficulty: 'night', about: 'Третий артефакт за 10 с перезаряжается сразу.', joke: 'Хвост считается за три звезды.', numbers: { count: 3, window: 10, cooldown: 20 } },
  },
  artifacts: {
    bell: { id: 'bell', name: 'Ледяной колокол', cooldown: 22, about: '3 заряда холода всем в 5 м.', joke: 'Звонить осторожно.', numbers: { radius: 5, stacks: 3 } },
  },
  charms: {
    sharp: { id: 'sharp', name: 'Острота', slot: 'melee', levels: { damage: [0.05, 0.1, 0.15] }, about: 'Урон +{damage}.' },
    tough: { id: 'tough', name: 'Крепость', slot: 'armor', levels: { health: [0.06, 0.12, 0.18] }, about: 'Здоровье +{health}.' },
  },
  lenses: { plain: { id: 'plain', name: 'Обычная линза', boss: '', damage: 60, push: 2, about: 'Отталкивает врагов.', numbers: {} } },
  potions: { resin: { id: 'resin', name: 'Живица', heal: 0.6, time: 1, about: 'Лечит 60% за секунду.', numbers: { cooldown: 25 } } },
  foes: {
    shoroh: { id: 'shoroh', name: 'Шорох', world: 'all', weight: 'small', hp: 30, damage: 9, speed: 4.2, r: 0.35, attacks: ['shoroh.bite'], about: 'Прыгает и кусает.', weakness: 'Бей толпой.', numbers: {} },
    plevun: { id: 'plevun', name: 'Плевун', world: 'all', weight: 'normal', hp: 70, damage: 10, speed: 3, r: 0.45, attacks: ['plevun.spit'], about: 'Держится на 7–10 м.', weakness: 'Отбей снаряд.', numbers: { near: 7, far: 10 } },
  },
  guards: {},
  bosses: {},
  elites: { fast: { id: 'fast', name: 'Быстрый', from: 'dusk', bossAllowed: true, forbids: [], about: 'Скорость и темп +25%.', numbers: { rate: 0.25 } } },
  conditions: {},
  levels: {},
  achievements: {},
  decor: {},
  pieces: {},
  text: {},
};
