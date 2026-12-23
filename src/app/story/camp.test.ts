// Житель не говорит о том, чего в лагере нет: каждая реплика при каждом числе маяков и на каждой сложности.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Profile } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { camp } from '../../data/worlds/camp.ts';
import { due, open } from '../../sim/campaign/rules.ts';
import { newProfile } from '../../sim/sim.ts';
import { partOf } from './part.ts';
import { AGAIN, chat, known, news, pool } from './people.ts';
import { keysOf, PEOPLE, textOf, WHEN } from './texts.ts';
import type { Who } from './texts.ts';

/** Что стоит на поляне при stage: слова мест из самой карты. */
const standing = (stage: number): string[] => camp.layouts[0].spots.filter((s) => Number(s.tags?.find((t) => t.startsWith('stage='))?.slice(6) ?? 0) <= stage).map((s) => [s.kind, ...(s.tags ?? [])].join(' '));
interface Camp { things: string; cats: number; people: Who[]; dusk: number }
const has = (what: string) => (c: Camp): boolean => c.things.includes(what);
const lives = (who: Who) => (c: Camp): boolean => c.people.includes(who);
/** Слово в реплике → что для него должно быть правдой. */
const CLAIMS: [word: RegExp, about: string, real: (c: Camp) => boolean][] = [
  [/(?<![а-яё])кот(ы|а|ов|у|ом)?(?![а-яё])/i, 'кот', (c) => c.cats > 0],
  [/Уголёк/, 'Уголёк', has('ugolyok')], [/Пенка/, 'Пенка', has('penka')], [/Сугроб /, 'Сугроб', has('sugrob')], [/Свечка/, 'Свечка', has('svechka')],
  [/горн(?!ы)/i, 'горн', has('camp.forge')], [/наковальн/i, 'наковальня', has('camp.anvil')], [/телег|прилав|лавк/i, 'повозка', has('camp.wagon')],
  [/чучел/i, 'чучело', has('camp.dummy')], [/теплиц/i, 'теплица', has('camp.greenhouse')], [/мастерск/i, 'мастерская', has('camp.workshop')],
  [/вышк/i, 'вышка', has('camp.tower')], [/спуск/i, 'спуск', has('camp.abyss')], [/доск/i, 'доска', has('camp.board')], [/кост[её]?р|к огню/i, 'костёр', has('camp.fire')],
  [/Захар/, 'Захар', lives('zahar')],
  [/четверо, считая кота/, 'людей и котов четверо', (c) => c.cats === 1 && c.people.length + c.cats === 4], [/Котов у нас два/, 'котов двое', (c) => c.cats === 2],
  [/Три мира светятся, два нет/, 'светятся три мира', (c) => Math.floor(c.dusk / 3) === 3],
  [/Горело ноль|Тёмный, а трубы/, 'город тёмный и он на очереди', (c) => c.dusk >= 12 && c.dusk < 15], [/Если дойдёшь/, 'до города ещё не дошли', (c) => c.dusk < 15],
  [/На болоте утром/, 'на болоте горит маяк', (c) => c.dusk > 3],
];
/** Прогресс, какой бывает на самом деле: открытия по таблице. */
function at(dusk: number, night = 0, dark = 0): Profile {
  const p = newProfile();
  p.beacons = { ...p.beacons, dusk, night, dark };
  for (const id of due(p)) open(p, id);
  return p;
}
const ways: [string, Profile][] = Array.from({ length: 16 }, (_, n): [string, Profile][] => [[`Сумерки ${n}`, at(n)], [`Ночь ${n}`, at(15, n)], [`Тьма ${n}`, at(15, 15, n)]]).flat();
const lie = (text: string, p: Profile): string[] => {
  const things = standing(Math.floor(p.beacons.dusk / 3)), c: Camp = { things: things.join('|'), cats: things.filter((t) => t.includes('cat')).length, people: known(p), dusk: p.beacons.dusk };
  return CLAIMS.filter(([word, , real]) => word.test(text) && !real(c)).map(([, about]) => about);
};

