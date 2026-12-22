import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cos, hypot, sin, TAU } from '../../core/math.ts';
import { chance, makeRng, range } from '../../core/rng.ts';
import type { Actor } from '../../core/types.ts';
import { emptyInput } from '../examples/fight.ts';
import { createSim, newProfile } from '../sim.ts';
import { arena, crowdIn, distance, maze, water, yard } from './proving.ts';

/** Всё сразу: стены растут прямо на существах, толчки, рывки, сорванные прыжки, вода у стен. */
export function storm(seed: number, steps: number): { bad: string[]; deep: number; falls: number; own: number; raised: number } {
  const rng = makeRng(seed, 'storm'), map = seed % 2 ? maze(rng) : arena(rng);
  for (let i = 0; i < 5; i++) map.grounds.push(water(range(rng, map.bounds.x0, map.bounds.x1), range(rng, map.bounds.z0, map.bounds.z1), range(rng, 0.8, 2), range(rng, 0.8, 2), { face: range(rng, 0, TAU) }));
  const s = createSim({ kind: 'trial', level: 'test', difficulty: 'dusk', power: 1, seed, conditions: [] }, newProfile(), { modules: yard(map) });
  const h = s.hero.actor(), at = s.nav.nearest(0, 0, 0.8), out = { bad: [] as string[], deep: 0, falls: 0, own: 0, raised: 0 };
  s.place(h, at.x, at.z);
  const all: Actor[] = [h, ...crowdIn(s, rng, 25)], pushed = new Map<number, number>(), was = new Map<number, { x: number; z: number; free: boolean }>(), input = emptyInput();
  for (const a of all) { a.weight = 'normal'; a.maxHp = a.hp = 1e9; }
  let fell = -999;
  for (let n = 0; n < steps; n++) {
    // Герой чаще у воды: туда и ведём.
    if (n % 90 === 0) { const g = map.grounds[Math.floor(range(rng, 0, map.grounds.length))]; Object.assign(h.move, { mode: 'to', x: g.x, z: g.z, stop: 0 }); }
    for (const a of all) {
      was.set(a.id, { x: a.x, z: a.z, free: a.layer === 'ground' });
      if (chance(rng, 0.02)) { const t = range(rng, 0, TAU); Object.assign(a.move, chance(rng, 0.5) ? { mode: 'dir', x: cos(t), z: sin(t) } : { mode: 'to', x: range(rng, map.bounds.x0, map.bounds.x1), z: range(rng, map.bounds.z0, map.bounds.z1), stop: 0.5 }); }
      if (chance(rng, 0.002)) { const t = range(rng, 0, TAU), v = range(rng, 5, 60); a.kx = cos(t) * v; a.kz = sin(t) * v; pushed.set(a.id, n); }
      if (chance(rng, 0.001) && !a.drive) s.nav.dash(a, a.x + range(rng, -4, 4), a.z + range(rng, -4, 4), 0.25);
      if (chance(rng, 0.001) && a.layer === 'ground') s.nav.leap(a, a.x + range(rng, -6, 6), a.z + range(rng, -6, 6), 0.4);
      if (a.drive?.mode === 'leap' && chance(rng, 0.02)) a.drive = null;
      if (a.drive) pushed.set(a.id, n);
    }
    if (chance(rng, 0.03)) {
      const a = all[Math.floor(range(rng, 0, all.length))], t = range(rng, 0, TAU), x = a.x + range(rng, -0.5, 0.5), z = a.z + range(rng, -0.5, 0.5);
      s.level.wall({ def: 'seed', x: x - cos(t), z: z - sin(t), x2: x + cos(t), z2: z + sin(t), until: s.w.time + 1.5 });
      out.raised++;
    }
    for (const w of s.w.walls) if (w.until <= s.w.time) w.dead = true;
    s.step(input);
    for (const e of s.events) if (e.type === 'fall') {
      out.falls++;
      // Герой сам волен упасть, но не в первые полсекунды после возврата.
      if (e.actor === h.id) { if (n - fell < 30 && (pushed.get(h.id) ?? -1) < fell) out.bad.push(`${seed}:${n} герой упал снова через ${n - fell}`); fell = n; }
      // Враг падает только от толчка или рывка.
      if (e.actor !== h.id && n - (pushed.get(e.actor) ?? -999) > 90) { out.own++; out.bad.push(`${seed}:${n} сам упал ${e.actor}`); }
    }
    for (const a of all) {
      const p = was.get(a.id)!;
      if (a.layer !== 'ground') continue;
      let deep = 0;
      for (const w of map.walls) deep = Math.max(deep, a.r + w.r - distance(w, a.x, a.z));
      if (deep > 0.02) out.bad.push(`${seed}:${n} #${a.id} r ${a.r} в стене на ${deep.toFixed(2)} (${a.x.toFixed(2)}, ${a.z.toFixed(2)}), был (${p.x.toFixed(2)}, ${p.z.toFixed(2)}) ${p.free ? 'на земле' : 'летел'}`);
      out.deep = Math.max(out.deep, deep);
      if (!p.free || s.events.some((e) => e.type === 'fall' && e.actor === a.id)) continue;
      // Середина не перескочила ось стены: на шаг мельче метра это видно по отрезку.
      if (hypot(a.x - p.x, a.z - p.z) < 1.5 + a.r) for (const w of map.walls) if (crosses(p, a, w)) out.bad.push(`${seed}:${n} #${a.id} сквозь стену из (${p.x.toFixed(2)}, ${p.z.toFixed(2)}) в (${a.x.toFixed(2)}, ${a.z.toFixed(2)})`);
    }
  }
  return out;
}
function crosses(p: { x: number; z: number }, q: { x: number; z: number }, w: { x: number; z: number; x2: number; z2: number }): boolean {
  const side = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number): number => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
  return side(p.x, p.z, q.x, q.z, w.x, w.z) * side(p.x, p.z, q.x, q.z, w.x2, w.z2) < 0 && side(w.x, w.z, w.x2, w.z2, p.x, p.z) * side(w.x, w.z, w.x2, w.z2, q.x, q.z) < 0;
}

test('буря: никто не в стене, не сквозь стену и сам не в воде', () => {
  let falls = 0, raised = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const t = storm(seed, 1200);
    falls += t.falls; raised += t.raised;
    assert.deepEqual(t.bad.slice(0, 5), []);
  }
  assert.ok(falls > 50 && raised > 500, `падений ${falls}, стен ${raised}`);
});
