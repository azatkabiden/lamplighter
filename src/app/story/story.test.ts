import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import type { Profile } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import type { Key } from '../../ui/talk/index.ts';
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
import { AGAIN, chat, news } from './people.ts';
import { makeQueue, readTime } from './queue.ts';
import type { Talk } from './queue.ts';
import { fill, isWho, keysOf, PEOPLE, TEXT, textOf } from './texts.ts';
import type { Who } from './texts.ts';
import { quietView } from './view.ts';

const DT = 1 / 60;
const talk = (id: string, weight = 10, o: Partial<Talk> = {}): Talk => ({ id, who: 'zahar', kind: 'say', lines: [id], weight, ttl: 30, ...o });

// ───────────── Тексты

test('тексты: длина, клавиши, голос', () => {
  const doc = readFileSync(new URL('../../../docs/STORY.md', import.meta.url), 'utf8');
  for (const [k, t] of Object.entries(TEXT)) {
    assert.ok(t.length <= 110, `${k}: ${t.length}`);
    const parts = fill(t, (key: Key) => { assert.ok(key === ('art' as Key) || key in DEFAULTS, `${k}: нет действия ${key}`); return 'Ж'; });
    assert.ok(!/[{}]/.test(parts.map((p) => (typeof p === 'string' ? p : p.key)).join('')), k);
    assert.ok(!/—/.test(t) && !/\s\s/.test(t), `${k}: ${t}`);
    assert.ok(!/фонарщик,? (ты )?(пришёл|пришла)|ты (сам|сама|пришёл|пришла|дошёл|дошла|смог|смогла)\b/i.test(t), `${k}: пол героя`);
    if (k.startsWith('hint.')) { assert.ok(parts.some((p) => typeof p !== 'string'), `${k} без клавиши`); assert.ok(parts.filter((p) => typeof p === 'string').join(' ').length <= 24, k); }
    if (/^(note|say\.rescue|boss)\./.test(k)) assert.ok(doc.includes(t.replace(/^«|»$/g, '').replace(/\.$/, '')), `${k} расходится со STORY`);
  }
  for (const h of HINTS) assert.ok(TEXT[`hint.${h.id}`], h.id);
  assert.equal(keysOf('hint.').length, HINTS.length);
});

test('тексты полные: записки, спасения, боссы, открытия, жители', () => {
  for (const l of Object.values(data.levels)) {
    for (const n of [1, 2]) assert.ok(textOf(`note.${l.id}.${n}`), l.id);
    if (l.rescue) assert.ok(textOf(`say.rescue.${l.rescue}`), l.rescue);
    if (l.boss) assert.ok(textOf(`boss.${l.boss}`), l.boss);
  }
  const quiet = /^(decor|world|service:(upgrade|shop|potions|recut|trials|abyss)$)/;
  for (const id of data.unlocks.flatMap((u) => u.gives)) if (!quiet.test(id)) assert.equal(keysOf(`open.${id}.`).length, 1, id);
  for (const who of Object.keys(PEOPLE)) assert.ok(keysOf(`talk.${who}.`).filter((k) => !/fail|secret|plot/.test(k)).length >= 6, who);
});

// ───────────── Очередь

const run = (q: ReturnType<typeof makeQueue>, seconds: number, fight = false): string[] => {
  const out: string[] = [];
  for (let t = 0; t < seconds; t += DT) { q.step(DT, fight); const id = q.now ? `${q.now.talk.id}${q.now.at || ''}` : ''; if (id && id !== out.at(-1)) out.push(id); }
  return out;
};
test('очередь: важное раньше, равное по порядку, одна за раз, повтора нет', () => {
  const ended: string[] = [], q = makeQueue((t) => ended.push(t.id));
  q.add(talk('а')); q.add(talk('б', 50)); q.add(talk('в', 50)); q.add(talk('г', 80));
  assert.equal(q.add(talk('б', 90)), false);
  assert.deepEqual(run(q, 15), ['г', 'б', 'в', 'а']);
  assert.deepEqual(ended, ['г', 'б', 'в', 'а']);
});
test('очередь: устаревшее выбрасывается, лишнее вытесняет неважное', () => {
  const q = makeQueue(() => {});
  q.add(talk('старая', 10, { ttl: 2 }));
  q.add(talk('долгая', 90, { lines: ['х'.repeat(80)] }));
  assert.deepEqual(run(q, 12), ['долгая']);
  for (let i = 0; i < 6; i++) assert.ok(q.add(talk(`п${i}`, 20)));
  assert.equal(q.add(talk('мелочь', 5)), false);
  assert.ok(q.add(talk('срочная', 99)));
  assert.equal(q.size, 6);
});
test('очередь: в бою молчит, недочитанное возвращается, прочитанное нет, слово босса слышно', () => {
  const ended: string[] = [], q = makeQueue((t) => ended.push(t.id));
  q.add(talk('раз', 10, { lines: ['первая строка', 'вторая строка'] }));
  run(q, 0.5);
  assert.deepEqual(run(q, 3, true), []);
  assert.deepEqual(run(q, readTime('первая строка') * 0.8), ['раз']);
  run(q, 1, true);
  assert.deepEqual(run(q, 4), ['раз1']);
  q.add(talk('тихая'));
  run(q, 1);
  q.add(talk('босс', 100, { loud: true }));
  assert.deepEqual(run(q, 2, true), ['босс']);
  assert.deepEqual(run(q, 5), ['босс', 'тихая']);
  assert.deepEqual(ended, ['раз', 'босс', 'тихая']);
});

