import { test } from 'node:test';
import { novice } from './runs.test.ts';

test('новичок, зерно 4: каждая нужная подсказка появилась, помогла и погасла', () => { novice(4); });
