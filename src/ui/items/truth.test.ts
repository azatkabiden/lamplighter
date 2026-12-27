// Each inventory and chest label checked against world and data: check in seen.test.ts.
import { test } from 'node:test';
import { everything } from './seen.test.ts';
import { stand } from './stand.test.ts';

stand();

// Second half of states is in truth-camp.test.ts: files run side by side.
test('inventory and chest, every item: numbers, words, marks and order match the world', { timeout: 120_000 }, () => everything((s) => /^(bag|charms|relics|chest)/.test(s.id), 5));
