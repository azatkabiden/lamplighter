import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { ZoneSpec } from '../../core/api.ts';
import { PI } from '../../core/math.ts';
import { blankShot, blankZone } from '../../core/make.ts';
import { foeDamage } from '../../data/formulas.ts';
import { quiet } from '../examples/fight.ts';
import { loadSim } from '../sim.ts';
import { arena, dummy, near, plain, run } from './probe.test.ts';

const zone = (s: Sim, o: Partial<ZoneSpec>) => s.addZone({ def: 'try', owner: s.w.hero.id, team: 'hero', x: 0, z: 0, shape: { r: 3 }, blow: plain({ base: 10, kind: 'zone' }), until: s.w.time + 60, ...o });

test('warning: hits once at the end of the fill, then vanishes', () => {
  const s = arena(), a = dummy(s, 2);
  const z = zone(s, { def: 'warn', hitAt: s.w.time + 0.5, until: 1e9 });
  run(s, 0.45);
  assert.equal(a.hp, 1000);
  run(s, 0.1);
  assert.equal(a.hp, 990);
  run(s, 1);
  assert.ok(z.dead && a.hp === 990);
});

test('pool: once per every without drifting, only inside, a warning turns into a pool', () => {
  const s = arena(), a = dummy(s, 2), far = dummy(s, 6);
  zone(s, { every: 0.35, until: s.w.time + 7.01 });
  run(s, 8);
  // First tick at once, then 20 every 0.35 s.
  assert.equal(a.hp, 1000 - 210);
  assert.equal(far.hp, 1000);
  zone(s, { hitAt: s.w.time + 1, every: 0.5, until: s.w.time + 2.1 });
  run(s, 3);
  assert.equal(a.hp, 1000 - 210 - 30);
});

test('identical foe fields do not stack, different and own ones each hit', () => {
  const burnt = (zones: { def?: string; team?: 'foe' | 'hero'; x?: number }[]): number => {
    const s = arena(), a = dummy(s, 2);
    for (const o of zones) zone(s, { team: 'none', every: 0.5, until: s.w.time + 1.01, ...o });
    if (zones.some((o) => o.team === 'hero')) a.team = 'foe';
    run(s, 2);
    return 1000 - a.hp;
  };
  const one = burnt([{}]);
  assert.equal(burnt([{}, {}, { x: 1 }]), one);
  assert.equal(burnt([{ x: 20 }, {}]), one, 'older field far, the younger one hits');
  assert.equal(burnt([{}, { def: 'other' }]), 2 * one);
  assert.equal(burnt([{ team: 'hero' }, { team: 'hero' }]), 2 * one);
});

test('light and own behavior: tick sees own side too, hit and end once each', () => {
  const seen: string[] = [];
  const s = arena({ extra: [{ zones: { try: { tick: (_s, _z, a) => { seen.push(a.def); }, hit: () => { seen.push('hit'); }, end: () => { seen.push('end'); } } } }] });
  dummy(s, 2);
  zone(s, { light: true, every: 1, hitAt: s.w.time + 0.5, blow: null, until: s.w.time + 1.7 });
  assert.ok(s.level.lit(1, 1));
  run(s, 3);
  assert.deepEqual(seen.sort(), ['dummy', 'end', 'hit', 'hero'].sort());
});

test('wave: grows, hits each once, shared falloff after the fifth target', () => {
  const s = arena(), list = Array.from({ length: 7 }, (_, i) => dummy(s, 2 + i, 0));
  const z = zone(s, { shape: { kind: 'ring', r: 1, r0: 0.5 }, grow: 8, hits: [], blow: plain({ area: true }), until: s.w.time + 1.5 });
  run(s, 0.3);
  assert.ok(list[0].hp < 1000 && list[6].hp === 1000);
  run(s, 1);
  assert.deepEqual(list.map((a) => Math.floor(1000 - a.hp + 0.5)), [100, 100, 100, 100, 100, 85, 70]);
  assert.ok(near(z.shape.r - z.shape.r0, 0.5, 1e-6));
});

test('a traveling light wave hits on the way', () => {
  const s = arena(), a = dummy(s, 5), side = dummy(s, 5, 4);
  zone(s, { shape: { r: 1 }, vx: 10, hits: [], until: s.w.time + 1 });
  run(s, 1);
  assert.ok(a.hp === 990 && side.hp === 1000);
});

