import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../../core/api.ts';
import type { GameEvent } from '../../../core/events.ts';
import { atan2, hypot, turn } from '../../../core/math.ts';
import type { Difficulty } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { foeHealth } from '../../../data/formulas.ts';
import { blow, status } from '../../../core/make.ts';
import type { MobBehaviour } from '../../../core/api.ts';
import { emptyInput, quiet } from '../../examples/fight.ts';
import { field, hurt, immortal, pairs, run, smart } from '../../elite/probe.test.ts';
import { loadSim } from '../../sim.ts';
import { pause } from './fight.ts';
import { trial } from './trial.test.ts';

// Attacks already provided by the world folder aren't replaced by trial ones.
const taken = quiet().reg.attacks;
const extra = [{ ...trial, attacks: Object.fromEntries(Object.entries(trial.attacks!).filter(([id]) => !taken[id])) }], o = { extra };
const near = (a: number, b: number, e = 1e-6): void => assert.ok(Math.abs(a - b) <= e, `${a} instead of ${b}`);
const arena = (d: Difficulty = 'dusk'): Sim => field(d, o);
/** Wait until the framework releases the boss. */
const awake = (s: Sim): void => { for (let n = 0; n < 600 && (s.boss.active()?.wardUntil ?? 0) > s.w.time - 1 / 60; n++) run(s, 1 / 60, {}, immortal(s)); };

test('intro: invulnerable 3 s and does not strike, not again in the same game', () => {
  const s = arena(), a = s.boss.start('try', 8, 0);
  assert.equal(a.data.again, 0);
  const seen = run(s, 2.9);
  assert.ok(seen.some((e) => e.type === 'bossStart' && !e.again) === false, 'event went out before the tick');
  assert.ok(!seen.some((e) => e.type === 'windup'));
  assert.equal(hurt(s, a, 50), 0);
  awake(s);
  assert.ok(hurt(s, a, 50) > 0);
  const next = quiet(o), again = (next.w.profile.parts = s.w.profile.parts, next.boss.start('try', 8, 0));
  assert.equal(again.data.again, 1);
  assert.ok(run(next, 1.5).some((e) => e.type === 'windup'));
});

test('phase: threshold holds, 1.5 s invulnerable, projectiles and windup gone, summons at most 6 and no rewards', () => {
  const s = arena(), a = s.boss.start('try', 8, 0);
  awake(s);
  s.ranged.fire({ def: 'try', owner: a.id, team: 'foe', x: -15, z: -12, face: 0, speed: 1, blow: s.reg.attacks['guard.swing'].blow! });
  hurt(s, a, 1e6);
  near(a.hp, a.maxHp * 0.65);
  const seen = run(s, 1 / 60), at = s.w.time;
  assert.equal(seen.filter((e) => e.type === 'phase').length, 1);
  assert.equal(s.boss.phase(a), 1);
  assert.equal(s.w.shots.length, 0);
  assert.equal(a.action, null);
  near(a.wardUntil - at, 1.5);
  assert.equal(hurt(s, a, 1e6), 0);
  const called = s.w.actors.filter((b) => b.master === a.id);
  assert.equal(called.length, 6);
  assert.ok(called.every((b) => b.reward === 0 && b.charge === 0.5));
  assert.equal(s.boss.summon(a, 'rustle', 1), 0);
  a.hp -= 100;
  s.combat.heal(a, 1e6, 'other');
  near(a.hp, a.maxHp * 0.65);
});

test('pauses: 0.35 s within a combo, 1.5–2.5 s after it, a quarter shorter on Darkness', () => {
  for (const [d, lo, hi] of [['dusk', 1.5, 2.5], ['dark', 1.125, 1.875]] as const) {
    const s = arena(d), a = s.boss.start('try', 8, 0), gaps: number[] = [];
    a.perks = a.perks.filter((p) => !p.id.startsWith('elite.'));
    let free = 0;
    run(s, 60, {}, () => {
      immortal(s)();
      if (!a.action) free ||= s.w.time;
      else if (free) { gaps.push(s.w.time - free); free = 0; }
    });
    gaps.shift();
    const short = gaps.filter((g) => g < 0.5), long = gaps.filter((g) => g >= 0.5);
    assert.ok(long.length > 5 && Math.abs(short.length / long.length - 2) < 0.35, `${short.length} and ${long.length}`);
    assert.ok(short.every((g) => Math.abs(g - 0.35) < 0.04));
    assert.ok(long.every((g) => g > lo - 0.03 && g < hi + 0.04), `${d}: ${long.map((g) => g.toFixed(2))}`);
  }
});

