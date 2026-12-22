import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Module, Sim } from '../../core/api.ts';
import { shape, status } from '../../core/make.ts';
import { cos, sin } from '../../core/math.ts';
import { DT } from '../../core/types.ts';
import { quiet } from '../examples/fight.ts';
import { combat } from './index.ts';
import { dummy, mine, plain, theirs } from './probe.test.ts';

const STATUSES = [status({ id: 'fire' }), status({ id: 'poison' }), status({ id: 'smolder' }), status({ id: 'cold' }), status({ id: 'light' })];
const SWING = plain({ scale: 'melee', kind: 'melee', base: 15, area: true, push: 0.1, critBonus: 0, statuses: STATUSES });
const POOL = plain({ kind: 'zone', base: 2, statuses: [status({ id: 'poison' })] });
const BITE = plain({ scale: 'foe', base: 0.01 });

/** Бой без соседних модулей: считается только своя работа. Взмах по всем раз в 0,4 с, три лужи и тики пяти состояний на каждом. */
function fight(count: number, steps: number): { times: Float64Array; hits: number } {
  const s: Sim = quiet({ extra: [{ bosses: { dummy: { phases: [], think() {} } }, perks: { charm: { mods: (_s, _me, _p, m) => { m.damage += 0.1; }, dealing: (_s, _me, _p, h) => { h.cond += 0.1; } } } }] });
  const me = s.hero.actor(), foes = Array.from({ length: count }, (_, i) => dummy(s, cos(i) * (1 + i * 0.06), sin(i) * (1 + i * 0.06), { hp: 1e9, maxHp: 1e9 }));
  for (let i = 0; i < 6; i++) s.addPerk(me, 'charm', 1, `${i}`);
  for (let i = 0; i < 3; i++) s.addZone({ def: 'pool', owner: me.id, team: 'hero', x: i * 2, z: 0, shape: { r: 4 }, every: 0.5, blow: POOL });
  const { mods, zones, settle } = (combat as Module<'combat'>).steps!, circle = shape({ r: 12 }), times = new Float64Array(steps);
  let hits = 0;
  for (let n = 0; n < steps; n++) {
    s.w.tick++;
    s.w.time = s.w.tick / 60;
    s.events.length = 0;
    const t = performance.now();
    mods!(s, DT, null!);
    if (n % 24 === 0) s.combat.strike(circle, 0, 0, 0, SWING, mine(s, { swing: n + 1e6 }));
    if (n % 10 === 0) s.combat.hit(me, BITE, theirs({ source: foes[n % count].id }));
    zones!(s, DT, null!);
    settle!(s, DT, null!);
    times[n] = performance.now() - t;
    hits += s.events.filter((e) => e.type === 'hit').length;
  }
  return { times, hits };
}
/** Бой повторяется шаг в шаг, поэтому у каждого шага берётся лучший из серий: сосед по процессору и сборка мусора не считаются. */
function measure(count: number): { worst: number; mean: number; hits: number } {
  const steps = 1200, best = new Float64Array(steps).fill(1e9);
  let hits = 0;
  for (let k = 0; k < 12; k++) { const f = fight(count, steps); hits = f.hits; for (let i = 0; i < steps; i++) best[i] = Math.min(best[i], f.times[i]); }
  return { worst: Math.max(...best), mean: best.reduce((a, b) => a + b, 0) / steps, hits: hits / steps };
}

test('скорость: 100 врагов ≤ 1 мс в худшем шаге, 40 врагов ≤ 0,1 мс в среднем', () => {
  const big = measure(100), small = measure(40), text = `100: худший ${big.worst.toFixed(3)}, средний ${big.mean.toFixed(3)} мс, ударов за шаг ${big.hits.toFixed(1)}; 40: средний ${small.mean.toFixed(3)}, худший ${small.worst.toFixed(3)} мс`;
  console.log(text);
  assert.ok(big.worst <= 1 && small.mean <= 0.1, text);
});

test('мусор: спокойный шаг при 100 врагах почти ничего не оставляет в памяти', { skip: !globalThis.gc && 'нужен node --expose-gc' }, () => {
  const s = quiet(), { mods, zones, settle } = (combat as Module<'combat'>).steps!;
  for (let i = 0; i < 100; i++) dummy(s, i % 10, i / 10);
  const go = (n: number): void => { for (let i = 0; i < n; i++) { s.w.tick++; s.w.time = s.w.tick / 60; mods!(s, DT, null!); zones!(s, DT, null!); settle!(s, DT, null!); } };
  go(5000);
  globalThis.gc!();
  const before = process.memoryUsage().heapUsed;
  go(1000);
  const each = (process.memoryUsage().heapUsed - before) / 1000;
  console.log(`байт за шаг: ${each.toFixed(0)}`);
  assert.ok(each < 1000);
});
