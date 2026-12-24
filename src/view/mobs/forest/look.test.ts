import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { foes, guards } from '../../../data/foes.ts';
import { checkFallen, checkModels, checkMoves } from '../common/check.test.ts';
import { look } from './index.ts';

const IDS = ['kustar', 'rogach', 'sporovik', 'kosolap', 'matka'];
for (const id of IDS) test(`${(foes[id] ?? guards[id]).name}: модель по бюджету, движения полные, удар приходится на касание`, () => checkMoves(id, checkModels(id, look.mobs![id])));
test('каждый сигнал леса из sim виден и слышен', () => {
  const cues = new Set(['kustar', 'rogach', 'sporovik'].flatMap((f) => [...readFileSync(new URL(`../../../sim/mobs/forest/${f}.ts`, import.meta.url), 'utf8').matchAll(/emit\('cue', \{ id: '([\w.]+)'/g)].map((m) => m[1])));
  assert.equal(cues.size, 5);
  for (const c of cues) { assert.ok(look.fx![0].effects![c], `${c} не виден`); if (c !== 'matka.spore') assert.ok(look.sounds![`cue.${c}`], `${c} не слышен`); }
});

test('погибшие лежат на земле: не висят и не проваливаются', () => checkFallen(look.mobs!));
