import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hypot } from '../../../core/math.ts';
import type { Ground, Prop, Vec } from '../../../core/types.ts';
import { FOREVER } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { foe, of, probe, run, strike, until, type Probe } from '../../ai/probe.test.ts';
import { emptyInput, quiet } from '../../examples/fight.ts';
import { fingerprint, loadSim } from '../../sim.ts';
import { FUSE, GROW } from './gas.ts';
import { RAFT } from './raft.ts';

const W = data.worlds.swamp.numbers, L = data.levels['2-1'].numbers;
const far = (a: Vec, b: Vec): number => hypot(a.x - b.x, a.z - b.z);
const ground = (kind: Ground['kind'], x: number, z: number, hw: number, hd: number, level = FOREVER): Ground => ({ kind, x, z, hw, hd, face: 0, level });
/** Empty marsh ground: ground and spots as from a map, world mechanic on. */
function marsh(grounds: Ground[] = [], lay: (p: Probe) => void = () => {}): Probe {
  const p = probe(), { s } = p;
  s.map.walls.length = 0;
  s.map.grounds.push(...grounds);
  s.map.world = 'swamp';
  // No trial arena waves.
  s.map.pieces[0].role = 'passage';
  s.w.navVersion++;
  s.place(p.me, -16, 0);
  lay(p);
  s.step(emptyInput());
  return p;
}
const gasAt = (p: Probe, x: number, z = 0): Prop => p.s.level.prop('swamp.gas', x, z, { r: 0.6 });
const fire = (p: Probe, q: Prop, o = {}): void => { p.s.combat.strike({ kind: 'circle', r: 0.5, r0: 0, arc: 0, len: 0, w: 0, gaps: [] }, q.x, q.z, 0, { kind: 'melee', element: 'fire', scale: 'raw', base: 1, secondary: false, area: false, heavy: false, hitsAir: false, push: 0, critBonus: 0, step: -1, last: false, statuses: [], tag: 'test', ...o }, { source: p.me.id, team: 'hero', x: q.x, z: q.z }); };
/** The world goes on the same after loading. The test edited the map by hand, so the real map's fingerprint substitutes its check. */
const real = JSON.parse(quiet().save()).map;
function same(p: Probe, seconds = 2, i = emptyInput()): void {
  const a = p.s, b = loadSim(JSON.stringify({ ...JSON.parse(a.save()), map: real }));
  Object.assign(b.map, structuredClone(a.map));
  assert.equal(fingerprint(b), fingerprint(a));
  for (let n = 0; n < seconds * 60; n++) { a.step(i); b.step(i); }
  assert.equal(b.save(), a.save());
}
const push = (p: Probe, q: Prop, seconds = 0.1): void => { const i = emptyInput(); i.held.use = true; i.pressed = ['use']; for (let n = 0; n < seconds * 60; n++) { p.s.step(i); i.pressed = []; } };

test('shallow water slows the hero and outsiders by a quarter, not swamp dwellers', () => {
  const pace = (def: string, wet: boolean): number => {
    const p = marsh(wet ? [ground('shallow', 0, 0, 30, 30, -0.5)] : []);
    if (def === 'hero') { const x = p.me.x, i = emptyInput(); i.moveX = 1; for (let n = 0; n < 60; n++) p.s.step(i); return p.me.x - x; }
    p.s.place(p.me, 14, 0);
    const a = foe(p, def, -14, 0);
    run(p, 1);
    const x = a.x;
    run(p, 1);
    return a.x - x;
  };
  for (const def of ['hero', 'rustle']) assert.ok(Math.abs(pace(def, true) / pace(def, false) - (1 - W.shallowSlow)) < 0.06, def);
  assert.ok(pace('drowner', true) / pace('drowner', false) > 0.97);
});

