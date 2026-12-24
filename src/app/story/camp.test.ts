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
/** Спуск, ручей и костёр на самой карте, с запада на восток. */
const spotX = (tag: string): number => camp.layouts[0].spots.find((s) => s.tags?.includes(tag))!.x, streams = camp.grounds.filter((g) => g.kind === 'shallow').map((g) => g.at[0]);
const across = (): boolean => streams.length > 0 && spotX('camp.abyss') < Math.min(...streams) && Math.max(...streams) < spotX('camp.fire');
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
  [/Город темнее|окон!/, 'до города дошли', (c) => c.dusk >= 12], [/Город темнее/, 'город ещё тёмный', (c) => c.dusk < 15],
  [/металл липнет|Мороз на перевале|Вхожу через трубу/, 'на перевале ещё холодно', (c) => c.dusk >= 9 && c.dusk < 12],
  [/Прошлый фонарщик|прошлый фонарщик/, 'Игната у костра ещё нет', (c) => !lives('ignat')(c)], [/Игнат/, 'Игната уже знают', lives('ignat')],
  [/Все пятнадцать|Все горят/, 'горят все маяки', (c) => c.dusk === 15], [/ручь[её]м/i, 'спуск за ручьём', across],
  [/перевал/i, 'на перевал уже зовут', (c) => c.dusk >= 9], [/штольн|кристал/i, 'штольни уже открыты', (c) => c.dusk >= 6], [/Царь-Жаба/, 'Жабу уже встретили', (c) => c.dusk >= 6],
  [/Омут посветлел/, 'у омута горит маяк', (c) => c.dusk >= 5], [/Жила поёт/, 'у жилы горит маяк', (c) => c.dusk >= 8],
];
/** Слова о ходе сюжета: реплика с ними не может быть «всегда». Огонь в костре и чай не в счёт. */
const STORY = /маяк|город|перевал|болот|омут|штольн|фонарщик|Царь-Жаба|Игнат|Гасильщик|Сова |все горят/i;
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
test('у каждой реплики о ходе сюжета срок свой и начинается со своего маяка', () => {
  const plots = keysOf('talk.').filter((k) => k.includes('.plot.'));
  assert.equal(plots.length, 30);
  for (const k of plots) { const n = Number(k.split('.')[3]); assert.ok(WHEN[k], `${k}: без срока`); assert.equal(WHEN[k][0], k.includes('.ignat.') ? 15 : n, k); }
  // Без срока говорят только о том, что верно всегда. Игнат приходит последним, ему срок не нужен.
  assert.deepEqual(keysOf('talk.').filter((k) => !WHEN[k] && !k.startsWith('talk.ignat.') && STORY.test(textOf(k))), ['talk.galka.secret.2']);
  // Последняя ждёт первого маяка Ночи.
  const says = (p: Profile): boolean => pool(p, partOf(p, []), 'ignat').includes('talk.ignat.plot.16');
  assert.deepEqual([says(at(15)), says(at(15, 1))], [false, true]);
});
test('записка лежит на своём уровне и говорит о своём мире', () => {
  const PLACES: [RegExp, string][] = [[/лес(?!т)|пень|гриб|тропа/i, 'forest'], [/мостк|лодк|жаба|рыб|светляч/i, 'swamp'], [/подъёмник|кристалл|крот/i, 'mines'], [/вагончик|гора |сова|звёзд|снег/i, 'pass'], [/сосед|лестниц|часы/i, 'city']];
  const all = keysOf('note.');
  assert.deepEqual([...all].sort(), Object.keys(data.levels).flatMap((l) => [`note.${l}.1`, `note.${l}.2`]).sort());
  for (const k of all) for (const [word, world] of PLACES) if (word.test(textOf(k))) assert.equal(data.levels[k.split('.')[1]].world, world, k);
});
test('каждый срок в таблице нужен и держит обе границы', () => {
  for (const [key, [from, to]] of Object.entries(WHEN)) {
    const night = key === 'talk.ignat.plot.16' ? 1 : 0, who = key.split('.')[1] as Who, says = (n: number): boolean => { const p = at(n, n === 15 ? night : 0); return known(p).includes(who) && pool(p, { ...partOf(p, []), last: { [who]: Array.from({ length: AGAIN }, (_, i) => `x${i}`) } }, who).includes(key); };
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
