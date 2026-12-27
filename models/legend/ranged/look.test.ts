import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { sounds } from '../../../src/audio/legend/ranged/index.ts';
import { data } from '../../../src/data/index.ts';
import { content } from '../../../src/sim/legend/ranged/index.ts';
import { look } from '../../../src/view/legend/ranged/index.ts';

const mine = Object.values(data.legends).filter((l) => l.slot === 'ranged');
const [book] = look.fx!, heard = look.sounds!, files = (n: string | null | undefined): boolean => !!n && existsSync(`public/models/${n}.bin`);

test('every ranged legendary has its own look, light, effect and sound', () => {
  assert.equal(mine.length, 10);
  assert.deepEqual(Object.keys(look.weapons!).sort(), mine.map((l) => l.id).sort());
  const models = new Set<string>();
  for (const { id, family } of mine) {
    const w = look.weapons![id], own = (names: object): string[] => Object.keys(names).filter((n) => n.split('.').includes(id));
    assert.ok(files(w.model ?? w.offhand), `${id}: model`);
    assert.equal(w.family, family, `${id}: grip of its family`);
    assert.ok(w.lamp, `${id}: light`);
    assert.ok(own(book.effects!).length, `${id}: effect`);
    assert.ok(own(heard).length, `${id}: sound`);
    models.add((w.model ?? w.offhand)!);
  }
  assert.equal(models.size, 10, 'models do not repeat');
});

test('names of look, sound and rules match', () => {
  for (const id of Object.values(heard)) assert.ok(sounds[id], `no sound ${id}`);
  assert.deepEqual(Object.keys(sounds).filter((id) => !Object.values(heard).includes(id)), [], 'a sound nobody calls');
  for (const z of Object.keys(look.zones!)) assert.ok(book.zones![z], `item on a zone without art: ${z}`);
  for (const z of Object.keys(content.zones!)) assert.ok(book.zones![z], `zone without art: ${z}`);
  // A projectile with its own name has no family model or trail anymore.
  assert.deepEqual(Object.keys(book.shots!).sort(), Object.keys(look.shots!).sort());
  for (const id of Object.keys(content.shots!)) assert.ok(book.shots![id], `projectile without a look: ${id}`);
  for (const l of [...Object.values(look.zones!), ...Object.values(look.shots!)]) for (const n of [l.model, ...(l.uses ?? [])]) if (n) assert.ok(files(String(n)), String(n));
});
