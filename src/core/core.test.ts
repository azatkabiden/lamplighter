import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inside, shape } from './make.ts';
import { atan2, cos, exp, log, PI, pow, sin, wrap } from './math.ts';
import { int, makeRng, next, weighted } from './rng.ts';

const near = (a: number, b: number, eps: number, what: string): void => assert.ok(Math.abs(a - b) <= eps, `${what}: ${a} вместо ${b}`);

test('своя математика совпадает с настоящей', () => {
  for (let i = -400; i <= 400; i++) {
    const x = i * 0.137;
    near(sin(x), Math.sin(x), 1e-9, `sin ${x}`);
    near(cos(x), Math.cos(x), 1e-9, `cos ${x}`);
    near(exp(x / 8) / Math.exp(x / 8), 1, 1e-12, `exp ${x / 8}`);
    near(atan2(x, 3.3 - i * 0.01), Math.atan2(x, 3.3 - i * 0.01), 1e-9, `atan2 ${x}`);
    if (x > 0) { near(log(x), Math.log(x), 1e-11, `log ${x}`); near(pow(2, x / 20) / 2 ** (x / 20), 1, 1e-11, `pow ${x}`); }
  }
  near(atan2(0, -1), PI, 1e-9, 'atan2(0,-1)');
  assert.equal(atan2(0, 0), 0);
  assert.equal(pow(1.12, 3), 1.12 * 1.12 * 1.12);
  near(wrap(7), 7 - 2 * Math.PI, 1e-12, 'wrap');
});

test('поток случайности: ровный, независимый, продолжается из сохранённого состояния', () => {
  const a = makeRng(5, 'loot'), b = makeRng(5, 'ai');
  let sum = 0;
  for (let i = 0; i < 20000; i++) sum += next(a);
  near(sum / 20000, 0.5, 0.01, 'среднее');
  assert.notEqual(next(a), next(b));
  const copy = JSON.parse(JSON.stringify(a));
  assert.deepEqual([next(a), next(a)], [next(copy), next(copy)]);
  const counts = [0, 0, 0];
  for (let i = 0; i < 10000; i++) counts[weighted(a, [70, 27, 3])]++;
  near(counts[0] / 10000, 0.7, 0.02, 'вес');
  for (let i = 0; i < 1000; i++) assert.ok([1, 2, 3].includes(int(a, 1, 3)));
});

test('фигуры', () => {
  const sector = shape({ kind: 'sector', r: 2, arc: PI / 2 });
  assert.ok(inside(sector, 0, 0, 0, 1.5, 0, 0.1));
  assert.ok(!inside(sector, 0, 0, 0, 0, 1.5, 0.1));
  assert.ok(inside(sector, 0, 0, PI / 2, 0, 1.5, 0.1));
  const line = shape({ kind: 'line', len: 9, w: 1 });
  assert.ok(inside(line, 0, 0, 0, 8, 0.4, 0));
  assert.ok(!inside(line, 0, 0, 0, 8, 0.8, 0.1));
  assert.ok(!inside(line, 0, 0, 0, -1, 0, 0.1));
  const ring = shape({ kind: 'ring', r: 6, r0: 5, gaps: [0, 0.6] });
  assert.ok(!inside(ring, 0, 0, 0, 5.5, 0, 0.3), 'в проходе безопасно');
  assert.ok(inside(ring, 0, 0, 0, 0, 5.5, 0.3));
  assert.ok(!inside(ring, 0, 0, 0, 0, 3, 0.3));
});
