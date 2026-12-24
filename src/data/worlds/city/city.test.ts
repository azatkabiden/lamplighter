import assert from 'node:assert/strict';
import { test } from 'node:test';
import { data } from '../../index.ts';
import type { PieceDef } from '../../types.ts';
import { validateWorld } from '../validate.ts';
import { city } from './index.ts';

const get = (id: string): PieceDef => city.find((p) => p.id === `city.${id}`)!;
type Mark = PieceDef['layouts'][number]['spots'][number];
const all = (p: PieceDef): Mark[] => p.layouts.flatMap((l) => l.spots), first = (p: PieceDef): Mark[] => p.layouts[0].spots;
const of = (p: PieceDef, def: string): Mark[] => first(p).filter((s) => !!s.tags?.includes(def));
const apart = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

test('19 кусков города годны и стоят в игре вместо пробных', () => {
  assert.equal(city.length, 19);
  assert.deepEqual(validateWorld('city', city), []);
  assert.deepEqual(Object.values(data.pieces).filter((p) => p.world === 'city').map((p) => p.id), city.map((p) => p.id));
  assert.deepEqual(city.filter((p) => p.role === 'special').map((p) => p.id), ['city.tramline', 'city.clock-square', 'city.tower']);
  assert.deepEqual(city.filter((p) => p.role === 'arena').map((p) => p.id), ['city.court', 'city.hall']);
});

test('в каждом бою есть окна, и сундуки их не загораживают', () => {
  for (const p of city.filter((q) => ['fight', 'fork'].includes(q.role))) {
    const panes = of(p, 'city.window');
    assert.ok(panes.length >= 2 && panes.length <= 4, `${p.id}: окон ${panes.length}`);
    for (const w of panes) for (const b of all(p)) if (b.kind === 'chest') assert.ok(apart(w, b) > 1.5, `${p.id}: сундук у окна`);
  }
});

test('5-1: свет трамвая не дальше 6 м от обеих остановок и не на рельсах', () => {
  const p = get('tramline'), tram = first(p).find((s) => s.kind === 'platform')!, end = first(p).find((s) => s.kind === 'path')!, lights = of(p, 'city.tram-light');
  assert.equal(tram.z, end.z);
  for (const stop of [tram, end]) assert.ok(lights.some((l) => apart(l, stop) <= 6), `остановка ${stop.x}`);
  for (const l of lights) assert.ok(Math.abs(l.z - tram.z) > 1.5);
});

test('5-2: вокруг стрелки 8 м пусто', () => {
  const p = get('clock-square'), [hand] = of(p, 'city.hand');
  for (const s of all(p)) if (['prop', 'block', 'chest', 'secret', 'door', 'rescue'].includes(s.kind) && !s.tags?.includes('city.hand')) assert.ok(apart(s, hand) > 8, `${s.kind} ${s.x},${s.z}`);
  assert.equal(apart(of(p, 'city.plaza')[0], hand), 0);
});

test('5-3: четыре рамы, ворота и Игнат на лестнице; в зале босс и маяк', () => {
  const p = get('tower');
  for (const w of ['forest', 'swamp', 'mines', 'pass']) assert.equal(of(p, `city.portal.${w}`).length, 1, w);
  assert.equal(of(p, 'city.tower-gate').length, 1);
  assert.equal(apart(of(p, 'city.ignat')[0], of(p, 'city.stairs')[0]), 0);
  for (const k of ['boss', 'beacon']) assert.equal(first(get('hall')).filter((s) => s.kind === k).length, 1, k);
});
