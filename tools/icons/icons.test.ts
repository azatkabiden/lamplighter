// Картинки с моделей: все вещи на месте, новая модель подхватывается сама, переснимается только изменённое, вес мал.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { data } from '../../src/data/index.ts';
import { jobs, looks, printOf, ROOT } from './jobs.ts';

const list = JSON.parse(readFileSync(join(ROOT, 'src/ui/kit/pictures.json'), 'utf8')) as Record<string, string[]>;
const files = Object.entries(list).flatMap(([kind, ids]) => ids.map((id) => join(ROOT, 'public/icons', kind, `${id}.webp`)));

test('у каждой вещи, легенды и артефакта есть картинка, файлы на месте, вместе до 3 МБ', () => {
  const families = [...Object.keys(data.melee), ...Object.keys(data.ranged), ...Object.keys(data.armor)];
  for (const id of [...families, ...families.map((f) => `${f}.rare`), ...Object.keys(data.legends)]) assert.ok(list.item.includes(id), `нет картинки вещи ${id}`);
  for (const id of Object.keys(data.artifacts)) assert.ok(list.artifact.includes(id), `нет картинки артефакта ${id}`);
  for (const f of files) assert.ok(existsSync(f), f);
  assert.ok(files.reduce((n, f) => n + statSync(f).size, 0) < 3 * 1024 * 1024);
});

test('чего нет в моделях, того нет в списке; появилась модель, появилась картинка', () => {
  const look = looks(), has = (without: string) => (m: string): boolean => m !== without;
  const [legend] = Object.values(data.legends).filter((l) => l.slot === 'melee'), own = look.weapons[legend.id].model!;
  // легенда без своей модели снимается редкой вещью семейства
  const plain = jobs(look, has(own)).find((j) => j.id === legend.id)!;
  assert.equal(plain.parts[0].model, look.weapons[`${legend.family}.rare`].model);
  assert.equal(jobs(look, has('')).find((j) => j.id === legend.id)!.parts[0].model, own);
  assert.ok(!jobs(look, has(look.mobs.shoroh.model)).some((j) => j.kind === 'foe' && j.id === 'shoroh'));
});

test('отпечаток меняется только от своих моделей, ракурса и съёмки', () => {
  const [job] = jobs(), same = (): Buffer => Buffer.from('a'), was = printOf(job, 'свет', same);
  assert.equal(printOf(job, 'свет', same), was);
  assert.notEqual(printOf(job, 'свет', () => Buffer.from('b')), was);
  assert.notEqual(printOf(job, 'другой свет', same), was);
  assert.notEqual(printOf({ ...job, pose: 'thing' }, 'свет', same), was);
});
