import assert from 'node:assert/strict';
import { test } from 'node:test';
import { median } from './bench.ts';

test('median does not fear one broken series', () => {
  assert.equal(median([6, 5, 90]), 6);
  assert.equal(median([4, 2, 8, 6]), 5);
});