test('карта лагеря прочитана: места и коты появляются по этапам', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((n) => standing(n).filter((t) => t.includes('cat')).length), [0, 1, 2, 2, 3, 4]);
  assert.ok(!standing(0).join().includes('camp.forge') && standing(1).join().includes('camp.forge') && standing(0).join().includes('camp.board'));
});
test('каждая реплика правдива при каждом числе маяков и на каждой сложности', () => {
  const bad: string[] = [], heard = new Set<string>();
  for (const [name, p] of ways) {
    const m = partOf(p, []);
    m.said = [];
    p.counters['abyss.best'] = 50;
    for (const who of Object.keys(PEOPLE) as Who[]) if (!known(p).includes(who)) assert.deepEqual(news(p, m).filter((n) => n.who === who), []);
    for (const who of known(p)) {
      // Долгое знакомство: и секреты тоже.
      m.last[who] = Array.from({ length: AGAIN }, (_, i) => `x${i}`);
      const lines = [...pool(p, m, who), ...pool(p, m, who, true)].map((k) => { heard.add(k); return [k, textOf(k)]; });
      for (const n of news(p, m).filter((it) => it.who === who)) { heard.add(`${n.id}.${who}`); lines.push([n.id, n.text]); }
      if (p.unlocked.includes(PEOPLE[who].needs)) lines.push([`дело ${who}`, PEOPLE[who].deed]);
      for (const [key, text] of lines) bad.push(...lie(text, p).map((about) => `${name}: ${key} «${text}»: ${about}`));
    }
  }
  assert.deepEqual(bad, []);
  // Ничего не проверено зря: каждая реплика где-то звучит.
  assert.deepEqual([...keysOf('talk.'), ...keysOf('open.'), ...keysOf('dream.')].filter((k) => !heard.has(k)), []);
});
test('каждый срок в таблице нужен и держит обе границы', () => {
  for (const [key, [from, to]] of Object.entries(WHEN)) {
    const who = key.split('.')[1] as Who, says = (n: number): boolean => { const p = at(n); return pool(p, partOf(p, []), who).includes(key); };
    assert.ok(textOf(key), key);
    assert.deepEqual([says(from), says(to), says(from - 1), to < 15 && says(to + 1)], [true, true, false, false], key);
    if (from > 1) assert.ok(lie(textOf(key), at(from - 1)).length || !known(at(from - 1)).includes(who) || key.includes('plot'), `${key}: срок с ${from} ни на чём не держится`);
    if (to < 15) assert.ok(lie(textOf(key), at(to + 1)).length, `${key}: срок до ${to} ни на чём не держится`);
  }
});
test('в любую пору у жителя хватает слов, чтобы не повторяться шесть разговоров', () => {
  for (const [name, p] of ways) for (const who of known(p)) {
    const m = partOf(p, []), said: string[] = [];
    m.said = p.unlocked.map((id) => `open.${id}`).concat('dream.night', 'dream.dark');
    let seed = 11;
    for (let i = 0; i < 30; i++) { const c = chat(p, m, who, () => (seed = (seed * 16807) % 2147483647) / 2147483647); c.seen(0); said.push(c.lines[0]); }
    said.forEach((t, i) => assert.ok(!said.slice(Math.max(0, i - AGAIN), i).includes(t), `${name}, ${who}: ${t}`));
  }
  assert.equal(data.unlocks.filter((u) => u.gives.some((g) => g.startsWith('person:'))).length, 6);
});
test('тень на дне и сны о Гасильщике: ровно в срок', () => {
  const ids = (p: Profile): string[] => { const m = partOf(p, []); m.said = p.unlocked.map((id) => `open.${id}`); return news(p, m).map((n) => n.id); };
  const deep = (n: number): Profile => { const p = at(15); p.counters['abyss.best'] = n; return p; };
  assert.deepEqual([4, 39, 40, 50].map((n) => ids(deep(n)).includes('dream.abyss')), [false, false, true, true]);
  assert.deepEqual([13, 14, 15].map((n) => ids(at(15, n)).includes('dream.night')), [false, true, false]);
  assert.deepEqual([13, 14, 15].map((n) => ids(at(15, 15, n)).includes('dream.dark')), [false, true, false]);
});
