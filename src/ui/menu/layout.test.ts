// Вёрстка: меню, сохранения и ошибки. Что проверяется: broken и layout в stand.test.ts.
import { test } from 'node:test';
import { states } from './page/states.ts';
import { layout, stand } from './stand.test.ts';

stand();
test('меню, сохранения и ошибки: ничего не вылезло, не обрезано, не накрыто, не бледно и не мельче 14', { timeout: 600_000 }, () => layout('menu', states.filter((s) => /^(title|saves|err)-/.test(s.id))));
