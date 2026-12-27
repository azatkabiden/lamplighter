import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hypot } from '../../../core/math.ts';
import type { Actor, Ground, Prop, Vec } from '../../../core/types.ts';
import { FOREVER } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { foe, of, probe, run, until, type Probe } from '../../ai/probe.test.ts';
import { emptyInput, quiet } from '../../examples/fight.ts';
import { fingerprint, loadSim } from '../../sim.ts';
import { CAGE } from './cage.ts';
import { WARN } from './carts.ts';
import { GATE, NOTES } from './singers.ts';

const W = data.worlds.mines.numbers, L = data.levels['3-1'].numbers;
const far = (a: Vec, b: Vec): number => hypot(a.x - b.x, a.z - b.z);
const ground = (kind: Ground['kind'], x: number, z: number, hw: number, hd: number): Ground => ({ kind, x, z, hw, hd, face: 0, level: FOREVER });
/** Empty mine working: ground and spots as from a map, world mechanic on. */
function pit(grounds: Ground[] = [], lay: (p: Probe) => void = () => {}): Probe {
  const p = probe(), { s } = p;
  s.map.walls.length = 0;
  s.map.grounds.push(...grounds);
  s.map.world = 'mines';
  // No trial arena waves.
  s.map.pieces[0].role = 'passage';
  s.w.navVersion++;
  s.place(p.me, -16, 8);
  lay(p);
  s.step(emptyInput());
  return p;
}
/** The world goes on the same after loading. The test edited the map by hand, so the real map's fingerprint substitutes its check. */
const real = JSON.parse(quiet().save()).map;
function same(p: Probe, seconds = 2, i = emptyInput()): void {
  const a = p.s, b = loadSim(JSON.stringify({ ...JSON.parse(a.save()), map: real }));
  Object.assign(b.map, structuredClone(a.map));
  assert.equal(fingerprint(b), fingerprint(a));
  for (let n = 0; n < seconds * 60; n++) { a.step(i); b.step(i); }
  assert.equal(b.save(), a.save());
}
const slash = (p: Probe, q: Prop, side = 1): void => { p.s.place(p.me, q.x, q.z + (q.r + 0.9) * side); const i = emptyInput(); i.held.melee = true; i.pressed = ['melee']; i.aimX = q.x; i.aimZ = q.z; for (let n = 0; n < 24; n++) { p.s.step(i); i.pressed = []; i.held.melee = false; } };

test('dark: visible within sight around the hero, shooters do not fire farther', () => {
  const { env } = pit().s.w;
  assert.deepEqual([env.dark, env.sight, env.shootRange], [true, W.sight, W.sight]);
});

test('a hit crystal glows for crystalTime, a new hit extends it', () => {
  const p = pit(), c = p.s.level.prop('mines.crystal', 0, 0, { r: 0.8, solid: true });
  assert.ok(!p.s.level.lit(3, 0));
  slash(p, c);
  assert.ok(c.state === 'lit' && p.s.level.lit(3, 0));
  run(p, W.crystalTime - 2);
  assert.equal(c.state, 'lit');
  slash(p, c);
  same(p, 1);
  run(p, W.crystalTime - 2);
  assert.equal(c.state as string, 'lit', 'extended');
  run(p, 2);
  assert.ok((c.state as string) === 'idle' && !p.s.level.lit(3, 0));
});

const RAIL = [ground('rail', 0, 0, 14, 0.85)];
const carted = (p: Probe): { c: Prop; lamp: Prop } => ({ c: p.s.level.prop('mines.cart', -12, 0, { r: 0.9, solid: true, data: { room: 0 } }), lamp: p.s.level.prop('mines.signal', -12, 2, { r: 0.3, data: { room: 0 } }) });

