import type { StatusDef } from './types.ts';
import { byId } from './units.ts';

const status = (id: StatusDef['id'], name: string, time: number, about: string, o: Partial<StatusDef> = {}): StatusDef =>
  ({ id, name, time, heroTime: time, max: 1, power: 0, about, numbers: {}, ...o });

/** heroTime: время на герое, 0 значит не действует. power: огонь и тление доля урона удара за всё время, яд доля в секунду, холод и замедление доля скорости (холод за заряд), свет прибавка урона. */
export const statuses = byId<StatusDef>([
  status('fire', 'Огонь', 3, 'Жжёт на 30% урона удара за 3 с.', { power: 0.3 }),
  status('cold', 'Холод', 4, 'Замедляет на 10% за заряд, пять зарядов замораживают.', { max: 5, power: 0.1 }),
  status('frozen', 'Заморозка', 1.5, 'Не двигается 1,5 с.', { heroTime: 0.8 }),
  status('chill-immune', 'Согрет', 6, 'Холод не берёт.'),
  status('poison', 'Яд', 5, '8% урона удара в секунду за заряд.', { max: 4, power: 0.08 }),
  // half: каждое следующее за window секунд короче во столько раз.
  status('stun', 'Оглушение', 1, 'Не двигается 1 с.', { heroTime: 0, numbers: { window: 6, half: 0.5 } }),
  status('slow', 'Замедление', 3, 'Скорость −30%.', { power: 0.3 }),
  status('light', 'Свет', 4, 'Получает на 10% больше урона и виден за преградой.', { heroTime: 0, power: 0.1 }),
  status('smolder', 'Тление', 3, 'Урон кадила, растянутый на 3 с.', { power: 0.4, heroTime: 0 }),
]);
/** Заморозка и оглушение на страже и боссе: замедление на то же время. */
export const BIG_SLOW = 0.2;
