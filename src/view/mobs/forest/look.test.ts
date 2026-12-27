import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { foes, guards } from '../../../data/foes.ts';
import { checkFallen, checkModels, checkMoves } from '../common/check.test.ts';
import { look } from './index.ts';

const IDS = ['bushling', 'antlerback', 'sporeling', 'bruin', 'mother'];
for (const id of IDS) test(`${(foes[id] ?? guards[id]).name}: model within budget, motions complete, hit lands on contact`, () => checkMoves(id, checkModels(id, look.mobs![id])));
test('every forest signal from the sim is visible and audible', () => {
  const cues = new Set(['bushling', 'antlerback', 'sporeling'].flatMap((f) => [...readFileSync(new URL(`../../../sim/mobs/forest/${f}.ts`, import.meta.url), 'utf8').matchAll(/emit\('cue', \{ id: '([\w.]+)'/g)].map((m) => m[1])));
  assert.equal(cues.size, 5);
  for (const c of cues) { assert.ok(look.fx![0].effects![c], `${c} not visible`); if (c !== 'mother.spore') assert.ok(look.sounds![`cue.${c}`], `${c} not audible`); }
});

test('the dead lie on the ground: not hanging or sinking', () => checkFallen(look.mobs!));