test('arena object: dash into a trunk stuns 4 s and breaks the trunk', () => {
  const s = arena(), a = s.boss.start('try', 0, 0), me = s.hero.actor();
  awake(s);
  hurt(s, a, 1e6);
  const trunk = s.w.props.find((p) => p.def === 'trunk')!;
  let stunned = 0;
  run(s, 14, {}, () => {
    immortal(s)();
    s.place(me, trunk.x * 1.5, trunk.z * 1.5);
    for (const b of s.w.actors) if (b.master === a.id) b.dead = true;
    if (s.combat.has(a, 'stun')) stunned += 1 / 60;
  });
  assert.ok(stunned > 3.9);
  assert.ok(s.w.props.filter((p) => p.def === 'trunk').length < 4);
});

test('trial boss goes start to end: three phases, one win, summons scattered', () => {
  for (const d of ['dusk', 'night', 'dark'] as const) for (let k = 0; k < 4; k++) {
    const seen: GameEvent[] = [], s = quiet({ ...o, listeners: [(e) => { if (['phase', 'bossEnd', 'bossStart', 'kill'].includes(e.type)) seen.push(e); }] }, { difficulty: d, seed: k + 1 }), i = emptyInput();
    s.boss.start('try', 8, 0);
    let ticks = 0;
    for (; ticks < 300 * 60 && s.boss.active(); ticks++) { immortal(s)(); s.step(smart(s, i)); }
    run(s, 0.1);
    assert.ok(!s.boss.active(), `${d}: fight did not end`);
    assert.deepEqual(seen.filter((e) => e.type === 'phase').map((e) => e.phase), [1, 2]);
    assert.equal(seen.filter((e) => e.type === 'bossEnd').length, 1);
    assert.equal(s.ai.alive(), 0);
  }
});

test('every trait pair on boss and guard: fight ends, shield 2%', () => {
  const worst = { boss: 0, guard: 0 };
  for (const [n, pair] of pairs(true).entries()) for (const def of ['try', 'bruin']) {
    const s = quiet(o, { difficulty: 'dusk', seed: n + 1 }), i = emptyInput(), a = s.boss.start(def, 8, 0);
    s.elite.make(a, pair.map((p) => `elite.${p}`));
    assert.equal(a.perks.filter((p) => p.id.startsWith('elite.')).length, 2);
    let ticks = 0;
    for (; ticks < 300 * 60 && s.boss.active(); ticks++) {
      immortal(s)();
      s.step(smart(s, i));
      assert.ok(a.dead || a.shield <= a.maxHp * 0.02 + 1e-6);
    }
    assert.ok(!s.boss.active(), `${def} ${pair}: did not end`);
    worst[a.rank as 'boss' | 'guard'] = Math.max(worst[a.rank as 'boss' | 'guard'], ticks / 60);
  }
  console.log(`longest fight: boss ${worst.boss.toFixed(0)} s, guard ${worst.guard.toFixed(0)} s`);
});

test('all ten guards are ready without code: health 1400, traits by difficulty, melee hit 12', () => {
  for (const [id, row] of Object.entries(data.guards)) {
    const s = arena('dark'), a = s.boss.start(id, 6, 0), me = s.hero.actor();
    near(a.maxHp, 1400 * foeHealth(a.power));
    assert.deepEqual([a.rank, a.r], ['guard', row.r]);
    assert.equal(a.perks.filter((p) => p.id.startsWith('elite.')).length, 2);
    assert.equal(s.boss.active(), a);
    const seen = run(s, 20, {}, immortal(s));
    assert.ok(seen.some((e) => e.type === 'windup' && e.def === id), `${id} does not strike`);
    const crowd = s.w.actors.filter((b) => b.def === id);
    assert.equal(crowd.length, row.numbers.bodies ?? 1);
    s.place(me, -15, 0);
    hurt(s, crowd.at(-1)!, 1e6);
    run(s, 2 / 60);
    assert.ok(!s.w.actors.some((b) => b.def === id), `${id}: shared health`);
  }
});

test('guard: base attack with guard damage, melee hit, own attack', () => {
  const s = arena(), a = s.boss.start('bruin', 6, 0), ids = new Set<string>(), called = new Set<number>();
  run(s, 40, {}, () => {
    immortal(s)();
    for (const e of s.events) if (e.type === 'windup' && e.actor === a.id) ids.add(e.id);
    for (const b of s.w.actors) if (b.master === a.id) called.add(b.id);
  });
  assert.ok(ids.has('guard.swing') && ids.has('bruin.roar') && called.size >= 3, [...ids].join());
  const b = s.boss.start('overseer', 0, 0), me = s.hero.actor(), row = data.attacks['stonemason.slam'];
  me.safeUntil = me.wardUntil = 0;
  me.hp = me.maxHp;
  const lost = s.combat.hit(me, { ...s.reg.attacks['guard.swing'].blow!, tag: row.id, base: row.damage }, { source: b.id, team: 'foe', x: 0, z: 0 });
  near(lost, 22 * 2 ** (1 / 20), 0.01);
});

