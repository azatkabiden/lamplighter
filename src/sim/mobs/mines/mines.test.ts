import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atan2, cos, hypot, sin, turn } from '../../../core/math.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { foeDamage, foeHealth } from '../../../data/formulas.ts';
import { emptyInput } from '../../examples/fight.ts';
import { loadSim } from '../../sim.ts';
import { foe, of, probe, run, until, wall, winding, zones, type Probe } from '../../ai/probe.test.ts';
import { PANIC } from './flitter.ts';

const near = (a: number, b: number, e = 1e-6): void => assert.ok(Math.abs(a - b) <= e, `${a} instead of ${b}`);
const cues = (p: Probe, id: string) => p.log.filter((l) => l.e.type === 'cue' && l.e.id === id);
const hits = (p: Probe, tag: string) => of(p, 'hit').filter((e) => e.tag === tag && e.target === p.me.id);
const when = (p: Probe, type: string, id: number): number => p.log.find((l) => l.e.type === type && (l.e as { actor?: number }).actor === id)!.t;
const field = (): Probe => { const p = probe(); p.s.map.walls.length = 0; p.s.w.navVersion++; return p; };
function guard(p: Probe, def: string, x: number): Actor {
  const a = p.s.boss.start(def, x, 0);
  run(p, 1.6);
  return a;
}
function own(p: Probe, a: Actor, id: string): void {
  a.restUntil = 0; a.action = null;
  assert.ok(p.s.ai.attack(a, id), id);
}

test('mines table: weight, health, speed, damage and windup', () => {
  const table = [['shard', 'normal', 80, 3.6, 'shard.lunge', 11, 0.5], ['stonemason', 'heavy', 240, 2.2, 'stonemason.slam', 18, 1.05], ['flitter', 'small', 22, 5.5, 'flitter.dive', 9, 0.5]] as const;
  for (const [def, weight, hp, speed, id, damage, windup] of table) {
    const p = field(), a = foe(p, def, 3, 0);
    assert.deepEqual([a.weight, a.maxHp, a.speed], [weight, hp * foeHealth(1), speed]);
    assert.ok(until(p, () => hits(p, id).length > 0, 12), def);
    near(when(p, 'touch', a.id) - when(p, 'windup', a.id), windup, 0.02);
    near(hits(p, id)[0].amount, damage * foeDamage(1));
  }
});

test('Shard lunges and stops in front of the hero', () => {
  const p = field(), a = winding(p, 'shard', 2.4), x = a.x;
  assert.ok(until(p, () => hits(p, 'shard.lunge').length > 0, 2));
  assert.ok(x - a.x > 0.5 && hypot(a.x - p.me.x, a.z - p.me.z) >= a.r + p.me.r - 0.02, `${x - a.x}`);
});

test('Shard splits into two small ones with 20 health, small ones do not split and give no rewards', () => {
  const p = field(), a = foe(p, 'shard', 4, 0);
  a.ai.group = 12;
  p.s.combat.kill(a, p.me.id, 'test');
  run(p, 0.1);
  const list = p.s.w.actors.filter((b) => b.data.shard && !b.dead);
  assert.equal(list.length, 2);
  for (const b of list) assert.deepEqual([b.maxHp, b.weight, b.reward, b.ai.group], [20 * foeHealth(1), 'small', 0, 12]);
  assert.ok(until(p, () => hits(p, 'shard.lunge').length > 0, 8), 'small ones fight');
  for (const b of list) p.s.combat.kill(b, p.me.id, 'test');
  run(p, 0.2);
  assert.equal(p.s.ai.alive(12), 0);
  assert.equal(cues(p, 'shard.split').length, 1);
});

test('Stonemason: four-meter circle, the crack reaches farther along the line of sight, sides are clear', () => {
  for (const [x, z, want] of [[-3, 0, 1], [-6, 0, 1], [-5, 3, 0], [6, 0, 0]] as const) {
    const p = field(), a = winding(p, 'stonemason', 3);
    a.face = a.action!.face = Math.PI;
    for (const it of zones(p, a)) it.face = Math.PI;
    p.s.place(p.me, a.x + x, a.z + z);
    run(p, 1.2);
    assert.equal(hits(p, 'stonemason.slam').length, want, `(${x}; ${z})`);
  }
});

test('a wall stops the crack', () => {
  const p = field();
  const a = winding(p, 'stonemason', 3), crack = zones(p, a).find((z) => z.shape.kind === 'line')!;
  near(crack.shape.len, 7);
  p.s.ai.interrupt(a);
  wall(p, a.x - 5, -4, a.x - 5, 4);
  p.s.place(p.me, a.x - 2, 0);
  a.restUntil = 0;
  assert.ok(until(p, () => a.action?.phase === 'windup', 5));
  assert.ok(zones(p, a).find((z) => z.shape.kind === 'line')!.shape.len < 5.2);
});

