// Причины отказа сверены с настоящим sim: пусто значит команда проходит, слова значат отказ.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { agree } from './page/agree.ts';
import { go, problems, run, stand } from './stand.test.ts';

stand();

test('каждая причина отказа совпадает с решением sim', async () => {
  await go('bag');
  const { n, wrong, seen } = await run((ui) => ui.agree()) as ReturnType<typeof agree>;
  assert.equal(wrong, '');
  for (const [kind, set] of Object.entries(seen)) if (kind !== 'lock') assert.ok(set.includes('') && set.length > 1, `${kind}: проверены и согласие, и отказ`);
  assert.equal(Object.keys(seen).length, 15);
  assert.equal(n, 3300);
  assert.deepEqual(problems, []);
});