// ───────────── Прогресс

const profile = (dusk = 0): Profile => { const p = starter(newProfile()); p.beacons.dusk = dusk; return p; };
const camp = (p: Profile, o = {}): Sim => createSim(homeRun(p, { difficulty: 'dusk', power: 1 }, 1), p, o);

test('старое сохранение без раздела и с чужим разделом открывается', () => {
  const old = profile(4);
  old.unlocked = ['person:zahar', 'service:upgrade'];
  old.notes = ['1-1.1'];
  const m = partOf(old, ['walk']);
  assert.deepEqual([m.done, m.said, m.read], [['walk'], ['open.person:zahar', 'open.service:upgrade'], ['1-1.1']]);
  assert.deepEqual(news(old, m), []);
  const odd = profile();
  odd.parts.story = { done: 'всё', shown: { a: 'x', b: 2 }, said: [1, 'да'], last: { zahar: null } } as never;
  assert.deepEqual(partOf(odd, []), { done: [], shown: { b: 2 }, said: ['да'], read: [], last: { zahar: [] }, sad: false });
  assert.deepEqual(partOf(profile(), ['walk']).done, []);
});

function stage(p: Profile, make: (o: object) => Sim, label: (k: Key) => string = (k) => k) {
  const view = quietView(), story = makeStory(view, { label, random: () => 0 }), o = { listeners: [(e: GameEvent) => story.event(e)] }, s = make(o);
  story.world(s);
  const wait = (seconds: number, top = ''): string[] => { const out: string[] = []; for (let t = 0; t < seconds; t += DT) { s.step(emptyInput()); story.update(DT, top); const l = view.seen.line?.text; if (l && l !== out.at(-1)) out.push(l); } return out; };
  return { view, story, s, o, wait };
}
const field = (p: Profile) => (o: object): Sim => createSim({ kind: 'trial', level: 'test', difficulty: 'dusk', power: 1, seed: 1, conditions: [] }, p, o);