test('gas: a plain hit does not ignite, fire, spark and flash do; the circle shows before the blast', () => {
  const p = marsh();
  p.s.place(p.me, -9, 0);
  for (const [o, hot] of [[{ element: 'none' }, false], [{ element: 'cold' }, false], [{}, true], [{ element: 'shock' }, true], [{ element: 'none', kind: 'flash' }, true]] as const) {
    const g = gasAt(p, 5);
    fire(p, g, o);
    run(p, 0.1);
    assert.equal(g.state === 'hot', hot, JSON.stringify(o));
    const z = p.s.w.zones.find((q) => q.def === 'warn' && !q.dead);
    if (hot) assert.ok(z && Math.abs(z.shape.r - W.gasRadius) < 1e-9 && z.hitAt - p.s.w.time > 0.5);
    g.dead = true;
    run(p, 1);
  }
  const a = foe(p, 'rustle', 6, 0, 'boss'), g = gasAt(p, 6, 1.2);
  a.maxHp = a.hp = 1000;
  p.s.combat.status(a, { id: 'fire', chance: 1, stacks: 1, time: 3, power: 1, scripted: false }, p.me.id, 1);
  assert.ok(until(p, () => g.state === 'hot', 1), 'a burning foe ignited it');
});

test('gas hurts everyone in the circle, neighbors chain, full again after GROW', () => {
  const p = marsh(), row = [0, 1, 2, 3].map((i) => gasAt(p, 4 + i * 3)), a = foe(p, 'drowner', 4, 1.5, 'boss'), b = foe(p, 'drowner', 4, -9, 'boss');
  a.hp = a.maxHp = b.hp = b.maxHp = 1000;
  p.s.place(p.me, 2, 0);
  p.me.hp = p.me.maxHp;
  fire(p, row[0]);
  for (let n = 0; n < (FUSE + 0.1) * 60; n++) p.s.step(emptyInput());
  assert.ok(p.me.hp < p.me.maxHp, 'hero hurt');
  assert.ok(a.hp < 1000 && b.hp === 1000);
  run(p, FUSE * 3 + 0.4);
  assert.ok(row.every((g) => g.state === 'open'), row.map((g) => g.state).join());
  const at = of(p, 'cue').filter((e) => e.id === 'swamp.boom').map((e) => e.x);
  assert.deepEqual(at, row.map((g) => g.x), 'in turn');
  run(p, GROW);
  assert.ok(row.every((g) => g.state === 'idle'));
});

const float = (p: Probe): void => { p.s.level.platform({ def: 'raft', path: [{ x: -12, z: 0 }, { x: 12, z: 0 }] }); };
const POND = [ground('deep', 0, 0, 10, 20)];
const raftOf = (p: Probe) => p.s.w.platforms.find((q) => q.def === RAFT)!;
const sweep = (p: Probe): void => { for (const a of p.s.w.actors) if (a !== p.me && a.platform) a.hp = Math.min(a.hp, 0.1); };
/** Hero holds: clears foes aboard every two seconds. */
function ride(p: Probe): number {
  const r = raftOf(p), from = p.s.w.time;
  assert.ok(until(p, () => { if (p.s.w.tick % 120 === 0) { sweep(p); for (const a of [...p.s.w.actors]) if (a !== p.me && !a.dead && a.hp <= 0.1) strike(p, a); } return !r.moving && r.data.done === 1; }, 80), 'floated there');
  return p.s.w.time - from;
}

test('raft: stopped and set off, 60 s, sides closed, foes climb with a splash in advance; half as long on replay', () => {
  const p = marsh(POND, float), r = raftOf(p);
  run(p, 2);
  assert.ok(!r.moving, 'waits without the hero');
  p.s.w.run.kind = 'campaign'; p.s.w.run.level = '2-1'; p.s.w.profile.beacons.dusk = data.levels['2-1'].number;
  p.s.place(p.me, -12, 0);
  assert.ok(until(p, () => r.moving, 2) && r.closed);
  const time = ride(p);
  assert.ok(Math.abs(time - L.time) < 1, `${time} s`);
  assert.ok(Math.abs(r.x - 12) < 0.01 && !r.closed && p.me.platform === r.id);
  const up = p.log.filter((l) => l.e.type === 'cue' && l.e.id === 'swamp.climb'), splash = p.log.filter((l) => l.e.type === 'cue' && l.e.id === 'swamp.splash');
  assert.ok(up.length >= 7 && up.length === splash.length, `${up.length} foes`);
  assert.ok(up[0].t - splash[0].t > 0.7);
  run(p, 3);
  assert.ok(!r.moving, 'does not carry back until the hero steps off');
  p.s.place(p.me, 15, 0); run(p, 0.2); p.s.place(p.me, 12, 0);
  const n = of(p, 'cue').filter((e) => e.id === 'swamp.climb').length;
  assert.ok(until(p, () => r.moving, 2));
  assert.ok(until(p, () => !r.moving, 8), 'back quickly');
  assert.equal(of(p, 'cue').filter((e) => e.id === 'swamp.climb').length, n, 'and without a fight');

  const q = marsh(POND, float);
  q.s.w.run.kind = 'campaign'; q.s.w.run.level = '2-1'; q.s.w.profile.beacons.dusk = data.levels['2-1'].number + 1;
  q.s.place(q.me, -12, 0);
  assert.ok(until(q, () => raftOf(q).moving, 2));
  assert.ok(Math.abs(ride(q) - L.time * L.repeat) < 1);
});

