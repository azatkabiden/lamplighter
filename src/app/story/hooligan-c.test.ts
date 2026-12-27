import { test } from 'node:test';
import { hooligan } from './runs.test.ts';

test('hooligan 13: nothing breaks or repeats', () => hooligan(13));
