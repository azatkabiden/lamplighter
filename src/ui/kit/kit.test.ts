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

test('numbers: digit groups, decimal point, minus, edges', () => {
  assert.equal(num(0), '0');
  assert.equal(num(999), '999');
  assert.equal(num(12_400), '12,400');
  assert.equal(num(1_402_300), '1,402,300');
  assert.equal(num(-7), '−7');
  assert.equal(num(-0.2), '0');
  assert.equal(num(1.25, 1), '1.3');
  assert.equal(num(2.0, 1), '2');
  assert.equal(num(NaN), '—');
  assert.equal(num(Infinity), '—');
  assert.equal(signed(5), '+5');
  assert.equal(signed(0.2), '0');
  assert.equal(signed(-5), '−5');
  assert.equal(percent(0.15), '15%');
  assert.equal(percent(0.003), '0.3%');
});

test('short numbers do not credit extra', () => {
  assert.equal(short(9999), '9,999');
  assert.equal(short(12_499), `12.4K`);
  assert.equal(short(999_999), `999K`);
  assert.equal(short(1_299_999), `1.2M`);
  assert.equal(short(2_000_000_000), `2B`);
});

test('plurals', () => {
  const forms = WORDS.item, want: [number, string][] = [[0, 'items'], [1, 'item'], [2, 'items'], [4, 'items'], [5, 'items'], [11, 'items'], [14, 'items'], [21, 'items'], [22, 'items'], [111, 'items'], [112, 'items'], [121, 'items'], [1.5, 'items']];
  for (const [n, word] of want) assert.equal(plural(n, forms), word, String(n));
  assert.equal(count(1000, WORDS.ember), `1,000${N}embers`);
});

test('a number is not split from its word', () => {
  assert.equal(glue('Home in 10 s, 2 of 3, 80% power, 1,000 and x'), `Home in 10${N}s, 2${N}of 3, 80%${N}power, 1,000${N}and x`);
  assert.equal(glue('Level 5'), 'Level 5');
  assert.deepEqual([count(3, WORDS.floor), count(5, WORDS.condition)], [`3${N}floors`, `5${N}conditions`]);
});

test('time and keys', () => {
  assert.equal(clock(0), '0:00');
  assert.equal(clock(545.9), '9:05');
  assert.equal(clock(3723), '1:02:03');
  assert.equal(clock(-3), '0:00');
  assert.equal(shortKey('Right Shift'), 'R Shift');
  assert.equal(shortKey('Num Enter'), 'N Enter');
  assert.equal(shortKey('Mouse 4'), 'M4');
  assert.equal(shortKey('Q'), 'Q');
});

test('focus movement in a grid', () => {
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
  assert.equal(go(2, 'right'), 0, 'from an edge to the other end of the row');
  assert.equal(go(2, 'right', false), 2, 'stays without wrapping');
  assert.equal(go(0, 'up'), 3, 'from an edge to the other end of the column');
  assert.equal(go(2, 'down'), 4, 'nothing below the last: take the nearest diagonal');
  assert.equal(step(all[0], [], 'down'), -1);
});

test('a cell touches the page only when the value changed', () => {
  const seen: number[] = [], put = cell((v: number) => { seen.push(v); });
  for (const v of [1, 1, 2, 2, 2, 1]) put(v);
  assert.deepEqual(seen, [1, 2, 1]);
});

test('labels are readable in all schemes: 4.5 and higher', () => {
  const wood: Color[] = ['night', 'bark', 'wood'], paper: Color[] = ['paper'];
  const pairs: [Color[], Color[]][] = [
    [['cream', 'straw', 'brassLight', 'good', 'bad', 'rare', 'legendary'], wood],
    [['ink', 'inkSoft', 'goodInk', 'badInk'], paper],
    [['cream'], ['hood', 'plank']], [['ink'], ['brass', 'brassLight', 'paperDark']],
  ];
  for (const id of Object.keys(schemes) as Scheme[]) {
    const c: Record<Color, string> = { ...color, ...schemes[id] };
    for (const [front, back] of pairs) for (const f of front) for (const b of back) assert.ok(contrast(c[f], c[b]) >= 4.5, `${id}: ${f} on ${b} ${contrast(c[f], c[b]).toFixed(2)}`);
  }
});

test('scale: grows with the window and stays within its bounds', () => {
  assert.equal(unit(1280, 720), 10);
  assert.equal(unit(800, 600), 10);
  assert.ok(unit(1728, 1117) > 11 && unit(2560, 1440) > unit(1728, 1117));
  assert.equal(unit(1280, 720, 9), 14);
  assert.equal(unit(1280, 720, 0.1), 8);
});

test('a typo in an icon name is caught by type checking', () => {
  type Icon<I extends string> = Parameters<typeof button<I>>[0]['icon'];
  const good: [Icon<'lamp'>, Notice['icon'], IconName] = ['lamp', 'warn', 'hunter'];
  // @ts-expect-error there's no such icon
  const bad: [Icon<'nope'>] = ['nope'];
  // @ts-expect-error there's no such icon
  const note: Notice['icon'] = 'nope';
  assert.deepEqual([good.length, bad.length, note], [3, 1, 'nope']);
});
