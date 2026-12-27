import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import type { Profile } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import type { KeyLabel } from '../../ui/kit/index.ts';
import type { HintCard, Key } from '../../ui/talk/index.ts';
import { emptyInput } from '../../sim/examples/fight.ts';
import { homeRun } from '../../sim/campaign/index.ts';
import { starter } from '../../sim/loot/index.ts';
import { createSim, newProfile } from '../../sim/sim.ts';
import { DEFAULTS } from '../input/keys.ts';
import { capture, leave, resume } from '../save/world.ts';
import type { Body } from '../save/world.ts';
import { HINTS, PATIENCE } from './hints.ts';
import { makeStory } from './index.ts';
import { partOf } from './part.ts';
import { AGAIN, chat, news, pool } from './people.ts';
import { makeQueue, readTime } from './queue.ts';
import type { Talk } from './queue.ts';
import { fill, keysOf, PEOPLE, TEXT, textOf } from './texts.ts';
import type { Who } from './texts.ts';
import { camp, DT, field, lineOf, profile, stage } from './scene.test.ts';
import { quietView } from './view.ts';

const label = (k: KeyLabel): string => (typeof k === 'string' ? k : k());
const caps = (h: HintCard): string[] => h.parts.map((p) => (typeof p === 'string' ? p : label(p.key)));
const talk = (id: string, weight = 10, o: Partial<Talk> = {}): Talk => ({ id, who: 'zahar', kind: 'say', lines: [id], weight, ttl: 30, ...o });

// ───────────── Texts

