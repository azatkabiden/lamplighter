import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Zone } from '../../core/types.ts';
import { blankZone, blow, inside, shape } from '../../core/make.ts';
import { makeRng, range } from '../../core/rng.ts';
import { mapOf, wall, yard } from '../../sim/nav/proving.ts';
import { createSim, newProfile } from '../../sim/sim.ts';
import { walled } from '../../sim/combat/cover.ts';
import { makeShade, shades } from '../../view/fx/shade.ts';

const rnd = makeRng(5, 'shade'), num = (a: number, b: number): number => range(rnd, a, b);

test('zone art at a wall matches damage: a hit body touches the drawing, nothing behind the wall', () => {
  let hidden = 0, open = 0;
  const odd: string[] = [];
  for (let k = 0; k < 60; k++) {
    const walls = Array.from({ length: 3 }, () => { const x = num(-4, 4), z = num(-4, 4), a = num(0, 6.28), l = num(0.5, 4); return wall(x, z, x + Math.cos(a) * l, z + Math.sin(a) * l, 0.3, num(0, 1) < 0.3); });
    if (walls.some((w) => { const dx = w.x2 - w.x, dz = w.z2 - w.z, q = Math.max(0, Math.min(1, -(w.x * dx + w.z * dz) / (dx * dx + dz * dz))); return Math.hypot(w.x + dx * q, w.z + dz * q) < w.r + 0.5; })) continue;
    const s = createSim({ kind: 'trial', level: 'test', difficulty: 'dusk', power: 1, seed: 1, conditions: [] }, newProfile(), { modules: yard(mapOf(30, 30, walls)) }), h = s.hero.actor();
    const line = k % 2 === 1, face = num(0, 6.28), form = line ? shape({ kind: 'line', len: 6, w: 1 }) : shape({ r: 5 });
    const zone: Zone = Object.assign(blankZone(), { shape: form, face, team: 'foe', blow: blow({ tag: 't', base: 1 }) }), shade = makeShade(walls), row = shade.fit(s.w, zone, 0, 0, face, -1);
    const lit = (x: number, z: number): boolean => { const c = Math.cos(face), n = Math.sin(face); return line ? shade.lit(row, true, 1, x * c + z * n, z * c - x * n) : shade.lit(row, false, 0, x, z); };
    for (let i = 0; i < 150; i++) {
      h.x = num(-5, 5); h.z = num(-5, 5);
      if (!inside(form, 0, 0, face, h.x, h.z, h.r) || !s.nav.free(h.x, h.z, h.r)) continue;
      // Body points that lie on the picture.
      let seen = 0;
      for (let q = 0; q < 200; q++) { const a = q * 2.4, d = Math.sqrt(q / 200) * (h.r + 0.05), x = h.x + Math.cos(a) * d, z = h.z + Math.sin(a) * d; if (inside(form, 0, 0, face, x, z, 0) && lit(x, z)) seen++; }
      const shut = walled(s, form, 0, 0, face, h), where = `${k}: ${h.x.toFixed(2)}, ${h.z.toFixed(2)}, visible ${seen}`;
      if (shut) { hidden++; if (seen > 90) odd.push(`covered, but the drawing is under it ${where}`); } else { open++; if (!seen) odd.push(`hurts where nothing is drawn ${where}`); }
    }
  }
  // A gap thinner than a ray and an edge-only touch: a rarity, not the rule.
  assert.ok(odd.length < 0.005 * (hidden + open), odd.join('\n'));
  assert.ok(hidden > 100 && open > 300, `${hidden} ${open}`);
});

test('shadow row needed only at a wall, comes back and agrees with a grown wall', () => {
  const s = createSim({ kind: 'trial', level: 'test', difficulty: 'dusk', power: 1, seed: 1, conditions: [] }, newProfile(), { modules: yard(mapOf(30, 30)) });
  const zone = Object.assign(blankZone(), { shape: shape({ r: 3 }), team: 'foe' }), shade = makeShade([]);
  assert.equal(shades(zone), false);
  zone.data.shade = 1;
  assert.equal(shades(zone), true);
  assert.equal(shade.fit(s.w, zone, 0, 0, 0, -1), -1);
  s.level.wall({ def: 'gate', x: 1.5, z: -9, x2: 1.5, z2: 9 });
  const row = shade.fit(s.w, zone, 0, 0, 0, -1);
  assert.ok(row >= 0 && shade.changed() && !shade.changed());
  assert.deepEqual([shade.lit(row, false, 0, 1, 0), shade.lit(row, false, 0, 2.5, 0), shade.lit(row, false, 0, -2.5, 0)], [true, false, true]);
  for (const w of s.w.walls) w.dead = true;
  assert.equal(shade.fit(s.w, zone, 0, 0, 0, row), -1);
});