test('Flitter dives through the hero and ends up behind them', () => {
  const p = field(), a = winding(p, 'flitter', 3.6), side = atan2(a.z, a.x);
  assert.ok(until(p, () => a.action?.phase === 'tail' && !a.drive, 2));
  assert.equal(hits(p, 'flitter.dive').length, 1);
  assert.ok(Math.abs(turn(side, atan2(a.z - p.me.z, a.x - p.me.x))) > 2.5 && hypot(a.x, a.z) > 0.8, `${a.x}; ${a.z}`);
});

test('Flitter in light darts and does not hit, then grows bold; in darkness attacks at once', () => {
  const first = [false, true].map((lit) => {
    const p = field(), a = foe(p, 'flitter', 3.6, 0);
    if (lit) p.s.level.prop('lamp', 2, 0, { light: 30 });
    let turns = 0, was = 0;
    run(p, 6, () => { if (lit && p.s.w.time < PANIC.time && a.data.veer !== was) { was = a.data.veer; turns++; } });
    if (lit) assert.ok(turns > 5 && cues(p, 'flitter.panic').length >= 1);
    return when(p, 'windup', a.id);
  });
  assert.ok(first[0] < 1 && first[1] >= PANIC.time, first.join());
});

test("Overseer: the cart drives through the hero's spot, hits once, step off the rails", () => {
  for (const aside of [false, true]) {
    const p = field(), a = guard(p, 'overseer', 6);
    p.log.length = 0;
    own(p, a, 'overseer.whistle');
    const rails = p.s.w.zones.find((z) => z.def === 'overseer.rails')!;
    assert.ok(rails.shape.len >= 20, `${rails.shape.len}`);
    run(p, 1.1, () => { a.restUntil = 1e9; });
    assert.equal(hits(p, 'overseer.whistle').length, 0);
    if (aside) p.s.place(p.me, p.me.x + sin(rails.face) * 2.5, p.me.z - cos(rails.face) * 2.5);
    let far = 0;
    run(p, 3, () => { a.restUntil = 1e9; for (const z of p.s.w.zones) if (z.def === 'overseer.cart') far = Math.max(far, hypot(z.x - rails.x, z.z - rails.z) + z.shape.r); });
    assert.equal(hits(p, 'overseer.whistle').length, aside ? 0 : 1);
    if (!aside) near(hits(p, 'overseer.whistle')[0].amount, 22 * foeDamage(1));
    near(far, rails.shape.len, 0.5);
    assert.ok(!p.s.w.zones.some((z) => z.def.startsWith('overseer')));
  }
});

test('the cart hits its own too: foes for 40%, the Overseer for 6%', () => {
  const p = field(), a = guard(p, 'overseer', 6), b = foe(p, 'spitter', 0, -5);
  own(p, a, 'overseer.whistle');
  const rails = p.s.w.zones.find((z) => z.def === 'overseer.rails')!, at = (d: number): [number, number] => [rails.x + cos(rails.face) * d, rails.z + sin(rails.face) * d];
  run(p, 1.15);
  p.s.place(b, ...at(4)); p.s.place(a, ...at(8));
  a.speed = b.speed = 0; b.restUntil = 1e9;
  run(p, 1.5);
  const lost = (it: Actor) => of(p, 'hit').filter((e) => e.tag === 'cart' && e.target === it.id).reduce((v, e) => v + e.amount, 0) / it.maxHp;
  near(lost(b), data.worlds.mines.numbers.cartFoe, 0.01);
  near(lost(a), data.worlds.mines.numbers.cartBig, 0.01);
});

test('Overseer lays the path on real rails if nearby; an interrupted whistle removes the rails', () => {
  const p = field();
  p.s.map.grounds.push({ kind: 'rail', x: 0, z: 1.5, hw: 12, hd: 1, face: 0, level: 1e9 });
  const a = guard(p, 'overseer', 5);
  own(p, a, 'overseer.whistle');
  const rails = p.s.w.zones.find((z) => z.def === 'overseer.rails')!;
  near(rails.z, 1.5, 0.01);
  near(Math.abs(sin(rails.face)), 0, 0.01);
  p.s.ai.interrupt(a);
  run(p, 0.05);
  assert.ok(!p.s.w.zones.some((z) => z.def === 'overseer.rails'));
});