test('память переживает выход, гибель и новое место: сказанное не повторяют', () => {
  const p = profile(1), t = stage(p, (o) => camp(p, o));
  // Прогресс новый, а маяк уже горит: только что из 1-1.
  p.parts.story = { done: ['walk'], shown: {}, said: [], read: [], last: {}, sad: true };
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

test('записка: на бумаге после боя, прочитанная помнится, текст виден книге', () => {
  const p = profile(), t = stage(p, field(p));
  t.s.loot.drop('note', t.s.hero.actor().x, t.s.hero.actor().z, { ref: '1-1.1' });
  assert.deepEqual(t.wait(6), [TEXT['note.1-1.1']]);
  assert.deepEqual(p.parts.story!.read, ['1-1.1']);
  assert.equal(data.text['note.1-1.1'], TEXT['note.1-1.1']);
});

test('реплику листает E без предмета, два события сразу не спорят, «открылось» пропускают вперёд', () => {
  const p = profile(), t = stage(p, field(p));
  t.s.emit('unlock', { id: 'person:zahar' });
  t.s.emit('say', { who: 'zahar', id: 'rescue' });
  t.s.emit('pickup', { kind: 'note', amount: 0, ref: '1-1.2', item: null });
  assert.deepEqual(t.wait(3), []);
  assert.deepEqual(t.wait(1.2), [TEXT['say.rescue.zahar']]);
  t.s.step({ ...emptyInput(), pressed: ['use'] });
  t.story.update(DT);
  assert.equal(t.view.seen.line, null);
  assert.deepEqual(t.wait(1.5), [TEXT['note.1-1.2']]);
});

test('слово босса: сразу, один раз за бой, имя из таблицы', () => {
  const p = profile(), t = stage(p, field(p));
  t.s.emit('bossStart', { actor: 1, def: 'stump', again: false });
  assert.deepEqual(t.wait(1), ['Кто топчется?']);
  assert.equal(t.view.seen.line!.name, data.bosses.stump.name);
  t.wait(4);
  t.s.emit('bossStart', { actor: 1, def: 'stump', again: true });
  assert.deepEqual(t.wait(1), []);
});

// ───────────── Подсказки

test('подсказка: ждёт, показывает клавишу игрока, гаснет сама, отстаёт', () => {
  const p = profile(), keys: Record<string, string> = { up: 'Ц', left: 'Ф', down: 'Ы', right: 'В' }, t = stage(p, field(p), (k) => keys[k] ?? k);
  t.s.w.props.length = 0;
  t.wait(1);
  assert.equal(t.view.seen.hint, null);
  t.wait(1);
  assert.deepEqual(t.view.seen.hint!.parts, [{ key: 'Ц' }, { key: 'Ф' }, { key: 'Ы' }, { key: 'В' }, 'Иди']);
  keys.up = '↑';
  t.story.relabel();
  assert.deepEqual(t.view.seen.hint!.parts[0], { key: '↑' });
  t.wait(PATIENCE.show);
  assert.equal(t.view.seen.hint, null);
  t.wait(400);
  assert.equal(p.parts.story!.shown.walk, PATIENCE.perPlace);
});

test('настройка: выключены молчат, но учат; включили: показывают снова', () => {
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
  // До входа в место: применится к первому же.
  const q = profile(), view = quietView(), story = makeStory(view, { label: (k) => k });
  q.parts.story = { done: ['walk'], shown: {}, said: [], read: [], last: {}, sad: false };
  story.hints(false);
  story.hints(true);
  story.world(field(q)({}));
  assert.deepEqual(q.parts.story!.done, []);
});

test('открыл сумку сам: о ней больше не говорят', () => {
  const p = profile(), t = stage(p, field(p));
  t.story.update(DT, 'bag');
  assert.ok(p.parts.story!.done.includes('wear'));
});

// ───────────── Разговоры

test('разговор: новости один раз, повтор не раньше чем через 6, секрет не сразу', () => {
  for (const who of Object.keys(PEOPLE) as Who[]) {
    const p = profile(15), m = { done: [], shown: {}, said: [], read: [], last: {}, sad: false };
    p.unlocked = data.unlocks.flatMap((u) => u.gives);
    const talks = Array.from({ length: 60 }, (_, i) => chat(p, m, who, () => ((i * 7) % 10) / 10));
    assert.ok(talks[0].length > 1 && talks.every((t) => t.length && t.length <= 3), who);
    const picks = talks.map((t) => t.at(-1)!), secret = TEXT[`talk.${who}.secret.1`];
    picks.forEach((t, i) => assert.ok(!picks.slice(Math.max(0, i - AGAIN), i).includes(t), `${who}: ${t}`));
    assert.ok(picks.indexOf(secret) >= 5 || !picks.includes(secret), who);
    assert.ok(!picks.some((t) => t === TEXT[`talk.${who}.fail.1`]), who);
    assert.equal(new Set(talks.flatMap((t) => t.slice(0, -1))).size, talks.flatMap((t) => t.slice(0, -1)).length);
  }
});
test('разговор: только со спасённым, дело кнопкой, его новость из очереди ушла', () => {
  const p = profile(1), view = quietView(), done: string[] = [], story = makeStory(view, { label: (k) => k, random: () => 0, deed: (w) => done.push(w) });
  p.parts.story = { done: [], shown: {}, said: [], read: [], last: {}, sad: false };
  const s = camp(p);
  story.world(s);
  story.talk('galka');
  assert.equal(view.seen.chat, null);
  story.talk('zahar');
  assert.ok(view.seen.chat!.lines.length > 1);
  view.seen.chat!.deed!.run();
  assert.deepEqual(done, ['zahar']);
  s.step(emptyInput());
  story.update(1);
  assert.notEqual(view.seen.line?.text, TEXT['open.person:zahar.zahar']);
  assert.match(story.remark('zahar'), /^Захар: «.+[^.]».$/);
  assert.ok(isWho(story.line()!.who));
});
