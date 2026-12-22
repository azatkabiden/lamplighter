import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Profile } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { ware } from './decor.ts';
import { CONDITION_ICON, decorIcons } from './icons.ts';
import { dayName, GROUP_WORD, PEOPLE, soon, whereLevel } from './words.ts';

test('у каждого украшения и условия свой рисунок, у каждого достижения раздел', () => {
  assert.deepEqual(Object.keys(data.decor).filter((id) => !decorIcons[id]), []);
  assert.deepEqual(Object.keys(data.conditions).filter((id) => !CONDITION_ICON[id]), []);
  assert.deepEqual(Object.values(data.achievements).filter((a) => !GROUP_WORD[a.group]), []);
});
test('жители в книге те же, что приходят в лагерь, и там же, где их спасают', () => {
  const gives = data.unlocks.flatMap((u) => u.gives.filter((g) => g.startsWith('person:')).map((g) => [g.slice(7), u.level]));
  assert.deepEqual(PEOPLE.map((m) => [m.id, m.level]), gives);
});
test('украшение: стоит, позже, подарок, купить, не хватает', () => {
  const kind = (id: string, owned: boolean, gifts: number, embers: number): string => ware(data.decor[id], { owned, gifts, embers }).kind;
  assert.deepEqual([kind('flags', true, 0, 0), kind('flags', false, 3, 9999), kind('statue', false, 1, 0), kind('statue', false, 0, 5000), kind('statue', false, 0, 4999)], ['owned', 'later', 'free', 'buy', 'poor']);
});
test('подсказка места называет только пройденную дорогу', () => {
  const p = { beacons: { dusk: 0, night: 0, dark: 0 } } as Profile;
  assert.equal(whereLevel(p, '1-1'), 'Старая тропа');
  assert.equal(whereLevel(p, '1-2'), 'Сумеречный лес');
  p.beacons.dusk = 1;
  assert.equal(whereLevel(p, '1-2'), 'Грибная низина');
});
test('время и дата', () => {
  assert.deepEqual([soon(20), soon(60), soon(3600), soon(12_000)], ['меньше чем через минуту', 'через 1\u00a0мин', 'через 1\u00a0ч', 'через 3\u00a0ч 20\u00a0мин']);
  assert.deepEqual([dayName('2027-03-08'), dayName('')], ['8\u00a0марта', '']);
});
