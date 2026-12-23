import { test } from 'node:test';
import { novice } from './runs.test.ts';

test('новичок, зерно 3: каждая нужная подсказка появилась, помогла и погасла', () => { novice(3); });
