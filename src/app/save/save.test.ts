import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { Module } from '../../core/api.ts';
import type { RunSpec } from '../../core/types.ts';
import { emptyInput, fightInput, longFight, quiet } from '../../sim/examples/fight.ts';
import { toad } from '../../sim/examples/toad.ts';
import { starter } from '../../sim/loot/index.ts';
import { modules } from '../../sim/modules.ts';
import { createSim, loadSim, newProfile, SAVE_VERSION } from '../../sim/sim.ts';
import type { SimOptions } from '../../sim/sim.ts';
import { findHost, HostError, memoryHost } from '../host.ts';
import type { Host } from '../host.ts';
import { makeWriter } from './autosave.ts';
import { crowded } from './crowd.ts';
import { FORMAT, pack, seal, unpack, unseal } from './format.ts';
import type { File, Head } from './format.ts';
import { loadSettings } from './settings.ts';
import { find, makeSaves } from './slots.ts';
import { capture, cardOf, leave, resume, steps } from './world.ts';
import type { Body } from './world.ts';

const head = (seq: number, more: Partial<Head> = {}): Head => ({ seq, time: 0, packed: false, card: null, ...more });
const text = (seq: number, s: Sim = quiet()): string => seal({ ...head(seq), card: cardOf(s.w) }, capture(s));
const rest = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const okFile = (f: File): Extract<File, { state: 'ok' }> => { assert.equal(f.state, 'ok'); return f as Extract<File, { state: 'ok' }>; };

/** Диск, который можно сломать и у которого видно каждую запись. */
function disk() {
  const inner = memoryHost(), log: string[] = [], bad: { load: number[]; save: boolean } = { load: [], save: false };
  const host: Host = {
    ...inner,
    async load(key, n = 0) { if (bad.load.includes(n)) throw new HostError('io'); return inner.load(key, n); },
    async save(key, t) { if (bad.save) throw new HostError('nospace'); log.push(t); await inner.save(key, t); },
  };
  return { host, log, bad };
}
/** Положить файлы от старого к новому: последний станет текущим. */
async function put(host: Host, ...texts: string[]): Promise<void> { for (const t of texts) await host.save('slot1', t); }

// ───────────── Файл

test('испорченный в любом месте файл не принимается', () => {
  const whole = text(5);
  okFile(unseal(whole));
  for (let i = 0; i < whole.length; i += 7) assert.equal(unseal(whole.slice(0, i)).state, 'broken', `обрезан на ${i}`);
  for (let i = 0; i < whole.length; i += 3) {
    const c = String.fromCharCode(whole.charCodeAt(i) ^ 1);
    assert.equal(unseal(whole.slice(0, i) + c + whole.slice(i + 1)).state, 'broken', `знак ${i}`);
  }
  for (const t of ['', 'null', '{}', '[]', '{"v":1}', '\0\0\0', 'fonar']) assert.equal(unseal(t).state, 'broken');
});

test('сжатие возвращает тот же текст', () => {
  const s = longFight(4), i = emptyInput();
  for (let n = 0; n < 600; n++) s.step(fightInput(s, i));
  let noise = '', x = 1;
  for (let n = 0; n < 300_000; n++) { x = (Math.imul(x, 1103515245) + 12345) >>> 0; noise += String.fromCharCode(32 + ((x >>> 16) % 900)); }
  for (const t of ['', 'а', 'aaaaaaaaaaaaaaaa', capture(s), noise]) assert.ok(unpack(pack(t)) === t, `${t.length} знаков`);
});

test('образец есть для каждой версии, прогресс переносится с каждой', () => {
  const dir = join(import.meta.dirname, '../../../tools/fixtures/save'), names = readdirSync(dir);
  for (let v = 1; v <= FORMAT; v++) assert.ok(names.includes(`v${v}.txt`), `нет образца версии ${v}`);
  for (const name of names) {
    const f = okFile(unseal(readFileSync(join(dir, name), 'utf8')));
    assert.equal(f.version, Number(/\d+/.exec(name)![0]), name);
    const { profile } = resume(JSON.parse(f.body) as Body);
    assert.deepEqual([profile.embers, profile.level, profile.createdAt], [777, 9, 1766400000000], name);
    assert.ok(profile.bag.some((it) => it.uid === profile.worn.melee && it.family === 'sword'), name);
  }
});

