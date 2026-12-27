import test from 'node:test';
import assert from 'node:assert/strict';
import { data } from '../../index.ts';
import { flood, raster, snap } from '../raster.ts';
import { BODY, mouth, pieceRaster, survey } from '../survey.ts';
import { validateWorld } from '../validate.ts';
import { forest } from './index.ts';

const passages = forest.filter((p) => p.role === 'passage');

test('21 forest pieces are valid and in the game', () => {
  assert.deepEqual(validateWorld('forest', forest), []);
  assert.equal(forest.length, 21);
  for (const p of forest) assert.equal(data.pieces[p.id], p, p.id);
});

// 1-1 lessons go in order: docs/STORY.md, "Learning by doing".
test('the 1-1 entry has all for the first lesson: campfire at start, one Rustle apart, two past the bridge', () => {
  const p = data.pieces[data.levels['1-1'].entry!];
  p.layouts.forEach((l, i) => {
    const at = (mark: string) => l.spots.find((s) => s.kind === mark || s.tags?.includes(mark))!, where = `${p.id}, layout ${i + 1}`;
    for (const mark of ['start', 'forest.deadfire', 'forest.oldlantern', 'lesson.foe', 'lesson.pair', 'lesson.eyes', 'target', 'bush']) assert.ok(at(mark), `${where}: no ${mark}`);
    const far = (mark: string): number => Math.hypot(at(mark).x - at('start').x, at(mark).z - at('start').z);
    assert.ok(far('forest.deadfire') < 6 && far('forest.oldlantern') < 6, `${where}: campfire and lantern not at the entry`);
    assert.ok(far('lesson.foe') >= 12, `${where}: Rustle at ${far('lesson.foe').toFixed(1)} m`);
    assert.ok(at('start').x < at('forest.bridge').x && at('lesson.pair').x > at('forest.bridge').x + 2.5, `${where}: the two are not past the bridge`);
    for (const e of p.exits) assert.notEqual(e.side, 'w', `${where}: exit bypassing the bridge`);
  });
});

test('target visible but across water: cannot be reached', () => {
  for (const p of passages) p.layouts.forEach((l, i) => {
    const { shut } = survey(p, i), at = (kind: string) => l.spots.find((s) => s.kind === kind)!;
    const start = at('start'), target = l.spots.find((s) => s.tags?.includes('target'))!;
    const go = flood(shut, BODY, [snap(shut, start.x, start.z, BODY, 1)]);
    assert.ok(snap(shut, at('rest').x, at('rest').z, BODY, 1, go) >= 0, `${p.id}: no road to the campfire`);
    assert.ok(snap(shut, target.x, target.z, BODY, 1, go) < 0, `${p.id}, layout ${i + 1}: the target can be reached`);
  });
});

test("special spots by level: Zahar's cart, mushrooms with Galka, watch fires", () => {
  // List order is level order: docs/PIECES.md.
  assert.deepEqual(forest.filter((p) => p.role === 'special').map((p) => p.id), ['forest.cart', 'forest.mushrooms', 'forest.watchfires']);
  const marks = (id: string, mark: string): number => data.pieces[id].layouts[0].spots.filter((s) => s.kind === mark || s.tags?.includes(mark)).length;
  assert.equal(marks('forest.cart', 'rescue'), 1);
  assert.equal(marks('forest.mushrooms', 'rescue'), 1);
  assert.equal(marks('forest.watchfires', 'watchfire'), 6);
});

// Whoever cuts a corner of the spot in a fight passes the cart and does not find Zahar.
test("Zahar's cart cannot be passed by: any road through the place runs within 8 m of it", () => {
  const p = data.pieces['forest.cart'], box = { x0: 0, z0: 0, x1: p.w, z1: p.d };
  p.layouts.forEach((l, i) => {
    const at = l.spots.find((s) => s.tags?.includes('forest.cart'))!, g = raster(box, [{ x: at.x, z: at.z, x2: at.x, z2: at.z, r: 8, low: false }], [], 0, pieceRaster(p, i, p.exits));
    const mouths = p.exits.map((e) => mouth(e));
    mouths.forEach((a, from) => mouths.forEach((b, to) => {
      if (to <= from) return;
      const go = flood(g, BODY, [snap(g, a.x, a.z, BODY, 1.5)].filter((c) => c >= 0));
      assert.ok(snap(g, b.x, b.z, BODY, 1.5, go) < 0, `layout ${i + 1}: from exit ${p.exits[from].side} to ${p.exits[to].side} one can go around`);
    }));
  });
});
