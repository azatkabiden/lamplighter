import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULTS } from '../../src/app/input/keys.ts';
import { data } from '../../src/data/index.ts';
import { fingerprint } from '../../src/sim/sim.ts';
import { faults } from './faults.ts';
import { follow, goTo, open } from './follow.ts';
import type { Found } from './guard.ts';
import { makeHands, readBot } from './index.ts';
import { ownerOf, repeat } from './owner.ts';
import { makePlay, playAll } from './play.ts';
import { makeRecorder, readRecord } from './record.ts';
import { readPlan, writePlan } from './scene.ts';
import { DIRS, makeInput } from './words.ts';
import type { Turn } from './words.ts';

const plan = (text: string): ReturnType<typeof readPlan> => readPlan(text.split(' '));

test('план пишется строкой и читается обратно, неверное слово не проходит', () => {
  for (const text of ['scene=1-1 bot=medium seed=1', 'scene=campaign diff=dark bot=hooligan seed=9 min=7 fault=nan:5 twin=0']) assert.equal(writePlan(plan(text)), text);
  for (const text of ['scene=9-9', 'diff=easy', 'seed=x', 'level=1-1', 'seed']) assert.throws(() => plan(text), text);
});

test('запись возвращает ходы точно: стороны, прицел, кнопки, команды, выходы', () => {
  const tape = makeRecorder(), turns: Turn[] = [];
  for (let i = 0; i < 400; i++) {
    const quiet = i % 50 > 20;
    turns.push({ ops: i % 97 === 5 ? [{ op: 'reload' }, { op: 'command', c: { type: 'potion', id: 'с пробелом' } }] : [], input: quiet ? makeInput(4, 1.3, -7.77) : makeInput(i % 9, i * 0.37 - 60, 41 - i * 0.2, i % 3 ? ['melee', 'use'] : [], i % 5 ? [] : ['art3', 'dodge']) });
  }
  turns.push({ ops: [], input: makeInput(4, 0, 0) }, { ops: [], input: makeInput(4, 0, 0) });
  for (const t of turns) tape.add(t);
  const back = readRecord(tape.text(plan('scene=1-2 seed=3')));
  assert.equal(back.plan.scene, '1-2');
  assert.deepEqual([...back.turns], turns);
  assert.throws(() => readRecord('что-то\n'));
});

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

test('хулиган: минута на каждом месте', () => {
  for (const scene of ['campaign', '3-1', 'boss.toad']) { const r = playAll(plan(`scene=${scene} bot=hooligan seed=4 min=1.5`)); assert.ok(!r.found && r.seconds >= 90, JSON.stringify(r.found)); }
});

test('сторож ловит каждую нарочную ошибку, и повтор приводит к ней же', () => {
  for (const kind of Object.keys(faults)) {
    // Сверка с копией заметила бы любую порчу раньше, поэтому включена только там, где её проверяем.
    const p = plan(`scene=1-1 seed=1 min=12 fault=${kind}:700 twin=${kind === 'save' ? 20 : 0}`), r = playAll(p);
    assert.equal(r.found?.kind, kind, `${kind}: ${JSON.stringify(r.found)}`);
    assert.ok(r.found!.step >= 700);
    const again = follow(repeat(p, r.found!).split('replay.ts ')[1].split(' --stop')[0], r.found!.step);
    assert.deepEqual([again.steps, again.found?.kind], [r.found!.step, kind]);
    assert.equal(follow(r.record, r.found!.step).last, again.last);
  }
});

test('тикет находки: по стеку, а без него по виду', () => {
  const found = (kind: Found['kind'], stack = ''): Found => ({ kind, step: 1, what: '', stack });
  assert.equal(ownerOf(found('crash', 'Error: x\n at f (file:///a/src/core/math.ts:1:1)\n at g (file:///a/src/sim/loot/shop.ts:5:2)')), 'T01');
  assert.equal(ownerOf(found('crash', 'Error: x\n at g (file:///a/src/sim/loot/shop.ts:5:2)')), 'T18');
  assert.equal(ownerOf(found('crash', 'Error: x\n at g (file:///a/src/sim/boss/toad/index.ts:5:2)')), 'T64');
  assert.equal(ownerOf(found('embers')), 'T18');
});

test('бот не знает имён врагов и боссов', async () => {
  const { readFileSync } = await import('node:fs');
  for (const file of ['bot', 'fight', 'walk', 'eyes', 'road', 'menu', 'skill', 'hooligan']) {
    const code = readFileSync(new URL(`./${file}.ts`, import.meta.url), 'utf8');
    for (const id of [...Object.keys(data.foes), ...Object.keys(data.bosses), ...Object.keys(data.guards)]) assert.ok(!code.includes(`'${id}'`), `${file}: ${id}`);
    assert.ok(!/\.action\??\.(t|windup|total)|\brestUntil\b.*a\.|ai\.state/.test(code), `${file} читает замысел врага`);
  }
});

test('для app: строка --bot и нажатия клавиш без повторов', () => {
  assert.throws(() => readBot('medium:x'));
  assert.throws(() => readBot('кто:1'));
  assert.ok(readBot('hooligan:5').turn);
  const hands = makeHands({ ...DEFAULTS }, (x, z) => ({ x: x * 10, y: z * 10 }));
  const right = DIRS.findIndex((d) => d.x === 1);
  assert.deepEqual(hands(makeInput(right, 1, 2, ['melee'])), [{ op: 'mouse', x: 10, y: 20, button: null, down: false }, { op: 'press', code: 'KeyD', down: true }, { op: 'mouse', x: 10, y: 20, button: 0, down: true }]);
  assert.deepEqual(hands(makeInput(right, 1, 2, ['melee'])), []);
  assert.deepEqual(hands(makeInput(4, 1, 2, [], ['melee'])), [{ op: 'mouse', x: 10, y: 20, button: 0, down: false }, { op: 'press', code: 'KeyD', down: false }, { op: 'mouse', x: 10, y: 20, button: 0, down: true }]);
  assert.deepEqual(hands(makeInput(4, 1, 2)), [{ op: 'mouse', x: 10, y: 20, button: 0, down: false }]);
});
