import { test } from 'node:test';
import { layout } from './shapes.test.ts';
import { stand } from './stand.test.ts';

stand('layout-one');
test('подсказки боя: семь окон', { timeout: 300_000 }, () => layout(/^hint-(walk|melee|dodge|ranged|flash|potion|artifact|use|hold)$/));
