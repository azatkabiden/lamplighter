import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { foes, guards } from '../../../data/foes.ts';
import { Mob } from '../../anim/clips.ts';
import { checkFallen, checkModels, checkMoves } from '../common/check.test.ts';
import { look } from './index.ts';

const IDS = ['utopets', 'golovastik', 'gnilushka', 'omutnik', 'zvonar'];
for (const id of IDS) test(`${(foes[id] ?? guards[id]).name}: модель по бюджету, движения полные, удар приходится на касание`, () => checkMoves(id, checkModels(id, look.mobs![id])));
test('каждый сигнал топей из sim виден, а главный и слышен', () => {
  const cues = new Set(['utopets', 'golovastik', 'gnilushka'].flatMap((f) => [...readFileSync(new URL(`../../../sim/mobs/swamp/${f}.ts`, import.meta.url), 'utf8').matchAll(/emit\('cue', \{ id: '([\w.]+)'/g)].map((m) => m[1])));
  assert.equal(cues.size, 6);
  for (const c of cues) { assert.ok(look.fx![0].effects![c], `${c} не виден`); if (c !== 'omutnik.hand') assert.ok(look.sounds![`cue.${c}`], `${c} не слышен`); }
});
test('у предметов, что ставят враги топей, есть вид: заготовки в луже не видно', () => {
  const text = readFileSync(new URL('../../../sim/mobs/swamp/gnilushka.ts', import.meta.url), 'utf8'), props = [...text.matchAll(/level\.prop\('([\w.]+)'/g)].map((m) => m[1]);
  assert.deepEqual(props, ['gnilushka.pool']);
  for (const p of props) assert.ok(look.props![p], p);
});
/** Где кисть в миг касания: x влево, z вперёд, м. */
function hands(id: string, attack: string, touch: number, bones: readonly string[]): [number, number, number][] {
  const kind = checkModels(id, look.mobs![id]), m = new Mob(kind);
  for (let i = 0; i < 2; i++) m.update(0, 0, 0, { id: attack, t: touch, touch, total: touch + 0.5 }, 1);
  return bones.map((n) => { const b = kind.skeleton.index[n] * 12; return [m.world[b + 3], m.world[b + 7], m.world[b + 11]]; });
}
test('рука Утопца и Омутника в миг касания достаёт до конца полосы и не под землёй', () => {
  for (const id of ['utopets', 'omutnik']) { const [[x, y, z]] = hands(id, 'utopets.grab', 0.6, ['hand.R']); assert.ok(z > 3.7 && z < 5.2 && Math.abs(x) < 0.45 && y > 0.1, `${id}: ${x} ${y} ${z}`); }
});
test('четыре руки Омутника ложатся крестом: вперёд, влево, назад, вправо', () => {
  const at = hands('omutnik', 'omutnik.hands', 0.9, ['hand.R', 'hand.L', 'handb.L', 'handb.R']);
  ([[0, 1], [1, 0], [0, -1], [-1, 0]] as const).forEach(([dx, dz], i) => { const [x, y, z] = at[i], along = x * dx + z * dz, off = Math.abs(x * dz) + Math.abs(z * dx); assert.ok(along > 5 && along < 7.3 && off < 0.9 && y > 0 && y < 1.4, `рука ${i}: ${at[i].map((v) => v.toFixed(2))}`); });
});

test('погибшие лежат на земле: не висят и не проваливаются', () => checkFallen(look.mobs!));