test('the Choir strikes in turn: two bodies do not wind up at once', () => {
  const s = arena();
  s.boss.start('choir', 6, 0);
  let both = 0, hits = 0;
  run(s, 30, {}, () => {
    immortal(s)();
    if (s.w.actors.filter((a) => a.def === 'choir' && a.action?.phase === 'windup').length > 1) both++;
    hits += s.events.filter((e) => e.type === 'windup' && e.def === 'choir').length;
  });
  assert.ok(hits > 8 && both === 0, `strikes ${hits}, together ${both}`);
});

test('hero left the arena or died: guard invulnerable and home, returned: fight goes on from there', () => {
  const s = arena(), me = s.hero.actor();
  s.map.pieces.push({ piece: 'x', x: 10, z: 0, quarter: 0, mirror: false, w: 18, d: 24, layout: 0, role: 'arena' });
  s.place(me, 5, 0);
  const a = s.boss.start('try', 10, 0);
  awake(s);
  hurt(s, a, 500);
  const { hp } = a;
  s.place(me, -10, 0);
  run(s, 4, {}, immortal(s));
  assert.equal(hurt(s, a, 50), 0);
  assert.ok(hypot(a.x - 10, a.z) < 0.6 && !a.action);
  s.place(me, 6, 0);
  const seen = run(s, 3, {}, immortal(s));
  assert.ok(seen.some((e) => e.type === 'bossStart' && e.again) && seen.some((e) => e.type === 'windup'));
  assert.equal(a.hp, hp);
});

test('hero walked away from the guard: “in combat” fades, returned: in combat again', () => {
  const s = arena(), me = s.hero.actor();
  s.map.pieces.push({ piece: 'x', x: 10, z: 0, quarter: 0, mirror: false, w: 18, d: 24, layout: 0, role: 'arena' });
  s.place(me, 5, 0);
  const a = s.boss.start(Object.keys(data.guards)[0], 10, 0);
  awake(s);
  run(s, 1, {}, immortal(s));
  assert.equal(s.hero.inCombat(), true);
  s.place(me, -10, 0);
  run(s, 1, {}, immortal(s));
  assert.equal(a.ai.state, 'boss');
  assert.equal(s.hero.inCombat(), false);
  s.place(me, 6, 0);
  run(s, 1, {}, immortal(s));
  assert.equal(s.hero.inCombat(), true);
});

test('save mid second phase: exact copy goes the same, a resume restarts the fight', () => {
  const s = quiet(o, { difficulty: 'dark' }), i = emptyInput(), me = s.hero.actor();
  s.w.hero.flash = 30;
  const a = s.boss.start('try', 8, 0), kinds = a.perks.map((p) => p.id);
  awake(s);
  hurt(s, a, 1e6);
  run(s, 5, {}, immortal(s));
  s.w.hero.flash = 90;
  me.hp = me.maxHp * 0.5;
  const text = s.save(), same = loadSim(text, o);
  for (let n = 0; n < 300; n++) { s.step(i); same.step(i); }
  assert.equal(same.save(), s.save());
  const again = loadSim(text, { ...o, resume: true }), b = again.boss.active()!, h = again.hero.actor();
  assert.deepEqual([b.hp, b.maxHp, again.boss.phase(b), b.x, b.z, b.shield], [a.maxHp, a.maxHp, 0, 8, 0, 0]);
  near(b.hpFloor, b.maxHp * 0.65);
  assert.deepEqual(b.perks.map((p) => p.id), kinds);
  assert.equal(again.w.hero.flash, 30);
  near(h.hp, h.maxHp * 0.5, 1e-6);
  const seen = run(again, 6, {}, immortal(again));
  assert.ok(!again.w.actors.some((c) => c.master === b.id));
  assert.equal(again.w.props.filter((p) => p.def === 'trunk').length, 4);
  assert.ok(seen.some((e) => e.type === 'windup' && e.actor === b.id));
  hurt(again, b, 1e6);
  near(b.hp, b.maxHp * 0.65);
});

test('no healing by quitting: a potion drunk in the fight does not stay', () => {
  const s = quiet(o), me = s.hero.actor();
  me.hp = me.maxHp * 0.3;
  s.boss.start('try', 8, 0);
  me.hp = me.maxHp;
  const h = loadSim(s.save(), { ...o, resume: true }).hero.actor();
  near(h.hp, h.maxHp * 0.3, 0.01);
});

