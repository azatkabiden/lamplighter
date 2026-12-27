import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { starter } from '../../src/sim/loot/index.ts';
import { createSim, newProfile } from '../../src/sim/sim.ts';
import { makePlan, ROW, scatter } from '../../src/view/stage/plan.ts';
import { placeModels } from '../../src/view/stage/fill.ts';
import { look } from '../../src/view/worlds/forest/index.ts';

const place = look.places!.forest!;
const mapOf = (level: string) => createSim({ kind: 'campaign', level, difficulty: 'dusk', power: 1, seed: 1, conditions: [] } as never, starter(newProfile())).map;
const levels = ['1-1', '1-2', '1-3'].map(mapOf);

/** All model names from the description, at any depth. */
function names(v: unknown, out = new Set<string>()): Set<string> {
  if (typeof v === 'string') { if (/^(forest|common)\/[\w-]+$/.test(v)) out.add(v); } else if (v && typeof v === 'object') Object.values(v).forEach((x) => names(x, out));
  return out;
}

test('every model in the forest description is baked', () => {
  const all = names(look);
  for (const m of placeModels(place)) all.add(m);
  assert.ok(all.size > 60);
  assert.deepEqual([...all].filter((m) => !existsSync(`public/models/${m}.bin`)), []);
});

test('every decoration mark on forest maps has a look', () => {
  const known = new Set([...Object.keys(look.decor ?? {}), ...Object.keys(look.walls ?? {})]);
  const tags = new Set(levels.flatMap((m) => m.spots.filter((s) => s.kind === 'decor').flatMap((s) => s.tags)).filter((t) => t.startsWith('forest.')));
  assert.ok(tags.size > 10);
  assert.deepEqual([...tags].filter((t) => !known.has(t)), []);
});

test('trees do not grow on road, in water or mid-clearing, nor grass on the bridge deck', () => {
  for (const map of levels) {
    const plan = makePlan(map), bridges = map.spots.filter((s) => s.tags.includes('forest.bridge'));
    assert.ok(bridges.length > 0);
    place.scatter!.forEach((l, n) => {
      const rows = scatter(plan, l, 1 + n * 31, 1);
      for (let i = 0; i < rows.length; i += ROW) {
        const x = rows[i], z = rows[i + 1];
        if ((l.height ?? 1) > 3) {
          assert.ok(plan.at(plan.road, x, z) > 1.2 && plan.at(plan.water, x, z) > 0, `tree on road or in water: ${x} ${z}`);
          assert.ok(plan.at(plan.wall, x, z) < 0.3 || plan.at(plan.outside, x, z) > 0, `tree in the clearing: ${x} ${z}`);
        }
        if (l.grass) for (const b of bridges) assert.ok(Math.hypot(x - b.x, z - b.z) > 1.2, `grass on the bridge: ${x} ${z}`);
      }
    });
  }
});

test('one seed gives the same scatter', () => {
  const plan = makePlan(levels[0]), l = place.scatter![0];
  assert.deepEqual(scatter(plan, l, 7, 3), scatter(plan, l, 7, 3));
  assert.notDeepEqual(scatter(plan, l, 7, 3), scatter(plan, l, 8, 3));
});
