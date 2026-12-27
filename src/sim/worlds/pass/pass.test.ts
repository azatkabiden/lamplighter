import assert from 'node:assert/strict';
import { test } from 'node:test';
import { status, blow } from '../../../core/make.ts';
import { data } from '../../../data/index.ts';
import { foe, of, run, strike, until, type Probe } from '../../ai/probe.test.ts';
import { emptyInput } from '../../examples/fight.ts';
import { campaign, clear, cold, far, fence, field, gate, ground, push, put, same, spot } from '../common/place.test.ts';
import { EVERY, SPEED, WARN } from './avalanche.ts';
import { GONDOLA } from './gondola.ts';
import { DOOR, MELT } from './mirrors.ts';
import { EMBER, GUST, OMEN } from './storm.ts';

const N = data.worlds.pass.numbers, L = data.levels['4-2'].numbers;
const gusts = (p: Probe): number[] => of(p, 'cue').filter((e) => e.id === 'pass.gust').length ? p.log.filter((l) => l.e.type === 'cue' && l.e.id === 'pass.gust').map((l) => l.t) : [];
const windy = (p: Probe): boolean => p.s.w.zones.some((z) => z.def === GUST && !z.dead && z.from <= p.s.w.time);

test('blizzard: a 3 s gust every 20–30 s, the pennant flaps in advance, pushes everyone 2 m/s', () => {
  let vane!: ReturnType<typeof put>;
  const p = field('pass', (q) => { vane = put(q, 'pass.vane', 0, 0); });
  assert.ok(until(p, () => vane.state === 'hot', 40));
  p.s.place(p.me, 0, 5);
  const omen = p.s.w.time, { me } = p, at = { x: me.x, z: me.z }, a = foe(p, 'shieldbearer', me.x + 6, me.z, 'boss');
  a.speed = 0;
  const was = { x: a.x, z: a.z };
  run(p, OMEN - 0.1);
  assert.ok(far(me, at) < 0.01, 'calm before the gust');
  assert.ok(until(p, () => windy(p), 1) && p.s.w.time - omen >= OMEN - 0.05);
  run(p, N.gustTime + 0.2);
  assert.ok(Math.abs(far(me, at) - N.wind * N.gustTime) < 0.4, `${far(me, at)}`);
  assert.ok(far(a, was) > 3, 'the foe too');
  assert.equal(vane.state, 'idle');
  run(p, 100);
  const t = gusts(p);
  assert.ok(t.length >= 3);
  // Between the end of the last and start of the next.
  for (let i = 1; i < t.length; i++) assert.ok(t[i] - t[i - 1] - N.gustTime >= N.gustFrom - 0.1 && t[i] - t[i - 1] - N.gustTime <= N.gustTo + 0.1, `${t[i] - t[i - 1]}`);
});

test('blizzard: cold builds in the wind, none behind a wall, locals do not care; save mid gust', () => {
  const p = field('pass'), { s, me } = p;
  s.w.mod.pass!.next = 0;
  run(p, 0.05);
  const f = s.w.mod.pass!.face, back = { x: -Math.cos(f), z: -Math.sin(f) }, a = foe(p, 'shieldbearer', me.x + 5, me.z + 5, 'boss'), own = foe(p, 'icepick', me.x - 5, me.z + 5, 'boss');
  run(p, OMEN + 1.5);
  assert.deepEqual([cold(me), cold(a), cold(own)], [1, 1, 0]);
  same(p, 3);
  assert.ok(cold(me) >= 2);
  const q = field('pass');
  q.s.w.mod.pass!.next = 0;
  run(q, 0.05);
  const g = q.s.w.mod.pass!.face, m = { x: -16 + back.x * 0, z: 8 };
  // Wall across the wind right behind.
  const wx = m.x - Math.cos(g) * 1.2, wz = m.z - Math.sin(g) * 1.2;
  fence(q, wx - Math.sin(g) * 6, wz + Math.cos(g) * 6, wx + Math.sin(g) * 6, wz - Math.cos(g) * 6);
  run(q, OMEN + 1.5);
  assert.equal(cold(q.me), 0);
});

