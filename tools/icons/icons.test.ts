// Pictures from models: all items present, a new model is picked up by itself, only changed ones are reshot, weight is small.
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { data } from '../../src/data/index.ts';
import { pictures } from '../../src/ui/kit/pictures.ts';
import { jobs, looks, printOf, ROOT } from './jobs.ts';

const files = Object.entries(pictures).flatMap(([kind, ids]) => ids.map((id) => join(ROOT, 'public/icons', kind, `${id}.webp`)));

test('every item, legendary and artifact has a picture, files in place, together up to 3 MB', () => {
  const families = [...Object.keys(data.melee), ...Object.keys(data.ranged), ...Object.keys(data.armor)];
  for (const id of [...families, ...families.map((f) => `${f}.rare`), ...Object.keys(data.legends)]) assert.ok(pictures.item.includes(id), `no picture for item ${id}`);
  for (const id of Object.keys(data.artifacts)) assert.ok(pictures.artifact.includes(id), `no picture for artifact ${id}`);
  for (const f of files) assert.ok(existsSync(f), f);
  assert.ok(files.reduce((n, f) => n + statSync(f).size, 0) < 3 * 1024 * 1024);
});

test('what is not in models is not in the list; a model appears, a picture appears', () => {
  const look = looks(), has = (without: string) => (m: string): boolean => m !== without;
  const [legend] = Object.values(data.legends).filter((l) => l.slot === 'melee'), own = look.weapons[legend.id].model!;
  // a legendary without own model is shot as the family's rare item
  const plain = jobs(look, has(own)).find((j) => j.id === legend.id)!;
  assert.equal(plain.parts[0].model, look.weapons[`${legend.family}.rare`].model);
  assert.equal(jobs(look, has('')).find((j) => j.id === legend.id)!.parts[0].model, own);
  assert.ok(!jobs(look, has(look.mobs.rustle.model)).some((j) => j.kind === 'foe' && j.id === 'rustle'));
});

test('the fingerprint changes only from its own models, angle and shooting', () => {
  const [job] = jobs(), same = (): Buffer => Buffer.from('a'), was = printOf(job, 'light', same);
  assert.equal(printOf(job, 'light', same), was);
  assert.notEqual(printOf(job, 'light', () => Buffer.from('b')), was);
  assert.notEqual(printOf(job, 'other light', same), was);
  assert.notEqual(printOf({ ...job, pose: 'thing' }, 'light', same), was);
});
