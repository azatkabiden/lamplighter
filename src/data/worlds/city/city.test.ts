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

test('21 city pieces are valid and used in the game instead of the trial ones', () => {
  assert.equal(city.length, 21);
  assert.deepEqual(validateWorld('city', city), []);
  assert.deepEqual(Object.values(data.pieces).filter((p) => p.world === 'city').map((p) => p.id), city.map((p) => p.id));
  assert.deepEqual(city.filter((p) => p.role === 'special').map((p) => p.id), ['city.tramline', 'city.clock-square', 'city.tower']);
  assert.deepEqual(city.filter((p) => p.role === 'arena').map((p) => p.id), ['city.court', 'city.hall']);
});

test('every fight has windows, chests do not block them', () => {
  for (const p of city.filter((q) => ['fight', 'fork'].includes(q.role))) {
    const panes = of(p, 'city.window');
    assert.ok(panes.length >= 2 && panes.length <= 4, `${p.id}: windows ${panes.length}`);
    for (const w of panes) for (const b of all(p)) if (b.kind === 'chest') assert.ok(apart(w, b) > 1.5, `${p.id}: chest at a window`);
  }
});

test('5-1: tram light within 6 m of both stops and not on the rails', () => {
  const p = get('tramline'), tram = first(p).find((s) => s.kind === 'platform')!, end = first(p).find((s) => s.kind === 'path')!, lights = of(p, 'city.tram-light');
  assert.equal(tram.z, end.z);
  for (const stop of [tram, end]) assert.ok(lights.some((l) => apart(l, stop) <= 6), `stop ${stop.x}`);
  for (const l of lights) assert.ok(Math.abs(l.z - tram.z) > 1.5);
});

test('5-2: 8 m around the clock hand is empty', () => {
  const p = get('clock-square'), [hand] = of(p, 'city.hand');
  for (const s of all(p)) if (['prop', 'block', 'chest', 'secret', 'door', 'rescue'].includes(s.kind) && !s.tags?.includes('city.hand')) assert.ok(apart(s, hand) > 8, `${s.kind} ${s.x},${s.z}`);
  assert.equal(apart(of(p, 'city.plaza')[0], hand), 0);
});

test('5-3: four frames, gates and Ignat on the stairs; boss and beacon in the hall', () => {
  const p = get('tower');
  for (const w of ['forest', 'swamp', 'mines', 'pass']) assert.equal(of(p, `city.portal.${w}`).length, 1, w);
  assert.equal(of(p, 'city.tower-gate').length, 1);
  assert.equal(apart(of(p, 'city.ignat')[0], of(p, 'city.stairs')[0]), 0);
  for (const k of ['boss', 'beacon']) assert.equal(first(get('hall')).filter((s) => s.kind === k).length, 1, k);
});

test('5-3: tower without water or rails, entry always through the gates', () => {
  const l = data.levels['5-3'], set = city.filter((p) => l.pieces?.includes(p.id));
  assert.equal(l.entry, 'city.gatehouse');
  assert.equal(set.length, l.pieces!.length);
  assert.ok(set.some((p) => p.id === l.entry && p.role === 'passage'));
  assert.ok(set.filter((p) => p.role === 'passage').length >= 4, 'passages for entry, campfires and a quiet path');
  for (const p of set) for (const g of p.grounds) assert.ok(['pit', 'floor'].includes(g.kind), `${p.id}: ${g.kind}`);
});

test('lantern hall: eight lamps and ribs in a circle, no houses or shops inside', () => {
  const p = get('hall'), boss = first(p).find((s) => s.kind === 'boss')!, ribs = of(p, 'city.rib');
  assert.ok(ribs.length >= 12, `ribs ${ribs.length}`);
  for (const r of ribs) { const d = apart(r, boss); assert.ok(d > 15 && d < 18, `rib ${r.x},${r.z} at ${d.toFixed(1)} m`); }
  assert.equal(first(p).filter((s) => s.tags?.some((t) => t.startsWith('city.lamp'))).length, 8);
  for (const s of first(p)) assert.ok(!s.tags?.some((t) => /shop|bench|table|cart|umbrella|house/.test(t)), `${s.tags}`);
});
