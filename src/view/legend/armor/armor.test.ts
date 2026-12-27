import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import test from 'node:test';
import { data } from '../../../data/index.ts';
import { MODELS } from '../../hero/stand.ts';
import { look } from './index.ts';

const looks = Object.entries(look.armor!), file = (m: string): string => `public/models/${m}.bin`;
test('every legendary armor has its own look and head, inventory knows them', () => {
  const ids = Object.values(data.legends).filter((l) => l.slot === 'armor').map((l) => l.id);
  assert.equal(ids.length, 16);
  assert.deepEqual(looks.map(([id]) => id).sort(), ids.sort());
  assert.equal(new Set(looks.map(([, a]) => a.model)).size, 16);
  for (const [id, a] of looks) { assert.ok(existsSync(file(a.model)) && existsSync(file(a.head!)), id); assert.ok(MODELS.has(a.model), `${id}: not in MODELS`); }
});
test('all sixteen with heads weigh no more than 3.5 MB, shadow meshes included', () => {
  const all = new Set(looks.flatMap(([, a]) => [a.model, a.head!]));
  assert.ok([...all].reduce((n, m) => n + statSync(file(m)).size, 0) <= 3.5e6);
});
