// Each label of forge, shop, herbalist and gem cutter checked against world and data: check in seen.test.ts.
import { test } from 'node:test';
import { everything } from './seen.test.ts';
import { stand } from './stand.test.ts';

stand();

test('camp folk, every item: numbers, words, marks and order match the world', { timeout: 120_000 }, () => everything((s) => !/^(bag|charms|relics|chest)/.test(s.id), 6));
