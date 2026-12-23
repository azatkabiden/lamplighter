import { test } from 'node:test';
import { hooligan } from './runs.test.ts';

test('хулиган 13: ничего не ломается и не повторяется', () => hooligan(13));
