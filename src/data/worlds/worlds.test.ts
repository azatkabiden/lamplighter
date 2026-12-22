import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Draft } from './format.ts';
import { piece } from './format.ts';
import { sample } from './sample/index.ts';
import { validatePiece, validateWorld } from './validate.ts';

/** Годный проход, который портят по одному. */
const base: Draft = {
  id: 'проба', role: 'passage', size: [24, 24], exits: 'w2 e2', map: Array<string>(12).fill(''),
  spots: ['start 8,12', 'rest 16,16'], layouts: [['chest 12,5']],
};
const errors = (o: Partial<Draft>): string => validatePiece(piece('forest', { ...base, ...o })).join('\n');

test('пробные куски годны, набор мира полный', () => {
  assert.deepEqual(validateWorld('forest', sample), []);
  assert.equal(errors({}), '');
});

test('рисунок с опечаткой называет строку и знак', () => {
  const draw = (map: string[], o: Partial<Draft> = {}) => () => piece('forest', { ...base, map, ...o });
  assert.throws(draw(['']), /проба: в рисунке 1 строк, а для глубины 24 м нужно 12/);
  assert.throws(draw(['', '..x', ...Array<string>(10).fill('')]), /строка 2: незнакомый знак «x»/);
  assert.throws(draw(['.'.repeat(25), ...Array<string>(11).fill('')]), /строка 1 длиной 25/);
  assert.throws(draw(base.map, { exits: 'q1' }), /выход «q1»/);
  assert.throws(draw(base.map, { walls: ['5,5 6;6 1'] }), /точка «6;6»/);
  assert.throws(draw(base.map, { layouts: [['chest']] }), /«chest»: нужна хотя бы одна точка/);
});

test('ошибка куска говорит, где и что исправить', () => {
  const cases: [Partial<Draft>, RegExp][] = [
    [{ exits: 'w2' }, /выходов 1, а для роли passage нужно от 2/],
    [{ exits: 'w2 e5' }, /выход 2 .* не посередине клетки/],
    [{ exits: 'w2 e2:9' }, /шириной 9, а можно от 4 до 7/],
    [{ walls: ['-2,5 4,5 1'] }, /торчит за край/],
    [{ walls: ['12,0 12,24 1'] }, /от выхода 1 до выхода 2 нет дороги/],
    [{ walls: ['22,9 22,15 1.5'] }, /выход 2 \(e\) завален/],
    [{ walls: ['12,1 12,8.5 1', '12,11.5 12,17 1'] }, /щель у .*Расширь до 3 м или закрой/],
    [{ layouts: [['chest 12,5', 'ларец 5,5']] }, /незнакомый вид места «ларец»/],
    [{ layouts: [['chest 30,5']] }, /chest 30,5 вне куска/],
    [{ spots: ['start 8,12'] }, /нужно одно место rest/],
    [{ layouts: [['secret 12,5']] }, /нужна метка вида/],
    [{ layouts: [['secret 12,5 lever']] }, /нет места lever/],
    [{ layouts: [['secret 12,5 bush', 'door 12,8 bush']] }, /доступен без двери/],
    [{ layouts: [['lever 12,5']] }, /только вместе с secret/],
    [{ role: 'fight', layouts: [[], [], []] }, /мест для врагов 0, нужно не меньше 8/],
    [{ role: 'fight' }, /расстановок 1, а у боевого куска их 3/],
  ];
  for (const [o, want] of cases) assert.match(errors(o), want);
});

test('длинный тупик без награды найден, с наградой прощён', () => {
  const o: Partial<Draft> = { size: [40, 32], exits: 'w1 s1', map: Array<string>(16).fill(''), walls: ['10,0 10,24 1', '15,8 15,32 1', '15,8 34,8 1'], spots: ['start 4,8', 'rest 4,16'] };
  assert.match(errors({ ...o, layouts: [[]] }), /тупик у .* без награды: поставь рядом chest, note или secret/);
  const [, x, z] = /тупик у ([\d.]+),([\d.]+)/.exec(errors({ ...o, layouts: [[]] }))!;
  assert.doesNotMatch(errors({ ...o, layouts: [[`note ${x},${z}`]] }), /тупик/);
});

test('в наборе мира не хватает кусков', () => {
  const text = validateWorld('swamp', sample.slice(1)).join('\n');
  assert.match(text, /swamp: кусков fight 8, а нужно 9/);
  assert.match(text, /мир forest, а лежит в swamp/);
});
