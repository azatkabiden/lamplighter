import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import { hypot } from '../../core/math.ts';
import { FOREVER } from '../../core/types.ts';
import { emptyInput } from '../examples/fight.ts';
import { createSim, newProfile } from '../sim.ts';
import { track } from '../worlds/mines/carts.ts';

// Настоящие куски и механика мира вместе: то, чего проверка одной карты не видит.
const level = (id: string, seed: number): Sim => {
  const s = createSim({ kind: 'campaign', level: id, difficulty: 'dusk', power: 1, seed, conditions: [] }, newProfile(), {});
  s.step(emptyInput());
  return s;
};

test('забой: включённая стрелка приводит вагонетку в завал', () => {
  for (let seed = 1; seed <= 3; seed++) {
    const s = level('3-3', seed), room = s.map.pieces.findIndex((p) => p.piece === 'mines.face');
    const one = (def: string) => s.w.props.find((p) => p.def === def && p.data.room === room)!;
    const cart = one('mines.cart.ore'), cave = one('mines.cavein');
    const miss = (): number => { const end = track(s, cart).at(-1)!; return hypot(end.x - cave.x, end.z - cave.z); };
    assert.ok(miss() > 6, `зерно ${seed}: без стрелки вагонетка уже в завале`);
    s.level.setProp(one('mines.fork'), 'on');
    // Вставшая вагонетка ломает завал не дальше 4,5 м от себя.
    assert.ok(miss() < 4.5, `зерно ${seed}: до завала ${miss().toFixed(1)} м`);
  }
});

test('клеть на пути: пешком от входа до стража не дойти, а с обоих берегов дороги есть', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const s = level('3-1', seed), cage = s.w.platforms.find((p) => p.def === 'mines.cage')!;
    const me = s.hero.actor(), goal = s.map.spots.find((q) => q.kind === 'boss')!;
    assert.equal(s.nav.distance(me, goal), FOREVER, `зерно ${seed}: провал можно обойти`);
    assert.ok(s.nav.distance(me, cage) < FOREVER, `зерно ${seed}: до клети не дойти`);
    assert.ok(s.nav.distance(cage.path.at(-1)!, goal) < FOREVER, `зерно ${seed}: с того берега не дойти до стража`);
  }
});

test('клеть: три боя на трёх остановках и дальний край', () => {
  const s = level('3-1', 1), cage = s.w.platforms.find((p) => p.def === 'mines.cage')!, me = s.hero.actor();
  const stops = new Set<number>();
  s.place(me, cage.x, cage.z);
  for (let n = 0; n < 90 * 60 && !(cage.data.done && cage.at === cage.path.length - 1); n++) {
    me.hp = me.maxHp;
    if (!cage.moving && hypot(me.x - cage.x, me.z - cage.z) > 1) s.place(me, cage.x, cage.z);
    s.step(emptyInput());
    for (const a of s.w.actors) if (a.ai.group > 210 && a.team === 'foe' && !a.dead) {
      stops.add(a.ai.group);
      assert.ok(s.nav.distance(cage, a) < 12, 'враг остановки недосягаем');
      a.dead = true;
    }
  }
  assert.deepEqual([stops.size, cage.at], [3, cage.path.length - 1]);
});
