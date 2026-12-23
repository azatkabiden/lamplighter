// Вёрстка: инвентарь и сундук во всех окнах. Сама проверка в shapes.test.ts, ход по кнопкам и масштаб в walk.test.ts.
import { test } from 'node:test';
import { shapes } from './shapes.test.ts';
import { stand } from './stand.test.ts';

stand();

test('инвентарь и сундук: ничего не вылезло, не обрезано, не накрыто и не мельче 14', { timeout: 600_000 }, () => shapes('a', (s) => /^(bag|charms|relics|chest)/.test(s.id)));
