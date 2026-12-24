import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { data } from '../../data/index.ts';
import { look } from './index.ts';

test('у каждого комплекта есть обычный и редкий облик, и модели испечены', () => {
  const kinds = Object.keys(data.armor);
  assert.deepEqual(Object.keys(look.armor!).sort(), kinds.flatMap((k) => [k, `${k}.rare`]).sort());
  const models = Object.values(look.armor!).map((a) => a.model);
  assert.equal(new Set(models).size, models.length);
  for (const m of models) assert.ok(existsSync(`public/models/${m}.bin`), m);
});
