import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Content } from '../../core/api.ts';
import { cos, hypot, sin } from '../../core/math.ts';
import { makeRng, range as rnd } from '../../core/rng.ts';
import { foeDamage } from '../../data/formulas.ts';
import { fly, meet } from './flight.ts';
import { dry, dummy, hurt, of, range, run, shot, sum, tap, UNIT, wear } from './stand.test.ts';

test('no skipping past a target at any speed, standing or running', () => {
  const s = range('bow'), r = makeRng(5, 'meet');
  for (let n = 0; n < 600; n++) {
    const face = rnd(r, -3, 3), d = rnd(r, 2, 9), speed = rnd(r, 5, 400), side = rnd(r, -0.45, 0.45);
    const a = dummy(s, cos(face) * d - sin(face) * side, sin(face) * d + cos(face) * side, { r: 0.35 });
    // Head-on, sideways or away: charge up to 13 m/s.
    const dash = n % 2 ? rnd(r, 0, 13) : 0, to = rnd(r, -3, 3);
    let time = 0, hit = false, passed = false;
    if (dash) s.nav.dash(a, a.x + cos(to) * dash, a.z + sin(to) * dash, 1, true);
    const it = shot(s, { face, speed, maxDist: 14, r: 0.15 });
    // Independent count: same flight in small tick fractions.
    while (!it.dead && time++ < 200) {
      const ax = it.x, az = it.z, id = it.id;
      const seen = run(s, 1), over = of(seen, 'shotEnd').find((e) => e.shot === id);
      hit ||= seen.some((e) => e.type === 'hit' && e.target === a.id);
      const ex = over ? over.x : it.x, ez = over ? over.z : it.z;
      if (!hit) for (let k = 0; k <= 200; k++) {
        const u = k / 200;
        if (hypot(ax + (ex - ax) * u - (a.px + (a.x - a.px) * u), az + (ez - az) * u - (a.pz + (a.z - a.pz) * u)) < 0.35 + 0.15 - 0.03 && !over) passed = true;
      }
      if (over) break;
    }
    assert.ok(!passed, `seed ${n}: passed through the target at ${speed.toFixed(0)} m/s`);
    if (!dash) assert.ok(hit, `seed ${n}: missed a standing target`);
    a.dead = true;
    run(s, 1);
  }
});

test('no skipping past a wall or its corner at any speed', () => {
  const s = range('bow'), r = makeRng(9, 'wall');
  for (let n = 0; n < 400; n++) {
    s.map.walls.length = 0;
    run(s, 1);
    const at = rnd(r, -3, 3), d = rnd(r, 2, 8), x = cos(at) * d, z = sin(at) * d, turn = rnd(r, -3, 3), len = rnd(r, 0, 2), thick = rnd(r, 0.05, 0.5);
    const w = { x, z, x2: x + cos(turn) * len, z2: z + sin(turn) * len, r: thick, low: false };
    if (hypot(w.x2, w.z2) < 1.5) continue;
    s.map.walls.push(w);
    // Slightly inside the corner: the riskiest case.
    const face = at + (rnd(r, -1, 1) * thick * 0.95) / d, speed = rnd(r, 5, 600);
    const id = shot(s, { face, speed, maxDist: 12 }).id;
    const over = of(run(s, 200, {}), 'shotEnd').find((e) => e.shot === id)!;
    assert.equal(over.why, 'wall', `seed ${n}, ${speed.toFixed(0)} m/s`);
    assert.ok(hypot(over.x, over.z) <= hypot(x, z) + thick + 2);
  }
});

test('a foe behind a wall is safe, a low wall does not stop projectiles', () => {
  const s = range('bow'), a = dummy(s, 5);
  s.map.walls.push({ x: 3, z: -1, x2: 3, z2: 1, r: 0.2, low: false });
  assert.deepEqual(hurt([...tap(s), ...run(s, 40)], a), []);
  s.map.walls[0] = { ...s.map.walls[0], low: true };
  s.map.walls.push({ x: 90, z: 90, x2: 90, z2: 90, r: 0.1, low: true });
  assert.deepEqual(hurt([...tap(s), ...run(s, 40)], a), [20]);
});

test('the arc flies over walls and foes', () => {
  const s = range('bow'), way = dummy(s, 3), at = dummy(s, 6);
  s.map.walls.push({ x: 4, z: -2, x2: 4, z2: 2, r: 0.3, low: false });
  shot(s, { total: 0.5, tx: 6, tz: 0, data: { area: 1 } });
  const seen = run(s, 40);
  assert.equal(way.hp, way.maxHp);
  assert.equal(at.maxHp - at.hp, 10);
  assert.equal(of(seen, 'shotEnd')[0].why, 'landed');
});

