import assert from 'node:assert/strict';
import { test } from 'node:test';
import { foes } from '../../../data/foes.ts';
import { Mob } from '../../anim/clips.ts';
import { triangles } from '../../render/model.ts';
import { checkFallen, checkModels, checkMoves, load } from './check.test.ts';
import { look } from './index.ts';

const IDS = ['rustle', 'spitter', 'shieldbearer', 'candlesnuff'], WORLDS = ['', '@swamp', '@mines', '@pass', '@city'], mobs = look.mobs!;

test('four shared foes are dressed for five worlds, models differ and within budget', () => {
  for (const id of IDS) {
    const names = WORLDS.map((w) => mobs[id + w].model);
    assert.equal(new Set(names).size, 5);
    const bones = JSON.stringify(load(names[0]).bones);
    for (const w of WORLDS) { checkModels(id, mobs[id + w]); assert.equal(JSON.stringify(load(mobs[id + w].model).bones), bones, `${id}${w}: motions shared, skeleton too`); }
  }
});
for (const id of IDS) test(`${foes[id].name}: motions complete, windup visible, hit lands on contact`, () => checkMoves(id, checkModels(id, mobs[id])));
test('40 foes at once: motion cheaper than a millisecond, no garbage, under 300 thousand triangles', () => {
  const kinds = IDS.map((id) => mobs[id].kind!(load(mobs[id].model).bones!)), all = Array.from({ length: 40 }, (_, i) => new Mob(kinds[i % 4], i)), sink = { set(): void {} }, times: number[] = [];
  const run = (n: number): void => { for (let f = 0; f < n; f++) { const from = performance.now(); for (let i = 0; i < 40; i++) { all[i].update(f * 0.05, i, 1, null, 1 / 60); all[i].write(sink, i); } times[f] = performance.now() - from; } };
  run(600);
  const was = process.memoryUsage().heapUsed; run(1200); const grown = (process.memoryUsage().heapUsed - was) / 1200;
  assert.ok(grown < 4000, `${grown.toFixed(0)} bytes of garbage per frame`);
  assert.ok(times.sort((a, b) => a - b)[600] < 1, `${times[600].toFixed(2)} ms`);
  // eight near ones detailed, the rest at far level
  const tris = all.reduce((n, _, i) => n + triangles(load(mobs[IDS[i % 4]].model).lods[i < 8 ? 0 : 1]), 0);
  assert.ok(tris < 300000, `${tris}`);
});

test('the dead lie on the ground: not hanging or sinking', () => checkFallen(look.mobs!));
