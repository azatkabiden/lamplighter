// Порядок на экране: очередь, спор реплики с подсказкой, E, голос, спасение, новое место.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyInput } from '../../sim/examples/fight.ts';
import { capture, resume } from '../save/world.ts';
import type { Body } from '../save/world.ts';
import { HINTS } from './hints.ts';
import { partOf } from './part.ts';
import { makeQueue, readTime } from './queue.ts';
import type { Talk } from './queue.ts';
import { camp, DT, field, lineOf, profile, stage } from './scene.test.ts';
import { TEXT } from './texts.ts';

const talk = (id: string, weight = 10, o: Partial<Talk> = {}): Talk => ({ id, who: 'zahar', kind: 'say', lines: [id], weight, ttl: 1e4, ...o });
const RESCUE = TEXT['say.rescue.zahar'];
/** Все подсказки усвоены, кроме названных. */
const knows = (...but: string[]) => ({ done: HINTS.map((h) => h.id).filter((id) => !but.includes(id)), shown: {}, said: [], owed: [], read: [], last: {}, sad: false });

test('время чтения: растёт с длиной, короткую успевают заметить, строка висит ровно столько', () => {
  for (const [text, least, most] of [['Кто топчется?', 2.4, 2.4], ['х'.repeat(60), 4, 5.5], ['х'.repeat(110), 6.5, 8.5]] as const) {
    assert.ok(readTime(text) >= least && readTime(text) <= most, `${text.length}: ${readTime(text)}`);
    const q = makeQueue(() => {});
    q.add(talk('а', 10, { lines: [text] }));
    let held = 0;
    for (let t = 0; t < 12; t += DT) { q.step(DT, false); if (q.now) held += DT; }
    assert.ok(Math.abs(held - readTime(text)) < 0.05, `${held}`);
  }
});
test('очередь полна: уходит самая неважная, из равных та, что пришла последней', () => {
  const q = makeQueue(() => {}), order: string[] = [];
  for (const id of ['а', 'б', 'в', 'г', 'д']) q.add(talk(id, 20));
  q.add(talk('пустяк', 5));
  assert.ok(q.add(talk('е', 20)));
  assert.equal(q.add(talk('ж', 20)), false);
  assert.ok(q.add(talk('спасение', 80)));
  for (let t = 0; t < 40; t += DT) { q.step(DT, false); if (q.now && order.at(-1) !== q.now.talk.id) order.push(q.now.talk.id); }
  assert.deepEqual(order, ['спасение', 'а', 'б', 'в', 'г', 'д']);
});