test('brazier: by hand, flash and fire; removes cold from all, weapon burns 8 s more and ignites', () => {
  let b!: ReturnType<typeof put>, c!: typeof b, d!: typeof b;
  const p = field('pass', (q) => { b = put(q, 'pass.brazier', 0, 0, { r: 0.7, solid: true }); c = put(q, 'pass.brazier', 20, 0, { r: 0.7, solid: true }); d = put(q, 'pass.brazier', 20, 12, { r: 0.7, solid: true }); }), { s, me } = p;
  s.reg.props['pass.brazier'].hit!(s, c, { blow: blow({ tag: 'x', kind: 'melee' }), source: me.id } as never);
  assert.equal(c.state, 'idle', 'a plain hit does not light it');
  s.reg.props['pass.brazier'].hit!(s, c, { blow: blow({ tag: 'x', kind: 'flash' }), source: me.id } as never);
  s.reg.props['pass.brazier'].hit!(s, d, { blow: blow({ tag: 'x', element: 'fire' }), source: 0 } as never);
  assert.deepEqual([c.state, d.state], ['lit', 'lit']);
  s.place(me, 1.6, 0);
  push(p, 0.5);
  same(p, 0.2);
  assert.equal(b.light, 0);
  push(p, 1.2);
  assert.ok(b.light > 0);
  assert.equal(b.state, 'lit');
  const a = foe(p, 'shieldbearer', 0, 2.5, 'boss');
  a.speed = 0;
  for (const it of [me, a]) s.combat.status(it, status({ id: 'cold', stacks: 3 }), 0, 0);
  run(p, 0.2);
  assert.deepEqual([cold(me), cold(a)], [0, 0]);
  s.place(me, -10, 0);
  run(p, N.brazierFire - 1);
  const x = foe(p, 'shieldbearer', -8, 0, 'boss');
  strike(p, x, { kind: 'melee' });
  assert.ok(s.combat.has(x, 'fire'));
  run(p, 1.2);
  assert.ok(!me.perks.some((k) => k.id === EMBER), 'burned out');
  const y = foe(p, 'shieldbearer', -8, 3, 'boss');
  strike(p, y, { kind: 'melee' });
  assert.ok(!s.combat.has(y, 'fire'));
});

test('ice: acceleration 0.5 s on it, step off and all is as before', () => {
  const p = field('pass', () => {}, [ground('ice', 0, 0, 6, 6)]), { s, me } = p, was = s.w.env.accel;
  s.place(me, 0, 0);
  run(p, 0.05);
  assert.equal(s.w.env.accel, 0.5);
  s.place(me, 12, 0);
  run(p, 0.05);
  assert.equal(s.w.env.accel, was);
});

// ───────────── 4-1

const cabin = (p: Probe) => p.s.w.platforms.find((q) => q.def === GONDOLA)!;
test('rail car: stopped and set off with combat, sides closed; save mid way; half as long on replay', () => {
  const lay = (q: Probe): void => { q.s.level.platform({ def: 'gondola', path: [{ x: -12, z: 0 }, { x: 0, z: 0 }, { x: 12, z: 0 }] }); };
  const p = field('pass', lay, [ground('pit', 0, 0, 9, 20)]), { s, me } = p;
  const { kind, level } = s.w.run;
  campaign(p, '4-1');
  s.place(me, -12, 0);
  assert.ok(until(p, () => cabin(p).moving, 2));
  const from = s.w.time;
  assert.ok(until(p, () => of(p, 'cue').some((e) => e.id === 'pass.climb'), 8));
  assert.ok(of(p, 'cue').some((e) => e.id === 'pass.scrape'), 'heard in advance');
  Object.assign(s.w.run, { kind, level });
  same(p, 4);
  campaign(p, '4-1');
  assert.ok(until(p, () => { clear(p); return !!cabin(p).data.done; }, 60));
  assert.ok(Math.abs(s.w.time - from - 45) < 1, `${s.w.time - from}`);
  assert.ok(me.x > 9);
  const q = field('pass', lay, [ground('pit', 0, 0, 9, 20)]);
  campaign(q, '4-1', true);
  q.s.place(q.me, -12, 0);
  assert.ok(until(q, () => cabin(q).moving, 2));
  const t = q.s.w.time;
  assert.ok(until(q, () => { clear(q); return !!cabin(q).data.done; }, 40) && Math.abs(q.s.w.time - t - 22.5) < 1);
});

