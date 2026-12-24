import type { ConditionDef, EliteDef } from './types.ts';
import { byId } from './units.ts';

const elite = (id: string, name: string, from: EliteDef['from'], about: string, numbers: Record<string, number>, forbids: string[] = [], bossAllowed = true): EliteDef =>
  ({ id, name, from, bossAllowed, forbids, about, numbers });

/** boss* — число для стража и босса. */
export const elites = byId<EliteDef>([
  elite('fast', 'Быстрый', 'dusk', 'Скорость и темп +25%.', { rate: 0.25 }),
  elite('fire-trail', 'Огненный след', 'dusk', 'Оставляет горящую полосу на 4 с.', { time: 4, damage: 4, width: 1 }),
  elite('light-shield', 'Щит светом', 'dusk', 'Щит 25% здоровья, вспышка ломает. Новый через 15 с после поломки.', { shield: 0.25, bossShield: 0.02, every: 15, bossEvery: 25 }, ['vampire']),
  elite('twin', 'Двойник', 'dusk', 'На половине здоровья делится на двух.', { at: 0.5, share: 0.25 }, ['last-breath'], false),
  elite('thrower', 'Метатель', 'dusk', 'Раз в 6 с кидает ком, круг виден.', { every: 6, radius: 3, damage: 12, windup: 0.8 }),
  elite('leader', 'Вожак', 'dusk', 'Соседи бьют на 20% сильнее, пока он жив.', { damage: 0.2, radius: 8 }),
  elite('vampire', 'Вампир', 'night', 'Лечится за каждое попадание.', { heal: 0.04, bossHeal: 0.005 }, ['light-shield']),
  elite('icy', 'Ледяной', 'night', 'Погибнув, оставляет круг холода 3 м, он виден заранее.', { radius: 3, windup: 0.8, stacks: 3 }, [], false),
  elite('teleport', 'Телепорт', 'night', 'Раз в 8 с меняет место, точка видна.', { every: 8, windup: 0.6, distance: 6 }, ['magnet'], false),
  elite('magnet', 'Магнит', 'dark', 'Раз в 10 с тянет к себе.', { every: 10, time: 1.5, windup: 0.6, pull: 3, radius: 8 }, ['teleport']),
  elite('mirror', 'Зеркало', 'dark', 'Первые 2 с после замаха отражает снаряды.', { time: 2, damage: 12 }),
  elite('last-breath', 'Последний вздох', 'dark', 'После гибели бьётся ещё 3 с, вспышка гасит сразу.', { time: 3 }, ['twin'], false),
]);

const condition = (id: string, name: string, about: string, numbers: Record<string, number>, forbids: string[] = []): ConditionDef => ({ id, name, forbids, about, numbers });

export const conditions = byId<ConditionDef>([
  condition('draught', 'Сквозняк', 'Вспышка копится вдвое медленнее.', { flashGain: 0.5 }),
  condition('crowd', 'Толпа', 'Мелких на 40% больше, но они слабее.', { count: 0.4, health: 0.3 }),
  condition('iron', 'Железо', 'Щитников вдвое больше.', { shields: 2 }),
  condition('fog', 'Туман', 'Видно только на 9 м, стрелки бьют не дальше 8 м.', { sight: 9, shoot: 8 }, ['long-night', 'silence']),
  condition('black-ice', 'Гололёд', 'Все разгоняются и тормозят медленно.', { time: 0.5, usual: 0.1 }),
  condition('hotheads', 'Вспыльчивые', 'Убитый взрывается через 1 с, круг виден.', { delay: 1, radius: 2, damage: 12 }),
  condition('hunger', 'Голод', 'Одно зелье между привалами, зато искр здоровья больше.', { potions: 1, spark: 0.15 }),
  condition('echo', 'Эхо', 'Каждая третья атака врага повторяется.', { every: 3, delay: 0.8 }),
  condition('nomads', 'Кочевники', 'Элитных вдвое больше.', { elites: 2 }),
  condition('long-night', 'Долгая ночь', 'Свет сжимается, попадание по врагу возвращает его.', { from: 10, to: 5, time: 8 }, ['fog', 'silence']),
  condition('swap', 'Мена', 'Ступени чар на вещах перемешаны, на каждом этаже заново.', {}),
  condition('silence', 'Тишина', 'Нет зон на земле, зато замахи длиннее на 25%.', { windup: 0.25 }, ['fog', 'long-night']),
]);
