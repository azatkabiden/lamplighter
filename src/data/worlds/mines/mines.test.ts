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

test('19 кусков штолен годны и подключены в игру', () => {
  assert.deepEqual(validateWorld('mines', mines), []);
  assert.equal(mines.length, 19);
  for (const p of mines) assert.equal(data.pieces[p.id], p, p.id);
});

test('особые места идут по уровням: клеть, поющая жила, забой', () => {
  // Порядок в списке это порядок уровней: docs/PIECES.md.
  assert.deepEqual(mines.filter((p) => p.role === 'special').map((p) => p.id), ['mines.hoist', 'mines.vein', 'mines.face']);
});

test('у клети три остановки, клеть Искры рядом с местом спасения', () => {
  for (const spots of layouts('mines.hoist')) {
    assert.equal(spots.filter((s) => s.kind === 'platform').length, 1);
    assert.equal(spots.filter((s) => s.kind === 'path').length, data.levels['3-1'].numbers.stops);
    assert.ok(away(spots.find((s) => has(s, 'mines.rescue'))!, spots.find((s) => s.kind === 'rescue')!) <= 8);
  }
});

test('клеть не обойти: без неё на дальний берег нет дороги и герою, а выход только там', () => {
  const p = data.pieces['mines.hoist'], far = farExits(p);
  // Без платформы проверка не кладёт пол под переправой.
  const dry: PieceDef = { ...p, layouts: p.layouts.map((l) => ({ ...l, spots: l.spots.filter((s) => s.kind !== 'platform') })) };
  assert.deepEqual(far.map((i) => p.exits[i].side), ['e']);
  p.layouts.forEach((_, i) => {
    const s = survey(dry, i);
    p.exits.forEach((__, a) => s.mouths.forEach((to, b) => {
      if (a !== b) assert.equal(s.body(a)[indexOf(s.shut, to.x, to.z)] >= 0, far.includes(a) === far.includes(b), `расстановка ${i + 1}: выходы ${a + 1} и ${b + 1}`);
    }));
  });
});

test('песня открывает короткий путь: без стены дорога с запада на восток короче', () => {
  const p = data.pieces['mines.vein'];
  const open: PieceDef = { ...p, layouts: p.layouts.map((l) => ({ ...l, spots: l.spots.filter((s) => !has(s, 'mines.song-gate')) })) };
  p.layouts.forEach((l, i) => {
    const singers = new Set(l.spots.flatMap((s) => s.tags?.filter((t) => t.startsWith('mines.singer.')) ?? []));
    assert.equal(singers.size, 4);
    assert.ok(road(open, i, 0, 1).length < road(p, i, 0, 1).length - 1, `расстановка ${i + 1}: стена не мешает`);
  });
});

test('в забое есть стрелка, рычаг, завал и вагонетки с лампами', () => {
  for (const spots of layouts('mines.face')) {
    for (const mark of ['mines.fork', 'mines.switch', 'mines.cavein']) assert.equal(spots.filter((s) => has(s, mark)).length, 1, mark);
    assert.equal(spots.filter((s) => has(s, 'mines.signal')).length, 2);
  }
});

test('у Бура четыре колокола в круге арены', () => {
  for (const spots of layouts('mines.bore')) {
    const boss = spots.find((s) => s.kind === 'boss')!, bells = spots.filter((s) => has(s, 'mines.bell'));
    assert.equal(bells.length, 4);
    for (const b of bells) assert.ok(away(b, boss) <= 15);
  }
});
