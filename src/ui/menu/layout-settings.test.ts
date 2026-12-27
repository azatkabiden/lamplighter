// Layout: settings and loading. What's checked: broken and layout in stand.test.ts.
import { test } from 'node:test';
import { states } from './page/states.ts';
import { layout, stand } from './stand.test.ts';

stand();
test('settings and loading: nothing sticks out, clipped, covered, faint or smaller than 14', { timeout: 600_000 }, () => layout('settings', states.filter((s) => /^(settings|load)-/.test(s.id))));
