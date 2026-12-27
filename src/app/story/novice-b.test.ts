import assert from 'node:assert/strict';
import { test } from 'node:test';
import { novice } from './runs.test.ts';

test('novice, seed 8: and the key at an object was shown from afar', () => { assert.ok(novice(8).has('use')); });
