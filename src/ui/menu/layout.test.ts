// Layout: menu, saves and errors. What's checked: broken and layout in stand.test.ts.
import { test } from 'node:test';
import { states } from './page/states.ts';
import { layout, stand } from './stand.test.ts';

stand();
test('menu, saves and errors: nothing sticks out, clipped, covered, faint or smaller than 14', { timeout: 600_000 }, () => layout('menu', states.filter((s) => /^(title|saves|err)-/.test(s.id))));
