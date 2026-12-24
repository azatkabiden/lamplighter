import type { Content } from '../../../core/api.ts';
import { bell } from './bells.ts';
import { fireflies } from './fireflies.ts';
import { gas } from './gas.ts';
import { jam, strand } from '../common/rescue.ts';
import { raft, RAFT } from './raft.ts';

/**
 * Туманные топи. Мелкую воду ведёт nav, остальное держится на местах карты, поэтому работает в любом куске, и в Бездне тоже.
 *   prop x,z swamp.gas r=0.6                 пузырь газа: взрыв от огня, искры и вспышки, круг 3 м
 *   platform x,z raft a w=4 d=4, path x,z a n=1   плот: у первой точки, последняя у другого берега. Скорость считается сама: 60 с на весь путь
 *   prop x,z swamp.rescue solid r=1.2        лодка Мяты; место rescue не дальше 8 м от неё
 *   prop x,z swamp.bell solid r=0.8          колокол: каждый из трёх опускает воду на 1 м, второй удар поднимает
 *       земля, что открывается: grounds 'floor x,z w,d level=-1.9' (x,z угол) от одного колокола, −2.9 от двух, −3.9 от трёх
 *   prop x,z swamp.fireflies r=1.2           рой у берега: ведёт по ступеням decor swamp.ford своего куска, от каждой к ближайшей; между ними прямая без глубины
 */
export const content: Content = {
  levels: { swamp: { start(s) { raft.moor(s); strand(s, 'swamp.rescue'); }, step: raft.ashore } },
  platforms: { [RAFT]: raft.behaviour },
  timers: { 'swamp.climb': raft.climb },
  props: { 'swamp.gas': gas, 'swamp.rescue': jam('swamp.boat'), 'swamp.bell': bell, 'swamp.fireflies': fireflies },
};