test('шаги переноса мира идут по порядку, без шага вылазка кончается, прогресс цел', () => {
  const old = (): Body => { const b = JSON.parse(capture(quiet())) as Body; b.v = SAVE_VERSION - 2; b.w.profile.embers = 5; return b; };
  const lost = resume(old());
  assert.equal(lost.ended?.why, 'version');
  assert.equal(lost.profile.embers, 5);
  steps[SAVE_VERSION - 2] = (w) => { w.profile.embers += 1; };
  steps[SAVE_VERSION - 1] = (w) => { w.profile.embers *= 10; };
  try {
    const moved = resume(old());
    assert.ok(moved.sim);
    assert.equal(moved.profile.embers, 60);
  } finally { delete steps[SAVE_VERSION - 2]; delete steps[SAVE_VERSION - 1]; }
});

test('сокращённый мир загружается точь-в-точь', () => {
  const s = crowded();
  assert.ok(s.w.actors.length > 100);
  assert.equal(loadSim(capture(s)).save(), s.save());
});

// ───────────── Выбор копии

test('берётся самая свежая целая копия', async () => {
  const cases: [string[], number | string, boolean][] = [
    [[text(1), text(2), text(3)], 3, false],
    [[text(1), text(2), 'мусор'], 2, true],
    [[text(1), 'мусор', text(3).slice(0, -1), 'x'], 1, true],
    // Опоздавшая запись легла поверх более новой.
    [[text(1), text(3), text(2)], 3, false],
    [['a', 'b', 'c', 'd'], 'broken', false],
    [[], 'empty', false],
  ];
  for (const [files, want, recovered] of cases) {
    const { host } = disk();
    await put(host, ...files);
    const f = await find(host, 'slot1');
    if (typeof want === 'string') assert.equal(f.state, want);
    else { assert.ok(f.state === 'ok'); assert.equal(f.head.seq, want); assert.equal(f.recovered, recovered); }
  }
});

test('файл будущей версии не открывается, не затирается и не подменяется старой копией', async () => {
  const { host, log } = disk();
  await put(host, text(1), seal(head(2), 'что угодно', FORMAT + 1));
  const saves = makeSaves(host);
  assert.deepEqual((await saves.list())[0], { slot: 1, state: 'future' });
  assert.equal((await saves.open(1)).state, 'future');
  assert.equal((await saves.create(1)).state, 'taken');
  assert.equal(log.length, 2);
});

test('диск не читается: место не считается пустым', async () => {
  const { host, bad } = disk();
  await put(host, text(1), text(2));
  bad.load = [0];
  assert.equal((await find(host, 'slot1')).state, 'error');
  bad.load = [0, 1, 2, 3];
  assert.equal((await makeSaves(host).create(1)).state, 'error');
});

// ───────────── Запись

function writing(spec: Partial<RunSpec> = {}) {
  const d = disk(), w = makeWriter(d.host, 'slot1', null, () => {});
  const sim = quiet({ listeners: [w.hear] }, spec);
  let now = 0;
  w.use(sim);
  /** Кадры по 1/60 с. */
  const play = async (seconds: number, each?: () => void): Promise<void> => {
    for (let n = 0; n < seconds * 60; n++) { sim.step(emptyInput()); each?.(); w.frame((now += 1000 / 60)); if (n % 2) await rest(); }
    await rest();
  };
  return { ...d, w, sim, play };
}

test('расписание: сразу, раз в 30 с, частые события одной записью, гибель без ожидания', async () => {
  const { log, w, sim, play } = writing();
  await play(1);
  assert.equal(log.length, 1);
  await play(28);
  assert.equal(log.length, 1);
  await play(2);
  assert.equal(log.length, 2);
  await play(2);
  // 20 вещей за две секунды.
  let n = 0;
  await play(2, () => { if (n++ % 6 === 0) sim.loot.drop('item', 9, 9, { item: sim.loot.rollItem(1, 'plain') }); });
  assert.ok(log.length >= 4 && log.length <= 5, `${log.length} записей`);
  await play(1);
  const before = log.length;
  sim.emit('heroDown', { triesLeft: 1 });
  sim.command({ type: 'seen', uid: '' });
  for (let k = 0; k < 4; k++) w.frame(1e7 + k * 16);
  await rest();
  assert.equal(log.length, before + 1);
  assert.ok(log.map((t) => okFile(unseal(t)).head.seq).every((s, i, all) => !i || s > all[i - 1]));
});

