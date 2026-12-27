import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { foes, guards } from '../../../data/foes.ts';
import { Mob } from '../../anim/clips.ts';
import { checkFallen, checkModels, checkMoves } from '../common/check.test.ts';
import { look } from './index.ts';

const IDS = ['drowner', 'tadpole', 'rotling', 'lurker', 'bellringer'];
for (const id of IDS) test(`${(foes[id] ?? guards[id]).name}: model within budget, motions complete, hit lands on contact`, () => checkMoves(id, checkModels(id, look.mobs![id])));
test('every marsh signal from the sim is visible, the main one audible', () => {
  const cues = new Set(['drowner', 'tadpole', 'rotling'].flatMap((f) => [...readFileSync(new URL(`../../../sim/mobs/swamp/${f}.ts`, import.meta.url), 'utf8').matchAll(/emit\('cue', \{ id: '([\w.]+)'/g)].map((m) => m[1])));
  assert.equal(cues.size, 6);
  for (const c of cues) { assert.ok(look.fx![0].effects![c], `${c} not visible`); if (c !== 'lurker.hand') assert.ok(look.sounds![`cue.${c}`], `${c} not audible`); }
});
test('props placed by marsh foes have a look: no placeholders in a puddle', () => {
  const text = readFileSync(new URL('../../../sim/mobs/swamp/rotling.ts', import.meta.url), 'utf8'), props = [...text.matchAll(/level\.prop\('([\w.]+)'/g)].map((m) => m[1]);
  assert.deepEqual(props, ['rotling.pool']);
  for (const p of props) assert.ok(look.props![p], p);
});
/** Where the hand is at contact: x left, z forward, m. */
function hands(id: string, attack: string, touch: number, bones: readonly string[]): [number, number, number][] {
  const kind = checkModels(id, look.mobs![id]), m = new Mob(kind);
  for (let i = 0; i < 2; i++) m.update(0, 0, 0, { id: attack, t: touch, touch, total: touch + 0.5 }, 1);
  return bones.map((n) => { const b = kind.skeleton.index[n] * 12; return [m.world[b + 3], m.world[b + 7], m.world[b + 11]]; });
}
test('the arm of Drowner and Pool Lurker reaches the lane end at contact and is not underground', () => {
  for (const id of ['drowner', 'lurker']) { const [[x, y, z]] = hands(id, 'drowner.grab', 0.6, ['hand.R']); assert.ok(z > 3.7 && z < 5.2 && Math.abs(x) < 0.45 && y > 0.1, `${id}: ${x} ${y} ${z}`); }
});
test("Pool Lurker's four arms form a cross: forward, left, back, right", () => {
  const at = hands('lurker', 'lurker.hands', 0.9, ['hand.R', 'hand.L', 'handb.L', 'handb.R']);
  ([[0, 1], [1, 0], [0, -1], [-1, 0]] as const).forEach(([dx, dz], i) => { const [x, y, z] = at[i], along = x * dx + z * dz, off = Math.abs(x * dz) + Math.abs(z * dx); assert.ok(along > 5 && along < 7.3 && off < 0.9 && y > 0 && y < 1.4, `arm ${i}: ${at[i].map((v) => v.toFixed(2))}`); });
});

test('the dead lie on the ground: not hanging or sinking', () => checkFallen(look.mobs!));