test('texts: length, keys, voice', () => {
  const doc = readFileSync(new URL('../../../docs/STORY.md', import.meta.url), 'utf8');
  for (const [k, t] of Object.entries(TEXT)) {
    assert.ok(t.length <= 110, `${k}: ${t.length}`);
    const parts = fill(t, (key: Key) => { assert.ok(key === ('art' as Key) || key in DEFAULTS, `${k}: no action ${key}`); return 'V'; });
    assert.ok(!/[{}]/.test(parts.map((p) => (typeof p === 'string' ? p : label(p.key))).join('')), k);
    // A dash only before the signature of a note.
    assert.ok(!/—/.test(k.startsWith('note.') ? t.replace(/ — (I\.|\p{Lu}\p{L}+)”$/u, '”') : t) && !/\s\s/.test(t), `${k}: ${t}`);
    assert.ok(!/\b(sir|madam|ma'am|mister|lad|lass|boy|girl|son|daughter)\b|\blamplighter,? (he|she)\b/i.test(t), `${k}: hero gender`);
    if (/^(hint|to)\./.test(k)) { assert.ok(parts.some((p) => typeof p !== 'string'), `${k} without a key`); assert.ok(parts.filter((p) => typeof p === 'string').join(' ').length <= 28, k); }
    if (/^(note|say\.rescue|boss)\./.test(k)) assert.ok(doc.includes(t.replace(/^“|”$/g, '').replace(/\.$/, '')), `${k} differs from STORY`);
  }
  for (const h of HINTS) assert.ok(TEXT[`hint.${h.id}`], h.id);
  assert.equal(keysOf('hint.').length, HINTS.length);
  // The "come closer" hint names the item: each one used on the trail.
  const used = Object.entries(createSim({ kind: 'trial', level: 'test', difficulty: 'dusk', power: 1, seed: 1, conditions: [] }, starter(newProfile())).reg.props).filter(([id, b]) => b.use && !/^(camp|owl|snuffer)\.|^(offer|city\.lamp)$/.test(id)).map(([id]) => id);
  assert.deepEqual(used.filter((id) => !textOf(`to.${id.replace(/\.\d$/, '')}`)), []);
});

test('texts complete: notes, rescues, bosses, unlocks, villagers', () => {
  for (const l of Object.values(data.levels)) {
    for (const n of [1, 2]) assert.ok(textOf(`note.${l.id}.${n}`), l.id);
    if (l.rescue) assert.ok(textOf(`say.rescue.${l.rescue}`), l.rescue);
    if (l.boss) assert.ok(textOf(`boss.${l.boss}`), l.boss);
  }
  const quiet = /^(decor|world|service:(upgrade|shop|potions|recut|trials|abyss)$)/;
  for (const id of data.unlocks.flatMap((u) => u.gives)) if (!quiet.test(id)) assert.equal(keysOf(`open.${id}.`).length, 1, id);
  for (const who of Object.keys(PEOPLE)) assert.ok(keysOf(`talk.${who}.`).filter((k) => !/fail|secret|plot/.test(k)).length >= 6, who);
});

// ───────────── Queue

const run = (q: ReturnType<typeof makeQueue>, seconds: number, fight = false): string[] => {
  const out: string[] = [];
  for (let t = 0; t < seconds; t += DT) { q.step(DT, fight); const id = q.now ? `${q.now.talk.id}${q.now.at || ''}` : ''; if (id && id !== out.at(-1)) out.push(id); }
  return out;
};
test('queue: important first, equal in order, one at a time, no repeat', () => {
  const ended: string[] = [], q = makeQueue((t) => ended.push(t.id));
  q.add(talk('é')); q.add(talk('b', 50)); q.add(talk('v', 50)); q.add(talk('g', 80));
  assert.equal(q.add(talk('b', 90)), false);
  assert.deepEqual(run(q, 15), ['g', 'b', 'v', 'é']);
  assert.deepEqual(ended, ['g', 'b', 'v', 'é']);
});
test('queue: stale is dropped, excess pushes out the unimportant', () => {
  const q = makeQueue(() => {});
  q.add(talk('old', 10, { ttl: 2 }));
  q.add(talk('long', 90, { lines: ['x'.repeat(80)] }));
  assert.deepEqual(run(q, 12), ['long']);
  for (let i = 0; i < 6; i++) assert.ok(q.add(talk(`p${i}`, 20)));
  assert.equal(q.add(talk('small', 5)), false);
  assert.ok(q.add(talk('urgent', 99)));
  assert.equal(q.size, 6);
});
test('queue: silent in combat, unread returns, read does not, the boss word is heard', () => {
  const ended: string[] = [], q = makeQueue((t) => ended.push(t.id));
  q.add(talk('one', 10, { lines: ['first line', 'second line'] }));
  run(q, 0.5);
  assert.deepEqual(run(q, 3, true), []);
  assert.deepEqual(run(q, readTime('first line') * 0.8), ['one']);
  run(q, 1, true);
  assert.deepEqual(run(q, 4), ['one1']);
  q.add(talk('quiet'));
  run(q, 1);
  q.add(talk('a boss', 100, { loud: true }));
  assert.deepEqual(run(q, 2, true), ['a boss']);
  assert.deepEqual(run(q, 5), ['a boss', 'quiet']);
  assert.deepEqual(ended, ['one', 'a boss', 'quiet']);
});

// ───────────── Progress


test('an old save without the section and with a foreign one opens', () => {
  const old = profile(4);
  old.unlocked = ['person:zahar', 'service:upgrade'];
  old.notes = ['1-1.1'];
  const m = partOf(old, ['walk']);
  assert.deepEqual([m.done, m.said, m.read], [['walk'], ['open.person:zahar', 'open.service:upgrade'], ['1-1.1']]);
  assert.deepEqual(news(old, m), []);
  const odd = profile();
  odd.parts.story = { done: 'all', shown: { a: 'x', b: 2 }, said: [1, 'yes'], last: { zahar: null } } as never;
  assert.deepEqual(partOf(odd, []), { done: [], shown: { b: 2 }, said: ['yes'], owed: [], read: [], last: { zahar: [] }, sad: false });
  assert.deepEqual(partOf(profile(), ['walk']).done, []);
});

test('memory survives exit, death and a new place: what was said is not repeated', () => {
  const p = profile(1), t = stage(p, (o) => camp(p, o));
  // Progress is new but the beacon burns: just out of 1-1.
  p.parts.story = { done: ['walk'], shown: {}, said: [], owed: [], read: [], last: {}, sad: true };
  t.story.world(t.s);
  const first = t.wait(25);
  assert.ok(first.includes(TEXT['talk.zahar.fail.1']) && first.includes(TEXT['open.person:zahar.zahar']), first.join('|'));
  const back = resume(JSON.parse(capture(t.s)) as Body, t.o).sim!;
  t.story.world(back);
  assert.deepEqual(back.w.profile.parts.story!.done, ['walk']);
  assert.equal(back.w.profile.parts.story!.sad, false);
  back.step(emptyInput());
  t.story.update(1);
  assert.equal(t.view.seen.line, null);
  const next = camp(leave(back), t.o);
  t.story.world(next);
  next.step(emptyInput());
  t.story.update(1);
  assert.equal(t.view.seen.line, null);
});

test('note: on paper after the fight, a read one is remembered, text visible to the book', () => {
  const p = profile(), t = stage(p, field(p));
  t.s.loot.drop('note', t.s.hero.actor().x, t.s.hero.actor().z, { ref: '1-1.1' });
  assert.deepEqual(t.wait(6), [TEXT['note.1-1.1']]);
  assert.deepEqual(p.parts.story!.read, ['1-1.1']);
  assert.equal(data.text['note.1-1.1'], TEXT['note.1-1.1']);
});

test('E without an object pages the line, two events at once do not clash, “unlocked” is read out first', () => {
  const p = profile(), t = stage(p, field(p));
  t.s.emit('unlock', { id: 'person:zahar' });
  t.s.emit('say', { who: 'zahar', id: 'rescue' });
  t.s.emit('pickup', { kind: 'note', amount: 0, ref: '1-1.2', item: null });
  // The combat screen puts the message up a frame later.
  assert.deepEqual(t.wait(0.2), []);
  t.view.herald = true;
  assert.deepEqual(t.wait(20), []);
  t.view.herald = false;
  assert.deepEqual(t.wait(1.2), [TEXT['say.rescue.zahar']]);
  t.s.step({ ...emptyInput(), pressed: ['use'] });
  t.story.update(DT);
  assert.equal(t.view.seen.line, null);
  assert.deepEqual(t.wait(1.5), [TEXT['note.1-1.2']]);
  // New level mid note: the note yields and returns, the boss's word does not wait.
  t.view.herald = true;
  t.wait(0.1);
  assert.equal(t.view.seen.line, null);
  t.s.emit('bossStart', { actor: 1, def: 'stump', again: false });
  assert.deepEqual(t.wait(1), [TEXT['boss.stump']]);
  t.wait(4);
  t.view.herald = false;
  assert.deepEqual(t.wait(1.5), [TEXT['note.1-1.2']]);
});

test('boss word: at once, once per fight, name from the table', () => {
  const p = profile(), t = stage(p, field(p));
  t.s.emit('bossStart', { actor: 1, def: 'stump', again: false });
  assert.deepEqual(t.wait(1), ["Who's stomping about?"]);
  assert.equal(t.view.seen.line!.name, data.bosses.stump.name);
  t.wait(4);
  t.s.emit('bossStart', { actor: 1, def: 'stump', again: true });
  assert.deepEqual(t.wait(1), []);
});

// ───────────── Hints

test("hint: waits, shows the player's key, fades by itself, gives up", () => {
  const p = profile(), keys: Record<string, string> = { up: 'W', left: 'A', down: 'S', right: 'D' }, t = stage(p, field(p), (k) => keys[k] ?? k);
  t.s.w.props.length = 0;
  t.wait(1);
  assert.equal(t.view.seen.hint, null);
  t.wait(1);
  assert.deepEqual(caps(t.view.seen.hint!), ['W', 'A', 'S', 'D', 'Move']);
  // Label is live: the layout changed, the hint is the same.
  keys.up = '↑';
  assert.equal(caps(t.view.seen.hint!)[0], '↑');
  t.wait(PATIENCE.show);
  assert.equal(t.view.seen.hint, null);
  t.wait(400);
  assert.equal(p.parts.story!.shown.walk, PATIENCE.perPlace);
});

test('setting: off ones are silent but teach; turned on: show again', () => {
  const p = profile(), t = stage(p, field(p));
  t.s.w.props.length = 0;
  t.story.hints(false);
  t.wait(4);
  assert.equal(t.view.seen.hint, null);
  t.s.emit('potion', { id: 'resin' });
  t.wait(0.1);
  assert.deepEqual(p.parts.story!.done, ['potion']);
  t.story.hints(true);
  assert.deepEqual(p.parts.story!.done, []);
  t.wait(3);
  assert.equal(t.view.seen.hint!.id, 'walk');
  // Before entering a place: applies to the very first.
  const q = profile(), view = quietView(), story = makeStory(view, { label: (k) => k });
  q.parts.story = { done: ['walk'], shown: {}, said: [], owed: [], read: [], last: {}, sad: false };
  story.hints(false);
  story.hints(true);
  story.world(field(q)({}));
  assert.deepEqual(q.parts.story!.done, []);
});

// ───────────── Talks

test('talk: news once, repeat no sooner than 6, secret not at once', () => {
  for (const who of Object.keys(PEOPLE) as Who[]) {
    const p = profile(15), m = { done: [], shown: {}, said: [], owed: [], read: [], last: {}, sad: false };
    p.unlocked = data.unlocks.flatMap((u) => u.gives);
    const talks = Array.from({ length: 60 }, (_, i) => { const c = chat(p, m, who, () => ((i * 7) % 10) / 10); c.lines.forEach((_l, n) => c.seen(n)); return c.lines; });
    assert.ok(talks[0].length > 1 && talks.every((t) => t.length && t.length <= 3), who);
    const picks = talks.map((t) => t.at(-1)!), secret = TEXT[`talk.${who}.secret.1`];
    picks.forEach((t, i) => assert.ok(!picks.slice(Math.max(0, i - AGAIN), i).includes(t), `${who}: ${t}`));
    assert.ok(picks.indexOf(secret) >= 5 || !picks.includes(secret), who);
    assert.ok(!picks.some((t) => t === TEXT[`talk.${who}.fail.1`]), who);
    assert.equal(new Set(talks.flatMap((t) => t.slice(0, -1))).size, talks.flatMap((t) => t.slice(0, -1)).length);
  }
});
test('talk: only with a rescued one, deed by button, their news left the queue', () => {
  const p = profile(1), view = quietView(), done: string[] = [], story = makeStory(view, { label: (k) => k, random: () => 0, deed: (w) => done.push(w) });
  p.parts.story = { done: [], shown: {}, said: [], owed: [], read: [], last: {}, sad: false };
  const s = camp(p);
  story.world(s);
  story.talk('galka');
  assert.equal(view.seen.chat, null);
  story.talk('zahar');
  assert.ok(view.seen.chat!.lines.length > 1);
  view.seen.chat!.lines.forEach((_, i) => view.seen.chat!.seen(i));
  view.seen.chat!.deed!.run();
  assert.deepEqual(done, ['zahar']);
  s.step(emptyInput());
  story.update(1);
  assert.notEqual(view.seen.line?.text, TEXT['open.person:zahar.zahar']);
  assert.match(story.remark('zahar'), /^Zahar: “.+[^.]”\.$/);
  assert.ok(Object.values(PEOPLE).some((p) => p.name === story.line()!.who));
});

test('talk closed on the first line: the rest is told another time', () => {
  const p = profile(3), m = partOf(p, []);
  p.unlocked = ['person:zahar', 'service:scrap', 'camp:map'];
  m.said = [];
  const all = news(p, m).map((n) => n.id), c = chat(p, m, 'zahar', () => 0);
  assert.deepEqual([all.length, c.lines.length, m.said], [3, 3, []]);
  c.seen(0);
  assert.deepEqual([m.said, m.last], [[all[0]], {}]);
  assert.deepEqual(news(p, m).map((n) => n.id), all.slice(1));
});

test('all lines reachable; idle and loading ones do not repeat in a row', () => {
  for (const who of Object.keys(PEOPLE) as Who[]) {
    const p = profile(15), m = partOf(p, []), heard = new Set<string>();
    p.beacons.night = 1;
    let seed = 7;
    const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // Lines have different terms: go the whole way from the villager's arrival.
    for (let dusk = 1; dusk <= 15; dusk++) { p.beacons.dusk = dusk; for (let i = 0; i < 90; i++) { const c = chat(p, m, who, rnd); c.seen(c.lines.length - 1); heard.add(c.lines.at(-1)!); } }
    const own = keysOf(`talk.${who}.`).filter((k) => !k.includes('.fail.')).map(textOf);
    assert.deepEqual(own.filter((t) => !heard.has(t)), [], who);
  }
  const p = profile(1), t = stage(p, (o) => camp(p, o));
  for (const say of [() => t.story.remark('zahar'), () => t.story.line()!.text]) for (let i = 0, was = ''; i < 12; i++) { const now = say(); assert.notEqual(now, was); was = now; }
  // Progress does not change from chatter on loading.
  assert.deepEqual(p.parts.story!.last, {});
});

test('plot and secret not before time', () => {
  const p = profile(1), m = partOf(p, []);
  m.last = {};
  assert.ok(!pool(p, m, 'zahar').some((k) => k.endsWith('plot.4') || k.includes('secret')));
  p.beacons.dusk = 4;
  assert.ok(pool(p, m, 'zahar').some((k) => k.endsWith('plot.4')));
  m.last.zahar = ['a', 'b', 'c', 'd'];
  assert.ok(!pool(p, m, 'zahar').some((k) => k.includes('secret')));
  m.last.zahar.push('e');
  assert.ok(pool(p, m, 'zahar').some((k) => k.includes('secret')));
  assert.ok(!pool(p, m, 'zahar').some((k) => k.includes('.fail.')) && pool(p, m, 'zahar', true).every((k) => k.includes('.fail.')));
});

test('screen open: the line waits; death puts it out, the boss word does not return', () => {
  const p = profile(), t = stage(p, field(p));
  t.s.w.props.length = 0;
  t.story.hints(false);
  t.s.emit('say', { who: 'zahar', id: 'rescue' });
  t.wait(0.3);
  assert.ok(t.view.seen.line);
  t.wait(30, 'bag');
  assert.ok(t.view.seen.line, 'did not leave under the screen');
  const me = t.s.hero.actor(), hp = me.hp, frame = (): void => { t.s.w.tick++; t.story.update(DT); };
  me.hp = 0; frame();
  assert.equal(t.view.seen.line, null);
  me.hp = hp;
  assert.deepEqual(t.wait(1), [TEXT['say.rescue.zahar']], 'the unread came back');
  t.wait(8);
  t.s.emit('bossStart', { actor: 1, def: 'stump', again: false });
  t.wait(0.3);
  assert.equal(lineOf(t.view), "Who's stomping about?");
  me.hp = 0; frame();
  assert.equal(t.view.seen.line, null);
  me.hp = hp;
  assert.deepEqual(t.wait(3), []);
});

test('a new world removes the line and the queue; a failure is remembered until told', () => {
  const p = profile(1), t = stage(p, field(p));
  t.s.emit('pickup', { kind: 'note', amount: 0, ref: '1-1.1', item: null });
  t.s.emit('pickup', { kind: 'note', amount: 0, ref: '1-1.2', item: null });
  t.wait(0.3);
  assert.ok(t.view.seen.line);
  t.s.emit('runOver', { result: 'lost' });
  t.wait(0.02);
  const home = camp(p, t.o);
  t.story.world(home);
  assert.equal(t.view.seen.line, null);
  assert.equal(p.parts.story!.sad, true);
  home.step(emptyInput()); t.story.update(DT);
  assert.match(lineOf(t.view), /Iron|cool off/);
  for (let i = 0; i < 600; i++) { home.step(emptyInput()); t.story.update(DT); }
  assert.equal(p.parts.story!.sad, false);
  assert.equal(p.parts.story!.last.fail.length, 1);
});
