import { test } from 'node:test';
import { layout } from './shapes.test.ts';
import { stand } from './stand.test.ts';

stand('layout-two');
test('camp hints and tight cases: seven windows', { timeout: 300_000 }, () => layout(/^hint-(?!(walk|melee|dodge|ranged|flash|potion|artifact|use|hold)$)/));
