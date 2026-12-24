import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { sounds } from '../../../src/audio/legend/melee/index.ts';
import { data } from '../../../src/data/index.ts';
import { content } from '../../../src/sim/legend/melee/index.ts';
import { look } from '../../../src/view/legend/melee/index.ts';

const mine = Object.values(data.legends).filter((l) => l.slot === 'melee');
const [book] = look.fx!, heard = look.sounds!, files = (n: string | null | undefined): boolean => !!n && existsSync(`public/models/${n}.bin`);

test('у каждой легенды ближнего боя свой облик, свет, эффект и звук', () => {
  assert.equal(mine.length, 16);
  assert.deepEqual(Object.keys(look.weapons!).sort(), mine.map((l) => l.id).sort());
  const models = new Set<string>();
  for (const { id, family } of mine) {
    const w = look.weapons![id], own = (names: object): string[] => Object.keys(names).filter((n) => n.split('.').includes(id));
    assert.ok(files(w.model) && (!w.offhand || files(w.offhand)), `${id}: модель`);
    assert.equal(w.family, family, `${id}: удары своего семейства`);
    assert.ok(w.lamp && w.trail, `${id}: свет и след`);
    assert.ok(own(book.effects!).length, `${id}: эффект`);
    assert.ok(own(heard).length, `${id}: звук`);
    models.add(w.model!);
  }
  assert.equal(models.size, 16, 'модели не повторяются');
});

test('имена облика, звука и правил сходятся', () => {
  for (const id of Object.values(heard)) assert.ok(sounds[id], `нет звука ${id}`);
  assert.deepEqual(Object.keys(sounds).filter((id) => !Object.values(heard).includes(id)), [], 'звук, которого никто не зовёт');
  assert.deepEqual(Object.keys(book.zones!).sort(), Object.keys(content.zones!).filter((z) => book.zones![z]).sort());
  for (const z of Object.keys(content.zones!)) assert.ok(book.zones![z], `зона без рисунка: ${z}`);
  assert.deepEqual(Object.keys(book.shots!).sort(), Object.keys(content.shots!).sort());
  assert.ok(content.shots![look.weapons!.needle!.away!], 'на время полёта копьё пропадает из руки');
  for (const l of [...Object.values(look.zones!), ...Object.values(look.shots!)]) for (const n of [l.model, ...(l.uses ?? [])]) if (n) assert.ok(files(String(n)), String(n));
});
