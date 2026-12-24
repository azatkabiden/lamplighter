// Прогоны целиком: уровень, арены, кампания, лагерь, хулиган.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hypot } from '../../src/core/math.ts';
import { fingerprint } from '../../src/sim/sim.ts';
import { table, trace } from './campaign.ts';
import { covered, written } from './cover.ts';
import type { Found } from './guard.ts';
import { goTo, open } from './follow.ts';
import { makePlay, playAll } from './play.ts';
import { readRecord } from './record.ts';
import { equipped, options, readPlan, saves } from './scene.ts';
import { homeRun } from '../../src/sim/campaign/index.ts';
import { createSim } from '../../src/sim/sim.ts';

const plan = (text: string): ReturnType<typeof readPlan> => readPlan(text.split(' '));

test('средний проходит уровень, то же зерно и запись дают ту же игру, запись мала', () => {
  const text = 'scene=1-1 bot=medium seed=3', a = playAll(plan(text), true), b = open(text), c = open(a.record);
  assert.ok(a.win && !a.found, JSON.stringify(a.found));
  assert.ok(a.seconds > 180 && a.kills > 40, `${a.seconds} с, убито ${a.kills}`);
  goTo(b, 1e9);
  goTo(c, 1e9);
  assert.equal(b.game.steps, a.steps);
  assert.equal(fingerprint(b.game.s), fingerprint(c.game.s));
  assert.ok(a.record.length < 12000, `${a.record.length} знаков`);
});

test('арена, боссы, плот и клеть', () => {
  for (const scene of ['test', 'boss.toad', 'boss.snuffer', 'raft', 'lift']) { const r = playAll(plan(`scene=${scene} seed=1 min=15`)); assert.ok(r.win && !r.found, `${scene}: ${JSON.stringify(r.found)}`); }
});

test('кампания: два маяка через лагерь, вещи надеты, угольки потрачены', () => {
  const p = makePlay(plan('scene=campaign seed=2 until=3'));
  const used = new Set<string>();
  while (p.step()) for (const e of p.game.events) if (e.type === 'embers' && e.amount < 0) used.add(e.why);
  const { profile } = p.game.s.w;
  assert.ok(p.result.win && !p.result.found, JSON.stringify(p.result.found));
  assert.ok(profile.beacons.dusk === 3 && p.result.runs.at(-1)!.power > 5);
  assert.ok(used.has('upgrade'), [...used].join());
});

test('кампания подряд: строка на уровень, сохранение на переходах цело, находка не обрывает прогон', () => {
  const t = trace(plan('scene=campaign seed=2 until=2'));
  assert.deepEqual([t.rows.map((r) => r.level), t.saves, t.found], [['1-1', '1-2'], [], []]);
  assert.ok(t.rows.every((r) => r.tries >= 1 && r.minutes > 1 && r.items.common + r.items.rare + r.items.legendary > 0));
  assert.match(table([t]), /\| 1-2 \| 4 \|/);
  // Подложенные угольки сторож замечает, а прогон идёт до конца.
  const found: Found[] = [], p = makePlay(plan('scene=1-1 seed=1 min=20 fault=embers:100'), null, '', found);
  while (p.step());
  assert.ok(p.result.win && !p.result.found);
  assert.deepEqual(found.map((f) => f.kind), ['embers']);
});

test('лагерь: обычный бот доходит до жителей ногами, хулиган ставит паузу и крутит часы', () => {
  const p = makePlay(plan('scene=campaign seed=2 until=2'));
  const near = new Set<string>();
  while (p.step()) { const { s } = p.game, me = s.hero.actor(); if (s.w.run.kind === 'camp') for (const spot of s.map.spots) if (hypot(spot.x - me.x, spot.z - me.z) < 3) near.add(spot.id); }
  assert.ok(p.result.win && !p.result.found, JSON.stringify(p.result.found));
  assert.ok(near.size > 2, `подошёл к ${[...near].join()}`);
  const met = new Set<string>();
  for (const seed of [1, 2, 3]) { const r = playAll(plan(`scene=campaign bot=hooligan seed=${seed} min=2`)); assert.equal(r.found, null, JSON.stringify(r.found)); for (const v of [...r.met.app, ...r.met['команды']]) met.add(v); }
  for (const id of ['pause', 'hide', 'reload', 'clock', 'без доводки']) assert.ok(met.has(id), `хулиган не сделал: ${id}, было ${[...met].join()}`);
});