test('подсказка перед ждущей репликой не мигает', () => {
  const p = profile(), t = stage(p, field(p));
  p.parts.story = knows('walk');
  t.story.world(t.s);
  t.s.w.props.length = 0;
  t.view.herald = true;
  t.s.emit('say', { who: 'zahar', id: 'rescue' });
  for (let i = 0; i < 300; i++) { t.wait(DT); assert.equal(t.view.seen.hint, null); }
  t.view.herald = false;
  assert.deepEqual(t.wait(1), [RESCUE]);
  assert.equal(t.view.seen.hint, null);
});
test('реплика ждёт, пока подсказка появляется и хвалит', () => {
  const p = profile(), t = stage(p, field(p));
  p.parts.story = knows('walk');
  t.story.world(t.s);
  t.s.w.props.length = 0;
  for (let i = 0; i < 300 && !t.view.seen.hint; i++) t.wait(DT);
  assert.equal(t.view.seen.hint!.id, 'walk');
  const me = t.s.hero.actor();
  t.s.emit('say', { who: 'zahar', id: 'rescue' });
  assert.deepEqual(t.wait(0.8), [], 'перебила новую подсказку');
  for (let i = 0; i < 12; i++) { me.x += 0.2; t.wait(DT); }
  assert.equal(t.view.seen.hint?.done, true);
  assert.deepEqual(t.wait(0.4), [], 'перебила похвалу');
  assert.equal(t.view.seen.hint?.done, true);
  assert.deepEqual(t.wait(1.5), [RESCUE]);
});
test('E: у предмета реплику не листает, старое нажатие тоже, своё листает', () => {
  const p = profile(), t = stage(p, field(p)), use = { ...emptyInput(), pressed: ['use' as const] };
  p.parts.story = knows();
  t.story.world(t.s);
  t.s.w.props.length = 0;
  // Нажал за миг до того, как реплика появилась.
  t.s.emit('say', { who: 'zahar', id: 'rescue' });
  t.s.step(use);
  t.story.update(DT);
  assert.ok(t.wait(0.4).length, 'старое нажатие пролистнуло');
  assert.equal(lineOf(t.view), RESCUE);
  const me = t.s.hero.actor(), chest = t.s.level.prop('chest', me.x + 1.1, me.z);
  t.wait(0.1);
  assert.equal(t.s.w.hero.useProp, chest.id);
  t.s.w.hero.buffered.use = t.s.w.time;
  t.s.w.tick++;
  t.story.update(DT);
  assert.equal(lineOf(t.view), RESCUE, 'E открывает сундук, а не листает');
  t.s.w.props.length = 0;
  t.wait(0.4);
  t.s.step(use);
  t.story.update(DT);
  assert.equal(t.view.seen.line, null);
});
test('голос: один раз на реплику и на разговор, у записки и босса его нет', () => {
  const p = profile(1), voices: string[] = [], t = stage(p, (o) => camp(p, o), undefined, { voice: (w) => voices.push(w) });
  p.parts.story = { ...knows(), said: p.unlocked.map((id) => `open.${id}`) };
  t.story.world(t.s);
  t.s.emit('say', { who: 'galka', id: 'rescue' });
  t.wait(5);
  assert.deepEqual(voices, ['galka']);
  t.s.emit('pickup', { kind: 'note', amount: 0, ref: '1-1.1', item: null });
  t.s.emit('bossStart', { actor: 1, def: 'stump', again: false });
  t.wait(12);
  assert.deepEqual(voices, ['galka']);
  t.story.talk('zahar');
  assert.deepEqual(voices, ['galka', 'zahar']);
});
test('дело жителя: пока его не открыли, кнопки нет; без deed тоже', () => {
  const p = profile(1), t = stage(p, (o) => camp(p, o), undefined, { deed() {} });
  p.unlocked = ['person:zahar'];
  t.story.talk('zahar');
  assert.equal(t.view.seen.chat!.deed, null);
  p.unlocked.push('service:upgrade');
  t.story.talk('zahar');
  assert.equal(t.view.seen.chat!.deed!.label, 'Улучшить вещь');
  const none = stage(p, (o) => camp(p, o));
  none.story.talk('zahar');
  assert.equal(none.view.seen.chat!.deed, null);
});
test('новый мир закрывает разговор; увиденное в разговоре из очереди у костра уходит', () => {
  const p = profile(1), t = stage(p, (o) => camp(p, o)), chat = () => t.view.seen.chat;
  p.parts.story = knows();
  t.story.world(t.s);
  t.story.talk('zahar');
  chat()!.seen(0);
  const [first] = chat()!.lines, after = t.wait(20);
  assert.equal(first, TEXT['open.person:zahar.zahar'], 'сперва здоровается');
  assert.ok(after.length && !after.includes(first), after.join('|'));
  assert.ok(chat());
  t.story.world(t.s);
  assert.equal(chat(), null);
});
test('победа не печалит, гибель и уход печалят', () => {
  for (const [result, sad] of [['win', false], ['lost', true], ['left', true]] as const) {
    const p = profile(1), t = stage(p, field(p));
    t.s.emit('runOver', { result });
    t.wait(0.05);
    assert.equal(p.parts.story!.sad, sad, result);
  }
});

// ───────────── Слово спасённого

