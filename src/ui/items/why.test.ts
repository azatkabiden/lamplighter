// Refusal reasons checked against real sim: empty means the command passes, words mean refusal.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { agree } from './page/agree.ts';
import { go, problems, run, stand } from './stand.test.ts';

stand();

test("every refusal reason matches the sim's decision", async () => {
  await go('bag');
  const { n, wrong, seen } = await run((ui) => ui.agree()) as ReturnType<typeof agree>;
  assert.equal(wrong, '');
  for (const [kind, set] of Object.entries(seen)) if (kind !== 'lock') assert.ok(set.includes('') && set.length > 1, `${kind}: both consent and refusal checked`);
  assert.equal(Object.keys(seen).length, 15);
  assert.equal(n, 3300);
  assert.deepEqual(problems, []);
});
