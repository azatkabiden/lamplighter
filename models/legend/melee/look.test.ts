import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { sounds } from '../../../src/audio/legend/melee/index.ts';
import { data } from '../../../src/data/index.ts';
import { content } from '../../../src/sim/legend/melee/index.ts';
import { look } from '../../../src/view/legend/melee/index.ts';

const mine = Object.values(data.legends).filter((l) => l.slot === 'melee');
const [book] = look.fx!, heard = look.sounds!, files = (n: string | null | undefined): boolean => !!n && existsSync(`public/models/${n}.bin`);

test('every melee legendary has its own look, light, effect and sound', () => {
  assert.equal(mine.length, 16);
  assert.deepEqual(Object.keys(look.weapons!).sort(), mine.map((l) => l.id).sort());
  const models = new Set<string>();
  for (const { id, family } of mine) {
    const w = look.weapons![id], own = (names: object): string[] => Object.keys(names).filter((n) => n.split('.').includes(id));
    assert.ok(files(w.model) && (!w.offhand || files(w.offhand)), `${id}: model`);
    assert.equal(w.family, family, `${id}: strikes of its family`);
    assert.ok(w.lamp && w.trail, `${id}: light and trail`);
    assert.ok(own(book.effects!).length, `${id}: effect`);
    assert.ok(own(heard).length, `${id}: sound`);
    models.add(w.model!);
  }
  assert.equal(models.size, 16, 'models do not repeat');
});

test('names of look, sound and rules match', () => {
  for (const id of Object.values(heard)) assert.ok(sounds[id], `no sound ${id}`);
  assert.deepEqual(Object.keys(sounds).filter((id) => !Object.values(heard).includes(id)), [], 'a sound nobody calls');
  assert.deepEqual(Object.keys(book.zones!).sort(), Object.keys(content.zones!).filter((z) => book.zones![z]).sort());
  for (const z of Object.keys(content.zones!)) assert.ok(book.zones![z], `zone without art: ${z}`);
  assert.deepEqual(Object.keys(book.shots!).sort(), Object.keys(content.shots!).sort());
  assert.ok(content.shots![look.weapons!.needle!.away!], 'the spear vanishes from the hand while in flight');
  for (const l of [...Object.values(look.zones!), ...Object.values(look.shots!)]) for (const n of [l.model, ...(l.uses ?? [])]) if (n) assert.ok(files(String(n)), String(n));
});
