// Вёрстка: карты мира и уровня. Что проверяется: broken и layout в stand.test.ts.
import { test } from 'node:test';
import { states } from './page/states.ts';
import { layout, stand } from './stand.test.ts';

stand();
test('карты мира и уровня: ничего не вылезло, не обрезано, не накрыто, не бледно и не мельче 14', { timeout: 600_000 }, () => layout('maps', states.filter((s) => /^(world|map)-/.test(s.id))));