const room = (s: Sim): void => { s.map.pieces.push({ piece: 'x', x: 10, z: 0, quarter: 0, mirror: false, w: 18, d: 24, layout: 0, role: 'arena' }); };
const zoneOf = (s: Sim, owner: number, def = 'try', more = {}) => s.addZone({ def, owner, team: 'foe', x: 0, z: 0, shape: { r: 2 }, until: s.w.time + 60, ...more });
const mob = (s: Sim, id: string, it: MobBehaviour): void => { s.reg.mobs[id] = it; };

test('guard with data.turn from spawn: turn speed and attack number do not interfere', () => {
  const s = quiet(o);
  mob(s, 'bruin', { spawn(_s, me) { Object.assign(me.data, { turn: 2.5, notice: 7, near: 3, far: 8 }); } });
  const a = s.boss.start('bruin', 6, 0), ids = new Set<string>();
  run(s, 30, {}, () => { immortal(s)(); for (const e of s.events) if (e.type === 'windup') ids.add(e.id); });
  assert.equal(a.data.turn, 2.5);
  assert.ok(ids.has('guard.swing') && ids.has('bruin.roar'));
  const again = loadSim(s.save(), { ...o, resume: true });
  assert.deepEqual(again.boss.active()!.data, { turn: 2.5, notice: 7, near: 3, far: 8, phase: 0 });
});

test('paid return: health not lost by quitting, shield from the fight does not stay, no extra for the wounded on entry', () => {
  const s = quiet(o), me = s.hero.actor();
  room(s);
  s.w.run.tries = 3;
  s.place(me, 5, 0);
  me.hp = me.maxHp * 0.15; me.shield = me.maxHp * 0.2;
  const a = s.boss.start('try', 10, 0);
  a.wardUntil = s.w.mod.boss.introUntil = 0;
  me.wardUntil = me.safeUntil = 0;
  s.combat.kill(me, a.id, 'try');
  for (let n = 0; n < 900 && me.hp <= 0; n++) run(s, 1 / 60);
  assert.equal(me.hp, me.maxHp);
  assert.deepEqual([s.w.mod.boss.enter.hp, s.w.mod.boss.enter.shield], [1, 0]);
  s.map.pieces.pop();
  const h = loadSim(s.save(), { ...o, resume: true }).hero.actor();
  near(h.hp, h.maxHp);
  room(s);
  me.hp = me.maxHp * 0.6; me.shield = 0;
  s.place(me, -10, 0);
  run(s, 1 / 60);
  s.place(me, 6, 0);
  run(s, 1 / 60);
  near(s.w.mod.boss.enter.hp, me.hp / me.maxHp, 0.01);
  me.hp = me.maxHp; me.shield = 50;
  s.map.pieces.pop();
  const late = loadSim(s.save(), { ...o, resume: true }).hero.actor();
  near(late.hp, late.maxHp * 0.6, late.maxHp * 0.01);
  assert.equal(late.shield, 0);
});

test('traits cannot be rerolled by quitting, after a win they drop anew', () => {
  const s = arena('dark'), of = (a: { perks: { id: string }[] }) => a.perks.filter((p) => p.id.startsWith('elite.')).map((p) => p.id).join();
  const a = s.boss.start('bruin', 6, 0), was = of(a);
  for (let n = 0; n < 8; n++) {
    // This is what level does: the body is removed, start is called again at the door.
    s.boss.active()!.dead = true;
    s.w.mod.boss.id = 0;
    run(s, 1 / 60);
    assert.equal(of(s.boss.start('bruin', 6, 0)), was);
  }
  s.combat.kill(s.boss.active()!, 0, 'try');
  run(s, 1 / 60);
  assert.equal(s.w.mod.boss.props.bruin, undefined);
});

