import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameMap } from '../../core/types.ts';
import { makeShores } from '../world/shores.ts';
import { makeLand } from './ground.ts';
import { makePlan } from './plan.ts';

/** Пропасть 10 × 12 м, поперёк неё мост шириной 4 м. */
function chasm(deck: boolean) {
  const rect = (kind: string, hw: number, hd: number) => ({ kind, x: 0, z: 0, hw, hd, face: 0, level: 0 });
  const map = { bounds: { x0: -20, z0: -20, x1: 20, z1: 20 }, pieces: [], walls: [], spots: [], grounds: [rect('pit', 5, 6), ...(deck ? [rect('floor', 5, 2)] : [])] } as unknown as GameMap;
  return makeLand(makePlan(map), makeShores(map), map.grounds);
}

test('мост над пропастью стоит вровень с краями, а земля под ним уходит вниз', () => {
  const land = chasm(true), low = Math.min(...land.tiles.flatMap((t) => [...t.group.position].filter((_, i) => i % 4 === 1)));
  for (let x = -5; x <= 5; x += 0.25) for (const z of [-1.9, -1, 0, 1, 1.9]) {
    assert.ok(land.height(x, z) > -0.3, `доска в (${x}, ${z}) на высоте ${land.height(x, z)}`);
    assert.ok(land.walk(x, z) > -0.3, `ноги в (${x}, ${z}) на высоте ${land.walk(x, z)}`);
  }
  assert.ok(land.height(0, 4) < -5 && land.walk(0, 4) < -5, 'рядом с мостом пропасть');
  assert.equal(low, Math.min(...chasm(false).tiles.flatMap((t) => [...t.group.position].filter((_, i) => i % 4 === 1))));
  assert.ok(chasm(false).height(0, 0) < -5, 'без моста и посередине пропасть');
});
