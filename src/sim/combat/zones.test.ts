import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { ZoneSpec } from '../../core/api.ts';
import { PI } from '../../core/math.ts';
import { arena, dummy, near, plain, run } from './probe.test.ts';

const zone = (s: Sim, o: Partial<ZoneSpec>) => s.addZone({ def: 'try', owner: s.w.hero.id, team: 'hero', x: 0, z: 0, shape: { r: 3 }, blow: plain({ base: 10, kind: 'zone' }), until: s.w.time + 60, ...o });

test('предупреждение: бьёт один раз в конце заполнения, потом исчезает', () => {
  const s = arena(), a = dummy(s, 2);
  const z = zone(s, { def: 'warn', hitAt: s.w.time + 0.5, until: 1e9 });
  run(s, 0.45);
  assert.equal(a.hp, 1000);
  run(s, 0.1);
  assert.equal(a.hp, 990);
  run(s, 1);
  assert.ok(z.dead && a.hp === 990);
});

test('лужа: раз в every без ухода периода, только внутри, предупреждение переходит в лужу', () => {
  const s = arena(), a = dummy(s, 2), far = dummy(s, 6);
  zone(s, { every: 0.35, until: s.w.time + 7.01 });
  run(s, 8);
  // Первый тик сразу, дальше 20 по 0,35 с.
  assert.equal(a.hp, 1000 - 210);
  assert.equal(far.hp, 1000);
  zone(s, { hitAt: s.w.time + 1, every: 0.5, until: s.w.time + 2.1 });
  run(s, 3);
  assert.equal(a.hp, 1000 - 210 - 30);
});

test('свет и своё поведение: тик видит и своих, удар и конец по одному разу', () => {
  const seen: string[] = [];
  const s = arena({ extra: [{ zones: { try: { tick: (_s, _z, a) => { seen.push(a.def); }, hit: () => { seen.push('hit'); }, end: () => { seen.push('end'); } } } }] });
  dummy(s, 2);
  zone(s, { light: true, every: 1, hitAt: s.w.time + 0.5, blow: null, until: s.w.time + 1.7 });
  assert.ok(s.level.lit(1, 1));
  run(s, 3);
  assert.deepEqual(seen.sort(), ['dummy', 'end', 'hit', 'hero'].sort());
});

test('волна: растёт, каждого бьёт один раз, спад после пятой цели общий', () => {
  const s = arena(), list = Array.from({ length: 7 }, (_, i) => dummy(s, 2 + i, 0));
  const z = zone(s, { shape: { kind: 'ring', r: 1, r0: 0.5 }, grow: 8, hits: [], blow: plain({ area: true }), until: s.w.time + 1.5 });
  run(s, 0.3);
  assert.ok(list[0].hp < 1000 && list[6].hp === 1000);
  run(s, 1);
  assert.deepEqual(list.map((a) => Math.floor(1000 - a.hp + 0.5)), [100, 100, 100, 100, 100, 85, 70]);
  assert.ok(near(z.shape.r - z.shape.r0, 0.5, 1e-6));
});

test('едущая волна света бьёт по дороге', () => {
  const s = arena(), a = dummy(s, 5), side = dummy(s, 5, 4);
  zone(s, { shape: { r: 1 }, vx: 10, hits: [], until: s.w.time + 1 });
  run(s, 1);
  assert.ok(a.hp === 990 && side.hp === 1000);
});

test('кольцо с проходами: в проходе цел, рядом нет', () => {
  const s = arena(), inGap = dummy(s, 3, 0), hit = dummy(s, -3, 0);
  zone(s, { shape: { kind: 'ring', r: 4, r0: 2, gaps: [0, 1] }, hitAt: s.w.time + 0.1 });
  run(s, 0.3);
  assert.deepEqual([inGap.hp, hit.hp], [1000, 990]);
  zone(s, { shape: { kind: 'ring', r: 4, r0: 2, gaps: [0, 1] }, face: PI, hitAt: s.w.time + 0.1 });
  run(s, 0.3);
  assert.deepEqual([inGap.hp, hit.hp], [990, 990], 'проход поворачивается вместе с face');
});

test('ветер и вдох двигают, пока зона жива', () => {
  const s = arena(), me = s.hero.actor();
  s.addZone({ def: 'wind', x: 0, z: 0, shape: { r: 50 }, windZ: 1, until: s.w.time + 1 });
  run(s, 2);
  assert.ok(Math.abs(me.z - 1) < 0.1, `${me.z}`);
  s.place(me, 6, 0);
  s.addZone({ def: 'inhale', x: 0, z: 0, shape: { r: 50 }, pull: 3, until: s.w.time + 1 });
  run(s, 2);
  assert.ok(Math.abs(me.x - 3) < 0.2, `${me.x}`);
});

test('своё время зоны: замедленная вдвое заполняется вдвое дольше, стоящая ждёт; mul множит урон', () => {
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

test('едет с хозяином и кончается вместе с ним; from ждёт; зона из зоны не зацикливает шаг', () => {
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