test('спасение: ждёт тишины, бой длиннее минуты и загрузка его не теряют, у костра оно не звучит', () => {
  const p = profile(), t = stage(p, field(p));
  t.s.emit('say', { who: 'zahar', id: 'rescue' });
  const calm = t.s.hero.inCombat;
  t.s.hero.inCombat = () => true;
  assert.deepEqual(t.wait(150), []);
  t.s.hero.inCombat = calm;
  assert.deepEqual(t.wait(1.3), [], 'бой только что кончился');
  assert.deepEqual(t.wait(1), [RESCUE]);
  // Вышел на полуслове.
  assert.deepEqual(p.parts.story!.owed, ['say.rescue.zahar']);
  const back = resume(JSON.parse(capture(t.s)) as Body, t.o).sim!, go = (s: typeof back, seconds: number): string[] => { const out: string[] = []; for (let i = 0; i < seconds * 60; i++) { s.step(emptyInput()); t.story.update(DT); const l = lineOf(t.view); if (l && l !== out.at(-1)) out.push(l); } return out; };
  t.story.world(back);
  assert.ok(go(back, 1).includes(RESCUE));
  // Доехал до лагеря, не дослушав: там скажут уже своё.
  const q = back.w.profile;
  q.beacons.dusk = 1;
  back.emit('runOver', { result: 'win' });
  go(back, 0.05);
  const home = camp(q, t.o);
  t.story.world(home);
  const said = go(home, 30);
  assert.ok(said.length && !said.includes(RESCUE), said.join('|'));
  assert.deepEqual(q.parts.story!.owed, []);
  // «Место свободно?» говорят как раз у костра, и оно переживает выход.
  home.emit('say', { who: 'ignat', id: 'rescue' });
  go(home, 0.05);
  t.story.world(home);
  assert.ok(go(home, 30).includes(TEXT['say.rescue.ignat']));
});
test('бой рвёт реплику снова и снова: третий раз её не начинают', () => {
  const said: string[] = [], q = makeQueue((t) => said.push(t.id)), run = (seconds: number, fight: boolean): void => { for (let t = 0; t < seconds; t += DT) q.step(DT, fight); };
  q.add(talk('а', 10, { lines: ['х'.repeat(60)] }));
  run(1.8, false); run(1, true);
  assert.deepEqual([said, q.size], [[], 1]);
  run(1.8, false); run(1, true);
  assert.deepEqual([said, q.size], [['а'], 0]);
});
test('житель говорит в углу, а с ним заговорили: в окне этой фразы нет', () => {
  const p = profile(1), t = stage(p, (o) => camp(p, o)), hello = TEXT['open.person:zahar.zahar'];
  p.parts.story = knows();
  t.story.world(t.s);
  assert.deepEqual(t.wait(1.5), [hello]);
  t.story.talk('zahar');
  assert.ok(!t.view.seen.chat!.lines.includes(hello) && t.view.seen.chat!.lines.length > 0);
  assert.ok(p.parts.story!.said.includes('open.person:zahar'));
});
test('до титров Игната не слышно и на загрузке', () => {
  let dice = 0;
  const p = profile(15), t = stage(p, field(p), undefined, { random: () => dice }), who = (): Set<string> => new Set(Array.from({ length: 12 }, (_, i) => { dice = i / 12; return t.story.line()!.who; }));
  p.unlocked = ['person:zahar', 'person:ignat'];
  p.parts.credits = 'due';
  assert.deepEqual([...who()], ['Захар']);
  p.parts.credits = 'seen';
  assert.ok(who().has('Игнат'));
});
test('спасение: вылазка сорвалась, и в лагере слова нет: Захара ещё не вывели', () => {
  const p = profile(1), t = stage(p, field(p));
  t.s.emit('say', { who: 'galka', id: 'rescue' });
  t.wait(0.3);
  t.s.emit('runOver', { result: 'lost' });
  t.wait(0.05);
  assert.deepEqual(p.parts.story!.owed, []);
  t.story.world(camp(p, t.o));
  assert.notEqual(lineOf(t.view), TEXT['say.rescue.galka']);
});
test('долги в чужом сохранении: непонятное выбрасывают', () => {
  const p = profile(), t = stage(p, field(p));
  p.parts.story = { ...knows(), owed: ['say.rescue.nobody', 'чушь', 'say.rescue.iskra', 7] } as never;
  t.story.world(t.s);
  assert.deepEqual(partOf(p, []).owed, ['say.rescue.iskra']);
  assert.deepEqual(t.wait(1), [TEXT['say.rescue.iskra']]);
  assert.deepEqual(partOf(profile(), []).owed, []);
});