test('The Choir: three bodies with shared health strike in turn half a second apart', () => {
  const p = field(), a = guard(p, 'choir', 4), all = p.s.w.actors.filter((b) => b.def === 'choir');
  assert.equal(all.length, 3);
  p.log.length = 0;
  own(p, a, 'choir.beat');
  run(p, 2.4, () => { p.me.safeUntil = 0; });
  const list = p.log.filter((l) => l.e.type === 'hit' && l.e.tag === 'choir.beat' && l.e.target === p.me.id);
  assert.equal(new Set(list.map((l) => (l.e as { source: number }).source)).size, list.length);
  assert.ok(list.length >= 2, `${list.length}`);
  near(list.at(-1)!.t - list.at(-2)!.t, data.attacks['choir.beat'].numbers.gap, 0.03);
  assert.equal(['choir.low', 'choir.mid', 'choir.high'].map((n) => cues(p, n).length).join(), '1,1,1');
});

test('The Choir: while one strikes, the others do not stand by the hero over three seconds', () => {
  const p = field(), a = guard(p, 'choir', 4), all = p.s.w.actors.filter((b) => b.def === 'choir'), still = new Map(all.map((b) => [b, 0]));
  let most = 0;
  run(p, 40, () => {
    p.me.hp = p.me.maxHp; p.me.safeUntil = 0;
    for (const b of all) { const t = b.action || hypot(b.vx, b.vz) > 0.2 ? 0 : still.get(b)! + 1 / 60; still.set(b, t); most = Math.max(most, t); }
  });
  assert.ok(!a.dead && most < 3, `stood ${most.toFixed(1)} s`);
});

test('The Choir behind a wall: second voices jump it and strike from their circle, not from afar', () => {
  const p = field(), a = guard(p, 'choir', 4);
  own(p, a, 'choir.beat');
  wall(p, 2.6, -9, 2.6, 9);
  const far: number[] = [];
  run(p, 2.4, () => {
    p.me.safeUntil = 0;
    for (const e of p.s.events) if (e.type === 'hit' && e.tag === 'choir.beat' && e.target === p.me.id) { const b = p.s.actor(e.source)!; far.push(b.x); }
  });
  assert.ok(far.length >= 1 && far.every((x) => x < 2.6), far.join());
});

test('The Choir: stun the lead and the others do not strike; dying, the Choir does not split into small ones', () => {
  const p = field(), a = guard(p, 'choir', 4);
  own(p, a, 'choir.beat');
  run(p, 0.6);
  p.log.length = 0;
  p.s.ai.interrupt(a);
  run(p, 0.05);
  assert.equal(p.s.w.zones.filter((z) => !z.dead && z.hitAt > 0).length, 0);
  p.s.combat.kill(a, p.me.id, 'test');
  run(p, 0.3);
  assert.equal(p.s.w.actors.filter((b) => b.def === 'shard').length, 0);
});

test('both mine guardians fight it out: each of three attacks gets used', () => {
  for (const def of ['overseer', 'choir']) {
    const p = field(), a = guard(p, def, 6);
    // Hero returns point-blank: a heavy hit knocks them farther than a plain one.
    run(p, 40, () => { a.hp = a.maxHp; if (!a.action && !p.me.drive) p.s.place(p.me, a.x - 2, a.z); });
    const seen = new Set(of(p, 'windup').filter((e) => e.def === def).map((e) => e.id));
    for (const id of data.guards[def].attacks) assert.ok(seen.has(id), `${def}: no ${id}`);
  }
});

