/** Кто ходит роем, выходит только целыми роями, а бои остаются по норме. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { data } from '../../data/index.ts';
import { byId } from '../../data/units.ts';
import { LEVEL } from '../../data/rules.ts';
import { sampleOf } from '../../data/worlds/sample/index.ts';
import { build } from './build.ts';

test('Головастики в топях выходят роями по шесть', () => {
  const bank = { ...data, pieces: byId(sampleOf('swamp')) }, pack = data.foes.golovastik.numbers.swarm;
  for (const level of ['2-1', '2-2', '2-3']) for (let seed = 1; seed <= 30; seed++) {
    const map = build({ kind: 'campaign', level, difficulty: 'dusk', power: 10, seed, conditions: [] }, bank), waves = new Map<string, string[]>();
    for (const p of map.spots) {
      if (p.kind !== 'foe') continue;
      const key = p.tags.filter((t) => t.startsWith('room=') || t.startsWith('wave=')).join(), list = waves.get(key) ?? [];
      waves.set(key, list);
      list.push(p.tags[1]);
    }
    let all = 0;
    for (const list of waves.values()) {
      const n = list.filter((id) => id === 'golovastik').length;
      all += n;
      assert.ok(n % pack === 0, `${level} зерно ${seed}: в бою ${n}`);
      assert.ok(list.length >= LEVEL.fight[0] && list.length <= LEVEL.fight[1], `${level} зерно ${seed}: врагов в бою ${list.length}`);
      assert.ok(new Set(list).size <= 4);
    }
    assert.ok(all >= 3 * pack, `${level} зерно ${seed}: всего ${all}`);
  }
});
