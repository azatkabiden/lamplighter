import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import { clamp, hypot } from '../../core/math.ts';
import type { Prop } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { emptyInput } from '../examples/fight.ts';
import { useGap } from '../hero/move.ts';
import { starter } from '../loot/index.ts';
import { createSim, newProfile } from '../sim.ts';

/** Gap from object edge at which E must reach, m. */
const GAP = 1.15;

/** Distance from a point to object edge: for a cart it's a wall standing exactly on it, for others a circle of radius r. */
function bodyOf(s: Sim, p: Prop): (x: number, z: number) => number {
  const own = s.w.walls.filter((w) => !w.dead && hypot((w.x + w.x2) / 2 - p.x, (w.z + w.z2) / 2 - p.z) < 0.1);
  if (!own.length) return (x, z) => hypot(x - p.x, z - p.z) - p.r;
  return (x, z) => Math.min(...own.map((w) => {
    const dx = w.x2 - w.x, dz = w.z2 - w.z, t = clamp(((x - w.x) * dx + (z - w.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return hypot(x - w.x - dx * t, z - w.z - dz * t) - w.r;
  }));
}

test('E reaches every object from any open side: all levels and camp', () => {
  const bad = new Map<string, string>(), met = new Set<string>();
  for (const [level, def] of [...Object.entries(data.levels), ['camp', { number: 15 }] as const]) {
    for (const seed of [1, 2, 3, 4]) {
      const profile = starter(newProfile());
      profile.beacons.dusk = def.number;
      const s = createSim({ kind: level === 'camp' ? 'camp' : 'campaign', level, difficulty: 'dusk', power: 1, seed, conditions: [] }, profile);
      s.step(emptyInput());
      for (const a of s.w.actors) if (a !== s.hero.actor()) a.dead = true;
      const me = s.hero.actor();
      for (const p of s.w.props) {
        if (!s.reg.props[p.def]?.use) continue;
        met.add(p.def);
        const body = bodyOf(s, p);
        for (let k = 0; k < 24; k++) {
          const c = Math.cos((k * Math.PI) / 12), n = Math.sin((k * Math.PI) / 12);
          // Can't peek in from outside: go from the object, the first free spot must be right against it.
          let touched = false;
          for (let d = 0; d < 6; d += 0.1) {
            const x = p.x + c * d, z = p.z + n * d, gap = body(x, z) - me.r;
            if (gap > GAP) break;
            if (gap < 0 || !s.nav.free(x, z, me.r)) { if (touched) break; continue; }
            if (!touched && gap > 0.35) break;
            touched = true;
            me.x = x; me.z = z;
            if (useGap(s, me, p) === Infinity) bad.set(p.def, `${level}, seed ${seed}: side ${k * 15}°, ${gap.toFixed(2)} m from edge`);
          }
        }
      }
    }
  }
  for (const id of ['chest', 'lever', 'rest', 'forest.lift', 'swamp.bell', 'swamp.rescue', 'mines.rescue', 'mines.signal', 'pass.rescue', 'city.tram-light']) assert.ok(met.has(id), `not met ${id}`);
  assert.deepEqual(Object.fromEntries(bad), {});
});
