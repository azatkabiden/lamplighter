import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import { hypot } from '../../core/math.ts';
import { FOREVER } from '../../core/types.ts';
import { emptyInput } from '../examples/fight.ts';
import { createSim, newProfile } from '../sim.ts';
import { track } from '../worlds/mines/carts.ts';

// Real pieces and world mechanics together: what a single map check doesn't see.
const level = (id: string, seed: number): Sim => {
  const s = createSim({ kind: 'campaign', level: id, difficulty: 'dusk', power: 1, seed, conditions: [] }, newProfile(), {});
  s.step(emptyInput());
  return s;
};

test('deep face: a thrown switch brings the minecart into the rubble', () => {
  for (let seed = 1; seed <= 3; seed++) {
    const s = level('3-3', seed), room = s.map.pieces.findIndex((p) => p.piece === 'mines.face');
    const one = (def: string) => s.w.props.find((p) => p.def === def && p.data.room === room)!;
    const cart = one('mines.cart.ore'), cave = one('mines.cavein');
    const miss = (): number => { const end = track(s, cart).at(-1)!; return hypot(end.x - cave.x, end.z - cave.z); };
    assert.ok(miss() > 6, `seed ${seed}: without the switch the minecart is already in the rubble`);
    s.level.setProp(one('mines.fork'), 'on');
    // A stopped cart breaks a rubble pile no farther than 4.5 m from itself.
    assert.ok(miss() < 4.5, `seed ${seed}: ${miss().toFixed(1)} m to the rubble`);
  }
});

test('cage on the way: no walking from entry to guard, roads on both banks', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const s = level('3-1', seed), cage = s.w.platforms.find((p) => p.def === 'mines.cage')!;
    const me = s.hero.actor(), goal = s.map.spots.find((q) => q.kind === 'boss')!;
    assert.equal(s.nav.distance(me, goal), FOREVER, `seed ${seed}: the chasm can be bypassed`);
    assert.ok(s.nav.distance(me, cage) < FOREVER, `seed ${seed}: cannot reach the cage`);
    assert.ok(s.nav.distance(cage.path.at(-1)!, goal) < FOREVER, `seed ${seed}: cannot reach the guard from that bank`);
  }
});

test('cage: three fights at three stops and a far edge', () => {
  const s = level('3-1', 1), cage = s.w.platforms.find((p) => p.def === 'mines.cage')!, me = s.hero.actor();
  const stops = new Set<number>();
  s.place(me, cage.x, cage.z);
  for (let n = 0; n < 90 * 60 && !(cage.data.done && cage.at === cage.path.length - 1); n++) {
    me.hp = me.maxHp;
    if (!cage.moving && hypot(me.x - cage.x, me.z - cage.z) > 1) s.place(me, cage.x, cage.z);
    s.step(emptyInput());
    for (const a of s.w.actors) if (a.ai.group > 210 && a.team === 'foe' && !a.dead) {
      stops.add(a.ai.group);
      assert.ok(s.nav.distance(cage, a) < 12, 'stop foe unreachable');
      a.dead = true;
    }
  }
  assert.deepEqual([stops.size, cage.at], [3, cage.path.length - 1]);
});
