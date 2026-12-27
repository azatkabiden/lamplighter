import test from 'node:test';
import assert from 'node:assert/strict';
import { data } from '../../index.ts';
import type { PieceDef } from '../../types.ts';
import { indexOf } from '../raster.ts';
import { farExits, road, survey } from '../survey.ts';
import { validateWorld } from '../validate.ts';
import { mines } from './index.ts';

type PieceSpot = PieceDef['layouts'][number]['spots'][number];
const has = (s: PieceSpot, mark: string): boolean => s.kind === mark || !!s.tags?.includes(mark);
const away = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);
const layouts = (id: string): PieceSpot[][] => data.pieces[id].layouts.map((l) => [...l.spots]);

test('21 mine pieces are valid and in the game', () => {
  assert.deepEqual(validateWorld('mines', mines), []);
  assert.equal(mines.length, 21);
  for (const p of mines) assert.equal(data.pieces[p.id], p, p.id);
});

test('special spots by level: cage, singing vein, deep face', () => {
  // List order is level order: docs/PIECES.md.
  assert.deepEqual(mines.filter((p) => p.role === 'special').map((p) => p.id), ['mines.hoist', 'mines.vein', 'mines.face']);
});

test("the cage has three stops, Spark's cage near the rescue spot", () => {
  for (const spots of layouts('mines.hoist')) {
    assert.equal(spots.filter((s) => s.kind === 'platform').length, 1);
    assert.equal(spots.filter((s) => s.kind === 'path').length, data.levels['3-1'].numbers.stops);
    assert.ok(away(spots.find((s) => has(s, 'mines.rescue'))!, spots.find((s) => s.kind === 'rescue')!) <= 8);
  }
});

test('the cage cannot be bypassed: without it the hero has no road to the far bank, the exit is only there', () => {
  const p = data.pieces['mines.hoist'], far = farExits(p);
  // Without a platform the check puts no floor under the crossing.
  const dry: PieceDef = { ...p, layouts: p.layouts.map((l) => ({ ...l, spots: l.spots.filter((s) => s.kind !== 'platform') })) };
  assert.deepEqual(far.map((i) => p.exits[i].side), ['e']);
  p.layouts.forEach((_, i) => {
    const s = survey(dry, i);
    p.exits.forEach((__, a) => s.mouths.forEach((to, b) => {
      if (a !== b) assert.equal(s.body(a)[indexOf(s.shut, to.x, to.z)] >= 0, far.includes(a) === far.includes(b), `layout ${i + 1}: exits ${a + 1} and ${b + 1}`);
    }));
  });
});

test('the song opens a shortcut: without the wall the west-east road is shorter', () => {
  const p = data.pieces['mines.vein'];
  const open: PieceDef = { ...p, layouts: p.layouts.map((l) => ({ ...l, spots: l.spots.filter((s) => !has(s, 'mines.song-gate')) })) };
  p.layouts.forEach((l, i) => {
    const singers = new Set(l.spots.flatMap((s) => s.tags?.filter((t) => t.startsWith('mines.singer.')) ?? []));
    assert.equal(singers.size, 4);
    assert.ok(road(open, i, 0, 1).length < road(p, i, 0, 1).length - 1, `layout ${i + 1}: wall does not block`);
  });
});

test('the deep face has a switch, lever, rubble and minecarts with lamps', () => {
  for (const spots of layouts('mines.face')) {
    for (const mark of ['mines.fork', 'mines.switch', 'mines.cavein']) assert.equal(spots.filter((s) => has(s, mark)).length, 1, mark);
    assert.equal(spots.filter((s) => has(s, 'mines.signal')).length, 2);
  }
});

test('the Drill has four bells inside the arena circle', () => {
  for (const spots of layouts('mines.bore')) {
    const boss = spots.find((s) => s.kind === 'boss')!, bells = spots.filter((s) => has(s, 'mines.bell'));
    assert.equal(bells.length, 4);
    for (const b of bells) assert.ok(away(b, boss) <= 15);
  }
});