test('win: everything hostile dies out, even from summons dead earlier; nothing finishes off the hero', () => {
  for (const kind of ['trial', 'campaign'] as const) {
    const s = quiet({ extra }, kind === 'campaign' ? { kind, level: '1-1' } : {}), me = s.hero.actor(), lethal = blow({ tag: 'try', base: 9999 });
    for (const b of s.w.actors) if (b !== me) b.dead = true;
    const a = s.boss.start('choir', 6, 0), all = s.w.actors.filter((b) => b.def === 'choir');
    assert.equal(s.boss.summon(all[1], 'rustle', 3), 3);
    const called = s.w.actors.filter((b) => b.master);
    assert.ok(called.every((b) => b.master === a.id), 'second body summoned, the owner is the main one');
    // The body's last word fades too.
    mob(s, 'choir', { died(s2, b) { zoneOf(s2, b.id); } });
    s.reg.timers.try = (s2) => { me.wardUntil = me.safeUntil = 0; s2.combat.kill(me, 0, 'try'); };
    for (const b of [...all, ...called]) {
      s.ranged.fire({ def: 'try', owner: b.id, team: 'foe', x: -5, z: 0, face: 0, speed: 1, maxDist: 40, blow: lethal });
      zoneOf(s, b.id, 'try', { blow: lethal, every: 0.5, from: s.w.time + 0.1 });
      zoneOf(s, b.id, 'try', { team: 'none', blow: lethal, every: 0.5, from: s.w.time + 0.1 });
      s.after(1, 'try', { owner: b.id });
    }
    // This one died earlier, it's no longer among the actors.
    s.combat.kill(called[0], 0, 'try');
    run(s, 2 / 60);
    assert.equal(s.actor(called[0].id), null);
    s.combat.status(me, status({ id: 'poison', power: 9999 }), a.id, 9999);
    s.combat.status(me, status({ id: 'fire', power: 9999 }), a.id, 9999);
    assert.ok(s.combat.has(me, 'poison'));
    const mine = zoneOf(s, me.id, 'try', { team: 'hero' }), hazard = zoneOf(s, 0, 'try', { team: 'none' });
    s.combat.kill(a, me.id, 'try');
    run(s, 1 / 60);
    assert.ok([...all, ...called].every((b) => b.dead));
    assert.deepEqual(s.w.zones.filter((z) => z.def === 'try' && !z.dead), [mine, hazard]);
    assert.deepEqual([s.w.shots.length, s.w.timers.filter((it) => it.def === 'try').length, me.statuses.length], [0, 0, 0]);
    me.wardUntil = me.safeUntil = 0;
    for (const b of s.w.actors) if (b !== me) b.dead = true;
    run(s, 3);
    assert.ok(me.hp > 0, kind);
  }
});

test('phase change: stun, ice and pull removed with an event, came out of ground and air', () => {
  for (const layer of ['under', 'air'] as const) for (const id of ['stun', 'frozen'] as const) {
    const s = arena(), a = s.boss.start('try', 8, 0);
    awake(s);
    s.ai.interrupt(a);
    s.combat.status(a, status({ id, time: 9, scripted: true }), 0, 0);
    const pull = zoneOf(s, a.id, 'try', { pull: 3 }), plain = zoneOf(s, a.id);
    hurt(s, a, 1e6);
    a.layer = layer;
    const seen = run(s, 1 / 60);
    assert.equal(s.boss.phase(a), 1);
    assert.ok(!s.combat.has(a, id) && pull.dead && !plain.dead);
    assert.ok(seen.some((e) => e.type === 'status' && e.target === a.id && e.status === id && !e.on));
    assert.equal(a.layer, 'ground');
  }
});

test('phase change: jump broken, combo restarts, delayed repeat never comes', () => {
  for (const going of [false, true]) {
    const s = arena(), a = s.boss.start('try', 8, 0);
    awake(s);
    for (let n = 0; n < 900 && a.data.comboAt !== 2; n++) { immortal(s)(); run(s, 1 / 60); }
    assert.equal(a.data.comboAt, 2);
    s.ai.interrupt(a);
    assert.ok(s.ai.attack(a, 'try.fist'));
    s.ai.repeat(a, a.action!, going ? 0 : 1);
    if (going) { run(s, 2 / 60, {}, immortal(s)); assert.ok(s.w.mod.ai.echoes[0].go); }
    s.nav.leap(a, 2, 0, 2);
    s.reg.bosses.try.phase = () => {};
    hurt(s, a, 1e6);
    a.hp = a.hpFloor;
    run(s, 1 / 60);
    assert.equal(s.boss.phase(a), 1);
    assert.deepEqual([a.data.comboAt, a.data.link, a.layer, a.drive], [0, 0, 'ground', null]);
    assert.ok(!s.w.zones.some((z) => z.def === 'warn' && !z.dead && z.owner === a.id), 'circle of the broken repeat went out');
    const seen = run(s, 1.4, {}, immortal(s));
    assert.ok(!seen.some((e) => (e.type === 'windup' || e.type === 'touch') && e.actor === a.id));
    assert.ok(!s.w.zones.some((z) => z.def === 'warn' && !z.dead && z.owner === a.id));
  }
});

test('hero died in the arena: guard invulnerable, goes home and comes out of the ground', () => {
  const s = arena(), me = s.hero.actor();
  room(s);
  s.place(me, 5, 0);
  const a = s.boss.start('bruin', 10, 0);
  awake(s);
  s.place(a, 5, 6);
  a.layer = 'under';
  me.hp = 0;
  s.w.hero.reviveAt = 1e6;
  run(s, 3);
  assert.equal(hurt(s, a, 50), 0);
  assert.ok(s.actor(a.id)!.layer === 'ground' && !a.action && hypot(a.x - 10, a.z) < 0.6, `${a.x} ${a.z}`);
});

