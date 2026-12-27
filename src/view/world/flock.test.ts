import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Ground, Spot } from '../../core/types.ts';
import { APART, flockSpots } from './flock.ts';
import { makeShores } from './shores.ts';

const water = (x: number, z: number, hw: number, hd: number, face = 0): Ground => ({ kind: 'deep', x, z, hw, hd, face, level: 0 });

test('firefly flocks: by the shore and lantern, not up close, none over mid pond or dry land', () => {
  const grounds = [water(0, 0, 9, 6, 0.4), water(40, 0, 3, 3)], shores = makeShores({ grounds }), spots = [{ kind: 'lantern', x: 20, z: 20, tags: [] }, { kind: 'loot', x: -30, z: 20, tags: [] }] as unknown as Spot[];
  const all = flockSpots({ grounds, spots }, shores);
  assert.ok(all.length >= 7 && all.some((f) => f.x === 20) && !all.some((f) => f.x === -30));
  for (const [i, f] of all.entries()) {
    assert.ok(f.r > 1 && f.r < 3);
    for (const o of all.slice(i + 1)) assert.ok(Math.hypot(f.x - o.x, f.z - o.z) >= APART);
    if (f.x !== 20) assert.ok(Math.abs(shores.edge(f.x, f.z)) < 1.5, `${f.x},${f.z}: ${shores.edge(f.x, f.z)}`);
  }
});

test('forest pond: the step is smoothed both ways, shore differs from sim by under a meter', () => {
  // pond in strips, as the map cuts it, with a ledge
  const grounds = [...[-3, -1, 1].map((z) => water(0, z, 8, 1)), ...[3, 5].map((z) => water(3, z, 5, 1))], s = makeShores({ grounds }, true);
  const sim = (x: number, z: number): number => Math.max(...grounds.map((g) => { const a = Math.abs(x - g.x) - g.hw, b = Math.abs(z - g.z) - g.hd; return -Math.hypot(Math.max(a, 0), Math.max(b, 0)) - Math.min(Math.max(a, b), 0); }));
  let wet = 0;
  for (let x = -12; x <= 12; x += 0.5) for (let z = -8; z <= 10; z += 0.5) {
    const d = s.depth(x, z, 0), deep = sim(x, z);
    if (deep > 0.95) { wet++; assert.ok(d > 0.05, `sim water ${x},${z}: ${d}`); }
    if (deep < -1.15) assert.equal(d, 0, `sim land ${x},${z}: ${d}`);
  }
  assert.ok(wet > 100);
  const at = (x: number, z: number): boolean => s.depth(x, z, 0) > 0.01;
  assert.ok(!at(7.8, 5.8) && !at(-7.8, -3.8), 'outer corner cut'); assert.ok(at(-2.2, 2.2), 'inner corner filled');
  // islands and bridges over water remain
  const isle = makeShores({ grounds: [water(0, 0, 10, 8), { ...water(0, 0, 1.5, 1.4), kind: 'floor', level: 1e9 }] }, true);
  assert.equal(isle.depth(0, 0, 0), 0); assert.ok(isle.depth(3.5, 0, 0) > 0.1);
});