test('хулиган: минута на каждом месте', () => {
  for (const scene of ['campaign', '3-1', 'boss.toad']) { const r = playAll(plan(`scene=${scene} bot=hooligan seed=4 min=1.5`)); assert.ok(!r.found && r.seconds >= 90, JSON.stringify(r.found)); }
});

test('хулиган шлёт почти все команды', () => {
  const sent = new Set<string>();
  for (const seed of [1, 2]) for (const t of readRecord(playAll(plan(`scene=camp bot=hooligan seed=${seed} min=1`), true).record).turns) for (const o of t.ops) if (o.op === 'command') sent.add(o.c.type);
  assert.ok(sent.size > 22, [...sent].join());
});

test('в меню и лагере не больше двух дел в секунду', () => {
  const at: number[] = [];
  let peak = 0, all = 0, n = 0;
  for (const t of readRecord(playAll(plan('scene=campaign seed=2 until=2'), true).record).turns) {
    for (const o of t.ops) if (o.op === 'command') { at.push(n); all++; }
    n++;
    while (at.length && at[0] <= n - 60) at.shift();
    peak = Math.max(peak, at.length);
  }
  assert.ok(peak <= 2 && all > 15, `${peak} дел за секунду, всего ${all}`);
});

test('сводка называет то, что не встретилось', () => {
  const text = covered([{ met: { 'артефакты': ['bell'], 'app': ['pause'] } }]);
  assert.match(text, /артефакты: 1 из \d+, не было: /);
  assert.ok(!/артефакты:[^\n]*\bbell\b/.test(text));
  assert.match(text, /app: 1 из 4, не было: reload, hide, без доводки/);
  assert.match(text, /команды: 0 из \d+, не было: equip,/);
  // Чего в игре ещё нет, того боты и не могли встретить: легенду без поведения называют отдельно, а не в пропусках.
  const bare = covered([], written().map((c) => c && { ...c, perks: Object.fromEntries(Object.entries(c.perks ?? {}).filter(([id]) => id !== 'legend.forge')) }));
  assert.match(bare, /легенды: [^\n]*; в игре ещё нет: [^\n]*\bforge\b/);
  assert.ok(!/легенды: [^\n;]*\bforge\b/.test(bare));
  assert.ok(!text.includes('сторож не знает'));
  assert.match(covered([{ met: { 'без таблицы': ['новый.удар'] } }]), /сторож не знает силы ударов: новый\.удар/);
});

test('с прогрессом после финала: спуск в Бездну до гибели и три испытания дня с сундуком', () => {
  // Лагерь сам открывает всё, что положено за пятнадцать маяков.
  const p = equipped(45, 15, 'dusk', 1), s = createSim(homeRun(p, { difficulty: 'dusk', power: 45 }, 1), p, options());
  saves.set('проба', JSON.stringify(s.w.profile));
  const down = trace(plan('scene=abyss save=проба seed=1'));
  assert.ok(down.result.win, JSON.stringify(down.found));
  assert.deepEqual([down.found, down.saves, down.result.runs.map((r) => r.over)], [[], [], ['lost']]);
  const day = trace(plan('scene=trial save=проба seed=1'));
  assert.ok(day.result.win, JSON.stringify(day.found));
  assert.deepEqual([day.found, day.saves, day.result.runs.length], [[], [], 3]);
  assert.ok((JSON.parse(day.profile) as typeof p).parts.trials!.chests.length === 0);
  assert.throws(() => makePlay(plan('scene=abyss')), /Нет прогресса/);
});