test('нет места: игра идёт, повтор каждые 10 с, интерфейс узнаёт один раз', async () => {
  const { log, w, bad, play } = writing(), seen: (string | null)[] = [];
  w.onState((s) => seen.push(s.failed));
  await play(1);
  bad.save = true;
  await play(35);
  assert.deepEqual(seen, ['nospace']);
  assert.equal(await w.flush(), false);
  bad.save = false;
  const before = log.length;
  await play(9.5);
  assert.equal(log.length, before);
  await play(1);
  assert.equal(log.length, before + 1);
  assert.deepEqual(seen, ['nospace', null]);
});

test('NaN в мире не портит прошлую запись', async () => {
  const { log, w, sim, play } = writing();
  await play(1);
  const x = sim.hero.actor();
  x.data.bad = NaN;
  const error = console.error;
  console.error = () => {};
  try { assert.equal(await w.flush(), false); } finally { console.error = error; }
  assert.equal(log.length, 1);
  assert.equal(w.state.failed, 'io');
});

test('выход дописывает последний миг, закрытие страницы тоже', async () => {
  for (const how of ['flush', 'last'] as const) {
    const { host, w, sim, play } = writing();
    await play(5);
    sim.hero.actor().hp = 37;
    await w[how]();
    await rest();
    const f = await find(host, 'slot1');
    assert.ok(f.state === 'ok');
    const back = (JSON.parse(f.body) as Body).w;
    assert.equal(back.tick, sim.w.tick);
    assert.equal(back.actors[0].hp, 37);
  }
});

test('последняя запись полного мира влезает в keepalive', () => {
  const s = crowded(), t = seal({ ...head(1, { packed: true }), card: cardOf(s.w) }, capture(s, true));
  assert.ok(t.length < 20_000, `${t.length} знаков`);
});

// ───────────── Продолжение

test('продолжение зовёт resume у модулей, мир не откатывается', async () => {
  const { host } = disk(), saves = makeSaves(host), made = await saves.create(1);
  assert.ok(made.state === 'ok');
  let asked = 0;
  const spy = { name: 'spy' as never, api: () => ({}) as never, resume: () => { asked++; } } as Module;
  const o: SimOptions = { modules: [...modules, spy] };
  const s = createSim({ kind: 'campaign', level: '1-1', difficulty: 'dusk', power: 1, seed: 3, conditions: [] }, starter(newProfile()), o);
  const i = emptyInput();
  for (let n = 0; n < 1200; n++) s.step(fightInput(s, i));
  s.hero.actor().hp = 41; s.w.run.tries = 1; s.w.hero.flash = 55; s.w.run.opened.push('chest-1');
  made.writer.use(s);
  assert.ok(await made.writer.flush());
  await made.writer.close();
  const got = await saves.open(1, o);
  assert.ok(got.state === 'ok' && got.loaded.sim);
  const { w } = got.loaded.sim;
  // Проба и сама игра.
  assert.equal(asked, 2);
  assert.deepEqual([w.run.tries, w.hero.flash, w.run.kills, w.run.opened, w.time], [1, 55, s.w.run.kills, ['chest-1'], s.w.time]);
  assert.deepEqual(w.rng, s.w.rng);
  assert.deepEqual(w.cooldowns, s.w.cooldowns);
  assert.deepEqual(w.profile, s.w.profile);
  assert.ok(got.loaded.sim.hero.actor().hp <= 41);
  const info = (await saves.list())[0];
  assert.ok(info.state === 'ok');
  assert.deepEqual([info.card.level, info.card.seconds, info.recovered], ['1-1', s.w.time, false]);
});

