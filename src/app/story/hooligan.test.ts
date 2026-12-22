import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PATIENCE } from './hints.ts';
import { play } from './play.ts';

test('хулиган: выходы, гибели и команды невпопад ничего не ломают', () => {
  for (const seed of [11, 12, 13]) {
    const p = play('hooligan', seed, 15, (t) => t), m = p.s.w.profile.parts.story!;
    assert.deepEqual(p.bad, []);
    for (const id in m.shown) assert.ok(m.shown[id] <= PATIENCE.total, `${id}: ${m.shown[id]}`);
    assert.equal(new Set(m.done).size, m.done.length);
    assert.equal(new Set(m.said).size, m.said.length);
    console.log(`хулиган ${seed}: мест ${p.worlds}, подсказок ${p.cards.length}, реплик ${p.lines.length}`);
  }
});
