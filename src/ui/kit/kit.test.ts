import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cell, glue } from './dom.ts';
import type { IconName } from './icons.ts';
import type { button, Notice } from './parts.ts';
import { step } from './focus.ts';
import type { Box } from './focus.ts';
import { clock, count, num, percent, plural, short, shortKey, signed, WORDS } from './format.ts';
import { color, contrast, schemes, unit } from './tokens.ts';
import type { Color, Scheme } from './tokens.ts';

const N = '\u00a0';

test('числа: разряды, запятая, минус, края', () => {
  assert.equal(num(0), '0');
  assert.equal(num(999), '999');
  assert.equal(num(12_400), `12${N}400`);
  assert.equal(num(1_402_300), `1${N}402${N}300`);
  assert.equal(num(-7), '−7');
  assert.equal(num(-0.2), '0');
  assert.equal(num(1.25, 1), '1,3');
  assert.equal(num(2.0, 1), '2');
  assert.equal(num(NaN), '—');
  assert.equal(num(Infinity), '—');
  assert.equal(signed(5), '+5');
  assert.equal(signed(0.2), '0');
  assert.equal(signed(-5), '−5');
  assert.equal(percent(0.15), '15%');
  assert.equal(percent(0.003), '0,3%');
});

test('короткие числа не приписывают лишнего', () => {
  assert.equal(short(9999), `9${N}999`);
  assert.equal(short(12_499), `12,4${N}тыс.`);
  assert.equal(short(999_999), `999${N}тыс.`);
  assert.equal(short(1_299_999), `1,2${N}млн`);
  assert.equal(short(2_000_000_000), `2${N}млрд`);
});

test('окончания', () => {
  const forms = WORDS.item, want: [number, string][] = [[0, 'вещей'], [1, 'вещь'], [2, 'вещи'], [4, 'вещи'], [5, 'вещей'], [11, 'вещей'], [14, 'вещей'], [21, 'вещь'], [22, 'вещи'], [111, 'вещей'], [112, 'вещей'], [121, 'вещь'], [1.5, 'вещи']];
  for (const [n, word] of want) assert.equal(plural(n, forms), word, String(n));
  assert.equal(count(1000, WORDS.ember), `1${N}000${N}угольков`);
});

test('число не отрывается от слова', () => {
  assert.equal(glue('Домой через 10 с, 2 из 3, 80 % силы, 1 000 и x'), `Домой через 10${N}с, 2${N}из 3, 80 %${N}силы, 1 000${N}и x`);
  assert.equal(glue('Уровень 5'), 'Уровень 5');
  assert.deepEqual([count(3, WORDS.floor), count(5, WORDS.condition)], [`3${N}этажа`, `5${N}условий`]);
});

test('время и клавиши', () => {
  assert.equal(clock(0), '0:00');
  assert.equal(clock(545.9), '9:05');
  assert.equal(clock(3723), '1:02:03');
  assert.equal(clock(-3), '0:00');
  assert.equal(shortKey('Правый Shift'), 'Shift пр');
  assert.equal(shortKey('Цифр. Enter'), 'Ц Ввод');
  assert.equal(shortKey('Мышь 4'), 'М4');
  assert.equal(shortKey('Q'), 'Q');
});

test('ход выбора по сетке', () => {
  // 0 1 2
  // 3 4
  const at = (x: number, y: number): Box => ({ x: x * 70, y: y * 70, w: 60, h: 60 }), all = [at(0, 0), at(1, 0), at(2, 0), at(0, 1), at(1, 1)];
  const go = (i: number, way: Parameters<typeof step>[2], wrap = true): number => {
    const rest = all.filter((_, n) => n !== i), to = step(all[i], rest, way, wrap);
    return to < 0 ? i : all.indexOf(rest[to]);
  };
  assert.equal(go(0, 'right'), 1);
  assert.equal(go(1, 'down'), 4);
  assert.equal(go(4, 'up'), 1);
  assert.equal(go(2, 'right'), 0, 'с края на другой конец строки');
  assert.equal(go(2, 'right', false), 2, 'без перехода стоит');
  assert.equal(go(0, 'up'), 3, 'с края на другой конец столбца');
  assert.equal(go(2, 'down'), 4, 'под последним пусто: берём ближайший наискось');
  assert.equal(step(all[0], [], 'down'), -1);
});

test('ячейка трогает страницу, только когда значение сменилось', () => {
  const seen: number[] = [], put = cell((v: number) => { seen.push(v); });
  for (const v of [1, 1, 2, 2, 2, 1]) put(v);
  assert.deepEqual(seen, [1, 2, 1]);
});

test('надписи читаются во всех схемах: 4,5 и выше', () => {
  const wood: Color[] = ['night', 'bark', 'wood'], paper: Color[] = ['paper'];
  const pairs: [Color[], Color[]][] = [
    [['cream', 'straw', 'brassLight', 'good', 'bad', 'rare', 'legendary'], wood],
    [['ink', 'inkSoft', 'goodInk', 'badInk'], paper],
    [['cream'], ['hood', 'plank']], [['ink'], ['brass', 'brassLight', 'paperDark']],
  ];
  for (const id of Object.keys(schemes) as Scheme[]) {
    const c: Record<Color, string> = { ...color, ...schemes[id] };
    for (const [front, back] of pairs) for (const f of front) for (const b of back) assert.ok(contrast(c[f], c[b]) >= 4.5, `${id}: ${f} на ${b} ${contrast(c[f], c[b]).toFixed(2)}`);
  }
});

test('масштаб: растёт с окном и держится в своих краях', () => {
  assert.equal(unit(1280, 720), 10);
  assert.equal(unit(800, 600), 10);
  assert.ok(unit(1728, 1117) > 11 && unit(2560, 1440) > unit(1728, 1117));
  assert.equal(unit(1280, 720, 9), 14);
  assert.equal(unit(1280, 720, 0.1), 8);
});

test('опечатку в имени значка ловит проверка типов', () => {
  type Icon<I extends string> = Parameters<typeof button<I>>[0]['icon'];
  const good: [Icon<'lamp'>, Notice['icon'], IconName] = ['lamp', 'warn', 'hunter'];
  // @ts-expect-error такого значка нет
  const bad: [Icon<'nope'>] = ['nope'];
  // @ts-expect-error такого значка нет
  const note: Notice['icon'] = 'nope';
  assert.deepEqual([good.length, bad.length, note], [3, 1, 'nope']);
});