test('генератор изменился: вылазка кончается возвратом, Бездна «забрать», лагерь молча', () => {
  const end = (spec: Partial<RunSpec>, done = false) => {
    const s = quiet({}, spec);
    s.w.run.done = done;
    s.w.profile.embers = 300;
    const b = JSON.parse(capture(s)) as Body;
    b.map++;
    const r = resume(b);
    assert.equal(r.sim, null);
    assert.equal(r.profile.embers, 300);
    return r.ended && [r.ended.why, r.ended.over, r.ended.run.done];
  };
  assert.deepEqual(end({ kind: 'campaign', level: '1-2' }), ['generator', 'left', false]);
  assert.deepEqual(end({ kind: 'campaign', level: '1-2' }, true), ['generator', 'win', true]);
  assert.deepEqual(end({ kind: 'abyss', level: 'floor-7' }), ['generator', 'win', true]);
  assert.equal(end({ kind: 'camp', level: 'camp' }), null);
});

test('генератор сменился после победы над боссом: добыча на земле и время вылазки не пропадают', () => {
  const s = quiet({ extra: [toad] }, { kind: 'campaign', level: '1-3' });
  const boss = s.boss.start('toad', 12, 9);
  for (let n = 0; n < 60; n++) s.step(emptyInput());
  const item = s.loot.rollItem(5, 'boss');
  s.combat.kill(boss, s.w.hero.id, 'try');
  s.loot.drop('item', 12, 9, { item });
  s.loot.drop('embers', 12, 9, { amount: 40 });
  s.step(emptyInput());
  assert.equal(s.boss.active(), null);
  const b = JSON.parse(capture(s)) as Body;
  b.map++;
  const { ended } = resume(b);
  assert.ok(ended);
  assert.deepEqual([ended.why, ended.over, ended.seconds], ['generator', 'win', s.w.time]);
  assert.deepEqual(ended.drops, s.w.drops);
  assert.ok(ended.drops.some((d) => d.item?.uid === item.uid) && ended.drops.some((d) => d.kind === 'embers' && d.amount === 40));
});

test('мир, который падает или даёт NaN на первом шаге, не запирает игрока', () => {
  const info = console.info;
  console.info = () => {};
  try {
    for (const spoil of [(b: Body) => b.w.actors[0].perks.push({ id: 'нет такой', level: 1, from: '', data: {} }), (b: Body) => { delete (b.w as Partial<Body['w']>).hero; }]) {
      const b = JSON.parse(capture(quiet())) as Body;
      spoil(b);
      const r = resume(b);
      assert.equal(r.ended?.why, 'content');
      assert.ok(r.profile.bag.length);
    }
  } finally { console.info = info; }
});

test('время вылазок копится при смене места', () => {
  const s = quiet();
  for (let n = 0; n < 120; n++) s.step(emptyInput());
  const p = leave(s);
  assert.equal(p.playSeconds, 2);
  assert.equal(s.w.profile.playSeconds, 0);
});

test('настройки: разделы, копия вместо битого файла, чужая версия цела', async () => {
  const { host, log } = disk(), a = await loadSettings(host);
  assert.equal(a.get('sound'), undefined);
  for (let v = 0; v < 50; v++) a.set('sound', { music: v });
  await a.flush();
  assert.equal(log.length, 1);
  a.set('controls', { mode: 'press' });
  await a.flush();
  await host.save('settings', 'мусор');
  const b = await loadSettings(host);
  assert.deepEqual([b.get('sound'), b.get('controls')], [{ music: 49 }, { mode: 'press' }]);
  await host.save('settings', seal(head(9), '{}', FORMAT + 1));
  const before = log.length, c = await loadSettings(host);
  c.set('sound', 1);
  await c.flush();
  assert.equal(log.length, before);
});

// ───────────── Находки приёмки

const files = (host: Host): Promise<(string | null)[]> => Promise.all([0, 1, 2, 3].map((n) => host.load('slot1', n)));

