import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { Item, Profile } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { ware } from './decor.ts';
import { blocked } from './host.ts';
import { conditionIcons, decorIcons } from './icons.ts';
import { dayName, GROUP_WORD, PEOPLE, soon, whereLevel } from './words.ts';

test('every decoration and condition has its own drawing, every achievement a section', () => {
  assert.deepEqual(Object.keys(data.decor).filter((id) => !decorIcons[id]), []);
  assert.deepEqual(Object.keys(data.conditions).filter((id) => !conditionIcons[id]), []);
  assert.equal(new Set(Object.values(conditionIcons)).size, Object.keys(data.conditions).length, 'no two signs alike');
  assert.deepEqual(Object.values(data.achievements).filter((a) => !GROUP_WORD[a.group]), []);
});
test('book residents are the ones who come to camp, found where they are rescued', () => {
  const gives = data.unlocks.flatMap((u) => u.gives.filter((g) => g.startsWith('person:')).map((g) => [g.slice(7), u.level]));
  assert.deepEqual(PEOPLE.map((m) => [m.id, m.level]), gives);
});
test('decoration: placed, later, gift, buy, not enough', () => {
  const kind = (id: string, owned: boolean, gifts: number, embers: number): string => ware(data.decor[id], { owned, gifts, embers }).kind;
  assert.deepEqual([kind('flags', true, 0, 0), kind('flags', false, 3, 9999), kind('statue', false, 1, 0), kind('statue', false, 0, 25000), kind('statue', false, 0, 24999)], ['owned', 'later', 'free', 'buy', 'poor']);
});
test('place hint names only the travelled road', () => {
  const p = { beacons: { dusk: 0, night: 0, dark: 0 } } as Profile;
  assert.equal(whereLevel(p, '1-1'), 'Old Trail');
  assert.equal(whereLevel(p, '1-2'), 'Dusk Forest');
  p.beacons.dusk = 1;
  assert.equal(whereLevel(p, '1-2'), 'Mushroom Hollow');
});
test('time and date', () => {
  assert.deepEqual([soon(20), soon(60), soon(3600), soon(12_000)], ['in less than a minute', 'in 1\u00a0min', 'in 1\u00a0h', 'in 3\u00a0h 20\u00a0min']);
  assert.deepEqual([dayName('2027-03-08'), dayName('')], ['March\u00a08', '']);
});
test('road closed from the twenty-first item in the wagon, salvaged ones do not count', () => {
  const at = (n: number, scrap: string[] = []): string => blocked({ w: { profile: { wagon: Array.from({ length: n }, (_, i) => ({ uid: `i${i}` }) as Item), parts: { loot: { scrap: { uids: scrap } } } } } } as unknown as Sim);
  assert.deepEqual([at(0), at(20), at(22, ['i0', 'i1'])], ['', '', '']);
  assert.match(at(21), /Salvage 1\u00a0item/);
  assert.match(at(27, ['i3']), /Salvage 6\u00a0items/);
});
