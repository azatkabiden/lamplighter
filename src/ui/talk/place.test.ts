import assert from 'node:assert/strict';
import { test } from 'node:test';
import { choose, spots } from './place.ts';
import type { Box } from './place.ts';

const box = (left: number, top: number, w: number, h: number): Box => ({ left, top, right: left + w, bottom: top + h });
const room = box(0, 0, 800, 500), aim = box(380, 200, 40, 80);

test('spot order: above for a foe, below for the hero, target covered in none', () => {
  assert.deepEqual(spots(aim, 100, 30, 8, false)[0], box(350, 162, 100, 30));
  assert.deepEqual(spots(aim, 100, 30, 8, true)[0], box(350, 288, 100, 30));
  for (const under of [false, true]) for (const b of spots(aim, 100, 30, 8, under)) assert.ok(b.right <= aim.left || b.left >= aim.right || b.bottom <= aim.top || b.top >= aim.bottom);
});
test('taken: the next free one; the old holds while it is free', () => {
  const list = spots(aim, 100, 30, 8, false), foe = box(360, 150, 40, 40);
  assert.equal(choose(list, [], room, 6, 0).at, 0);
  const moved = choose(list, [foe], room, 6, 0);
  assert.equal(moved.at, 1);
  // Top freed up but the plate already sideways: doesn't jump.
  assert.equal(choose(list, [], room, 6, 1).at, 1);
  // At the boundary the new spot is taken with margin: a neighbor 3 px from the right one.
  const near = box(moved.box.right + 3, moved.box.top, 40, 30);
  assert.equal(choose(list, [foe, near], room, 6, 1).at, 1);
  assert.equal(choose(list, [foe, near], room, 6, 0).at, 2);
});
test('near the edge a spot shifts inward; all taken: where less is covered', () => {
  const edge = choose(spots(box(780, -40, 40, 60), 100, 30, 8, false), [], room, 6, 0);
  assert.deepEqual(edge.box, box(700, 0, 100, 30));
  const list = [box(0, 0, 100, 30), box(200, 0, 100, 30)];
  assert.equal(choose(list, [box(0, 0, 100, 30), box(290, 0, 40, 30)], room, 0, 0).at, 1);
});
