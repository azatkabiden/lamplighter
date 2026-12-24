import test from 'node:test';
import assert from 'node:assert/strict';
import { data } from '../../index.ts';
import type { PieceDef } from '../../types.ts';
import { groundOnMap } from '../place.ts';
import { indexOf, raster } from '../raster.ts';
import { pieceRaster } from '../survey.ts';
import { validateWorld } from '../validate.ts';
import { swamp } from './index.ts';

type PieceSpot = PieceDef['layouts'][number]['spots'][number];
const has = (s: PieceSpot, mark: string): boolean => s.kind === mark || !!s.tags?.includes(mark);
const away = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Каждая расстановка куска: что на ней стоит. */
const layouts = (id: string): PieceSpot[][] => data.pieces[id].layouts.map((l) => [...l.spots]);

test('19 кусков топей годны и подключены в игру', () => {
  assert.deepEqual(validateWorld('swamp', swamp), []);
  assert.equal(swamp.length, 19);
  for (const p of swamp) assert.equal(data.pieces[p.id], p, p.id);
});

test('особые места идут по уровням: плот, колокольня, светлячки', () => {
  // Порядок в списке это порядок уровней: docs/PIECES.md.
  assert.deepEqual(swamp.filter((p) => p.role === 'special').map((p) => p.id), ['swamp.raft', 'swamp.belfry', 'swamp.glade']);
});

test('плот плывёт по своему пути, лодка Мяты рядом с местом спасения', () => {
  for (const spots of layouts('swamp.raft')) {
    const raft = spots.filter((s) => s.kind === 'platform');
    assert.equal(raft.length, 1);
    assert.ok(spots.filter((s) => s.kind === 'path' && s.tags?.includes(raft[0].tags![1])).length >= 2);
    const boat = spots.find((s) => has(s, 'swamp.rescue'))!, rescue = spots.find((s) => s.kind === 'rescue')!;
    assert.ok(away(boat, rescue) <= 8);
    // Лодка у воды, а не посреди луга.
    assert.ok(data.pieces['swamp.raft'].grounds.some((g) => g.kind === 'deep' && boat.x >= g.at[0] && boat.x <= g.at[0] + g.at[2] && boat.z >= g.at[1] && boat.z <= g.at[1] + g.at[3]));
  }
});

test('три колокола и гати под три уровня воды', () => {
  for (const spots of layouts('swamp.belfry')) assert.equal(spots.filter((s) => has(s, 'swamp.bell')).length, 3);
  const under = data.pieces['swamp.belfry'].grounds.filter((g) => g.kind === 'floor' && (g.level ?? 0) < -1).map((g) => g.level!);
  assert.deepEqual(under.sort(), [-1.9, -2.9, -3.9].sort());
});

// Рой летит от ступени к ступени по прямой: docs в шапке src/sim/worlds/swamp/index.ts.
test('светлячки ведут бродом: между ступенями нет глубины', () => {
  const p = data.pieces['swamp.glade'];
  p.layouts.forEach((l, i) => {
    const shut = pieceRaster(p, i, []);
    let from = l.spots.find((s) => has(s, 'swamp.fireflies'))! as { x: number; z: number };
    const left = l.spots.filter((s) => s.kind === 'decor' && has(s, 'swamp.ford'));
    assert.ok(left.length >= 8);
    while (left.length) {
      const next = left.reduce((a, s) => (away(s, from) < away(a, from) ? s : a));
      left.splice(left.indexOf(next), 1);
      const n = Math.ceil(away(from, next) * 4);
      for (let k = 0; k <= n; k++) {
        const x = from.x + ((next.x - from.x) * k) / n, z = from.z + ((next.z - from.z) * k) / n;
        assert.ok(shut.clear[indexOf(shut, x, z)] > 0, `расстановка ${i + 1}: глубина на пути роя у ${x.toFixed(1)},${z.toFixed(1)}`);
      }
      from = next;
    }
  });
});

test('в Тьму вода съедает край острова Жабы, середина и гать остаются', () => {
  const p = data.pieces['swamp.lair'], box = { x0: 0, z0: 0, x1: p.w, z1: p.d };
  const boss = p.layouts[0].spots.find((s) => s.kind === 'boss')!;
  const at = { x: p.w / 2, z: p.d / 2, w: p.w, d: p.d, quarter: 0, mirror: false } as const;
  const dry = pieceRaster(p, 0, p.exits), flood = raster(box, [], p.grounds.map((g) => groundOnMap(at, g)), 1.5, dry);
  const open = (r: typeof dry, x: number, z: number): boolean => r.clear[indexOf(r, x, z)] > 0;
  for (let deg = 0; deg < 360; deg += 45) {
    const u = Math.cos((deg * Math.PI) / 180), v = Math.sin((deg * Math.PI) / 180);
    assert.ok(open(flood, boss.x + u * 10, boss.z + v * 10), `${deg}°: середина тонет`);
    assert.ok(open(dry, boss.x + u * 13, boss.z + v * 13), `${deg}°: до Тьмы край сухой`);
    if (deg !== 180) assert.ok(!open(flood, boss.x + u * 13, boss.z + v * 13), `${deg}°: край не тонет`);
  }
  assert.ok(open(flood, 4, 12), 'гать к выходу утонула');
});