test("Tikhon's cabin: hold E and they are free; load mid hold", () => {
  let who!: ReturnType<typeof put>, b!: typeof who;
  const p = field('pass', (q) => { who = q.s.level.prop('rescue', 6, 0, { solid: true }); b = put(q, 'pass.rescue', 3, 0, { r: 1.5, solid: true }); }), { s } = p;
  assert.deepEqual([who.state, b.state], ['trapped', 'idle']);
  s.place(p.me, 0.9, 0);
  push(p, 0.8);
  assert.ok(b.data.k > 0.3);
  const i = emptyInput(); i.held.use = true;
  same(p, 0.4, i);
  s.w.run.level = '4-1';
  for (let n = 0; n < 60; n++) s.step(i);
  assert.deepEqual([b.state, who.state], ['open', 'free']);
  assert.deepEqual(of(p, 'say').map((e) => e.who), ['tikhon']);
});

// ───────────── 4-2

/** Slope right: top at −14, width 24, length 28. */
const slope = (more: (p: Probe) => void = () => {}): Probe => field('pass', (q) => { spot(q, 'top', 'prop', -14, 0, ['pass.avalanche', 'w=24', 'run=28']); put(q, 'pass.avalanche', -14, 0, { r: 1.5, spot: 'top' }); more(q); });
const wall = (p: Probe): ReturnType<typeof put> => p.s.w.props.find((q) => q.def === 'pass.avalanche' && !q.data.lead)!;

test('avalanche: step on the slope, rumble and lane in advance, knocks all but those in cover', () => {
  const p = slope((q) => fence(q, 4, -2, 4, 2)), { s, me } = p, top = wall(p);
  assert.equal(s.w.props.filter((q) => q.def === 'pass.avalanche').length, 4, 'waves across the full width');
  s.place(me, -20, 0);
  run(p, 3);
  assert.equal(top.state, 'idle', 'quiet off the slope');
  s.place(me, 5.5, 0);
  const open = foe(p, 'shieldbearer', 5, 8, 'boss'), safe = foe(p, 'shieldbearer', 6.5, 0, 'boss');
  for (const a of [open, safe]) { a.speed = 0; a.hp = a.maxHp = 1000; }
  assert.ok(until(p, () => top.state === 'hot', 2));
  const t = s.w.time;
  assert.ok(s.w.zones.some((z) => z.def === 'warn' && z.shape.w === 24));
  assert.ok(until(p, () => top.state === 'run', 4) && s.w.time - t >= WARN - 0.05);
  same(p, 0.3);
  let low = me.maxHp;
  for (let n = 0; n < (28 / SPEED + 0.5) * 60; n++) { s.step(emptyInput()); low = Math.min(low, me.hp); }
  assert.equal(low, me.maxHp, 'hero behind a wall');
  assert.equal(safe.hp, 1000);
  assert.ok(Math.abs(1 - open.hp / 1000 - data.worlds.mines.numbers.cartFoe) < 0.01);
  s.place(me, 5, -8);
  me.hp = me.maxHp;
  assert.ok(until(p, () => top.state === 'run', EVERY + 1));
  for (let n = 0; n < 180; n++) { s.step(emptyInput()); low = Math.min(low, me.hp); }
  assert.ok(Math.abs(1 - low / me.maxHp - data.worlds.mines.numbers.cartHero) < 0.02, `${low / me.maxHp}`);
});

test('avalanche: 40 s and done, half on replay; die on the slope and it starts over', () => {
  const times = (done: boolean): number => {
    const p = slope(), { s, me } = p;
    campaign(p, '4-2', done);
    s.place(me, 0, 0);
    run(p, 60, () => { s.place(me, 0, 0); });
    assert.equal(wall(p).data.done, 1);
    const at = p.log.filter((l) => l.e.type === 'cue' && l.e.id === 'pass.rumble').map((l) => l.t);
    assert.ok(at[at.length - 1] + WARN - at[0] <= L.time * (done ? L.repeat : 1));
    return at.length;
  };
  assert.deepEqual([times(false), times(true)], [5, 3]);
  const p = slope();
  p.s.place(p.me, 0, 0);
  run(p, 5);
  assert.ok(until(p, () => wall(p).state === 'run', 10) && wall(p).data.end > 0);
  p.s.combat.kill(p.me, 0, 'test');
  p.s.step(emptyInput());
  assert.equal(wall(p).data.end, 0);
  assert.ok(!wall(p).data.done);
});

// ───────────── 4-3