test('мир новее при том же формате: future всюду, писателя нет, файл цел', async () => {
  const s = quiet(), body = capture(s).replace(/^\{"v":\d+/, `{"v":${SAVE_VERSION + 1}`);
  for (const world of [SAVE_VERSION + 1, undefined]) {
    const { host } = disk();
    await put(host, text(1), seal({ ...head(2, { world }), card: cardOf(s.w) }, body));
    const saves = makeSaves(host), before = await files(host);
    assert.equal((await saves.list())[0].state, 'future');
    assert.deepEqual(await saves.open(1), { state: 'future' });
    assert.equal((await saves.create(1)).state, 'taken');
    assert.deepEqual(await files(host), before);
  }
  assert.throws(() => resume(JSON.parse(body) as Body), /future/);
});

test('host: память только у сервера разработки, сбой связи повторяется и виден', async (t) => {
  const real = globalThis.fetch, page = globalThis.document, wait = globalThis.setTimeout;
  t.after(() => { globalThis.fetch = real; globalThis.document = page; globalThis.setTimeout = wait; });
  globalThis.setTimeout = ((f: () => void) => wait(f, 0)) as typeof setTimeout;
  const shown: { textContent?: string }[] = [];
  globalThis.document = { createElement: () => ({ style: {}, setAttribute() {} }), body: { append: (p: object) => shown.push(p) } } as unknown as Document;
  let calls = 0;
  const answer = (...list: (Response | null)[]): void => { calls = 0; globalThis.fetch = async () => { const r = list[Math.min(calls++, list.length - 1)]; if (!r) throw new Error('сеть'); return r.clone(); }; };
  const good = Response.json({ kind: 'serve' });
  for (const dev of [new Response('', { status: 404 }), new Response('<html>', { headers: { 'Content-Type': 'text/html' } })]) {
    answer(dev);
    assert.equal((await (await findHost(true)).info()).kind, 'memory');
    // В готовой игре то же самое сбой.
    await assert.rejects(findHost(false), /io/);
  }
  answer(Response.json({ kind: 'чужой' }));
  await assert.rejects(findHost(false), /io/);
  shown.length = 0;
  answer(null, new Response('{"error":"io"}', { status: 500 }), good);
  assert.equal((await (await findHost()).info()).kind, 'serve');
  assert.equal(shown.length, 0);
  answer(null);
  await assert.rejects(findHost(), HostError);
  assert.equal(calls, 5);
  assert.match(shown[0].textContent!, /Нет связи/);
  // Сервер принял запрос и молчит.
  const { timeout } = AbortSignal, asked: number[] = [];
  t.after(() => { AbortSignal.timeout = timeout; });
  AbortSignal.timeout = (ms) => { asked.push(ms); return timeout.call(AbortSignal, 5); };
  globalThis.fetch = (_u, o) => new Promise((_, no) => { const s = o?.signal; if (s?.aborted) no(s.reason); s?.addEventListener('abort', () => no(s.reason)); });
  shown.length = 0;
  // AbortSignal.timeout не держит Node живым.
  const alive = setInterval(() => {}, 50);
  try { await assert.rejects(findHost(), HostError); } finally { clearInterval(alive); }
  assert.deepEqual([shown.length, asked], [1, [5000, 5000, 5000, 5000, 5000]]);
});

test('команда интерфейса на паузе пишется через touch', async () => {
  const { log, w, sim, play } = writing();
  await play(2);
  const frames = async (from: number): Promise<void> => { for (let k = 0; k < 5; k++) { w.frame(from + k * 16); await rest(); } };
  const before = log.length, uid = sim.w.profile.bag[0].uid;
  sim.w.profile.bag[0].locked = true;
  w.touch();
  await frames(5000);
  assert.equal(log.length, before + 1);
  const b = JSON.parse(okFile(unseal(log.at(-1)!)).body) as Body;
  assert.equal(b.w.profile.bag.find((it) => it.uid === uid)!.locked, true);
});

test('проигранная Бездна и проигранная вылазка не становятся победой при смене генератора', () => {
  for (const kind of ['abyss', 'campaign'] as const) for (const over of ['lost', 'left'] as const) {
    const s = quiet({}, { kind, level: kind === 'abyss' ? 'floor-7' : '1-2' });
    s.w.run.over = over;
    const b = JSON.parse(capture(s)) as Body;
    b.map++;
    const { ended } = resume(b);
    assert.deepEqual([ended?.over, ended?.run.over, ended?.run.done], [over, over, false]);
  }
});

test('настройки не читаются: прежние не вытесняются, позже сливаются с новыми', async () => {
  const { host, log, bad } = disk();
  await host.save('settings', seal(head(5), '{"sound":{"music":3},"keys":1}'));
  bad.load = [0];
  const s = await loadSettings(host);
  s.set('keys', 2);
  await s.flush();
  await s.flush(true);
  assert.equal(log.length, 1);
  bad.load = [];
  await s.flush();
  assert.deepEqual([s.get('sound'), s.get('keys')], [{ music: 3 }, 2]);
  const f = okFile(unseal(log.at(-1)!));
  assert.deepEqual([f.head.seq, JSON.parse(f.body)], [6, { sound: { music: 3 }, keys: 2 }]);
});

test('настройки: запись в пути повторяется с last при закрытии', async () => {
  const { host } = disk(), sent: boolean[] = [];
  let finish = (): void => {};
  const s = await loadSettings({ ...host, save: (_k, _t, last = false) => { sent.push(last); return last ? Promise.resolve() : new Promise((ok) => { finish = ok; }); } });
  s.set('sound', 1);
  const first = s.flush();
  await rest();
  await s.flush(true);
  finish();
  await first;
  assert.deepEqual(sent, [false, true]);
  await s.flush(true);
  assert.equal(sent.length, 2);
});

test('текущий файл не читается: копию берут только явно, её продолжение свежее нечитаемого', async () => {
  const { host, bad } = disk(), saves = makeSaves(host);
  await put(host, text(7), text(9));
  bad.load = [0];
  const info = (await saves.list())[0];
  assert.ok(info.state === 'error' && info.copy?.card.level === 'test');
  assert.equal((await saves.open(1)).state, 'error');
  const got = await saves.open(1, {}, true);
  assert.ok(got.state === 'ok' && got.loaded.sim && got.recovered);
  got.writer.use(got.loaded.sim);
  assert.ok(await got.writer.flush());
  bad.load = [];
  const f = await find(host, 'slot1');
  assert.ok(f.state === 'ok' && f.head.seq > 9);
});

test('отказ удаления возвращается, а не бросается', async () => {
  const { host } = disk();
  const saves = makeSaves({ ...host, remove: async () => { throw new HostError('io'); } });
  assert.deepEqual(await saves.remove(1), { state: 'error', code: 'io' });
  assert.deepEqual(await makeSaves(host).remove(1), { state: 'ok' });
});

test('выход не ждёт молчащую запись дольше 2,5 с, а живую оболочку не ждёт из-за неё вовсе', async () => {
  let n = 0;
  for (const alive of [false, true]) {
    n = 0;
    const host: Host = { ...memoryHost(), save: () => (alive && n++ ? Promise.resolve() : new Promise(() => {})) };
    const w = makeWriter(host, 'slot1', null, () => {});
    w.use(quiet());
    for (let k = 0; k < 4; k++) w.frame(k * 16);
    const t = performance.now(), ok = await w.flush(), ms = performance.now() - t;
    assert.equal(ok, alive);
    assert.ok(ms < (alive ? 1500 : 2900), `${ms} мс`);
  }
});

test('спрятанная вкладка пишет обычной записью, один раз', async (t) => {
  const old = globalThis.document, page = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  globalThis.document = page as unknown as Document;
  t.after(() => { globalThis.document = old; });
  const { log, w, sim, play } = writing();
  await play(2);
  const before = log.length;
  page.visibilityState = 'hidden';
  page.dispatchEvent(new Event('visibilitychange'));
  page.dispatchEvent(new Event('visibilitychange'));
  await rest();
  assert.equal(log.length, before + 1);
  assert.equal((JSON.parse(okFile(unseal(log.at(-1)!)).body) as Body).w.tick, sim.w.tick);
  await w.close();
  sim.step(emptyInput());
  page.dispatchEvent(new Event('visibilitychange'));
  await rest();
  assert.equal(log.length, before + 1);
});

/** Подменить глобальное на время теста. */
function fake(t: { after(f: () => void): void }, name: 'navigator' | 'localStorage', value: unknown): void {
  const old = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { value, configurable: true });
  t.after(() => { if (old) Object.defineProperty(globalThis, name, old); else delete (globalThis as Record<string, unknown>)[name]; });
}

