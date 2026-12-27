// Layout: world and level maps. What's checked: broken and layout in stand.test.ts.
import { test } from 'node:test';
import { states } from './page/states.ts';
import { layout, stand } from './stand.test.ts';

stand();
test('world and level maps: nothing sticks out, clipped, covered, faint or smaller than 14', { timeout: 600_000 }, () => layout('maps', states.filter((s) => /^(world|map)-/.test(s.id))));