test('guard without s.boss.start: after exit whole, home and calm, hero no richer', () => {
  const s = quiet(o), me = s.hero.actor();
  me.hp = me.maxHp * 0.4;
  run(s, 1 / 60);
  const was = me.hp / me.maxHp, a = s.ai.spawn('antlerback', 6, 0, { rank: 'guard' });
  a.ai.state = 'chase';
  hurt(s, a, 30);
  s.place(a, 3, 3);
  a.data.trash = 1;
  me.hp = me.maxHp; me.shield = 40; s.w.hero.flash = 80;
  const again = loadSim(s.save(), { ...o, resume: true }), b = again.actor(a.id)!, h = again.hero.actor();
  assert.deepEqual([b.hp, b.x, b.z, b.ai.state, b.data.trash], [b.maxHp, 6, 0, 'idle', undefined]);
  near(h.hp / h.maxHp, was, 0.01);
  assert.deepEqual([h.shield, again.w.hero.flash], [0, 0]);
});

test('guard did not reach in 3 s: takes the next attack', () => {
  const s = arena(), a = s.boss.start('overseer', 6, 0), me = s.hero.actor();
  s.reg.attacks['stonemason.slam'] ??= { windup: 1, tail: 0.5, seat: 'free', warn: { r: 2 } };
  awake(s);
  a.data.order = 0; a.restUntil = 0;
  let gone = 0;
  const from = s.w.time;
  run(s, 5, {}, () => {
    immortal(s)();
    // The hero stays eight meters away the whole time.
    if (!a.action) s.place(me, a.x - 8, a.z);
    if (!gone && a.data.order !== 0) gone = s.w.time - from;
  });
  near(gone, 3, 0.1);
});

test('guard: health, size and speed from spawn stay, start and resume are called once per fight', () => {
  const s = arena(), calls: string[] = [];
  const own: MobBehaviour = {
    spawn(_s, me) { me.hp = 500; me.r = 1.7; me.speed = 5; },
    start(s2, me, again) { calls.push(`start ${me.body} ${again} ${s2.w.actors.filter((b) => b.body === me.id).length}`); },
    resume(_s, me) { calls.push(`resume ${me.body}`); },
  };
  mob(s, 'choir', own);
  const a = s.boss.start('choir', 6, 0);
  assert.deepEqual([a.hp, a.maxHp, a.r, a.speed], [500, 500, 1.7, 5]);
  s.boss.start('choir', 6, 0);
  const next = quiet(o);
  mob(next, 'choir', own);
  next.boss.start('choir', 6, 0);
  next.reg.bosses.choir.resume!(next, next.boss.active()!);
  assert.deepEqual(calls, ['start 0 false 2', 'start 0 true 2', 'start 0 false 2', 'resume 0']);
});

test('pincers: both Twins wind up on the same tick, the rest in turn', () => {
  const s = arena();
  mob(s, 'twins', { together: ['twins.pincer'] });
  s.reg.attacks['twins.pincer'] = { windup: 0.9, tail: 0.4, seat: 'free', warn: { r: 3 }, atTarget: true, blow: blow({ tag: 'twins.pincer', base: 22 }) };
  s.boss.start('twins', 6, 0);
  const pincers: number[] = [];
  let mixed = 0;
  run(s, 40, {}, () => {
    immortal(s)();
    const n = s.events.filter((e) => e.type === 'windup' && e.id === 'twins.pincer').length;
    if (n) pincers.push(n);
    const acts = s.w.actors.filter((b) => b.def === 'twins' && b.action?.phase === 'windup').map((b) => b.action!.id);
    if (acts.length > 1 && acts.some((id) => id !== 'twins.pincer')) mixed++;
  });
  assert.ok(pincers.length > 3 && pincers.every((n) => n === 2), pincers.join());
  assert.equal(mixed, 0);
});

test('guard with own think from the header: Street Sweeper puts out a lantern and fights on', () => {
  const s = arena(), lamp = s.level.prop('lamp', 6, 4, { light: 5 }), ids = new Set<string>();
  mob(s, 'sweeper', {
    think(s2, me) {
      const p = s2.w.props.find((it) => it.def === 'lamp' && it.light > 0);
      me.data.own = p && (me.data.snuffAt ??= s2.w.time + 8) <= s2.w.time ? 1 : 0;
      if (!me.data.own || me.action || me.restUntil > s2.w.time) return;
      if (hypot(p!.x - me.x, p!.z - me.z) > 2) Object.assign(me.move, { mode: 'to', x: p!.x, z: p!.z, stop: 1.5, speed: 1 });
      else me.data.snuffAt = s2.w.time + (s2.ai.attack(me, 'lampthief.snuff', p!) ? 8 : 3);
    },
  });
  s.reg.attacks['lampthief.snuff'] = { windup: 1.5, tail: 0.3, seat: 'free', touch() { lamp.light = 0; } };
  s.boss.start('sweeper', 6, 0);
  run(s, 25, {}, immortal(s));
  assert.equal(lamp.light, 0);
  run(s, 10, {}, () => { immortal(s)(); for (const e of s.events) if (e.type === 'windup' && e.def === 'sweeper') ids.add(e.id); });
  assert.ok(ids.size > 0 && !ids.has('lampthief.snuff'), [...ids].join());
});