test('пустое место открывается, создаётся и удаляется сразу', async () => {
  const saves = makeSaves(memoryHost());
  for (const ask of [() => saves.open(1), () => saves.remove(1), () => saves.create(1)]) {
    const t = performance.now();
    await ask();
    assert.ok(performance.now() - t < 500, `${performance.now() - t} мс`);
  }
});

test('герой лежит без попыток, runOver ещё не пришёл: вылазка проиграна, с маяком пройдена', () => {
  const end = (kind: RunSpec['kind'], tries: number, done = false) => {
    const s = quiet({}, { kind, level: kind === 'abyss' ? 'floor-7' : '1-2' });
    Object.assign(s.w.run, { tries, done });
    const b = JSON.parse(capture(s)) as Body;
    b.map++;
    const { ended } = resume(b);
    return ended && [ended.over, ended.run.done];
  };
  for (const kind of ['abyss', 'campaign', 'trial'] as const) {
    assert.deepEqual(end(kind, 0), ['lost', false], kind);
    assert.deepEqual(end(kind, 0, true), ['win', true], kind);
  }
  assert.deepEqual([end('abyss', 1), end('campaign', 1), end('trial', 1), end('camp', 0)], [['win', true], ['left', false], ['left', false], null]);
});

test('замки запрещены браузером: место открывается', async (t) => {
  const no = async (): Promise<never> => { throw new DOMException('нельзя', 'SecurityError'); };
  for (const request of [no, () => { throw new DOMException('нельзя', 'SecurityError'); }]) {
    fake(t, 'navigator', { locks: { request } });
    assert.equal((await makeSaves(memoryHost()).open(1)).state, 'empty');
  }
});