test('cart: signal and lane in advance, knocks everyone for a health share by rank, again on the way back', () => {
  let it!: ReturnType<typeof carted>;
  const p = pit(RAIL, (q) => { it = carted(q); }), { s } = p, { c, lamp } = it;
  const line: [string, number, number, Actor['rank']][] = [['shard', -6, W.cartFoe, 'plain'], ['stonemason', -1, W.cartElite, 'elite'], ['stonemason', 4, W.cartBig, 'guard']];
  const list = line.map(([def, x, , rank]) => { const a = s.ai.spawn(def, x, 0, { rank }); a.ai.state = 'boss'; a.hp = a.maxHp = 1000; a.speed = 0; return a; });
  assert.ok(until(p, () => c.state === 'hot', 8), 'by itself');
  assert.equal(lamp.state, 'go');
  const z = s.w.zones.find((q) => q.def === 'warn')!, t = s.w.time;
  assert.ok(z.shape.kind === 'line' && z.shape.len > 20 && z.hitAt - t > WARN - 0.1);
  assert.ok(list.every((a) => a.hp === 1000));
  s.place(p.me, 9, 0);
  p.me.hp = p.me.maxHp;
  let low = p.me.hp;
  for (let n = 0; n < (WARN + 2.6) * 60; n++) { s.step(emptyInput()); low = Math.min(low, p.me.hp); }
  list.forEach((a, i) => assert.ok(Math.abs(1 - a.hp / 1000 - line[i][2]) < 0.005, `${line[i][3]}: ${1 - a.hp / 1000}`));
  assert.ok(Math.abs(1 - low / p.me.maxHp - W.cartHero) < 0.02, `hero ${1 - low / p.me.maxHp}`);
  assert.ok(until(p, () => !c.data.leg, 3) && c.x > 11 && c.solid && (lamp.state as string) === 'stop', `${c.x}`);
  const was = list[0].hp;
  s.place(p.me, 9, 5);
  assert.ok(until(p, () => c.x < -11.9 && !c.data.leg, 16), 'returned');
  assert.ok(list[0].hp < was);
});

test('signal: E sends the cart at once, but not a moving one', () => {
  let it!: ReturnType<typeof carted>;
  const p = pit(RAIL, (q) => { it = carted(q); }), b = p.s.reg.props['mines.signal'];
  assert.ok(b.usable!(p.s, it.lamp));
  b.use!(p.s, it.lamp, p.me);
  assert.equal(it.c.state, 'hot');
  assert.ok(!b.usable!(p.s, it.lamp));
  run(p, WARN + 0.5);
  assert.ok(it.c.data.leg && !b.usable!(p.s, it.lamp));
  same(p, 4);
});

test('switch: straight past the rubble, with the lever to the branch, rubble broken, passage open', () => {
  let it!: ReturnType<typeof carted>, fork!: Prop, lever!: Prop, cave!: Prop;
  const p = pit([...RAIL, ground('rail', 2, -6, 0.85, 6)], (q) => {
    it = carted(q);
    fork = q.s.level.prop('mines.fork', 2, 0, { data: { room: 0 } });
    lever = q.s.level.prop('mines.switch', -6, 3, { r: 0.4, data: { room: 0 } });
    cave = q.s.level.prop('mines.cavein', 2, -12, { r: 2.3, solid: true, data: { room: 0 } });
  }), { s } = p, { c, lamp } = it, send = (): void => { s.reg.props['mines.signal'].use!(s, lamp, p.me); run(p, WARN + 0.2); assert.ok(until(p, () => !c.data.leg, 8)); };
  send();
  assert.ok(c.x > 11 && cave.state === 'idle', 'straight');
  send();
  assert.ok(c.x < -11.9);
  slash(p, lever);
  assert.deepEqual([lever.state, fork.state], ['on', 'on']);
  assert.ok(!s.nav.free(2, -12, 0.4));
  s.reg.props['mines.signal'].use!(s, lamp, p.me);
  assert.equal(s.w.zones.filter((z) => z.def === 'warn' && !z.dead).length, 2, 'lane with a turn');
  same(p, 3);
  assert.ok(until(p, () => !c.data.leg && c.z < -5, 8));
  assert.equal(cave.state, 'open');
  assert.ok(s.nav.free(2, -12, 0.4));
  send();
  assert.ok(Math.abs(c.x + 12) < 0.1 && Math.abs(c.z) < 0.1, 'home by the same road');
});

const shaft = (p: Probe): void => { p.s.level.platform({ def: 'cage', path: [-12, -4, 4, 12].map((x) => ({ x, z: 0 })) }); };
const cageOf = (p: Probe) => p.s.w.platforms.find((q) => q.def === CAGE)!;
/** Shards split: finish off the halves too. */
const clear = (p: Probe): void => { for (let k = 0; k < 3; k++, run(p, 0.1)) for (const a of [...p.s.w.actors]) if (a !== p.me && !a.dead) p.s.combat.kill(a, p.me.id, 'test'); };

