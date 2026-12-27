import assert from 'node:assert/strict';
import { test } from 'node:test';
import { speak } from '../../core/text.ts';
import { words } from '../../lang/ru.ts';

// The kit reads the language once, when it loads.
speak('ru', words);
const { clock, count, dayOf, num, percent, plural, short, shortKey, WORDS } = await import('./format.ts');
const N = '\u00a0';

test('Russian numbers: spaces between groups, decimal comma, short forms', () => {
  assert.deepEqual([num(12_400), num(1.25, 1), percent(0.003), short(9999)], [`12${N}400`, '1,3', '0,3%', `9${N}999`]);
  assert.deepEqual([12_499, 999_999, 1_299_999, 2e9].map(short), [`12,4${N}тыс.`, `999${N}тыс.`, `1,2${N}млн`, `2${N}млрд`]);
});

test('Russian endings, dates and keys', () => {
  const want: [number, string][] = [[0, 'вещей'], [1, 'вещь'], [2, 'вещи'], [5, 'вещей'], [11, 'вещей'], [21, 'вещь'], [22, 'вещи'], [112, 'вещей'], [1.5, 'вещи']];
  for (const [n, word] of want) assert.equal(plural(n, WORDS.item), word, String(n));
  assert.equal(count(1000, WORDS.ember), `1${N}000${N}угольков`);
  assert.deepEqual([dayOf(5, 12), clock(3723), ...['Правый Shift', 'Цифр. Enter', 'Мышь 4'].map(shortKey)], [`12${N}мая`, '1:02:03', 'Shift пр', 'Ц Ввод', 'М4']);
});
