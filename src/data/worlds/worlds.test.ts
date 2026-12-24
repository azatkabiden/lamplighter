import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Draft } from './format.ts';
import { piece } from './format.ts';
import { sample, sampleOf } from './sample/index.ts';
import { validatePiece, validateWorld } from './validate.ts';

/** Годный проход, который портят по одному. */
const base: Draft = {
  id: 'forest.проба', role: 'passage', size: [24, 24], exits: 'w2 e2', map: Array<string>(12).fill(''),
  spots: ['start 8,12', 'rest 16,16'], layouts: [['chest 12,5']],
};
const errors = (o: Partial<Draft>): string => validatePiece(piece('forest', { ...base, ...o })).join('\n');

test('пробные куски годны, набор мира полный', () => {
  // Проходов в пробном наборе три, а не пять: генератору и тестам этого хватает.
  assert.deepEqual(validateWorld('forest', sample), ['forest: кусков passage 3, а нужно 5']);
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
    // Ниша 2,8 м, сундук посередине: с боков щели по 0,9 м.
    [{ walls: ['8.1,1 8.1,8 1', '11.9,1 11.9,8 1', '8.1,1 11.9,1 1'], layouts: [['chest 10,5']] }, /карман у .* за chest 10,5: герой протиснется, а врагам не дойти/],
    [{ layouts: [['chest 12,5', 'ларец 5,5']] }, /незнакомый вид места «ларец»/],
    [{ layouts: [['chest 30,5']] }, /chest 30,5 вне куска/],
    [{ spots: ['start 8,12'] }, /нужно одно место rest/],
    [{ layouts: [['secret 12,5']] }, /нужна метка вида/],
    [{ layouts: [['secret 12,5 lever']] }, /нет места lever/],
    [{ layouts: [['secret 12,5 bush', 'door 12,8 bush']] }, /доступен без двери/],
    [{ layouts: [['lever 12,5']] }, /lever 12,5: нужен секрет «lever»/],
    [{ layouts: [['door 12,5 w=4 bush']] }, /door бывает только вместе с secret/],
    [{ layouts: [['secret 12,5 sound', 'track 12,8']] }, /track 12,8: нужен секрет «tracks»/],
    [{ id: 'проба' }, /id начинается с имени мира: forest/],
    [{ grounds: ['болото 4,4 3,3'] }, /незнакомая земля «болото»/],
    [{ layouts: [['platform 5,5 raft a w=4 d=4']] }, /platform 5,5: нет ни одной остановки path с меткой «a»/],
    [{ layouts: [['platform 5,5 raft a', 'path 9,5 b n=1']] }, /platform 5,5: нет .*«a»[^]*path 9,5: нет платформы с меткой «b»/],
    [{ layouts: [['rescue 12,5']] }, /rescue 12,5: бывает только в роли special/],
    [{ layouts: [['boss 12,5']] }, /boss 12,5: бывает только в роли arena/],
    [{ role: 'fork', exits: 'w2 e2 n2' }, /start 8,12: бывает только в роли passage/],
    [{ layouts: [['foe 12,5 fast']] }, /foe 12,5: незнакомая метка «fast», есть только far/],
    [{ layouts: [['prop 12,5 r=1']] }, /prop 12,5: первой меткой нужен вид/],
    [{ layouts: [['lamp 5,5']], walls: ['3,5 8,5 2'] }, /lamp 5,5 стоит в стене/],
    [{ layouts: [['block 12,5 house w=0']] }, /block 12,5: w должно быть больше нуля/],
    [{ layouts: [['block 12,12 house w=24 d=3']] }, /от выхода 1 до выхода 2 нет дороги/],
    [{ layouts: [['block 6,5 house w=5 d=4', 'foe 6,5']] }, /foe 6,5: врагу тесно/],
    [{ layouts: [['block 1,5@90 house w=8 d=2']] }, /block 1,5 торчит за край/],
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
  const text = validateWorld('swamp', [...sampleOf('swamp').slice(1, 9), ...sample.slice(9)]).join('\n');
  assert.match(text, /swamp: кусков fight 8, а нужно 9/);
  assert.match(text, /мир forest, а лежит в swamp/);
});
