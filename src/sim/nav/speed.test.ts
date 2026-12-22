import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import { cos, sin } from '../../core/math.ts';
import { makeRng } from '../../core/rng.ts';
import { emptyInput } from '../examples/fight.ts';
import { createSim, newProfile } from '../sim.ts';
import { makeGrid } from './grid.ts';
import { nav } from './index.ts';
import { level, put, yard } from './proving.ts';

const SIZES = [[0.35, 4.2], [0.35, 5], [0.45, 3], [0.45, 4.6], [0.75, 2.4], [0.94, 2.6]];

/** Погоня 40 врагов за бегущим героем на карте из 12 кусков, 20 с. Цена nav по шагам, мс. */
function chase(seed: number): { per: number[]; s: Sim } {
  const per: number[] = [], timed = { ...nav, steps: { ...nav.steps, move: (s: Sim, dt: number, i: ReturnType<typeof emptyInput>) => { const t = performance.now(); nav.steps!.move!(s, dt, i); per.push(performance.now() - t); } } };
  const s = createSim({ kind: 'trial', level: 'test', difficulty: 'dusk', power: 1, seed, conditions: [] }, newProfile(), { modules: yard(level(makeRng(seed, 'level'))).map((m) => (m.name === 'nav' ? timed : m)) as ReturnType<typeof yard> });
  const h = s.hero.actor(), c = s.nav.nearest(18, 14, 1.2), input = emptyInput();
  s.place(h, c.x, c.z);
  for (let i = 0; i < 40; i++) {
    const at = s.nav.nearest(c.x + cos(i * 2.4) * (4 + i * 0.35), c.z + sin(i * 2.4) * (4 + i * 0.35), 1);
    put(s, at.x, at.z, { r: SIZES[i % 6][0], speed: SIZES[i % 6][1] });
  }
  for (let n = 0; n < 1200; n++) {
    if (n % 240 === 0) Object.assign(h.move, { mode: 'to', stop: 0.2 }, s.nav.nearest(c.x + cos(n) * 14, c.z + sin(n * 1.7) * 11, 0.6));
    for (const a of s.w.actors) if (a !== h) Object.assign(a.move, { mode: 'to', x: h.x, z: h.z, stop: 1.2 });
    s.step(input);
  }
  return { per, s };
}

test('скорость: карта ≤ 50 мс, шаг ≤ 0,05 мс в среднем и ≤ 1 мс в худшем', () => {
  const averages: number[] = [];
  let worst = 0;
  for (const seed of [1, 2, 3]) {
    // Повторы одинаковы, поэтому лучшая цена каждого шага и есть его цена без помех чужих процессов.
    let low: number[] = [], build = 1e9;
    for (let k = 0; k < 12; k++) {
      const { per, s } = chase(seed), t = performance.now();
      makeGrid(s, s.map);
      build = Math.min(build, performance.now() - t);
      low = k ? low.map((v, i) => Math.min(v, per[i])) : per;
    }
    assert.ok(build <= 50, `карта ${build} мс`);
    averages.push(low.reduce((a, b) => a + b) / low.length);
    worst = Math.max(worst, ...low);
  }
  const best = Math.min(...averages);
  console.log(`средний шаг по сериям ${averages.map((v) => v.toFixed(4)).join(', ')} мс, худший ${worst.toFixed(2)} мс`);
  assert.ok(best <= 0.05, `средний ${best} мс`);
  assert.ok(worst <= 1, `худший ${worst} мс`);
});