test('raft: hero died mid pool, the raft comes back and carries again; the same wave pays once', () => {
  const p = marsh(POND, float), r = raftOf(p);
  p.s.place(p.me, -12, 0);
  run(p, 8);
  assert.ok(r.moving && p.s.ai.alive(200) > 0 && p.s.w.actors.some((a) => a.ai.group === 200 && a.reward === 1));
  p.s.place(p.me, -20, 0);
  run(p, 0.1);
  for (const a of p.s.w.actors) if (a !== p.me) a.dead = true;
  assert.ok(until(p, () => !r.moving, 12) && !r.closed && !r.data.done);
  p.s.place(p.me, -15, 0);
  assert.ok(until(p, () => r.x < -11.9 && !r.moving, 12), 'returned empty');
  p.s.place(p.me, -12, 0);
  run(p, 6);
  const crew = p.s.w.actors.filter((a) => a.ai.group === 200 && !a.dead);
  assert.ok(r.moving && r.closed && crew.length > 0 && crew.every((a) => a.reward === 0));
});

test("Mint's boat: while caught in the snag there is no helping; hold E and Mint is free", () => {
  let who!: Prop, b!: Prop;
  const p = marsh([], (q) => { who = q.s.level.prop('rescue', 6, 0, { solid: true }); b = q.s.level.prop('swamp.rescue', 4, 0, { r: 1.2, solid: true }); });
  assert.deepEqual([who.state, b.state], ['trapped', 'idle']);
  assert.equal(p.s.reg.props.rescue.usable!(p.s, who), false);
  p.s.place(p.me, 2.1, 0);
  push(p, b, 0.8);
  assert.ok(b.data.k > 0.3 && b.state === 'idle');
  run(p, 0.6);
  assert.equal(b.data.k, 0);
  push(p, b, 0.8);
  const held = emptyInput(); held.held.use = true;
  same(p, 0.4, held); // loading mid-hold: same shift share, finished from it
  p.s.w.run.level = '2-1'; // after the check: a real level has its own map
  for (let n = 0; n < 48; n++) p.s.step(held);
  assert.deepEqual([b.state, who.state], ['open', 'free']);
  const q = marsh([], (it) => { b = it.s.level.prop('swamp.rescue', 4, 0, { r: 1.2 }); });
  assert.equal(b.state, 'open', 'rescued earlier');
  assert.ok(q);
});

