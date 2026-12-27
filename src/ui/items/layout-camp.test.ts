// Layout: camp residents in all windows. Check itself in shapes.test.ts, button walk and scale in walk.test.ts.
import { test } from 'node:test';
import { shapes } from './shapes.test.ts';
import { stand } from './stand.test.ts';

stand();

test('camp folk: nothing sticks out, clipped, covered or smaller than 14', { timeout: 600_000 }, () => shapes('b', (s) => !/^(bag|charms|relics|chest)/.test(s.id)));
