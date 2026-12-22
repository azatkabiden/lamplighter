import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSim, newProfile } from '../sim.ts';
import type { GameMap } from '../../core/types.ts';
import { mapOf, wall, yard } from './proving.ts';

const start = (map: GameMap) => createSim({ kind: 'trial', level: 'test', difficulty: 'dusk', power: 1, seed: 1, conditions: [] }, newProfile(), { modules: yard(map) });
const near = (a: { x: number; z: number }, x: number, z: number): void => assert.ok(Math.abs(a.x - x) < 1e-9 && Math.abs(a.z - z) < 1e-9, `нормаль (${a.x}, ${a.z}), ждали (${x}, ${z})`);

test('край карты: нормаль внутрь и вблизи, и ровно на нём, и чуть за ним', () => {
  const s = start(mapOf(10, 8)), { x0, z0, x1, z1 } = s.map.bounds;
  const sides = [[x0, 1, 1, 0], [x1, 1, -1, 0], [1, z0, 0, 1], [1, z1, 0, -1]];
  for (const [x, z, nx, nz] of sides) for (const gap of [2, 1e-3, 0, -1e-12]) {
    // Наружу прямо и наискось, по обе стороны.
    for (const tilt of [-2, 0, 2]) {
      const ax = x + nx * gap, az = z + nz * gap;
      const k = s.nav.ray(ax, az, ax - nx * 4 + nz * tilt, az - nz * 4 + nx * tilt, false);
      assert.ok(Math.abs(k - Math.max(0, gap) / 4) < 1e-9, `доля ${k} при зазоре ${gap}`);
      near(s.nav.normal(), nx, nz);
    }
    assert.equal(s.nav.ray(x, z, x + nx * 3, z + nz * 3, false), 1, 'внутрь путь свободен');
    assert.equal(s.nav.ray(x, z, x + nz * 2, z + nx * 2, false), 1, 'вдоль края путь свободен');
  }
});

test('углы карты: отвечает сторона, в которую бьют прямее', () => {
  const s = start(mapOf(10, 8)), { x0, z0, x1, z1 } = s.map.bounds;
  for (const x of [x0, x1]) for (const z of [z0, z1]) {
    const ix = x === x0 ? 1 : -1, iz = z === z0 ? 1 : -1;
    for (const back of [0, 1]) {
      const from = (ux: number, uz: number) => s.nav.ray(x + ux * back, z + uz * back, x - ux * 3, z - uz * 3, false);
      from(ix * 2, iz); near(s.nav.normal(), ix, 0);
      from(ix, iz * 2); near(s.nav.normal(), 0, iz);
    }
    assert.equal(s.nav.ray(x, z, x + ix * 3, z + iz * 2, false), 1, 'из угла внутрь');
    // Скользит вдоль одной стороны и упирается в другую.
    assert.equal(s.nav.ray(x, z, x + ix * 2, z - iz, false), 0);
    near(s.nav.normal(), 0, iz);
  }
});

test('луч: стена, низкий забор, торец и старт внутри стены', () => {
  const s = start(mapOf(10, 8, [wall(2, -3, 2, 3, 0.3), wall(-2, -3, -2, 3, 0.2, true)]));
  assert.ok(Math.abs(s.nav.ray(0, 0, 4, 0, false) - 1.7 / 4) < 1e-9);
  near(s.nav.normal(), -1, 0);
  assert.equal(s.nav.ray(0, 0, -4, 0, false), 1, 'поверх низкого видно');
  assert.ok(s.nav.ray(0, 0, -4, 0, true) < 1);
  near(s.nav.normal(), 1, 0);
  s.nav.ray(2, 6, 2, 0, false);
  near(s.nav.normal(), 0, 1);
  assert.equal(s.nav.ray(2, 0, 4, 0, false), 0);
  near(s.nav.normal(), -1, 0);
});