test('hero returned: a second of rest, even if an attack was broken mid-combo', () => {
  for (const at of [0.2, 0.5, 0.75]) for (const def of ['try', 'bruin']) {
    const s = arena(), me = s.hero.actor();
    room(s);
    s.place(me, 5, 0);
    const a = s.boss.start(def, 7, 0);
    awake(s);
    for (let n = 0; n < 600 && !a.action; n++) run(s, 1 / 60, {}, immortal(s));
    run(s, at, {}, immortal(s));
    s.place(me, -10, 0);
    run(s, 0.3, {}, immortal(s));
    assert.deepEqual([a.data.acted, a.data.link], [0, 0]);
    s.place(me, 5, 0);
    const from = s.w.time;
    let first = 0;
    run(s, 6, {}, () => { immortal(s)(); if (a.action && !first) first = s.w.time; });
    assert.ok(first - from >= 0.99, `${def} ${at}: ${first - from}`);
  }
});

const PINCER = 'twins.pincer';
/** Twins due for a pincer. */
function twins(x: number, z = 0) {
  const s = arena();
  mob(s, 'twins', { together: [PINCER] });
  s.reg.attacks[PINCER] = { windup: 0.9, tail: 0.4, seat: 'free', warn: { r: 3 }, atTarget: true };
  const a = s.boss.start('twins', 5, 0), b = s.w.actors.find((it) => it.body === a.id)!;
  awake(s);
  s.place(a, 5, 0); s.place(b, x, z);
  for (const it of [a, b]) { it.data.order = 2; it.restUntil = 0; }
  // The main one starts.
  b.restUntil = s.w.time + 0.05;
  return { s, a, b };
}
/** The pincer started together; how long we waited. */
function clamp(s: Sim, a: { action: unknown }, b: { action: unknown }): number {
  const from = s.w.time;
  for (let n = 0; n < 420; n++) {
    run(s, 1 / 60, {}, immortal(s));
    const acts = [a, b].map((it) => (it.action as { id: string } | null)?.id === PINCER);
    if (acts[0] || acts[1]) { assert.deepEqual(acts, [true, true], 'one without the other'); return s.w.time - from; }
  }
  return Infinity;
}

test('pincers wait for a busy one, a dash and one out of frame or not seeing, and bring it in', () => {
  { const { s, a, b } = twins(4, 3); assert.ok(clamp(s, a, b) < 0.1); }
  { const { s, a, b } = twins(4, 3); assert.ok(s.ai.attack(b, 'guard.swing')); const t = clamp(s, a, b); assert.ok(t > 0.5 && t < 5, `busy ${t}`); }
  { const { s, a, b } = twins(4, 3); s.combat.status(b, status({ id: 'stun', time: 1, scripted: true }), 0, 0); const t = clamp(s, a, b); assert.ok(t > 0.9 && t < 1.3, `stunned ${t}`); }
  { const { s, a, b } = twins(4, 3); s.nav.dash(b, 4, 5, 1); const t = clamp(s, a, b); assert.ok(t > 0.9 && t < 5, `dash ${t}`); }
  // Past the bottom screen edge: on its own it would stay there.
  { const { s, a, b } = twins(0, 10); const t = clamp(s, a, b); assert.ok(t > 0.5 && t < 5, `far away ${t}`); assert.ok(hypot(b.x, b.z) <= 6.1); }
  { const { s, a, b } = twins(0, 4); s.level.wall({ def: 'try', x: -2.5, z: 2, x2: 2.5, z2: 2, r: 0.2 }); const t = clamp(s, a, b); assert.ok(t > 0.5 && t < 5, `behind a wall ${t}`); assert.ok(s.nav.sees(b, s.hero.actor())); }
});

