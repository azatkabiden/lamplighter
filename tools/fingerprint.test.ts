import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compare } from './fingerprint.ts';

test('10 minutes of combat: same fingerprint in Node and Chromium', { timeout: 120000 }, async () => {
  const r = await compare(36000, 7);
  assert.equal(r.node.length, 60);
  assert.deepEqual(r.browser, r.node);
  assert.ok(r.kills > 100, `fight too sluggish: ${r.kills}`);
});