test('ring with gaps: safe in a gap, not beside it', () => {
  const s = arena(), inGap = dummy(s, 3, 0), hit = dummy(s, -3, 0);
  zone(s, { shape: { kind: 'ring', r: 4, r0: 2, gaps: [0, 1] }, hitAt: s.w.time + 0.1 });
  run(s, 0.3);
  assert.deepEqual([inGap.hp, hit.hp], [1000, 990]);
  zone(s, { shape: { kind: 'ring', r: 4, r0: 2, gaps: [0, 1] }, face: PI, hitAt: s.w.time + 0.1 });
  run(s, 0.3);
  assert.deepEqual([inGap.hp, hit.hp], [990, 990], 'gap turns with face');
});

test('wind and inhale move while the zone lives', () => {
  const s = arena(), me = s.hero.actor();
  s.addZone({ def: 'wind', x: 0, z: 0, shape: { r: 50 }, windZ: 1, until: s.w.time + 1 });
  run(s, 2);
  assert.ok(Math.abs(me.z - 1) < 0.1, `${me.z}`);
  s.place(me, 6, 0);
  s.addZone({ def: 'inhale', x: 0, z: 0, shape: { r: 50 }, pull: 3, until: s.w.time + 1 });
  run(s, 2);
  assert.ok(Math.abs(me.x - 3) < 0.2, `${me.x}`);
});

test("zone's own time: half speed fills twice as long, stopped waits; mul multiplies damage", () => {
  const s = arena(), a = dummy(s, 2);
  const z = zone(s, { hitAt: s.w.time + 0.5, until: s.w.time + 0.6, tempo: 0.5, mul: 3, vx: 1 });
  run(s, 0.95);
  assert.equal(a.hp, 1000);
  assert.ok(near(z.x, 0.475, 1e-6));
  z.tempo = 0;
  run(s, 2);
  assert.ok(a.hp === 1000 && !z.dead);
  z.tempo = 1;
  run(s, 0.05);
  assert.equal(a.hp, 970);
});

test('rides with the owner and ends with them; from waits; a zone from a zone does not loop the tick', () => {
  const s = arena({ extra: [{ zones: { seed: { step(it, z) { z.dead = true; it.addZone({ def: 'seed', x: 0, z: 0, shape: { r: 1 } }); } } } }] }), a = dummy(s, 5), foe = dummy(s, 6);
  const z = zone(s, { follow: a.id, every: 0.5 });
  s.place(a, 9, 0);
  s.place(foe, 10, 0);
  run(s, 0.1);
  assert.ok(z.x === 9 && foe.hp === 990);
  s.combat.kill(a, 0, 'x');
  run(s, 0.1);
  assert.ok(!s.w.zones.includes(z));
  zone(s, { x: 10, from: s.w.time + 1, every: 5 });
  run(s, 0.9);
  assert.equal(foe.hp, 990);
  run(s, 0.2);
  assert.equal(foe.hp, 980);
  s.addZone({ def: 'seed', x: 0, z: 0, shape: { r: 1 } });
  run(s, 1);
  assert.equal(s.w.zones.filter((it) => it.def === 'seed').length, 1);
});

test('wave falloff counts only those hit: objects and invulnerable do not count', () => {
  const s = arena({ extra: [{ props: { bell: { hit: () => {} } } }] }), list = Array.from({ length: 7 }, (_, i) => dummy(s, 4 + i, 0));
  for (const x of [2, 3]) { s.level.prop('bell', x, 2); dummy(s, x, 0, { safeUntil: 1e9 }); }
  zone(s, { shape: { kind: 'ring', r: 1, r0: 0.5 }, grow: 8, hits: [], blow: plain({ area: true }), until: s.w.time + 1.5 });
  run(s, 1.5);
  assert.deepEqual(list.map((a) => Math.floor(1000 - a.hp + 0.5)), [100, 100, 100, 100, 100, 85, 70]);
});

