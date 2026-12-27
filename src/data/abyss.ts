import { t } from '../core/text.ts';
import type { ConditionDef, EliteDef } from './types.ts';
import { byId } from './units.ts';

const elite = (id: string, name: string, from: EliteDef['from'], about: string, numbers: Record<string, number>, forbids: string[] = [], bossAllowed = true): EliteDef =>
  ({ id, name, from, bossAllowed, forbids, about, numbers });

/** boss* is a number for guardian and boss. */
export const elites = byId<EliteDef>([
  elite('fast', t('Swift'), 'dusk', t('Speed and tempo +25%.'), { rate: 0.25 }),
  elite('fire-trail', t('Fire Trail'), 'dusk', t('Leaves a burning strip for 4 s.'), { time: 4, damage: 4, width: 1 }),
  elite('light-shield', t('Light Shield'), 'dusk', t('Shield worth 25% health, a flash breaks it. A new one 15 s after.'), { shield: 0.25, bossShield: 0.02, every: 15, bossEvery: 25 }, ['vampire']),
  elite('twin', t('Twin'), 'dusk', t('Splits in two at half health.'), { at: 0.5, share: 0.25 }, ['last-breath'], false),
  elite('thrower', t('Thrower'), 'dusk', t('Lobs a clump every 6 s, the circle shows.'), { every: 6, radius: 3, damage: 12, windup: 0.8 }),
  elite('leader', t('Leader'), 'dusk', t('Neighbors hit 20% harder while it lives.'), { damage: 0.2, radius: 8 }),
  elite('vampire', t('Vampire'), 'night', t('Heals with every hit.'), { heal: 0.04, bossHeal: 0.005 }, ['light-shield']),
  elite('icy', t('Icy'), 'night', t('Leaves a 3 m circle of cold on death, visible in advance.'), { radius: 3, windup: 0.8, stacks: 3 }, [], false),
  elite('teleport', t('Teleporter'), 'night', t('Changes place every 8 s, the spot shows.'), { every: 8, windup: 0.6, distance: 6 }, ['magnet'], false),
  elite('magnet', t('Magnet'), 'dark', t('Pulls you in every 10 s.'), { every: 10, time: 1.5, windup: 0.6, pull: 3, radius: 8 }, ['teleport']),
  elite('mirror', t('Mirror'), 'dark', t('Reflects projectiles for the first 2 s after a windup.'), { time: 2, damage: 12 }),
  elite('last-breath', t('Last Breath'), 'dark', t('Fights on for 3 s after death, a flash ends it at once.'), { time: 3 }, ['twin'], false),
]);

const condition = (id: string, name: string, about: string, numbers: Record<string, number>, forbids: string[] = []): ConditionDef => ({ id, name, forbids, about, numbers });

export const conditions = byId<ConditionDef>([
  condition('draught', t('Draught'), t('Flash charges half as fast.'), { flashGain: 0.5 }),
  condition('crowd', t('Crowd'), t('40% more small enemies, but weaker.'), { count: 0.4, health: 0.3 }),
  condition('iron', t('Iron'), t('Twice as many Shieldbearers.'), { shields: 2 }),
  condition('fog', t('Fog'), t('You see only 9 m, shooters reach no more than 8 m.'), { sight: 9, shoot: 8 }, ['long-night', 'silence']),
  condition('black-ice', t('Black Ice'), t('Everyone is slow to speed up and to stop.'), { time: 0.5, usual: 0.1 }),
  condition('hotheads', t('Hotheads'), t('The slain explode after 1 s, the circle shows.'), { delay: 1, radius: 2, damage: 12 }),
  condition('hunger', t('Hunger'), t('One potion between campfires, but more health sparks.'), { potions: 1, spark: 0.15 }),
  condition('echo', t('Echo'), t('Every third enemy attack repeats.'), { every: 3, delay: 0.8 }),
  condition('nomads', t('Nomads'), t('Twice as many elites.'), { elites: 2 }),
  condition('long-night', t('Long Night'), t('Your light shrinks, hitting an enemy restores it.'), { from: 10, to: 5, time: 8 }, ['fog', 'silence']),
  condition('swap', t('Swap'), t('Charm ranks on items are shuffled, anew on each floor.'), {}),
  condition('silence', t('Silence'), t('No ground zones, but windups are 25% longer.'), { windup: 0.25 }, ['fog', 'long-night']),
]);
