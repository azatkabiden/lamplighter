import test from 'node:test';
import assert from 'node:assert/strict';
import { data } from '../../index.ts';
import { flood, snap } from '../raster.ts';
import { BODY, survey } from '../survey.ts';
import { validateWorld } from '../validate.ts';
import { forest } from './index.ts';

const passages = forest.filter((p) => p.role === 'passage');

test('19 кусков леса годны и подключены в игру', () => {
  assert.deepEqual(validateWorld('forest', forest), []);
  assert.equal(forest.length, 19);
  for (const p of forest) assert.equal(data.pieces[p.id], p, p.id);
});

// 1-1 может начаться с любого прохода, поэтому урок есть в каждом: docs/STORY.md, «Обучение».
test('в каждом проходе есть всё для первого урока', () => {
  for (const p of passages) p.layouts.forEach((l, i) => {
    for (const mark of ['forest.deadfire', 'forest.oldlantern', 'lesson.foe', 'lesson.pair', 'lesson.eyes', 'target', 'bush']) {
      assert.ok(l.spots.some((s) => s.tags?.includes(mark)), `${p.id}, расстановка ${i + 1}: нет ${mark}`);
    }
  });
});

test('мишень видна, но за водой: дойти до неё нельзя', () => {
  for (const p of passages) p.layouts.forEach((l, i) => {
    const { shut } = survey(p, i), at = (kind: string) => l.spots.find((s) => s.kind === kind)!;
    const start = at('start'), target = l.spots.find((s) => s.tags?.includes('target'))!;
    const go = flood(shut, BODY, [snap(shut, start.x, start.z, BODY, 1)]);
    assert.ok(snap(shut, at('rest').x, at('rest').z, BODY, 1, go) >= 0, `${p.id}: до привала нет дороги`);
    assert.ok(snap(shut, target.x, target.z, BODY, 1, go) < 0, `${p.id}, расстановка ${i + 1}: до мишени можно дойти`);
  });
});

test('особые места идут по уровням: телега Захара, грибы с Галкой, сторожевые огни', () => {
  // Порядок в списке это порядок уровней: docs/PIECES.md.
  assert.deepEqual(forest.filter((p) => p.role === 'special').map((p) => p.id), ['forest.cart', 'forest.mushrooms', 'forest.watchfires']);
  const marks = (id: string, mark: string): number => data.pieces[id].layouts[0].spots.filter((s) => s.kind === mark || s.tags?.includes(mark)).length;
  assert.equal(marks('forest.cart', 'rescue'), 1);
  assert.equal(marks('forest.mushrooms', 'rescue'), 1);
  assert.equal(marks('forest.watchfires', 'watchfire'), 6);
});
