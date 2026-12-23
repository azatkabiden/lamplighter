import assert from 'node:assert/strict';
import { test } from 'node:test';
import { play } from './play.ts';

test('умелый: чему научился сам, о том не говорят, и ничего не висит', () => {
  const p = play('strong', 5, 20, (t) => t, ({ worlds }) => worlds > 0), did = p.s.w.profile.parts.story!.done;
  console.log(`умелый: ${p.cards.map((c) => c.id + (c.done ? '✓' : '·')).join(' ')}`);
  assert.deepEqual(p.bad, []);
  for (const id of ['walk', 'melee', 'ranged']) assert.ok(did.includes(id), id);
  assert.ok(!p.cards.some((c) => c.id === 'walk'), 'учили ходить того, кто идёт');
  assert.ok(p.cards.length < 10, `подсказок ${p.cards.length}`);
});
