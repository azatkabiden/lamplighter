// A villager does not speak of what the camp lacks: every line at every beacon count and on every difficulty.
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

/** What stands on the glade at stage: place words from the map itself. */
const standing = (stage: number): string[] => camp.layouts[0].spots.filter((s) => Number(s.tags?.find((t) => t.startsWith('stage='))?.slice(6) ?? 0) <= stage).map((s) => [s.kind, ...(s.tags ?? [])].join(' '));
/** Descent, stream and fire on the map itself, west to east. */
const spotX = (tag: string): number => camp.layouts[0].spots.find((s) => s.tags?.includes(tag))!.x, streams = camp.grounds.filter((g) => g.kind === 'shallow').map((g) => g.at[0]);
const across = (): boolean => streams.length > 0 && spotX('camp.abyss') < Math.min(...streams) && Math.max(...streams) < spotX('camp.fire');
interface Camp { things: string; cats: number; people: Who[]; dusk: number }
const has = (what: string) => (c: Camp): boolean => c.things.includes(what);
const lives = (who: Who) => (c: Camp): boolean => c.people.includes(who);
/** Word in a line → what must be true for it. */
const CLAIMS: [word: RegExp, about: string, real: (c: Camp) => boolean][] = [
  [/(?<![a-z])cat(s)?(?![a-z])/i, 'cat', (c) => c.cats > 0],
  [/Cinder/, 'Cinder', has('cinder')], [/Foam/, 'Foam', has('foam')], [/Snowdrift /, 'Snowdrift', has('snowdrift')], [/Candle/, 'Candle', has('candle')],
  [/in the forge|the forge is/i, 'furnace', has('camp.forge')], [/anvil/i, 'anvil', has('camp.anvil')], [/\bcart\b|counter|\bshop\b/i, 'wagon', has('camp.wagon')],
  [/dummy/i, 'training dummy', has('camp.dummy')], [/greenhouse/i, 'greenhouse', has('camp.greenhouse')], [/workshop/i, 'workshop', has('camp.workshop')],
  [/from the tower|watchtower/i, 'watchtower', has('camp.tower')], [/descent/i, 'descent', has('camp.abyss')], [/\bboard\b/i, 'board', has('camp.board')], [/campfire(?! every)|(?:to|by|in) the fire\b/i, 'campfire', has('camp.fire')],
  [/Zahar/, 'Zahar', lives('zahar')],
  [/four of us now, counting the cat/, 'four people and cats', (c) => c.cats === 1 && c.people.length + c.cats === 4], [/We have two cats/, 'two cats', (c) => c.cats === 2],
  [/Three worlds are lit, two aren't/, 'three worlds are lit', (c) => Math.floor(c.dusk / 3) === 3],
  [/Lit: zero|Dark, but the chimneys/, 'the city is dark and next in line', (c) => c.dusk >= 12 && c.dusk < 15], [/If you get there/, 'city not reached yet', (c) => c.dusk < 15],
  [/The swamp has a pink sky/, 'the beacon burns on the marsh', (c) => c.dusk > 3],
  [/The city's darker|windows in the city!/, 'reached the city', (c) => c.dusk >= 12], [/The city's darker/, 'the city is still dark', (c) => c.dusk < 15],
  [/metal sticks|Frost on the pass|I use the chimney/, 'still cold on the pass', (c) => c.dusk >= 9 && c.dusk < 12],
  [/The last lamplighter|the last lamplighter/, 'Ignat not at the campfire yet', (c) => !lives('ignat')(c)], [/Ignat/, 'Ignat already known', lives('ignat')],
  [/All fifteen|All lit/, 'all beacons burn', (c) => c.dusk === 15], [/past the stream/i, 'descent beyond the stream', across],
  [/\bpass\b/i, 'the pass is already calling', (c) => c.dusk >= 9], [/\bmines\b|crystal/i, 'mines already open', (c) => c.dusk >= 6], [/Toad King/, 'Toad already met', (c) => c.dusk >= 6],
  [/The pool's gone clear/, 'the beacon burns at the pool', (c) => c.dusk >= 5], [/The vein sings/, 'the beacon burns at the vein', (c) => c.dusk >= 8],
];
/** Words about story progress: a line with them cannot be "always". Fire in the fire pit and tea do not count. */
const STORY = /beacon|\bcity\b|\bpass\b|swamp|\bpool\b|\bmines\b|lamplighter|Toad King|Ignat|Snuffer|Owl |all lit/i;
/** Progress as it really occurs: unlocks by the table. */
function at(dusk: number, night = 0, dark = 0): Profile {
  const p = newProfile();
  p.beacons = { ...p.beacons, dusk, night, dark };
  for (const id of due(p)) open(p, id);
  return p;
}
const ways: [string, Profile][] = Array.from({ length: 16 }, (_, n): [string, Profile][] => [[`Dusk ${n}`, at(n)], [`Night ${n}`, at(15, n)], [`Darkness ${n}`, at(15, 15, n)]]).flat();
const lie = (text: string, p: Profile): string[] => {
  const things = standing(Math.floor(p.beacons.dusk / 3)), c: Camp = { things: things.join('|'), cats: things.filter((t) => t.includes('cat')).length, people: known(p), dusk: p.beacons.dusk };
  return CLAIMS.filter(([word, , real]) => word.test(text) && !real(c)).map(([, about]) => about);
};

test('camp map read: spots and cats appear by stages', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((n) => standing(n).filter((t) => t.includes('cat')).length), [0, 1, 2, 2, 3, 4]);
  assert.ok(!standing(0).join().includes('camp.forge') && standing(1).join().includes('camp.forge') && standing(0).join().includes('camp.board'));
});
test('every line is true at every beacon count and difficulty', () => {
  const bad: string[] = [], heard = new Set<string>();
  for (const [name, p] of ways) {
    const m = partOf(p, []);
    m.said = [];
    p.counters['abyss.best'] = 50;
    for (const who of Object.keys(PEOPLE) as Who[]) if (!known(p).includes(who)) assert.deepEqual(news(p, m).filter((n) => n.who === who), []);
    for (const who of known(p)) {
      // Long acquaintance: secrets too.
      m.last[who] = Array.from({ length: AGAIN }, (_, i) => `x${i}`);
      const lines = [...pool(p, m, who), ...pool(p, m, who, true)].map((k) => { heard.add(k); return [k, textOf(k)]; });
      for (const n of news(p, m).filter((it) => it.who === who)) { heard.add(`${n.id}.${who}`); lines.push([n.id, n.text]); }
      if (p.unlocked.includes(PEOPLE[who].needs)) lines.push([`deed ${who}`, PEOPLE[who].deed]);
      for (const [key, text] of lines) bad.push(...lie(text, p).map((about) => `${name}: ${key} “${text}”: ${about}`));
    }
  }
  assert.deepEqual(bad, []);
  // Nothing checked in vain: every line is heard somewhere.
  assert.deepEqual([...keysOf('talk.'), ...keysOf('open.'), ...keysOf('dream.')].filter((k) => !heard.has(k)), []);
});
test('every plot line has its own window starting at its beacon', () => {
  const plots = keysOf('talk.').filter((k) => k.includes('.plot.'));
  assert.equal(plots.length, 30);
  for (const k of plots) { const n = Number(k.split('.')[3]); assert.ok(WHEN[k], `${k}: no window`); assert.equal(WHEN[k][0], k.includes('.ignat.') ? 15 : n, k); }
  // Without a term only what is always true is said. Ignat comes last and needs no term.
  assert.deepEqual(keysOf('talk.').filter((k) => !WHEN[k] && !k.startsWith('talk.ignat.') && STORY.test(textOf(k))), ['talk.galka.secret.2']);
  // The last waits for the first Night beacon.
  const says = (p: Profile): boolean => pool(p, partOf(p, []), 'ignat').includes('talk.ignat.plot.16');
  assert.deepEqual([says(at(15)), says(at(15, 1))], [false, true]);
});
test('a note lies on its level and speaks of its world', () => {
  const PLACES: [RegExp, string][] = [[/forest|stump|mushroom|trail/i, 'forest'], [/boardwalk|\bboat\b|toad|\bfish\b|firefl/i, 'swamp'], [/hoist|crystal|\bmole\b/i, 'mines'], [/cable car|mountain|\bowl\b|\bstars\b|\bsnow\b/i, 'pass'], [/neighbor|stairway|\bclock\b/i, 'city']];
  const all = keysOf('note.');
  assert.deepEqual([...all].sort(), Object.keys(data.levels).flatMap((l) => [`note.${l}.1`, `note.${l}.2`]).sort());
  for (const k of all) for (const [word, world] of PLACES) if (word.test(textOf(k))) assert.equal(data.levels[k.split('.')[1]].world, world, k);
});
test('every window in the table is needed and holds both bounds', () => {
  for (const [key, [from, to]] of Object.entries(WHEN)) {
    const night = key === 'talk.ignat.plot.16' ? 1 : 0, who = key.split('.')[1] as Who, says = (n: number): boolean => { const p = at(n, n === 15 ? night : 0); return known(p).includes(who) && pool(p, { ...partOf(p, []), last: { [who]: Array.from({ length: AGAIN }, (_, i) => `x${i}`) } }, who).includes(key); };
    assert.ok(textOf(key), key);
    assert.deepEqual([says(from), says(to), says(from - 1), to < 15 && says(to + 1)], [true, true, false, false], key);
    if (from > 1) assert.ok(lie(textOf(key), at(from - 1)).length || !known(at(from - 1)).includes(who) || key.includes('plot'), `${key}: window from ${from} rests on nothing`);
    if (to < 15) assert.ok(lie(textOf(key), at(to + 1)).length, `${key}: window up to ${to} rests on nothing`);
  }
});
test('at any time a villager has enough lines not to repeat for six talks', () => {
  for (const [name, p] of ways) for (const who of known(p)) {
    const m = partOf(p, []), said: string[] = [];
    m.said = p.unlocked.map((id) => `open.${id}`).concat('dream.night', 'dream.dark');
    let seed = 11;
    for (let i = 0; i < 30; i++) { const c = chat(p, m, who, () => (seed = (seed * 16807) % 2147483647) / 2147483647); c.seen(0); said.push(c.lines[0]); }
    said.forEach((t, i) => assert.ok(!said.slice(Math.max(0, i - AGAIN), i).includes(t), `${name}, ${who}: ${t}`));
  }
  assert.equal(data.unlocks.filter((u) => u.gives.some((g) => g.startsWith('person:'))).length, 6);
});
test('shadow at the bottom and dreams of the Snuffer: right on time', () => {
  const ids = (p: Profile): string[] => { const m = partOf(p, []); m.said = p.unlocked.map((id) => `open.${id}`); return news(p, m).map((n) => n.id); };
  const deep = (n: number): Profile => { const p = at(15); p.counters['abyss.best'] = n; return p; };
  assert.deepEqual([4, 39, 40, 50].map((n) => ids(deep(n)).includes('dream.abyss')), [false, false, true, true]);
  assert.deepEqual([13, 14, 15].map((n) => ids(at(15, n)).includes('dream.night')), [false, true, false]);
  assert.deepEqual([13, 14, 15].map((n) => ids(at(15, 15, n)).includes('dream.dark')), [false, true, false]);
});