function dome(): { p: Probe; m: ReturnType<typeof put>[]; door: ReturnType<typeof put> } {
  const m: ReturnType<typeof put>[] = [];
  const p = field('pass', (q) => {
    put(q, 'pass.telescope', -12, 0, { r: 1, solid: true });
    m.push(put(q, 'pass.mirror', -2, 0, { r: 0.8, solid: true }), put(q, 'pass.mirror', -2, 10, { r: 0.8, solid: true }), put(q, 'pass.mirror', 8, 10, { r: 0.8, solid: true }));
    gate(q, DOOR, 14, 14);
    // Only the third mirror sees the door.
    q.s.map.walls.push({ x: 4, z: 2, x2: 11, z2: 8, r: 0.4, low: false });
    q.s.map.walls.push({ x: 0, z: 12, x2: 6, z2: 12, r: 0.4, low: false });
  });
  return { p, m, door: p.s.w.props.find((q) => q.def === DOOR)! };
}
const spin = (p: Probe, q: ReturnType<typeof put>): void => { p.s.reg.props['pass.mirror'].use!(p.s, q, p.me); run(p, 0.4); };
test('mirrors: a beam goes from the telescope along the chain and melts the door, a wall in its way blocks', () => {
  const { p, m, door } = dome(), { s } = p, beams = (): number => s.w.zones.filter((z) => z.def === 'pass.beam' && !z.dead).length;
  assert.deepEqual(m.map((q) => q.state), ['lit', 'idle', 'idle']);
  assert.equal(beams(), 1);
  for (let n = 0; n < 3 && m[1].state !== 'lit'; n++) spin(p, m[0]);
  for (let n = 0; n < 3 && m[2].state !== 'lit'; n++) spin(p, m[1]);
  assert.deepEqual(m.map((q) => q.state), ['lit', 'lit', 'lit']);
  assert.equal(door.state, 'idle');
  for (let n = 0; n < 4 && !door.data.warm; n++) spin(p, m[2]);
  assert.equal(door.data.warm, 1);
  assert.ok(s.w.walls.some((w) => w.def === DOOR && !w.dead));
  run(p, MELT / 2);
  assert.equal(door.state, 'half');
  same(p, 0.5);
  run(p, MELT);
  assert.equal(door.state, 'open');
  assert.ok(!s.w.walls.some((w) => w.def === DOOR && !w.dead), 'passage open');
  assert.equal(s.reg.props['pass.mirror'].usable!(s, m[0]), false);
});
test('mirrors: it does not melt while the beam is off the door', () => {
  const { p, m, door } = dome();
  for (let n = 0; n < 3 && m[1].state !== 'lit'; n++) spin(p, m[0]);
  run(p, MELT * 2);
  assert.ok(!door.data.melt && door.state === 'idle');
});

test('wind does not throw a returned one into the same chasm again and again', () => {
  const p = field('pass', () => {}, [ground('pit', 0, 8, 3, 8)]), { s, me } = p;
  s.addZone({ def: GUST, team: 'none', x: 0, z: 8, shape: { r: 40 }, windX: N.wind, windZ: 0, until: s.w.time + 4 });
  s.place(me, -3.2, 8);
  run(p, 4);
  const falls = of(p, 'fall').filter((e) => e.actor === me.id).length;
  assert.ok(falls >= 1 && falls <= 2, `${falls}`);
});

test('avalanche waves stand across the whole slope, not in a heap', () => {
  const p = field('pass', (q) => { const at = spot(q, 'top', 'prop', 0, -10, ['pass.avalanche', 'w=24', 'run=20'], Math.PI / 2); put(q, 'pass.avalanche', 0, -10, { face: at.face, spot: at.id }); });
  const x = p.s.w.props.filter((q) => q.def === 'pass.avalanche').map((q) => q.x).sort((a, b) => a - b);
  assert.equal(x.length, 4);
  for (const [i, want] of [-9, -3, 3, 9].entries()) assert.ok(Math.abs(x[i] - want) < 0.01, `${x}`);
});

test('near a lit brazier a gust never chills, near a dead one it does', () => {
  for (const [state, want] of [['lit', 0], ['idle', 1]] as const) {
    const p = field('pass', (q) => { put(q, 'pass.brazier', -14.5, 8, { r: 0.7, state }); });
    p.s.w.mod.pass!.next = 0;
    run(p, OMEN + 1.3);
    assert.equal(of(p, 'status').filter((e) => e.status === 'cold' && e.target === p.me.id).length, want, state);
  }
});
