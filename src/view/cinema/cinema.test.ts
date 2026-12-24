// Заставка и титры без браузера: слова, время и модели. Кадры и пропуск проверяет dev/cinema.test.ts.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { bosses } from '../../data/bosses.ts';
import * as text from '../../data/text/cinema.ts';
import { dice } from './set.ts';
import * as camp from './camp.ts';
import * as snow from './intro.ts';

test('подпись к каждой картинке короче 110 знаков, модели на месте', () => {
  assert.equal(text.intro.length, 4);
  for (const l of [...text.intro, text.credits.end]) assert.ok(l.length <= 110, l);
  for (const n of [...snow.MODELS, ...camp.MODELS]) assert.ok(existsSync(new URL(`../../../public/models/${n}.bin`, import.meta.url)), n);
});
test('Игнат спрашивает на подходе, благодарит, когда сел, и замолкает до последней фразы', () => {
  assert.deepEqual(camp.SAID.map((x) => x.line), [...text.seat]);
  const [ask, thanks] = camp.SAID;
  assert.ok(ask.from < ask.to && ask.to < thanks.from && thanks.to < camp.TIME, JSON.stringify(camp.SAID));
});
test('в титрах все боссы из данных', () => {
  const lines = text.credits.list.flatMap((c) => c.lines);
  for (const b of Object.values(bosses)) assert.ok(lines.includes(b.name), b.name);
});
test('расстановка одна и та же при каждом показе', () => {
  const a = dice(3), b = dice(3);
  for (let i = 0; i < 50; i++) { const v = a(); assert.equal(v, b()); assert.ok(v >= 0 && v < 1); }
});
