import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import type { Difficulty } from '../../core/types.ts';
import { starter } from '../../sim/loot/index.ts';
import { createSim, newProfile } from '../../sim/sim.ts';
import { covers, DISTANCE, PITCH } from '../../view/camera/index.ts';
import { unpackModel } from '../../view/render/model.ts';
import { find, levelModels } from '../../view/stage/book.ts';
import { common } from '../../view/stage/common.ts';
import { layWall, makePlan, ROW, scatter, STEP } from '../../view/stage/plan.ts';
import { blockerOf, hides, shapeOf } from '../../view/stage/shape.ts';
import { isStub } from '../../view/stage/stub.ts';
import type { WallPiece } from '../../view/stage/types.ts';
import { data } from '../../data/index.ts';
import { TINT } from '../../view/stage/mobs.ts';

const world = (level: string, seed = 3) => createSim({ kind: level === 'camp' ? 'camp' : 'campaign', level, difficulty: 'dusk' as Difficulty, power: 1, seed, conditions: [] }, starter(newProfile()));

test('план: места карты лежат внутри кусков и не в стене, дорога проходима', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const s = world('1-1', seed), p = makePlan(s.map);
    for (const q of s.map.spots) if (q.kind === 'start' || q.kind === 'foe') {
      assert.equal(p.at(p.outside, q.x, q.z), 0, `зерно ${seed}: ${q.id} за краем куска`);
      assert.ok(p.at(p.wall, q.x, q.z) > 0, `зерно ${seed}: ${q.id} в стене`);
    }
    let road = 0;
    for (let z = p.z0; z < p.z0 + p.h * STEP; z += 1) for (let x = p.x0; x < p.x0 + p.w * STEP; x += 1) if (p.at(p.road, x, z) < 0.3) {
      road++;
      if (p.at(p.water, x, z) > -1.2) continue;
      // ручей поперёк поляны переходят вброд, глубину и провал дорога обходит
      const here = s.map.grounds.filter((g) => { const dx = x - g.x, dz = z - g.z, c = Math.cos(g.face), n = Math.sin(g.face); return Math.abs(dx * c + dz * n) <= g.hw && Math.abs(dz * c - dx * n) <= g.hd; });
      assert.ok(here.length > 0 && here.every((g) => g.kind === 'shallow'), `зерно ${seed}: дорога в ${here.map((g) => g.kind).join()} ${x}, ${z}`);
    }
    assert.ok(road > 40, `зерно ${seed}: дорога от старта к маяку, клеток ${road}`);
  }
});

test('стена закрыта кусками по всей длине и без больших щелей', () => {
  const list: WallPiece[] = [{ model: '@rock-a', long: 1.6, deep: 1.2, high: 2 }, { model: '@rock-b', long: 1.1, deep: 1.1, high: 1.4 }];
  for (let n = 0; n < 60; n++) {
    const len = 1 + n * 0.37, q = { x: 0, z: 0, x2: Math.cos(n) * len, z2: Math.sin(n) * len, r: 0.6 + (n % 3) * 0.5, low: false }, laid = layWall(q as Parameters<typeof layWall>[0], list, n);
    assert.ok(laid.length > 0);
    for (const l of laid) assert.ok(Math.hypot(l.x - q.x2 / 2, l.z - q.z2 / 2) <= len / 2 + q.r + 0.2, 'кусок не вылезает за стену');
    const along = laid.map((l) => l.x * Math.cos(n) + l.z * Math.sin(n)).sort((a, b) => a - b);
    for (let i = 1; i < along.length; i++) assert.ok(along[i] - along[i - 1] < 2.3, `щель ${along[i] - along[i - 1]}`);
  }
});

test('россыпь повторяется по зерну и не растёт в воде, на дороге и внутри скал', () => {
  const s = world('1-1'), p = makePlan(s.map), look = common.places!.forest!.scatter!.find((l) => l.per > 100)!, a = scatter(p, look, 3, 2), b = scatter(p, look, 3, 2);
  assert.deepEqual(a, b);
  assert.ok(a.length / ROW > 1000);
  for (let i = 0; i < a.length; i += ROW) { assert.ok(p.at(p.water, a[i], a[i + 1]) > -0.3, `трава в воде ${a[i]}, ${a[i + 1]}`); assert.ok(p.at(p.road, a[i], a[i + 1]) > 0.3, `трава на дороге ${a[i]}, ${a[i + 1]}`); assert.ok(p.at(p.wall, a[i], a[i + 1]) >= -0.51, `трава внутри скалы ${a[i]}, ${a[i + 1]}`); }
});

test('вид ищется от точного имени к общему, чего нет, то undefined', () => {
  const any = find('props', 'camp.talk.*', 'camp');
  assert.ok(any);
  assert.equal(find('props', 'camp.talk.nobody', 'camp'), any);
  assert.ok(find('props', 'chest', 'forest'));
  assert.equal(find('mobs', 'нет-такого', 'forest'), undefined);
});

test('общие виды ссылаются только на готовые модели и заготовки', () => {
  const names = new Set([...levelModels(world('1-1'), 'forest'), ...levelModels(world('camp'), 'camp')].filter((n) => n && !isStub(n)));
  const missing = [...names].filter((n) => !existsSync(join(import.meta.dirname, '../../../public/models', `${n}.bin`)));
  assert.deepEqual(missing, []);
});

test('выпавший артефакт не встаёт коробкой: вид на земле у ещё не добытых загружен вместе с уровнем', () => {
  const s = world('1-1');
  assert.ok(levelModels(s, 'forest').includes('artifacts/top'));
  s.w.profile.artifacts.push('top');
  assert.ok(!levelModels(s, 'forest').includes('artifacts/top'), 'добытый и не надетый не нужен');
  assert.ok(!levelModels(world('camp'), 'camp').includes('artifacts/top'));
});

test('силуэт меряется по модели: ель гасится по кроне, башня по всей высоте, трава никогда', () => {
  const shape = (name: string) => { const b = gunzipSync(readFileSync(join(import.meta.dirname, '../../../public/models', `${name}.bin`))); return shapeOf(unpackModel(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)); };
  const fir = shape('forest/fir'), tower = shape('common/beacon'), bush = shape('forest/bush-0');
  const eye = { x: 0, y: 0.9 + DISTANCE * Math.sin(PITCH), z: DISTANCE * Math.cos(PITCH) }, hero = { x: 0, y: 0.9, z: 0, r: 0.4 };
  const hidden = (s: typeof fir, x: number, z: number, size = 1) => covers(blockerOf(s, 1, x, z, 0, size), hero, eye);
  assert.ok(fir.wide[0] > 0.8 && fir.wide.at(-1)! < 0.3, 'крона сужается');
  assert.ok(hidden(fir, 0, 1.5) && hidden(fir, 1.2, 1.5) && !hidden(fir, 2.2, 1.5) && !hidden(fir, 0, -2), 'ель');
  assert.ok(hidden(tower, 0, 8) && hidden(tower, 1.2, 5) && !hidden(tower, 0, 12), 'башня закрывает и издалека');
  assert.ok(hides(bush, 1) && hidden(bush, 0, 0.9), 'куст');
  assert.ok(!hides(shape('forest/grass-1'), 1) && !hides(shape('forest/fern-0'), 1.2));
});

test('у каждого свойства элитного свой цвет', () => {
  assert.deepEqual(Object.keys(TINT).sort(), Object.keys(data.elites).map((id) => `elite.${id}`).sort());
  assert.equal(new Set(Object.values(TINT).map(String)).size, Object.keys(TINT).length);
});
