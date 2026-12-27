import { test } from 'node:test';
import { hooligan } from './runs.test.ts';

test('hooligan 11: nothing breaks or repeats', () => hooligan(11));