test('ricochet: off a wall along the normal, to a neighbor with reduced damage and secondary', () => {
  const s = range('bow');
  s.map.walls.push({ x: 5, z: -4, x2: 5, z2: 4, r: 0.5, low: false });
  const it = shot(s, { face: 0.5, bounce: 1, data: { share: 0.6 } }), vz = it.vz;
  run(s, 20);
  assert.ok(it.vx < 0 && it.vz === vz && it.mul === 0.6 && !it.dead && it.x < 4.51);
  s.map.walls.length = 0;
  run(s, 60);
  const a = dummy(s, 3), b = dummy(s, 5, 2);
  shot(s, { bounce: 1, data: { share: 0.6 } });
  const seen = run(s, 40);
  assert.deepEqual([a.maxHp - a.hp, b.maxHp - b.hp], [10, 6]);
  assert.deepEqual(of(seen, 'hit').map((e) => e.secondary), [false, true]);
  // No neighbor: normal end.
  b.dead = true;
  run(s, 1);
  shot(s, { bounce: 1, data: { share: 0.6 } });
  assert.equal(of(run(s, 40), 'shotEnd')[0].why, 'hit');
});

test('pierce: once each and exactly as many as stated', () => {
  const s = range('bow'), list = [2, 3, 4, 5].map((x) => dummy(s, x));
  shot(s, { pierce: 2, speed: 300 });
  run(s, 5);
  assert.deepEqual(list.map((a) => a.maxHp - a.hp), [10, 10, 10, 0]);
});

test('roll: the projectile flies on and hurts whoever is behind', () => {
  const s = range('bow'), me = s.hero.actor(), pal = dummy(s, -3, 0, { team: 'hero' });
  const it = shot(s, { team: 'foe', x: 4, face: Math.PI, owner: 0 });
  me.safeUntil = s.w.time + 0.3;
  const seen = run(s, 30);
  assert.equal(me.hp, me.maxHp);
  assert.equal(of(seen, 'blocked').filter((e) => e.target === me.id).length, 1);
  assert.equal(pal.maxHp - pal.hp, 10);
  assert.ok(it.dead || !s.w.shots.length);
  // Invulnerability ended while the projectile was inside: still dodged.
  shot(s, { team: 'foe', x: 1.5, face: Math.PI, speed: 2 });
  me.safeUntil = s.w.time + 0.6;
  run(s, 90);
  assert.equal(me.hp, me.maxHp);
});

test("reflection: flies back as another's, growth and shot count of the reflector", () => {
  const mirror: Content['perks'] = { 'try.mirror': { shotMeet(s, me, _p, it) { s.ranged.reflect(it, me); } } };
  const s = range('bow', { extra: [{ perks: mirror }] }), me = s.hero.actor(), foe = dummy(s, 5, 0, { power: 21 });
  s.addPerk(me, 'try.mirror');
  const it = shot(s, { team: 'foe', owner: foe.id, x: 5, face: Math.PI, blow: dry({ scale: 'foe' }), maxDist: 14 }), swing = it.swing;
  assert.ok(Math.abs(it.grown - foeDamage(21)) < 1e-9);
  const seen = run(s, 50);
  assert.equal(me.hp, me.maxHp);
  assert.ok(Math.abs(foe.maxHp - foe.hp - 10 * foeDamage(1)) < 1e-6, `${foe.maxHp - foe.hp}`);
  assert.equal(of(seen, 'blocked')[0].why, 'mirror');
  assert.notEqual(it.swing, swing);
  // Hero disc reflected by a foe: flies at the hero, the charge returns itself.
  s.dropPerk(me, 'try.mirror');
  s.addPerk(foe, 'try.mirror');
  wear(s, 'disc');
  s.w.hero.ammo = 3;
  tap(s);
  run(s, 60);
  assert.ok(me.hp < me.maxHp);
  assert.equal(s.w.shots.length, 0);
  run(s, 360);
  assert.equal(s.w.hero.ammo, 3);
});

test('one target takes no more than 120% from one shot with all shards', () => {
  const s = range('bow'), a = dummy(s, 3), me = s.hero.actor();
  const swing = s.newId(), from = { owner: me.id, swing, blow: dry({ scale: 'ranged', base: 20 }) };
  for (let n = 0; n < 5; n++) shot(s, { ...from, mul: 0.45, face: (n - 2) * 0.05 });
  assert.equal(sum(hurt(run(s, 30), a)), 24);
  const b = dummy(s, 0, 3);
  shot(s, { ...from, swing: 0, total: 0.2, tx: 0, tz: 3, data: { area: 1 } });
  assert.equal(sum(hurt(run(s, 30), b)), 20);
});

