import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSim, newProfile } from '../sim.ts';
import type { GameMap } from '../../core/types.ts';
import { mapOf, wall, yard } from './proving.ts';

const start = (map: GameMap) => createSim({ kind: 'trial', level: 'test', difficulty: 'dusk', power: 1, seed: 1, conditions: [] }, newProfile(), { modules: yard(map) });
const near = (a: { x: number; z: number }, x: number, z: number): void => assert.ok(Math.abs(a.x - x) < 1e-9 && Math.abs(a.z - z) < 1e-9, `normal (${a.x}, ${a.z}), expected (${x}, ${z})`);

test('map edge: normal points inward near it, exactly on it and slightly past', () => {
  const s = start(mapOf(10, 8)), { x0, z0, x1, z1 } = s.map.bounds;
  const sides = [[x0, 1, 1, 0], [x1, 1, -1, 0], [1, z0, 0, 1], [1, z1, 0, -1]];
  for (const [x, z, nx, nz] of sides) for (const gap of [2, 1e-3, 0, -1e-12]) {
    // Outward straight and diagonally, on both sides.
    for (const tilt of [-2, 0, 2]) {
      const ax = x + nx * gap, az = z + nz * gap;
      const k = s.nav.ray(ax, az, ax - nx * 4 + nz * tilt, az - nz * 4 + nx * tilt, false);
      assert.ok(Math.abs(k - Math.max(0, gap) / 4) < 1e-9, `share ${k} with gap ${gap}`);
      near(s.nav.normal(), nx, nz);
    }
    assert.equal(s.nav.ray(x, z, x + nx * 3, z + nz * 3, false), 1, 'path inward is clear');
    assert.equal(s.nav.ray(x, z, x + nz * 2, z + nx * 2, false), 1, 'path along the edge is clear');
  }
});

test('map corners: the side hit more squarely answers', () => {
  const s = start(mapOf(10, 8)), { x0, z0, x1, z1 } = s.map.bounds;
  for (const x of [x0, x1]) for (const z of [z0, z1]) {
    const ix = x === x0 ? 1 : -1, iz = z === z0 ? 1 : -1;
    for (const back of [0, 1]) {
      const from = (ux: number, uz: number) => s.nav.ray(x + ux * back, z + uz * back, x - ux * 3, z - uz * 3, false);
      from(ix * 2, iz); near(s.nav.normal(), ix, 0);
      from(ix, iz * 2); near(s.nav.normal(), 0, iz);
    }
    assert.equal(s.nav.ray(x, z, x + ix * 3, z + iz * 2, false), 1, 'from a corner inward');
    // Slides along one side and hits the other.
    assert.equal(s.nav.ray(x, z, x + ix * 2, z - iz, false), 0);
    near(s.nav.normal(), 0, iz);
  }
});

test('ray: wall, low fence, end face and start inside a wall', () => {
  const s = start(mapOf(10, 8, [wall(2, -3, 2, 3, 0.3), wall(-2, -3, -2, 3, 0.2, true)]));
  assert.ok(Math.abs(s.nav.ray(0, 0, 4, 0, false) - 1.7 / 4) < 1e-9);
  near(s.nav.normal(), -1, 0);
  assert.equal(s.nav.ray(0, 0, -4, 0, false), 1, 'visible over the low one');
  assert.ok(s.nav.ray(0, 0, -4, 0, true) < 1);
  near(s.nav.normal(), 1, 0);
  s.nav.ray(2, 6, 2, 0, false);
  near(s.nav.normal(), 0, 1);
  assert.equal(s.nav.ray(2, 0, 4, 0, false), 0);
  near(s.nav.normal(), -1, 0);
});
