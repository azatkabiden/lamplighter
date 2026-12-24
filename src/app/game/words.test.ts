import assert from 'node:assert/strict';
import { test } from 'node:test';
import { content } from '../../sim/content.ts';
import { verb } from '../../ui/hud/words.ts';

test('у каждого предмета с действием есть своё слово у клавиши', () => {
  // Лагерные слова даёт сборка игры вместе с жителями.
  const bare = content.flatMap((c) => Object.entries(c.props ?? {})).filter(([id, p]) => p.use && !id.startsWith('camp.') && verb(id) === 'Действие').map(([id]) => id);
  assert.deepEqual(bare, []);
});
