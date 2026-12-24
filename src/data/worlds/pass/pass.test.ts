import test from 'node:test';
import assert from 'node:assert/strict';
import { data } from '../../index.ts';
import type { PieceDef } from '../../types.ts';
import { blockOf } from '../survey.ts';
import { validateWorld } from '../validate.ts';
import { pass } from './index.ts';

type PieceSpot = PieceDef['layouts'][number]['spots'][number];
type At = { x: number; z: number };
const has = (s: PieceSpot, mark: string): boolean => s.kind === mark || !!s.tags?.includes(mark);
const away = (a: At, b: At): number => Math.hypot(a.x - b.x, a.z - b.z);
const piece = (id: string): PieceDef => data.pieces[id];
const each = (id: string): PieceSpot[][] => piece(id).layouts.map((l) => [...l.spots]);
const inPit = (id: string, a: At): boolean => piece(id).grounds.some((g) => g.kind === 'pit' && a.x >= g.at[0] && a.x <= g.at[0] + g.at[2] && a.z >= g.at[1] && a.z <= g.at[1] + g.at[3]);

test('19 кусков перевала годны и подключены в игру', () => {
  assert.deepEqual(validateWorld('pass', pass), []);
  assert.equal(pass.length, 19);
  for (const p of pass) assert.equal(data.pieces[p.id], p, p.id);
});

test('особые места идут по уровням: станция, скат, обсерватория', () => {
  // Порядок в списке это порядок уровней: docs/PIECES.md.
  assert.deepEqual(pass.filter((p) => p.role === 'special').map((p) => p.id), ['pass.station', 'pass.slope', 'pass.observatory']);
});

test('на каждом куске есть где согреться и по чему увидеть порыв', () => {
  for (const p of pass) {
    if (p.id === 'pass.roof') continue;
    const spots = p.layouts[0].spots, count = (def: string): number => spots.filter((s) => has(s, def)).length;
    assert.ok(count('pass.brazier') >= 2 && count('pass.brazier') <= 3, `${p.id}: жаровен ${count('pass.brazier')}`);
    if (p.role !== 'passage' || p.id !== 'pass.lookout') assert.ok(count('pass.vane') >= 1, `${p.id}: нет вымпела`);
  }
});

test('вагончик плывёт над пропастью, кабинка Тихона рядом с местом спасения', () => {
  for (const spots of each('pass.station')) {
    const car = spots.find((s) => s.kind === 'platform')!, path = spots.filter((s) => s.kind === 'path');
    assert.ok(path.length >= 2);
    for (const s of path.slice(0, -1)) assert.ok(inPit('pass.station', s), `точка пути ${s.x},${s.z} на земле`);
    assert.ok(!inPit('pass.station', path.at(-1)!) && !inPit('pass.station', car), 'с обоих концов можно сойти');
    assert.ok(away(spots.find((s) => has(s, 'pass.rescue'))!, spots.find((s) => s.kind === 'rescue')!) <= 8);
  }
});

test('укрытия от лавины шахматкой: от входа недалеко, между соседними 6–10 м', () => {
  for (const spots of each('pass.slope')) {
    const top = spots.find((s) => has(s, 'pass.avalanche'))!, refuges = spots.filter((s) => has(s, 'pass.refuge')).sort((a, b) => a.z - b.z);
    assert.ok(refuges.length >= 5);
    assert.ok(away(refuges[0], { x: 12, z: top.z }) <= 9, 'первое далеко от входа');
    refuges.forEach((r, i) => {
      if (!i) return;
      const d = away(r, refuges[i - 1]);
      assert.ok(d >= 6 && d <= 10, `между ${i} и ${i + 1}: ${d.toFixed(1)} м`);
      assert.ok((r.x - 20) * (refuges[i - 1].x - 20) < 0, 'стоят в столбик, а не шахматкой');
    });
  }
});

/** Доля отрезка до первой высокой стены, как у луча: низкие он проходит поверх. */
function ray(walls: PieceDef['walls'], a: At, b: At): number {
  const n = Math.ceil(away(a, b) * 20);
  for (let i = 1; i <= n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n;
    for (const { at: [x1, z1, x2, z2, thick], low } of walls) {
      if (low) continue;
      const dx = x2 - x1, dz = z2 - z1, k = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - x1 - dx * k, z - z1 - dz * k) < thick / 2) return i / n;
    }
  }
  return 1;
}

// Правила луча: src/sim/worlds/pass/mirrors.ts. Видит на 18 м, стену самой двери прощает на 1,2 м.
test('луч идёт только через все три зеркала: дверь видит одно последнее', () => {
  for (const spots of each('pass.observatory')) {
    const blocks = spots.filter((s) => s.kind === 'block'), door = blocks.find((s) => has(s, 'pass.ice-door'))!;
    const walls = [...piece('pass.observatory').walls, ...blocks.map((s) => { const w = blockOf(s); return { at: [w.x, w.z, w.x2, w.z2, w.r * 2] as PieceDef['walls'][number]['at'] }; })];
    const sees = (a: At, b: At): boolean => away(a, b) < 18 && ray(walls, a, b) * away(a, b) >= away(a, b) - (b === door ? 1.2 : 0.05);
    const scope = spots.find((s) => has(s, 'pass.telescope'))!, [first, second, third] = spots.filter((s) => has(s, 'pass.mirror'));
    assert.deepEqual([first, second, third].filter((m) => sees(scope, m)).sort((a, b) => away(scope, a) - away(scope, b))[0], first, 'телескоп бьёт не в первое');
    assert.ok(sees(first, second) && sees(second, third) && sees(third, door), 'цепочка рвётся');
    assert.ok(!sees(first, door) && !sees(second, door), 'дверь открывается не тремя зеркалами');
    assert.ok(!sees(first, third), 'второе зеркало можно пропустить');
  }
});