test('damage is baked: owner death, item swap and buffs in flight do not change it', () => {
  let bonus = 0.5;
  const s = range('bow', { extra: [{ perks: { 'try.add': { mods(_s, _me, _p, m) { m.rangedDamage += bonus; } } } }] }), a = dummy(s, 9);
  s.addPerk(s.hero.actor(), 'try.add');
  run(s, 1);
  tap(s);
  bonus = 0;
  wear(s, 'bow', 61);
  assert.deepEqual(hurt(run(s, 60), a), [30]);
  const foe = dummy(s, 6, 0, { power: 21 }), me = s.hero.actor();
  shot(s, { team: 'foe', owner: foe.id, x: 5, face: Math.PI, blow: dry({ scale: 'foe' }) });
  s.combat.kill(foe, me.id, 'try');
  const lost = of(run(s, 40), 'hit').find((e) => e.target === me.id)!;
  assert.ok(Math.abs(lost.amount - 10 * foeDamage(21)) < 1e-9);
  const lob = dummy(s, -6, 0, { power: 21 });
  me.hp = me.maxHp;
  shot(s, { team: 'foe', owner: lob.id, x: -6, blow: dry({ scale: 'foe' }), total: 0.6, tx: 0, tz: 0, data: { area: 2 } });
  s.combat.kill(lob, me.id, 'try');
  assert.ok(Math.abs(of(run(s, 60), 'hit').find((e) => e.target === me.id)!.amount - 10 * foeDamage(21)) < 1e-9);
});

test('foe projectiles slow with foes, yours do not', () => {
  const s = range('bow');
  s.w.env.foeTempo = 0.5;
  const foe = shot(s, { team: 'foe', x: 5, z: 5 }), own = shot(s, { x: 5, z: 7 });
  run(s, 6);
  assert.ok(Math.abs(foe.x - 6) < 1e-9 && Math.abs(own.x - 7) < 1e-9);
});

test('prop: hears a hit with damage, a solid one stops, a flimsy one lets through', () => {
  const got: number[] = [];
  const s = range('bow', { extra: [{ props: { bell: { hit(_s, _p, h) { got.push(h.amount / UNIT); } } } }] }), a = dummy(s, 6), by = dummy(s, 3.3, 0.6);
  const p = s.level.prop('bell', 3, 0);
  by.layer = 'under';
  assert.deepEqual(hurt([...tap(s), ...run(s, 40)], a), [20]);
  assert.equal(got.length, 1);
  assert.ok(Math.abs(got[0] - 20) < 1e-9);
  p.solid = true;
  assert.deepEqual(hurt([...tap(s), ...run(s, 40)], a), []);
  assert.equal(got.length, 2);
});

test('a shard born in flight waits for the next step, the chain is not endless in one step', () => {
  const s = range('bow', { extra: [{ shots: { split: { end(it, o) { it.ranged.fire({ def: 'split', owner: 0, team: 'hero', x: o.x, z: o.z, face: 0, speed: 20, maxDist: 0.01, blow: o.blow }); } } } }] });
  shot(s, { def: 'split', maxDist: 0.01 });
  const seen = run(s, 10);
  assert.equal(of(seen, 'shot').length, 10);
});

test('in a mixed-height crowd exactly those found by full search are hit', () => {
  const r = makeRng(3, 'crowd');
  let hits = 0;
  for (let n = 0; n < 60; n++) {
    const s = range('bow'), list = [];
    s.w.props.length = 0;
    for (let i = 0; i < 40; i++) list.push(dummy(s, rnd(r, -9, 9), rnd(r, -9, 9), { r: i % 10 ? rnd(r, 0.2, 0.6) : rnd(r, 1, 2.5) }));
    // Stand still: only selection is checked, no crush or steps.
    for (const a of list) { a.px = a.x; a.pz = a.z; }
    for (let shots = 0; shots < 10; shots++) {
      const x = rnd(r, -9, 9), z = rnd(r, -9, 9), face = rnd(r, -3, 3), d = 8;
      const it = shot(s, { x, z, face, speed: rnd(r, 5, 300), maxDist: d, pierce: 99, ghost: true });
      s.w.shots.splice(0, s.w.shots.length, it);
      for (let k = 0; k < 200 && !it.dead; k++) fly(s, 1 / 60);
      const dx = cos(face) * d, dz = sin(face) * d;
      const all: number[] = list.filter((a) => meet(x - a.x, z - a.z, dx, dz, a.r + it.r, a.r) >= 0).map((a) => a.id);
      assert.deepEqual([...it.hits].sort((a, b) => a - b), all, `seed ${n}, shot ${shots}`);
      hits += all.length;
    }
  }
  assert.ok(hits > 100, `${hits}`);
});
