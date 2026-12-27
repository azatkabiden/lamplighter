// Intro and credits without a browser: lines, timing and models. Frames and skipping are checked by dev/cinema.test.ts.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { bosses } from '../../data/bosses.ts';
import * as text from '../../data/text/cinema.ts';
import { dice } from './set.ts';
import * as camp from './camp.ts';
import * as snow from './intro.ts';

test('each picture caption is under 110 characters, models in place', () => {
  assert.equal(text.intro.length, 4);
  for (const l of [...text.intro, text.credits.end]) assert.ok(l.length <= 110, l);
  for (const n of [...snow.MODELS, ...camp.MODELS]) assert.ok(existsSync(new URL(`../../../public/models/${n}.bin`, import.meta.url)), n);
});
test('Ignat asks on approach, thanks when seated, and falls silent before the last phrase', () => {
  assert.deepEqual(camp.SAID.map((x) => x.line), [...text.seat]);
  const [ask, thanks] = camp.SAID;
  assert.ok(ask.from < ask.to && ask.to < thanks.from && thanks.to < camp.TIME, JSON.stringify(camp.SAID));
});
test('all bosses from data are in the credits', () => {
  const lines = text.credits.list.flatMap((c) => c.lines);
  for (const b of Object.values(bosses)) assert.ok(lines.includes(b.name), b.name);
});
test('layout is the same on every showing', () => {
  const a = dice(3), b = dice(3);
  for (let i = 0; i < 50; i++) { const v = a(); assert.equal(v, b()); assert.ok(v >= 0 && v < 1); }
});