test('опоздавшая запись прошлой игры не побеждает новую', { timeout: 20_000 }, async (t) => {
  const store = new Map<string, string>();
  fake(t, 'localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
  for (const removed of [false, true]) {
    const host = memoryHost(), saves = makeSaves(host);
    if (removed) await host.save('slot1', text(49));
    store.set('fonar-last-slot1', '50');
    if (removed) assert.equal((await saves.remove(1)).state, 'ok');
    const made = await saves.create(1);
    assert.ok(made.state === 'ok');
    const s = quiet();
    s.w.profile.embers = 123;
    made.writer.use(s);
    assert.ok(await made.writer.flush());
    await host.save('slot1', text(50));
    const f = await find(host, 'slot1');
    assert.ok(f.state === 'ok');
    assert.equal((JSON.parse(f.body) as Body).w.profile.embers, 123);
  }
});

test('испорченная метка прошлого окна не задерживает и не портит номер', async (t) => {
  let mark = '';
  fake(t, 'localStorage', { getItem: () => mark, setItem() {}, removeItem() {} });
  for (mark of ['Infinity', '1e300', '-5', '2.5', 'мусор']) {
    const t0 = performance.now(), made = await makeSaves(memoryHost()).create(1);
    assert.equal(made.state, 'ok');
    assert.ok(performance.now() - t0 < 500, mark);
  }
});

test('настройки долго не читаются: видны прежние из копии, на диск ничего не идёт', async () => {
  const { host, log, bad } = disk();
  await host.save('settings', seal(head(5), '{"sound":7}'));
  await host.save('settings', seal(head(6), '{"sound":8}'));
  bad.load = [0];
  const s = await loadSettings(host);
  assert.equal(s.get('sound'), 7);
  s.set('keys', 1);
  await s.flush();
  assert.deepEqual([s.get('sound'), s.get('keys'), log.length], [7, 1, 2]);
  // Диск ожил: свежий файл сливается с новым. Заодно гаснет повтор каждые 10 с, иначе процесс теста не кончится.
  bad.load = [];
  await s.flush();
  assert.deepEqual([s.get('sound'), s.get('keys'), log.length], [8, 1, 3]);
});

/** Файл с верной суммой, из которого мир не поднимается: прогресса внутри нет. */
const hollow = (seq: number, seconds: number, body = `{"v":${SAVE_VERSION},"map":1,"w":{"tick":${seq}}}`): string => seal({ ...head(seq, { time: seq * 1000 }), card: { ...cardOf(quiet().w), seconds } }, body);
const unsealed = (t: string): string => okFile(unseal(t)).body;
const played = (seq: number, seconds: number): string => { const s = quiet(); return seal({ ...head(seq, { time: seq * 1000 }), card: { ...cardOf(s.w), seconds } }, capture(s)); };

test('мир не поднялся: взята следующая копия, негодный файл отложен, потеря названа', async () => {
  // Прогресс пуст, а вылазка на месте: новым прогрессом молча не подменяем.
  const empty = hollow(5, 160, capture(quiet()).replace(/"profile":\{.*\}\}$/, '"profile":null}}'));
  assert.ok(/"run":/.test(empty) && JSON.parse(unsealed(empty)).w.profile === null);
  const gone = [empty, hollow(5, 160), hollow(4, 130), hollow(4, 130, 'не разбор'), hollow(5, 160, 'null')];
  for (const [files, want, lost, kept] of [
    [[played(3, 100), hollow(5, 160)], 3, 60, 1],
    [[played(3, 100), hollow(4, 130), hollow(5, 160)], 3, 60, 2],
    [[played(2, 90), hollow(4, 130, 'не разбор'), 'мусор'], 2, null, 1],
    [[played(1, 10), played(3, 100), hollow(5, 160, 'null')], 3, 60, 1],
    [[played(3, 100), empty], 3, 60, 1],
  ] as [string[], number, number | null, number][]) {
    const { host } = disk(), saves = makeSaves(host);
    await put(host, ...files);
    const got = await saves.open(1);
    assert.ok(got.state === 'ok' && got.loaded.sim, `копия ${want}`);
    assert.deepEqual([got.recovered, got.copy], [true, { savedAt: want * 1000, lost }]);
    const unfit = files.filter((t) => gone.includes(t)).reverse();
    assert.equal(unfit.length, kept);
    assert.deepEqual((await Promise.all([0, 1, 2, 3].map((n) => host.load('slot1-bad', n)))).filter(Boolean), unfit, 'отложен дословно, свежий сверху');
    // Новая запись свежее негодной: в следующий раз откроется она, и второй раз ничего не откладывают.
    got.writer.use(got.loaded.sim);
    assert.ok(await got.writer.flush());
    const f = await find(host, 'slot1');
    assert.ok(f.state === 'ok' && f.head.seq > 5 - (kept && lost === null ? 1 : 0));
    await got.writer.close();
    const again = await saves.open(1);
    assert.ok(again.state === 'ok');
    assert.deepEqual([again.recovered, again.copy], [false, null]);
    await again.writer.close();
    await saves.remove(1);
    assert.equal(await host.load('slot1-bad'), null, 'удаление стирает и отложенный');
    assert.equal(await host.load('slot1'), null);
  }
});

