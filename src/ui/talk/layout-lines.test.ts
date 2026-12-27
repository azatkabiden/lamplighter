import { test } from 'node:test';
import { layout } from './shapes.test.ts';
import { stand } from './stand.test.ts';

stand('layout-lines');
test('lines, note, talks: seven windows', { timeout: 300_000 }, () => layout(/^(?!hint-)/));
