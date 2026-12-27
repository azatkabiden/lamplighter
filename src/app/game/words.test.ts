import assert from 'node:assert/strict';
import { test } from 'node:test';
import { content } from '../../sim/content.ts';
import { verb } from '../../ui/hud/words.ts';

test('every object with an action has its own word at the key', () => {
  // Camp words come from the game build together with the villagers.
  const bare = content.flatMap((c) => Object.entries(c.props ?? {})).filter(([id, p]) => p.use && !id.startsWith('camp.') && verb(id) === 'Interact').map(([id]) => id);
  assert.deepEqual(bare, []);
});
