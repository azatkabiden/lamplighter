import assert from 'node:assert/strict';
import { test } from 'node:test';
import { status } from '../../../core/make.ts';
import { hypot, PI } from '../../../core/math.ts';
import { foeDamage, foeHealth } from '../../../data/formulas.ts';
import { emptyInput } from '../../examples/fight.ts';
import { foe, of, only, probe, run, strike, until, winding, zones } from '../probe.test.ts';
import { OPEN } from './shieldbearer.ts';

test('common foe table: weight, health, speed, damage, windup', () => {
  // docs/ENEMIES.md, "Common to all worlds". Growth by P is counted separately.
  const table = [
    ['rustle', 'small', 30, 4.2, 'rustle.bite', 9, 0.4], ['spitter', 'normal', 70, 3, 'spitter.spit', 10, 0.6],
    ['shieldbearer', 'normal', 110, 2.8, 'shieldbearer.push', 9, 0.7], ['candlesnuff', 'normal', 60, 3.2, 'candlesnuff.thread', 0, 0.8],
  ] as const;
  for (const [def, weight, hp, speed, id, damage, windup] of table) {
    const p = probe(), a = only(p, foe(p, def, def === 'spitter' ? 8 : def === 'candlesnuff' ? 7 : 1.6, 0)), mate = def === 'candlesnuff' ? foe(p, 'shieldbearer', 4, 2, 'sleep') : null;
    assert.deepEqual([a.weight, a.maxHp, a.speed], [weight, hp * foeHealth(1), speed]);
    assert.ok(until(p, () => a.action?.id === id, 8), def);
    assert.equal(of(p, 'windup').find((e) => e.actor === a.id)!.time, windup);
    if (mate) continue;
    assert.ok(until(p, () => of(p, 'hit').some((e) => e.source === a.id), 6), def);
    const dealt = of(p, 'hit').find((e) => e.source === a.id)!.amount;
    assert.ok(Math.abs(dealt - damage * foeDamage(1)) < 1e-6, `${def}: ${dealt}`);
  }
});

test('Rustle jumps up to 1.5 m: reaches from two and a half, walks at table speed', () => {
  const p = probe(), a = only(p, foe(p, 'rustle', 9, 0));
  let top = 0;
  assert.ok(until(p, () => { top = Math.max(top, hypot(a.vx, a.vz)); return !!a.action; }));
  assert.ok(Math.abs(top - 4.2) < 0.1, String(top));
  const x = a.x;
  assert.ok(until(p, () => a.action?.phase === 'tail'));
  run(p, 0.1);
  assert.ok(x - a.x > 0.3 && x - a.x <= 1.55, `jumped ${x - a.x}`);
});

test('Spitter keeps 7–10 m, projectile 9 m/s along the drawn strip, can be deflected', () => {
  const p = probe(), a = only(p, foe(p, 'spitter', 4, 0));
  run(p, 5);
  let min = 99, max = 0;
  run(p, 8, () => { const d = hypot(a.x, a.z); min = Math.min(min, d); max = Math.max(max, d); });
  assert.ok(min > 6 && max < 10.2, `${min}–${max}`);
  a.restUntil = 0;
  assert.ok(until(p, () => zones(p, a).length > 0 && a.action!.t > 0.5));
  const face = zones(p, a)[0].face;
  assert.ok(until(p, () => p.s.w.shots.some((o) => o.owner === a.id && !o.dead), 1));
  const o = p.s.w.shots.find((it) => it.owner === a.id)!;
  assert.ok(Math.abs(hypot(o.vx, o.vz) - 9) < 1e-6 && o.parry);
  assert.ok(Math.abs(o.vx * Math.sin(face) - o.vz * Math.cos(face)) < 1e-6);
});

test('Spitter stops tracking aim at the end of windup: can step away', () => {
  const p = probe(), a = winding(p, 'spitter', 8);
  run(p, 0.42);
  const face = a.action!.face;
  p.s.place(p.me, 0, 5);
  run(p, 0.1);
  assert.equal(a.action!.face, face);
});

test('Shieldbearer: blocks 80% in front, not behind, a heavy hit drops the shield for 3 s', () => {
  const p = probe(), a = foe(p, 'shieldbearer', 3, 0);
  a.hp = a.maxHp = 1000; a.face = PI; a.restUntil = 1e9;
  const front = { x: 0, z: 0 }, back = { x: 6, z: 0 }, hurt = (o: object, at: object): number => strike(p, a, { base: 100, critBonus: -1, ...o }, at as { x: number; z: number });
  assert.ok(Math.abs(hurt({}, front) - 20) < 1e-6);
  assert.ok(Math.abs(hurt({}, back) - 100) < 1e-6);
  assert.ok(Math.abs(hurt({ heavy: true }, front) - 100) < 1e-6, 'a breaking hit passes fully');
  run(p, 1 / 60);
  assert.ok(of(p, 'cue').some((e) => e.id === 'shieldbearer.open'));
  assert.ok(Math.abs(hurt({}, front) - 100) < 1e-6, 'shield down');
  p.s.place(p.me, 0, 0);
  run(p, OPEN - 0.1);
  a.face = PI;
  assert.ok(Math.abs(hurt({}, { x: a.x - 3, z: a.z }) - 100) < 1e-6, 'almost three seconds passed, shield still down');
  run(p, 0.1);
  a.face = PI;
  assert.ok(Math.abs(hurt({}, { x: a.x - 3, z: a.z }) - 20) < 1e-6, 'shield raised');
});