test('мир не поднялся, отложить негодный не вышло: ничего не затёрто, можно повторить', async () => {
  const { host, bad, log } = disk(), saves = makeSaves(host);
  await put(host, played(3, 100), hollow(5, 160));
  bad.save = true;
  assert.equal((await saves.open(1)).state, 'error');
  assert.equal(log.length, 2);
  bad.save = false;
  for (let i = 0; i < 3; i++) { const got = await saves.open(1); assert.ok(got.state === 'ok'); await got.writer.close(); }
  assert.equal(await host.load('slot1-bad', 1), null, 'тот же файл второй раз не откладывают');
});

test('ни одна копия не поднимается: испорчено, диск не тронут; копия новой игры не подменяется', async () => {
  const { host, log } = disk(), saves = makeSaves(host);
  await put(host, hollow(3, 1), hollow(5, 2, '[]'));
  assert.equal((await saves.open(1)).state, 'broken');
  assert.equal(log.length, 2);
  // Место не осталось занятым.
  assert.deepEqual(await saves.remove(1), { state: 'ok' });
  assert.equal((await saves.create(1)).state, 'ok');
});

test('список показывает копию, с которой пойдёт игра, даже когда карточку не сложить', async () => {
  const { host } = disk(), blank = seal(head(5), `{"v":${SAVE_VERSION},"map":1,"w":{}}`);
  await put(host, played(3, 100), blank);
  const it = (await makeSaves(host).list())[0];
  assert.ok(it.state === 'ok' && it.recovered && it.savedAt === 3000 && it.card.seconds === 100);
});

test('взяли копию вместо нечитаемого файла, а и она не поднялась: берётся следующая', async () => {
  const { host, bad } = disk(), saves = makeSaves(host);
  await put(host, played(3, 100), hollow(5, 160), played(7, 200));
  bad.load = [0];
  const got = await saves.open(1, {}, true);
  assert.ok(got.state === 'ok' && got.loaded.sim);
  assert.deepEqual(got.copy, { savedAt: 3000, lost: null }, 'сколько было в нечитаемом, неизвестно');
});
