import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { sounds } from '../../../src/audio/legend/ranged/index.ts';
import { data } from '../../../src/data/index.ts';
import { content } from '../../../src/sim/legend/ranged/index.ts';
import { look } from '../../../src/view/legend/ranged/index.ts';

const mine = Object.values(data.legends).filter((l) => l.slot === 'ranged');
const [book] = look.fx!, heard = look.sounds!, files = (n: string | null | undefined): boolean => !!n && existsSync(`public/models/${n}.bin`);

test('у каждой легенды дальнего боя свой облик, свет, эффект и звук', () => {
  assert.equal(mine.length, 10);
  assert.deepEqual(Object.keys(look.weapons!).sort(), mine.map((l) => l.id).sort());
  const models = new Set<string>();
  for (const { id, family } of mine) {
    const w = look.weapons![id], own = (names: object): string[] => Object.keys(names).filter((n) => n.split('.').includes(id));
    assert.ok(files(w.model ?? w.offhand), `${id}: модель`);
    assert.equal(w.family, family, `${id}: хват своего семейства`);
    assert.ok(w.lamp, `${id}: свет`);
    assert.ok(own(book.effects!).length, `${id}: эффект`);
    assert.ok(own(heard).length, `${id}: звук`);
    models.add((w.model ?? w.offhand)!);
  }
  assert.equal(models.size, 10, 'модели не повторяются');
});

test('имена облика, звука и правил сходятся', () => {
  for (const id of Object.values(heard)) assert.ok(sounds[id], `нет звука ${id}`);
  assert.deepEqual(Object.keys(sounds).filter((id) => !Object.values(heard).includes(id)), [], 'звук, которого никто не зовёт');
  for (const z of Object.keys(look.zones!)) assert.ok(book.zones![z], `вещь на зоне без рисунка: ${z}`);
  for (const z of Object.keys(content.zones!)) assert.ok(book.zones![z], `зона без рисунка: ${z}`);
  // У снаряда со своим именем семейных модели и хвоста уже нет.
  assert.deepEqual(Object.keys(book.shots!).sort(), Object.keys(look.shots!).sort());
  for (const id of Object.keys(content.shots!)) assert.ok(book.shots![id], `снаряд без вида: ${id}`);
  for (const l of [...Object.values(look.zones!), ...Object.values(look.shots!)]) for (const n of [l.model, ...(l.uses ?? [])]) if (n) assert.ok(files(String(n)), String(n));
});