test('radius growth: a ring grows both, a circle only the outer', () => {
  const s = arena(), circle = zone(s, { shape: { r: 1 }, grow: 2, blow: null }), ring = zone(s, { shape: { kind: 'ring', r: 1, r0: 0.5 }, grow: 2, blow: null }), inner = circle.shape.r0;
  run(s, 1);
  assert.ok(near(circle.shape.r, 3, 1e-6) && circle.shape.r0 === inner);
  assert.ok(near(ring.shape.r, 3, 1e-6) && near(ring.shape.r0, 2.5, 1e-6));
});

test('pool under another tempo: ticks rarer by that factor', () => {
  const s = arena(), a = dummy(s, 2);
  zone(s, { every: 0.5, nextTick: s.w.time + 0.5, tempo: 0.5 });
  run(s, 0.95);
  assert.equal(a.hp, 1000);
  run(s, 3.1);
  // In 4.05 s its own time passed 2.025: ticks at 0.5, 1, 1.5 and 2.
  assert.equal(a.hp, 960);
});

test('a hero zone takes Power and bonuses at creation, a foe keeps its own', () => {
  const s = arena({ extra: [{ perks: { rage: { mods: (_s, _me, _p, m) => { m.damage += 0.5; } } } }] }), a = dummy(s, 2), sword = s.hero.weapon('melee')!, me = s.hero.actor();
  sword.power = 20;
  s.addPerk(me, 'rage');
  run(s, 1 / 60);
  const o = { every: 0.5, until: s.w.time + 0.4, blow: plain({ base: 10, kind: 'zone', scale: 'melee' }) } as const;
  zone(s, o);
  sword.power = 80;
  s.dropPerk(me, 'rage');
  run(s, 0.5);
  assert.ok(near(1000 - a.hp, 10 * 2 * 1.5), `${1000 - a.hp}`);
  a.hp = 1000;
  // A pooled object doesn't remember its old number.
  zone(s, { ...o, until: s.w.time + 0.4 });
  run(s, 0.5);
  assert.ok(near(1000 - a.hp, 10 * 16), `${1000 - a.hp}`);
});

test("a foe zone does not bake growth: hits with the owner's current power", () => {
  const s = arena(), foe = dummy(s, 8, 0, { power: 10 }), me = s.hero.actor();
  const z = zone(s, { owner: foe.id, team: 'foe', hitAt: s.w.time + 0.1, until: s.w.time + 0.2, blow: plain({ scale: 'foe', base: 1, kind: 'zone' }) });
  assert.deepEqual([z.grown, z.add], [0, 0]);
  foe.power = 45;
  const hit = run(s, 0.2).find((e) => e.type === 'hit' && e.target === me.id);
  assert.ok(hit?.type === 'hit' && near(hit.amount, foeDamage(45)));
});

test('burning tar takes Power at ignition', () => {
  const s = arena(), a = dummy(s, 4, 0, { hp: 1e9, maxHp: 1e9 }), gear = s.w.profile.bag;
  s.w.profile.artifactSlots[0] = 'tar';
  Object.assign(s.w.hero, { aimX: 4, aimZ: 0 });
  assert.ok(s.artifacts.use(0));
  const ticks = (seconds: number): number[] => run(s, seconds).flatMap((e) => (e.type === 'hit' && e.tag === 'artifact.tar' ? [e.amount] : []));
  assert.deepEqual(ticks(1), []);
  s.combat.status(a, { id: 'fire', chance: 1, stacks: 1, time: 1, power: 0, scripted: false }, 0, 0);
  const before = ticks(1.2);
  for (const it of gear) it.power = 90;
  assert.ok(s.hero.power() > 80);
  const after = ticks(1.2);
  assert.ok(before.length > 0 && after.length > 0 && [...before, ...after].every((n) => near(n, before[0])), `${before} | ${after}`);
});

test('zone and projectile field order the same after a load', () => {
  const s = quiet();
  zone(s, { until: s.w.time + 5 });
  s.ranged.fire({ def: 'try', owner: s.w.hero.id, team: 'hero', x: 0, z: 0, face: 0, speed: 1, blow: plain() });
  for (const [made, blank] of [[s.w.zones[0], blankZone()], [s.w.shots[0], blankShot()]]) assert.deepEqual(Object.keys(made), Object.keys(blank));
  assert.equal(loadSim(s.save()).save(), s.save());
});
