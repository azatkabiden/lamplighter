import assert from 'node:assert/strict';
import { test } from 'node:test';
import { novice } from './runs.test.ts';

test('новичок, зерно 8: и клавишу у предмета показали издали', () => { assert.ok(novice(8).has('use')); });
