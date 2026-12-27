import { test } from 'node:test';
import { novice } from './runs.test.ts';

test('novice, seed 4: every needed hint appeared, helped and faded', () => { novice(4); });
