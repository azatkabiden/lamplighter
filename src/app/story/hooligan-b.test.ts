import { test } from 'node:test';
import { hooligan } from './runs.test.ts';

test('хулиган 12: ничего не ломается и не повторяется', () => hooligan(12));