test('cage lift: three stops, a fight at each with a knock in advance, then goes on; half the foes on replay', () => {
  const ride = (again: boolean): { foes: number; time: number } => {
    const p = pit([], shaft), c = cageOf(p), stops: number[] = [], { s } = p;
    s.w.run.kind = 'campaign'; s.w.run.level = '3-1'; s.w.profile.beacons.dusk = data.levels['3-1'].number + (again ? 1 : 0);
    s.place(p.me, 12, 5);
    run(p, 1.5);
    assert.ok(!c.moving, 'does not ride to the far edge before the fights');
    s.place(p.me, -16, 5);
    run(p, 1.5);
    assert.ok(!c.moving, 'waits without the hero');
    s.place(p.me, -12, 0);
    assert.ok(until(p, () => c.moving, 2) && c.closed);
    const from = s.w.time;
    for (let stop = 1; stop <= L.stops; stop++) {
      assert.ok(until(p, () => !c.moving, 8));
      stops.push(c.at);
      assert.ok(!c.closed && s.ai.alive() === 0, 'knock first');
      assert.ok(until(p, () => s.ai.alive() > 0, 2));
      run(p, 1.5);
      assert.ok(!c.moving, 'waits for the fight to end');
      s.place(p.me, c.x, c.z);
      clear(p);
      run(p, 1);
    }
    assert.deepEqual(stops, [1, 2, 3]);
    assert.ok(c.data.done && !c.moving);
    run(p, 3);
    assert.ok(!c.moving, 'does not carry off until the hero steps off');
    const knock = p.log.find((l) => l.e.type === 'cue' && l.e.id === 'mines.knock')!, out = p.log.find((l) => l.e.type === 'cue' && l.e.id === 'mines.crew')!;
    assert.ok(out.t - knock.t > 0.9);
    return { foes: of(p, 'cue').filter((e) => e.id === 'mines.crew').length, time: s.w.time - from };
  };
  const one = ride(false), two = ride(true);
  assert.ok(two.foes <= one.foes * L.repeat + 1.5 && two.time < one.time, JSON.stringify([one, two]));
});

test('cage lift: hero died at a stop, it returns, survivors wait, no new ones', () => {
  const p = pit([], shaft), c = cageOf(p), { s } = p;
  s.place(p.me, -12, 0);
  assert.ok(until(p, () => c.data.stop === 1 && s.ai.alive() > 0, 12));
  same(p, 1);
  for (const a of s.w.actors) if (a !== p.me) a.speed = 0;
  s.place(p.me, -22, 0);
  assert.ok(until(p, () => c.at === 0 && !c.moving, 12), 'returned');
  const n = s.ai.alive();
  s.place(p.me, -12, 0);
  assert.ok(until(p, () => c.data.stop === 1, 12));
  run(p, 2);
  assert.equal(s.ai.alive(), n);
  s.place(p.me, c.x, c.z);
  clear(p);
  assert.ok(until(p, () => c.at === 2 && c.moving, 4), 'next');
  // Died on the way: the sides don't hold.
  s.place(p.me, -22, 0);
  run(p, 0.2);
  assert.ok(far(p.me, c) > 12 && !c.closed, `${p.me.x}`);
});

test('cage lift: a recaptured one does not carry the hero off mid fight', () => {
  const p = pit([], shaft), c = cageOf(p), { s } = p;
  c.data.done = 1;
  const foe = s.ai.spawn('rustle', -8, 0);
  foe.hp = foe.maxHp = 1e6;
  s.place(p.me, -12, 0);
  assert.ok(until(p, () => s.hero.inCombat(), 3));
  same(p, 3);
  assert.ok(!c.moving);
  s.combat.kill(foe, p.me.id, 'test');
  assert.ok(until(p, () => c.moving, 12), 'carries after the fight');
});

test('Spark: while the cage is stuck there is no helping; hold E and it is free', () => {
  let who!: Prop, b!: Prop;
  const p = pit([], (q) => { who = q.s.level.prop('rescue', 6, 0, { solid: true }); b = q.s.level.prop('mines.rescue', 3, 0, { r: 1.3, solid: true }); });
  assert.deepEqual([who.state, b.state], ['trapped', 'idle']);
  p.s.place(p.me, 1, 0);
  const i = emptyInput(); i.held.use = true; i.pressed = ['use'];
  for (let n = 0; n < 48; n++) { p.s.step(i); i.pressed = []; }
  assert.ok(b.data.k > 0.3 && b.state === 'idle');
  same(p, 0.4, i); // loading mid-hold: it's finished from the same point
  p.s.w.run.level = '3-1'; // after the check: a real level has its own map
  for (let n = 0; n < 48; n++) p.s.step(i);
  assert.deepEqual([b.state, who.state], ['open', 'free']);
  assert.deepEqual(of(p, 'say').map((e) => e.who), ['spark']);
});