test('Twins from the header: the one looked at stands, the other comes', () => {
  const s = arena(), me = s.hero.actor(), view = data.guards.twins.numbers.view;
  mob(s, 'twins', {
    together: [PINCER],
    think(s2, it) {
      const h = s2.hero.actor(), off = (a: typeof it): number => Math.abs(turn(h.face, atan2(a.z - h.z, a.x - h.x)));
      const twin = s2.w.actors.find((a) => a !== it && !a.dead && (a.body || a.id) === (it.body || it.id));
      it.data.own = off(it) < view / 2 && (!twin || off(it) < off(twin)) ? 1 : 0;
      if (it.data.own) it.move.mode = 'stay';
    },
  });
  const a = s.boss.start('twins', 8, 0), b = s.w.actors.find((it) => it.body === a.id)!;
  s.place(a, 8, 0); s.place(b, 7, 5);
  awake(s);
  const x = a.x, was = hypot(b.x, b.z);
  run(s, 1, { aimX: 20, aimZ: 0 }, immortal(s));
  assert.ok(Math.abs(me.face) < 0.2);
  near(a.x, x, 0.05);
  assert.ok(hypot(b.x, b.z) < was - 1);
});

test('boss after exit: resume called once, its walls removed, data and trait data empty', () => {
  const calls: number[] = [], own = { ...trial.bosses!.try, resume: (_s: Sim, me: { id: number }) => { calls.push(me.id); } };
  const it = { extra: [{ ...extra[0], bosses: { try: own } }] }, s = quiet(it), a = s.boss.start('try', 8, 0);
  s.elite.make(a, ['elite.thrower']);
  run(s, 6, {}, immortal(s));
  assert.ok(a.perks.find((p) => p.id === 'elite.thrower')!.data.at > 0);
  a.data.trash = 1;
  const wall = s.level.wall({ def: 'try', owner: a.id, x: 3, z: 3, x2: 5, z2: 3 }), other = s.level.wall({ def: 'try', x: -3, z: 3, x2: -5, z2: 3 });
  const again = loadSim(s.save(), { ...it, resume: true }), b = again.boss.active()!;
  assert.deepEqual(calls, [a.id]);
  const left = again.w.walls.filter((w) => !w.dead).map((w) => w.id);
  assert.ok(!left.includes(wall.id) && left.includes(other.id));
  assert.deepEqual(b.data, { phase: 0 });
  assert.deepEqual(b.perks.find((p) => p.id === 'elite.thrower')!.data, {});
});

test('second body gets no shield, lump or magnet, gets the rest', () => {
  const s = arena('dark'), all = ['fast', 'fire-trail', 'vampire', 'mirror', 'light-shield', 'thrower', 'magnet', 'leader'].map((id) => `elite.${id}`);
  s.w.mod.boss.props.choir = all;
  const a = s.boss.start('choir', 6, 0), of = (it: typeof a) => it.perks.map((p) => p.id).filter((id) => id.startsWith('elite.'));
  assert.deepEqual(of(a), all);
  for (const b of s.w.actors.filter((it) => it.body === a.id)) assert.deepEqual(of(b), all.slice(0, 4));
});

test('“Swift” cuts the boss rest by a quarter', () => {
  const s = arena(), a = s.boss.start('try', 8, 0);
  const mean = (): number => { let sum = 0; for (let n = 0; n < 400; n++) sum += pause(s, a); return sum / 400; };
  const slow = mean();
  s.elite.make(a, ['elite.fast']);
  run(s, 1 / 60);
  near(slow, 2, 0.06);
  near(mean(), 2 / 1.25, 0.06);
});

test('guard: support once per every, own attacks alternate', () => {
  const s = arena(), row = data.guards.bruin, help = { ...data.attacks['bruin.roar'], id: 'try.help', damage: 0, numbers: { every: 7 } }, was = row.attacks;
  data.attacks['try.help'] = help;
  data.attacks['bruin.two'] = { ...data.attacks['bruin.roar'], id: 'bruin.two' };
  row.attacks = [...was, 'bruin.two', 'try.help'];
  try {
    for (const id of ['try.help', 'bruin.two', 'bruin.roar']) s.reg.attacks[id] = { windup: 0.4, tail: 0.2, seat: 'free' };
    const a = s.boss.start('bruin', 6, 0), helps: number[] = [], own: string[] = [];
    run(s, 60, {}, () => {
      immortal(s)();
      for (const e of s.events) if (e.type === 'windup' && e.actor === a.id) { if (e.id === 'try.help') helps.push(s.w.time); else if (e.id.startsWith('bruin.')) own.push(e.id); }
    });
    assert.ok(helps.length >= 5 && helps.length <= 9, `${helps}`);
    assert.ok(helps.every((t, n) => !n || t - helps[n - 1] >= 6.99));
    assert.ok(own.length > 4 && own.every((id, n) => !n || id !== own[n - 1]), own.join());
  } finally { row.attacks = was; delete data.attacks['try.help']; delete data.attacks['bruin.two']; }
});