test("Shieldbearer: a frontal combo worth 25% health drops the shield for 3 s, a guard's shield holds", () => {
  for (const rank of ['plain', 'elite', 'guard'] as const) {
    const p = probe(), a = foe(p, 'shieldbearer', 3, 0);
    a.rank = rank; a.hp = a.maxHp = 1000; a.restUntil = 1e9;
    const push = (): number => { a.face = PI; const v = strike(p, a, { base: 100, critBonus: -1 }, { x: a.x - 3, z: a.z }); run(p, 1 / 60); return v; };
    const got = [push(), push(), push(), push()].map((v) => Math.round(v));
    assert.deepEqual(got, rank === 'guard' ? [20, 20, 20, 20] : [20, 20, 20, 100], rank);
    if (rank === 'guard') continue;
    run(p, OPEN);
    assert.equal(Math.round(push()), 20, 'raised again, count from zero');
  }
});

test('Shieldbearer turns slowly, a stunned one does not hold the shield', () => {
  const p = probe(), a = foe(p, 'shieldbearer', 3, 0);
  run(p, 0.1);
  a.face = PI; a.restUntil = 1e9;
  p.s.place(p.me, 6, 0.1);
  run(p, 0.5);
  assert.ok(Math.abs(Math.abs(a.face - PI) % (2 * PI)) < 1.3 || Math.abs(a.face + PI) < 1.3, String(a.face));
  a.hp = a.maxHp = 1000; a.face = 0;
  p.s.combat.status(a, status({ id: 'stun', time: 1, scripted: true }), p.me.id, 0);
  run(p, 1 / 60);
  assert.ok(Math.abs(strike(p, a, { base: 100, critBonus: -1 }, { x: a.x + 3, z: a.z }) - 100) < 1e-6);
});

test('Shieldbearer shoves', () => {
  const p = probe();
  winding(p, 'shieldbearer');
  run(p, 1);
  assert.ok(p.me.x < -1, `pushed by ${p.me.x}`);
});

test('Candlesnuff: every 6 s up to three threads, shield to healthy, 20% heal to wounded, none to self or guard', () => {
  const p = probe(), a = foe(p, 'candlesnuff', 6, 0), pack = [0, 1, 2, 3, 4].map((i) => foe(p, 'shieldbearer', 7, i * 1.5 - 3, 'sleep'));
  pack[4].rank = 'guard';
  for (const it of pack) it.restUntil = 1e9;
  a.data.next = 0;
  assert.ok(until(p, () => !!a.action, 1));
  const from = p.s.w.time;
  assert.equal(zones(p, a).filter((z) => z.def === 'thread').length, 3, 'threads visible');
  run(p, 0.9);
  assert.equal(pack.filter((it) => Math.abs(it.shield - it.maxHp * 0.2) < 1e-6).length, 3);
  assert.ok(pack[4].shield === 0 && a.shield === 0);
  pack[0].hp = 40;
  assert.ok(until(p, () => !a.action, 1));
  assert.ok(until(p, () => !!a.action, 8));
  assert.ok(Math.abs(p.s.w.time - from - 6) < 0.1, `after ${p.s.w.time - from}`);
  run(p, 0.9);
  assert.ok(Math.abs(pack[0].hp - 40 - pack[0].maxHp * 0.2) < 1e-6, String(pack[0].hp));
});

test('Candlesnuff helps an elite half as much', () => {
  const p = probe(), a = foe(p, 'candlesnuff', 6, 0), big = foe(p, 'shieldbearer', 7, 1, 'sleep');
  big.rank = 'elite'; big.restUntil = 1e9;
  a.data.next = 0;
  assert.ok(until(p, () => big.shield > 0, 3));
  assert.ok(Math.abs(big.shield - big.maxHp * 0.1) < 1e-6, String(big.shield));
});

test('flash tears threads and puts out the shadow shield', () => {
  const p = probe(), a = foe(p, 'candlesnuff', 9.5, 0), mate = foe(p, 'shieldbearer', 3, 1, 'sleep');
  mate.restUntil = 1e9;
  a.data.next = 0;
  assert.ok(until(p, () => !!a.action, 1));
  p.s.w.hero.flash = 100;
  p.s.step({ ...emptyInput(), pressed: ['flash'] });
  assert.equal(of(p, 'flash').length, 1);
  run(p, 1);
  assert.ok(of(p, 'cue').some((e) => e.id === 'candlesnuff.cut'));
  assert.equal(mate.shield, 0);
  mate.shield = 10; mate.shieldUntil = 1e9;
  p.s.place(mate, 5, 1);
  p.s.emit('flash', { actor: p.me.id, x: 0, z: 0, r: 7 } as never);
  run(p, 0.05);
  assert.equal(mate.shield, 0);
});