/** Four crystals in a row, a gate and a stash. */
function choir(seed = 1): { p: Probe; list: Prop[] } {
  let list!: Prop[];
  const p = pit([], (q) => {
    for (let i = 0; i < seed; i++) q.s.rnd('level');
    list = [0, 1, 2, 3].map((n) => q.s.level.prop(`mines.singer.${n}`, -6 + n * 4, 0, { r: 0.6, solid: true, data: { room: 0 } }));
    q.s.map.spots.push({ id: 'gate', kind: 'block', x: 0, z: -8, face: 0, tags: [GATE, 'w=4', 'room=0'] });
    q.s.level.wall({ def: GATE, x: 0, z: -10, x2: 0, z2: -6 });
    q.s.w.mod.level.rooms[0].doors = [q.s.level.wall({ def: 'secret.lamp', x: 9, z: -10, x2: 9, z2: -6 }).id];
  });
  return { p, list };
}
const melody = (p: Probe): number[] => p.s.w.mod.mines!.songs[0].melody;

test('melody: near the crystals it is shown by light and sound in order, no repeats in a row', () => {
  const { p, list } = choir();
  run(p, 3);
  assert.equal(of(p, 'cue').filter((e) => e.id.startsWith('mines.note')).length, 0, 'silent from afar');
  p.s.place(p.me, 0, 5);
  const seen: number[] = [];
  let lit = -1;
  run(p, 4, () => { const now = list.findIndex((q) => q.state === 'lit'); if (now >= 0 && now !== lit) seen.push(now); lit = now; });
  assert.deepEqual(seen, melody(p), 'visible without sound too');
  assert.deepEqual(of(p, 'cue').filter((e) => e.id.startsWith('mines.note')).map((e) => e.value), melody(p));
  assert.equal(melody(p).length, NOTES);
  const all = new Set([1, 2, 3, 4, 5, 6].map((n) => { const m = melody(choir(n).p); m.forEach((v, i) => assert.ok(!i || v !== m[i - 1])); return m.join(); }));
  assert.ok(all.size > 3, 'the seed changes the melody');
});

test('melody: the right one opens a shortcut and stash, a mistake puts it out and restarts', () => {
  const { p, list } = choir(), m = melody(p), { s } = p, shut = (): string[] => s.w.walls.filter((w) => !w.dead).map((w) => w.def);
  const hit = (n: number): void => { slash(p, list[n]); run(p, 0.4); };
  hit(m[0]); hit(m[1]);
  assert.equal(s.w.mod.mines!.songs[0].at, 2);
  same(p, 1);
  hit([0, 1, 2, 3].find((n) => n !== m[2])!);
  assert.ok(list.every((q) => q.state === 'wrong') && (s.w.mod.mines!.songs[0].at as number) === 0);
  assert.deepEqual(shut(), [GATE, 'secret.lamp']);
  run(p, 1.5);
  assert.ok(list.every((q) => q.state !== 'wrong'));
  for (const n of m) hit(n);
  assert.deepEqual(shut(), []);
  assert.ok(list.every((q) => q.state === 'lit'));
  assert.ok(!s.reg.props['mines.singer.0'].usable!(s, list[0]));
});

test('a foe hits light crystals but does not break the song', () => {
  const { p, list } = choir(), c = p.s.level.prop('mines.crystal', 0, 6, { r: 0.8 }), a = foe(p, 'shard', 0, 8);
  const blow = { source: a.id, blow: { kind: 'melee' } } as never;
  p.s.reg.props['mines.crystal'].hit!(p.s, c, blow);
  assert.equal(c.state, 'lit');
  p.s.reg.props['mines.singer.0'].hit!(p.s, list[melody(p)[0]], blow);
  assert.equal(p.s.w.mod.mines!.songs[0].at, 0);
  assert.ok(far(a, c) > 0);
});
