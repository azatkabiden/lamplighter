import assert from 'node:assert/strict';
import { test } from 'node:test';
import { play } from './play.ts';

test('skilled: what they learned alone is not mentioned, and nothing hangs', () => {
  const p = play('strong', 5, 20, (t) => t, ({ worlds }) => worlds > 0), did = p.s.w.profile.parts.story!.done;
  console.log(`skilled: ${p.cards.map((c) => c.id + (c.done ? '✓' : '·')).join(' ')}`);
  assert.deepEqual(p.bad, []);
  for (const id of ['walk', 'melee', 'ranged']) assert.ok(did.includes(id), id);
  assert.ok(!p.cards.some((c) => c.id === 'walk'), 'taught walking to someone already walking');
  // each new mechanic has its own hint: over five levels more than a dozen, but no flood
  assert.ok(p.cards.length < 14, `hints ${p.cards.length}`);
});
