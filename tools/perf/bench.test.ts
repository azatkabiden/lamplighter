import assert from 'node:assert/strict';
import { test } from 'node:test';
import { median } from './bench.ts';

test('медиана не боится одной сбитой серии', () => {
  assert.equal(median([6, 5, 90]), 6);
  assert.equal(median([4, 2, 8, 6]), 5);
});
