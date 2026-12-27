// Record and replay: plan as a line, moves exact, hooligan by seed and by record.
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

test('the plan is written as a line and read back, a wrong word does not pass', () => {
  for (const text of ['scene=1-1 bot=medium seed=1', 'scene=campaign diff=dark bot=hooligan seed=9 min=7 fault=nan:5 twin=0']) assert.equal(writePlan(plan(text)), text);
  for (const text of ['scene=9-9', 'diff=easy', 'seed=x', 'level=1-1', 'seed']) assert.throws(() => plan(text), text);
});

test('the record returns moves exactly: sides, aim, buttons, commands, exits', () => {
  const tape = makeRecorder(), turns: Turn[] = [];
  for (let i = 0; i < 400; i++) {
    const quiet = i % 50 > 20;
    turns.push({ ops: i % 97 === 5 ? [{ op: 'reload' }, { op: 'pause' }, { op: 'hide' }, { op: 'command', c: { type: 'potion', id: 'with space' } }] : [], input: quiet ? makeInput(4, 1.3, -7.77) : makeInput(i % 9, i * 0.37 - 60, 41 - i * 0.2, i % 3 ? ['melee', 'use'] : [], i % 5 ? [] : ['art3', 'dodge']) });
  }
  turns.push({ ops: [], input: makeInput(4, 0, 0) }, { ops: [], input: makeInput(4, 0, 0) });
  for (const t of turns) tape.add(t);
  const back = readRecord(tape.text(plan('scene=1-2 seed=3')));
  assert.equal(back.plan.scene, '1-2');
  assert.deepEqual([...back.turns], turns);
  assert.throws(() => readRecord('something\n'));
  assert.throws(() => readRecord('fonar-bot 1 scene=1-1\n'), /version 1/);
});

test('a record after the game changed stops clearly, not as a foreign finding', () => {
  const r = playAll(plan('scene=1-1 seed=5 min=0.7 bot=hooligan'), true, 'abc'), other = r.record.replace(/^(fonar-bot 2) \S+/, '$1 zzz').replace('seed=5', 'seed=6');
  assert.equal(readRecord(r.record, 'abc').changed, '');
  assert.equal(readRecord(r.record, 'abd').changed, 'code');
  const same = open(r.record);
  goTo(same, 1e9);
  assert.deepEqual([same.game.steps, same.result.found], [r.steps, null]);
  const p = open(other, 'abd');
  goTo(p, 1e9);
  assert.equal(p.result.found?.kind, 'record');
  assert.match(p.result.found!.what, /between steps 0 and 0: since then changed data and code/);
  // World tweaked on the fly: diverged after this tick, not earlier.
  const q = open(r.record);
  goTo(q, 700);
  q.game.s.w.profile.xp += 1e-3;
  q.game.s.hero.actor().z += 1e-3;
  goTo(q, 1e9);
  assert.ok(q.result.found && q.result.found.step >= 700 && q.result.found.step <= 1200, JSON.stringify(q.result.found));
});

test('hooligan record: the world by seed and by record is the same at every step', () => {
  const text = 'scene=campaign bot=hooligan seed=805 min=3', a = playAll(plan(text), true), byRecord = open(a.record), bySeed = open(text), ops = new Set<string>();
  assert.equal(a.found, null, JSON.stringify(a.found));
  for (const t of readRecord(a.record).turns) for (const o of t.ops) ops.add(o.op === 'command' ? o.c.type : o.op);
  for (const op of ['pause', 'hide', 'reload', 'clock']) assert.ok(ops.has(op), `the run had no ${op}`);
  while (bySeed.step()) {
    byRecord.step();
    // Whole rather than a fingerprint: stricter and five times faster.
    if (!isDeepStrictEqual(byRecord.game.s.w, bySeed.game.s.w)) assert.fail(`worlds diverged at step ${bySeed.game.steps}`);
  }
  // The run ended on the last move but made it.
  byRecord.step();
  assert.deepEqual([byRecord.game.steps, bySeed.game.steps], [a.steps, a.steps]);
  assert.equal(fingerprint(byRecord.game.s), fingerprint(bySeed.game.s));
});

test('for app: the --bot line and key presses without repeats', () => {
  assert.throws(() => readBot('medium:x'));
  assert.throws(() => readBot('who:1'));
  assert.ok(readBot('hooligan:5').turn);
  const hands = makeHands({ ...DEFAULTS }, (x, z) => ({ x: x * 10, y: z * 10 }));
  const right = DIRS.findIndex((d) => d.x === 1);
  assert.deepEqual(hands(makeInput(right, 1, 2, ['melee'])), [{ op: 'mouse', x: 10, y: 20, button: null, down: false }, { op: 'press', code: 'KeyD', down: true }, { op: 'mouse', x: 10, y: 20, button: 0, down: true }]);
  assert.deepEqual(hands(makeInput(right, 1, 2, ['melee'])), []);
  assert.deepEqual(hands(makeInput(4, 1, 2, [], ['melee'])), [{ op: 'mouse', x: 10, y: 20, button: 0, down: false }, { op: 'press', code: 'KeyD', down: false }, { op: 'mouse', x: 10, y: 20, button: 0, down: true }]);
  assert.deepEqual(hands(makeInput(4, 1, 2)), [{ op: 'mouse', x: 10, y: 20, button: 0, down: false }]);
});
