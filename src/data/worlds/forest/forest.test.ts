import test from 'node:test';
import assert from 'node:assert/strict';
import { data } from '../../index.ts';
import { flood, raster, snap } from '../raster.ts';
import { BODY, mouth, pieceRaster, survey } from '../survey.ts';
import { validateWorld } from '../validate.ts';
import { forest } from './index.ts';

const passages = forest.filter((p) => p.role === 'passage');

test('21 кусок леса годны и подключены в игру', () => {
  assert.deepEqual(validateWorld('forest', forest), []);
  assert.equal(forest.length, 21);
  for (const p of forest) assert.equal(data.pieces[p.id], p, p.id);
});

// Уроки 1-1 идут по порядку: docs/STORY.md, «Обучение».
test('во входе 1-1 есть всё для первого урока: костёр у старта, один Шорох поодаль, двое за мостиком', () => {
  const p = data.pieces[data.levels['1-1'].entry!];
  p.layouts.forEach((l, i) => {
    const at = (mark: string) => l.spots.find((s) => s.kind === mark || s.tags?.includes(mark))!, where = `${p.id}, расстановка ${i + 1}`;
    for (const mark of ['start', 'forest.deadfire', 'forest.oldlantern', 'lesson.foe', 'lesson.pair', 'lesson.eyes', 'target', 'bush']) assert.ok(at(mark), `${where}: нет ${mark}`);
    const far = (mark: string): number => Math.hypot(at(mark).x - at('start').x, at(mark).z - at('start').z);
    assert.ok(far('forest.deadfire') < 6 && far('forest.oldlantern') < 6, `${where}: костёр и фонарь не у входа`);
    assert.ok(far('lesson.foe') >= 12, `${where}: Шорох в ${far('lesson.foe').toFixed(1)} м`);
    assert.ok(at('start').x < at('forest.bridge').x && at('lesson.pair').x > at('forest.bridge').x + 2.5, `${where}: двое не за мостиком`);
    for (const e of p.exits) assert.notEqual(e.side, 'w', `${where}: выход в обход мостика`);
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

// Кто срезает угол места в бою, мимо телеги уходит и Захара не находит.
test('мимо телеги Захара не пройти: любая дорога через место идёт не дальше 8 м от неё', () => {
  const p = data.pieces['forest.cart'], box = { x0: 0, z0: 0, x1: p.w, z1: p.d };
  p.layouts.forEach((l, i) => {
    const at = l.spots.find((s) => s.tags?.includes('forest.cart'))!, g = raster(box, [{ x: at.x, z: at.z, x2: at.x, z2: at.z, r: 8, low: false }], [], 0, pieceRaster(p, i, p.exits));
    const mouths = p.exits.map((e) => mouth(e));
    mouths.forEach((a, from) => mouths.forEach((b, to) => {
      if (to <= from) return;
      const go = flood(g, BODY, [snap(g, a.x, a.z, BODY, 1.5)].filter((c) => c >= 0));
      assert.ok(snap(g, b.x, b.z, BODY, 1.5, go) < 0, `расстановка ${i + 1}: от выхода ${p.exits[from].side} до ${p.exits[to].side} можно пройти стороной`);
    }));
  });
});
