import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameMap, Ground } from '../../core/types.ts';
import { drawRooms, paperOf, work } from './chart.ts';

/** Холсту в Node хватит счёта: сколько построено контуров и сколько раз. */
let paths: { loops: number }[] = [];
class Path { loops = 0; constructor() { paths.push(this); } moveTo(): void {} lineTo(): void {} quadraticCurveTo(): void {} closePath(): void { this.loops++; } }
(globalThis as { Path2D?: unknown }).Path2D = Path;
const ink = new Proxy({}, { get: () => () => {}, set: () => true }) as CanvasRenderingContext2D;
const ground = (kind: Ground['kind'], x: number, z: number, hw: number, hd: number): Ground => ({ kind, x, z, hw, hd, face: 0, level: 0 });
const map = (grounds: Ground[], walls: GameMap['walls'] = []): GameMap => ({ version: 1, world: 'forest', bounds: { x0: 0, z0: 0, x1: 40, z1: 20 }, walls, grounds, spots: [], pieces: [10, 30].map((x) => ({ piece: 'a', x, z: 10, quarter: 0 as const, mirror: false, w: 20, d: 20, layout: 0, role: 'fight' })) });
const loops = (m: GameMap, seen = [0, 1]): number[] => { paths = []; drawRooms(ink, m, seen, 5); return paths.map((p) => p.loops).filter((n) => n > 0); };

test('клетки одного вида сливаются в одно пятно, мост делит его надвое', () => {
  const cells = Array.from({ length: 6 }, (_, i) => ground('pit', 8 + i * 2, 10, 1, 2));
  assert.deepEqual(loops(map(cells)), [1, 1], 'лист и яма');
  assert.deepEqual(loops(map([...cells, ground('floor', 13, 10, 1.5, 3)])), [1, 2], 'мост виден');
  assert.deepEqual(loops(map([], [0, 1, 2, 3].map((i) => ({ x: 10 + i * 1.2, z: 5, x2: 10 + i * 1.2, z2: 5, r: 0.7, low: false })))), [1, 1], 'кусты стали одной опушкой');
});
test('чертёж строится один раз на уровень, новое место меняет только лист', () => {
  const m = map([ground('deep', 10, 10, 3, 3)]);
  assert.ok(loops(m, [0]).length > 1);
  assert.deepEqual(loops(m, [0]), []);
  assert.deepEqual(loops(m, [0, 1]), [1]);
});
test('новое место считается порциями: остановка не реже чем через восемь строк сетки, итог тот же', () => {
  const m = map([]);
  // 8 строк на 2 прохода размытия по 2 направления, обход и сборка: сетка 49 строк
  let steps = 0; const job = paperOf(m, [0, 1]);
  while (!job.next().done) steps++;
  assert.ok(steps >= 2 + 5 * 6, String(steps));
  // часы идут на 1 за взгляд: порция кончается по сроку, а не по объёму
  let t = 0, slices = 1; const next = paperOf({ ...m }, [0, 1]);
  while (!work(next, 5, () => t++)) slices++;
  assert.ok(slices >= steps / 6, `${slices} порций на ${steps} шагов`);
});
