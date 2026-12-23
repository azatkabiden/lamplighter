// Каждая надпись кузницы, лавки, травницы и огранщицы сверена с миром и данными: сверка в seen.test.ts.
import { test } from 'node:test';
import { everything } from './seen.test.ts';
import { stand } from './stand.test.ts';

stand();

test('жители лагеря, каждая вещь: числа, слова, метки и порядок сходятся с миром', { timeout: 120_000 }, () => everything((s) => !/^(bag|charms|relics|chest)/.test(s.id), 6));