test('Stonemason picks a hit by distance: boulder from afar, sweep and hammer up close, never one three times in a row', () => {
  const p = field(), a = foe(p, 'stonemason', 8, 0), far = hypot, at: [string, number][] = [];
  run(p, 60, () => { const e = p.s.events.find((x) => x.type === 'windup'); if (e?.type === 'windup') at.push([e.id, far(a.x - p.me.x, a.z - p.me.z)]); if (at.length % 5 === 4 && !a.action) p.s.place(a, p.me.x + 8, p.me.z); });
  for (const id of data.foes.stonemason.attacks) assert.ok(at.some((x) => x[0] === id), `${id}: ${at.join(' ')}`);
  for (const [id, d] of at) {
    if (id === 'stonemason.throw') assert.ok(d >= 5.5 && d <= 10.5, `boulder from ${d}`);
    if (id === 'stonemason.sweep') assert.ok(d < 3.6, `sweep from ${d}`);
  }
  for (let i = 2; i < at.length; i++) assert.ok(new Set(at.slice(i - 2, i + 1).map((x) => x[0])).size > 1, `in a row ${at[i][0]}`);
});
test('the boulder lands in the circle where the hero was: leave and be safe; the sweep reaches sides but not behind', () => {
  for (const go of [false, true]) {
    const p = field(), a = foe(p, 'stonemason', 8, 0);
    own(p, a, 'stonemason.throw');
    const [z] = zones(p, a);
    near(z.x, p.me.x); near(z.shape.r, data.attacks['stonemason.throw'].warn!.r!);
    if (go) p.s.place(p.me, 0, 3);
    run(p, 1.6);
    assert.equal(hits(p, 'stonemason.throw').length, go ? 0 : 1);
  }
  for (const [angle, n] of [[0, 1], [1.5, 1], [3.1, 0]]) {
    const p = field(), a = foe(p, 'stonemason', 2, 0);
    own(p, a, 'stonemason.sweep');
    run(p, 0.3);
    p.s.place(p.me, a.x + cos(a.action!.face + angle) * 2, a.z + sin(a.action!.face + angle) * 2);
    a.data.turn = 0;
    run(p, 0.8);
    assert.equal(hits(p, 'stonemason.sweep').length, n, `angle ${angle}`);
  }
});
test('Shard throws three shards in a fan, lanes visible in advance; small ones have nothing to throw', () => {
  const p = field(), a = foe(p, 'shard', 5, 0), fan = data.attacks['shard.fan'];
  own(p, a, fan.id);
  const lanes = zones(p, a).map((z) => turn(a.action!.face, z.face)).sort((x, y) => x - y);
  lanes.forEach((v, i) => near(v, (i - 1) * fan.numbers.spread, 0.02));
  assert.equal(lanes.length, 3);
  run(p, fan.windup + 0.05);
  assert.equal(p.s.w.shots.filter((o) => o.def === 'shard.sliver' && !o.dead).length, 3);
  run(p, 0.8);
  assert.equal(hits(p, fan.id).length, 1);
  assert.equal(p.s.reg.mobs.shard.can!(p.s, a, fan.id), true);
  a.data.shard = 1;
  assert.equal(p.s.reg.mobs.shard.can!(p.s, a, fan.id), false);
  run(p, 25, () => { if (!a.action) p.s.place(a, p.me.x + 5, p.me.z); });
  assert.equal(of(p, 'windup').filter((e) => e.actor === a.id && e.id === fan.id).length, 1, 'a small one does not throw');
});
test('saving mid new hits: the fight continues the same', () => {
  for (const [def, id, x] of [['stonemason', 'stonemason.throw', 8], ['stonemason', 'stonemason.sweep', 2.5], ['shard', 'shard.fan', 5], ['icepick', 'icepick.leap', 5], ['blizzard', 'blizzard.icicles', 8], ['shade', 'shade.blink', 5], ['mannequin', 'mannequin.spin', 2], ['lampthief', 'lampthief.toss', 7]] as const) for (const time of [0.35, 0.72]) {
    const p = probe(), a = foe(p, def, x, 0);
    own(p, a, id);
    run(p, time);
    const b = loadSim(p.s.save());
    for (let i = 0; i < 90; i++) { p.s.step(emptyInput()); b.step(emptyInput()); }
    const A = p.s.actor(a.id)!, B = b.actor(a.id)!;
    assert.deepEqual([B.x, B.z, B.action?.id, b.hero.actor().hp], [A.x, A.z, A.action?.id, p.me.hp], `${id} ${time}`);
  }
});
test('new hits on Darkness and by elites: windup shorter, still hit a standing target; stun clears their zones', () => {
  for (const [def, id, x] of [['stonemason', 'stonemason.throw', 8], ['stonemason', 'stonemason.sweep', 2.5], ['shard', 'shard.fan', 5], ['icepick', 'icepick.leap', 5], ['blizzard', 'blizzard.icicles', 8], ['shade', 'shade.blink', 5], ['mannequin', 'mannequin.spin', 2], ['lampthief', 'lampthief.toss', 7]] as const) for (const stop of [false, true]) {
    const p = probe({}, { difficulty: 'dark' }), a = foe(p, def, x, 0);
    p.s.map.walls.length = 0; p.s.w.navVersion++;
    p.s.elite.make(a, []);
    own(p, a, id);
    assert.ok(a.action!.windup < data.attacks[id].windup, id);
    run(p, 0.3);
    if (stop) p.s.combat.status(a, { id: 'stun', chance: 1, stacks: 1, time: 3, power: 0, scripted: true }, p.me.id, 0);
    run(p, 1.6);
    assert.equal(hits(p, id).length > 0, !stop, `${id} ${stop ? 'cancelled' : 'hits'}`);
  }
});
