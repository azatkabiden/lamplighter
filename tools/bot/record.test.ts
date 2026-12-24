// Запись и повтор: план строкой, ходы точно, хулиган по зерну и по записи.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULTS } from '../../src/app/input/keys.ts';
import { fingerprint } from '../../src/sim/sim.ts';
import { goTo, open } from './follow.ts';
import { makeHands, readBot } from './index.ts';
import { playAll } from './play.ts';
import { makeRecorder, readRecord } from './record.ts';
import { readPlan, writePlan } from './scene.ts';
import { DIRS, makeInput } from './words.ts';
import type { Turn } from './words.ts';
import { isDeepStrictEqual } from 'node:util';

const plan = (text: string): ReturnType<typeof readPlan> => readPlan(text.split(' '));

test('план пишется строкой и читается обратно, неверное слово не проходит', () => {
  for (const text of ['scene=1-1 bot=medium seed=1', 'scene=campaign diff=dark bot=hooligan seed=9 min=7 fault=nan:5 twin=0']) assert.equal(writePlan(plan(text)), text);
  for (const text of ['scene=9-9', 'diff=easy', 'seed=x', 'level=1-1', 'seed']) assert.throws(() => plan(text), text);
});

test('запись возвращает ходы точно: стороны, прицел, кнопки, команды, выходы', () => {
  const tape = makeRecorder(), turns: Turn[] = [];
  for (let i = 0; i < 400; i++) {
    const quiet = i % 50 > 20;
    turns.push({ ops: i % 97 === 5 ? [{ op: 'reload' }, { op: 'pause' }, { op: 'hide' }, { op: 'command', c: { type: 'potion', id: 'с пробелом' } }] : [], input: quiet ? makeInput(4, 1.3, -7.77) : makeInput(i % 9, i * 0.37 - 60, 41 - i * 0.2, i % 3 ? ['melee', 'use'] : [], i % 5 ? [] : ['art3', 'dodge']) });
  }
  turns.push({ ops: [], input: makeInput(4, 0, 0) }, { ops: [], input: makeInput(4, 0, 0) });
  for (const t of turns) tape.add(t);
  const back = readRecord(tape.text(plan('scene=1-2 seed=3')));
  assert.equal(back.plan.scene, '1-2');
  assert.deepEqual([...back.turns], turns);
  assert.throws(() => readRecord('что-то\n'));
  assert.throws(() => readRecord('fonar-bot 1 scene=1-1\n'), /версии 1/);
});

test('запись после смены игры останавливается понятно, а не чужой находкой', () => {
  const r = playAll(plan('scene=1-1 seed=5 min=0.7 bot=hooligan'), true, 'abc'), other = r.record.replace(/^(fonar-bot 2) \S+/, '$1 zzz').replace('seed=5', 'seed=6');
  assert.equal(readRecord(r.record, 'abc').changed, '');
  assert.equal(readRecord(r.record, 'abd').changed, 'код');
  const same = open(r.record);
  goTo(same, 1e9);
  assert.deepEqual([same.game.steps, same.result.found], [r.steps, null]);
  const p = open(other, 'abd');
  goTo(p, 1e9);
  assert.equal(p.result.found?.kind, 'record');
  assert.match(p.result.found!.what, /между шагами 0 и 0: с тех пор изменились данные и код/);
  // Мир подправили на ходу: разошлось после этого шага, а не раньше.
  const q = open(r.record);
  goTo(q, 700);
  q.game.s.w.profile.xp += 1e-3;
  q.game.s.hero.actor().z += 1e-3;
  goTo(q, 1e9);
  assert.ok(q.result.found && q.result.found.step >= 700 && q.result.found.step <= 1200, JSON.stringify(q.result.found));
});

test('запись хулигана: мир по зерну и по записи один и тот же на каждом шаге', () => {
  const text = 'scene=campaign bot=hooligan seed=805 min=3', a = playAll(plan(text), true), byRecord = open(a.record), bySeed = open(text), ops = new Set<string>();
  assert.equal(a.found, null, JSON.stringify(a.found));
  for (const t of readRecord(a.record).turns) for (const o of t.ops) ops.add(o.op === 'command' ? o.c.type : o.op);
  for (const op of ['pause', 'hide', 'reload', 'clock']) assert.ok(ops.has(op), `в прогоне не было ${op}`);
  while (bySeed.step()) {
    byRecord.step();
    // Целиком, а не отпечатком: и строже, и впятеро быстрее.
    if (!isDeepStrictEqual(byRecord.game.s.w, bySeed.game.s.w)) assert.fail(`мир разошёлся на шаге ${bySeed.game.steps}`);
  }
  // Последний ход прогон закончил, но сделал.
  byRecord.step();
  assert.deepEqual([byRecord.game.steps, bySeed.game.steps], [a.steps, a.steps]);
  assert.equal(fingerprint(byRecord.game.s), fingerprint(bySeed.game.s));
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