test('bells: each lowers the water a step, a second hit raises it; the road opens and sinks, foes wash away', () => {
  const bells: Prop[] = [], p = marsh([ground('floor', 0, 10, 6, 4, -1.9), ground('floor', 20, 10, 6, 4, -3.9)], (q) => { for (const x of [-4, 0, 4]) bells.push(q.s.level.prop('swamp.bell', x, 0, { r: 0.8, solid: true })); }), { s, me } = p;
  const kind = (x: number): string => s.nav.ground(x, 10), ringAt = (i: number): void => { s.place(me, bells[i].x, 1.6); s.reg.props['swamp.bell'].use!(s, bells[i], me); run(p, 3); };
  run(p, 0.1);
  assert.deepEqual([kind(0), kind(20)], ['deep', 'deep']);
  ringAt(0);
  assert.deepEqual([bells[0].state, s.w.env.water, kind(0), kind(20)], ['low', -1, 'shallow', 'deep']);
  ringAt(1); ringAt(2);
  assert.deepEqual([s.w.env.water, kind(0), kind(20)], [-3, 'floor', 'shallow']);
  const a = foe(p, 'rustle', 0, 10, 'boss');
  a.maxHp = a.hp = 1000;
  ringAt(0); ringAt(1); ringAt(2);
  assert.deepEqual([bells[0].state, s.w.env.water, kind(0)], ['high', 0, 'deep']);
  assert.ok(a.hp < 1000 || a.dead, 'foe washed away');
  s.place(me, 4, -9);
  s.reg.props['swamp.bell'].hit!(s, bells[2], { source: me.id, blow: {} } as never);
  assert.equal(bells[2].state, 'high', 'cannot ring from afar');
  s.place(me, 4, 1.6);
  const i = emptyInput(); i.held.melee = true; i.pressed = ['melee']; i.aimX = 4; i.aimZ = 0;
  for (let n = 0; n < 30; n++) s.step(i);
  assert.equal(bells[2].state, 'ring', 'rings from a hit');
});

test('fireflies: notice the lantern, lead along the ford steps, wait for stragglers, return to shore', () => {
  const steps = [[1, 2], [5, 2], [5, -2], [9, -2]] as const;
  let fly!: Prop;
  const p = marsh([ground('deep', 5, 0, 7, 20), ground('shallow', 2, 2, 4, 1.2, 0), ground('shallow', 5, 0, 1.2, 3.2, 0), ground('shallow', 9, -2, 4.2, 1.2, 0)], (q) => {
    q.s.map.spots.push({ id: 'fly', kind: 'prop', x: -3, z: 2, face: 0, tags: ['swamp.fireflies', 'room=0'] }, ...steps.map(([x, z], i) => ({ id: `ford${i}`, kind: 'decor', x, z, face: 0, tags: ['swamp.ford', 'room=0'] })));
    fly = q.s.level.prop('swamp.fireflies', -3, 2, { spot: 'fly', r: 1.2, data: { room: 0 } });
  });
  p.s.place(p.me, -12, 2);
  run(p, 1);
  assert.equal(fly.state, 'idle');
  p.s.place(p.me, -6, 2);
  run(p, 2.5);
  assert.equal(fly.state, 'lead');
  assert.ok(far(fly, p.me) > 4 && far(fly, p.me) < 6, `waits: ${far(fly, p.me)}`);
  assert.ok(p.s.level.lit(fly.x + 2, fly.z), 'glows');
  same(p, 1);
  const seen = new Set<number>();
  // Hero follows the swarm step by step and never drowns.
  assert.ok(until(p, () => { steps.forEach(([x, z], i) => { if (far(fly, { x, z }) < 0.3) seen.add(i); }); p.s.place(p.me, fly.x - 0.1, fly.z); return fly.state === 'idle'; }, 20));
  assert.deepEqual([...seen], [0, 1, 2, 3]);
  assert.equal(of(p, 'fall').length, 0);
  run(p, 5.2);
  p.s.place(p.me, 12.5, -2);
  assert.ok(until(p, () => fly.state === 'lead', 2), 'and back');
  p.s.place(p.me, -14, 2);
  assert.ok(until(p, () => fly.state === 'idle' && far(fly, { x: -3, z: 2 }) < 0.3, 16), "returned to the hero's shore");
});

test('save mid place: gas, raft, water', () => {
  const g = marsh(), row = [0, 1, 2].map((i) => gasAt(g, 4 + i * 3));
  fire(g, row[0]);
  run(g, FUSE + 0.2);
  same(g);
  const r = marsh([], float);
  r.s.place(r.me, -12, 0);
  run(r, 4.4);
  assert.ok(r.s.w.timers.length > 0 || r.s.ai.alive(200) > 0);
  same(r, 8);
  const b = marsh([ground('floor', 0, 10, 6, 4, -1.9)]), q = b.s.level.prop('swamp.bell', 3, 0, { r: 0.8 });
  b.s.reg.props['swamp.bell'].use!(b.s, q, b.me);
  run(b, 0.7);
  assert.ok(b.s.w.env.water < 0 && b.s.w.env.water > -1);
  same(b);
});
