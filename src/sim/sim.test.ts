import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blow } from '../core/make.ts';
import type { PerkBehaviour } from '../core/hooks.ts';
import { emptyInput, fightInput, longFight, quiet } from './examples/fight.ts';
import { modules as all } from './modules.ts';
import { fingerprint, loadSim } from './sim.ts';

test('save mid fight: same fingerprint afterward', () => {
  let a = longFight(11);
  const i = emptyInput();
  for (let n = 0; n < 1500; n++) a.step(fightInput(a, i));
  // Catch the moment when the world has everything at once.
  const busy = (): boolean => a.w.shots.length > 0 && !!a.hero.actor().action && a.w.actors.some((it) => it.action && it.team === 'foe');
  for (let n = 0; !busy(); n++) { assert.ok(n < 20000); a.step(fightInput(a, i)); }
  let b = loadSim(a.save());
  assert.equal(fingerprint(a), fingerprint(b));
  for (let n = 0; n < 3000; n++) {
    a.step(fightInput(a, i));
    b.step(fightInput(b, i));
    if (n % 100 === 0) { assert.equal(b.save(), a.save(), `tick ${n}`); b = loadSim(b.save()); }
  }
  assert.ok(a.w.run.kills > 10);
});

test('save on forest maps: same fingerprint afterward in every piece', () => {
  for (const level of ['1-1', '1-2', '1-3']) {
    const a = longFight(11, {}, level), i = emptyInput();
    a.step(i);
    // One spot from each piece: its foes, objects and mechanic there, and Old Man Stump in the lodge.
    const rooms = new Map(a.map.spots.filter((p) => p.kind !== 'gate').map((p) => [p.tags.find((t) => t.startsWith('room=')), p]));
    for (const p of rooms.values()) {
      const me = a.hero.actor(), at = a.nav.nearest(p.x, p.z, me.r);
      a.place(me, at.x, at.z);
      me.hp = me.maxHp;
      const b = loadSim(a.save());
      for (let n = 0; n < 180; n++) { a.step(fightInput(a, i)); b.step(fightInput(b, i)); }
      assert.equal(b.save(), a.save(), `${level}, ${p.id}`);
    }
  }
});

test('load: another version or another map is an error', () => {
  const text = quiet().save();
  assert.throws(() => loadSim(text.replace(/"v":\d+/, '"v":99')), /version/);
  assert.throws(() => loadSim(text.replace(/"map":\d+/, '"map":1')), /map/);
});

test('NaN does not get into a save silently', () => {
  const s = quiet();
  s.hero.actor().vx = NaN;
  assert.throws(() => s.save(), /vx/);
});

test('repeated id and unknown trait fail at once', () => {
  assert.throws(() => quiet({ extra: [{ mobs: { rustle: {} } }] }), /Repeat mobs.rustle/);
  const s = quiet();
  assert.throws(() => s.addPerk(s.hero.actor(), 'none'), /No perk/);
});

test('combat hooks are called, a removed trait is silent', () => {
  const calls: string[] = [];
  const names = ['swingStart', 'swingHold', 'swingTouch', 'swingDone', 'swingEnd', 'comboEnd', 'shotFire', 'shotHit', 'shotEnd', 'ammoSpend', 'ammoGain', 'dodgeStart', 'dodgeThrough', 'dodgePass', 'dodgeEnd', 'potion', 'flash', 'artifact', 'rest', 'timer', 'dealing', 'dealt', 'taking', 'taken', 'kill', 'healing', 'lethal'] as const;
  const spy = Object.fromEntries(names.map((n) => [n, () => { calls.push(n); }])) as PerkBehaviour;
  const s = quiet({ extra: [{ perks: { spy } }] });
  const me = s.hero.actor(), i = emptyInput();
  s.addPerk(me, 'spy');
  s.w.profile.artifactSlots[0] = 'bell';
  const spawn = (hp = 60) => { const f = s.ai.spawn('dummy', 1.5, 0); f.hp = f.maxHp = hp; return f; };
  spawn();
  i.held.melee = true;
  for (let n = 0; n < 120; n++) s.step(i);
  i.held.melee = false;
  // Survives the flash and bell: the arrow arrives after them.
  spawn(2000);
  s.after(0.1, 'spy', { owner: me.id });
  i.held.ranged = true;
  for (let n = 0; n < 60; n++) s.step(i);
  i.held.ranged = false;
  me.hp = 50; me.safeUntil = 0; s.w.hero.flash = 100;
  s.step({ ...i, pressed: ['potion', 'flash', 'art1'] });
  for (let n = 0; n < 30; n++) s.step(i);
  spawn();
  s.step({ ...i, moveX: 1, pressed: ['dodge'] });
  s.combat.hit(me, blow({ tag: 't', scale: 'raw', base: 1 }), { source: 0, team: 'foe', x: 3, z: 0 });
  for (let n = 0; n < 60; n++) s.step(i);
  s.hero.rest(s.w.props[0]);
  s.combat.hit(me, blow({ tag: 't', scale: 'raw', base: 1e9 }), { source: 0, team: 'foe', x: 3, z: 0 });
  assert.deepEqual(names.filter((n) => !calls.includes(n)), []);
  s.dropPerk(me, 'spy');
  calls.length = 0;
  s.step(i);
  assert.equal(calls.length, 0);
});

test('lure, jump, dungeon, temporary wall, wind', () => {
  const s = quiet(), me = s.hero.actor(), i = emptyInput();
  s.map.walls.length = 0;
  const foe = s.ai.spawn('dummy', 5, 0), bait = s.ai.spawn('dummy', 6, 1, { team: 'hero' });
  s.ai.lure(bait, 7, 1);
  assert.equal(s.ai.target(foe), bait);
  for (let n = 0; n < 61; n++) s.step(i);
  assert.equal(s.ai.target(foe), me);
  const ground = blow({ tag: 't', scale: 'raw', base: 0.1 }), from = { source: me.id, team: 'hero' as const, x: 0, z: 0 };
  foe.layer = 'under';
  assert.equal(s.combat.hit(foe, { ...ground, hitsAir: true }, from), 0);
  s.nav.leap(foe, 8, 0, 0.5);
  assert.equal(s.combat.hit(foe, ground, from), 0);
  assert.ok(s.combat.hit(foe, { ...ground, hitsAir: true }, from) > 0);
  for (let n = 0; n < 31; n++) s.step(i);
  assert.equal(foe.layer, 'ground');
  assert.ok(Math.abs(foe.x - 8) < 0.01);
  const v = s.w.navVersion;
  s.level.wall({ def: 'bush', x: 2, z: -2, x2: 2, z2: 2, until: s.w.time + 1 });
  assert.ok(s.w.navVersion > v && !s.nav.sees(me, foe) && !s.nav.free(2, 0, 0.4));
  for (let n = 0; n < 62; n++) s.step(i);
  assert.ok(s.nav.sees(me, foe));
  const x = me.x;
  s.addZone({ def: 'wind', x: 0, z: 0, shape: { r: 50 }, windX: 2, until: s.w.time + 1 });
  for (let n = 0; n < 60; n++) s.step(i);
  assert.ok(Math.abs(me.x - x - 2) < 0.1);
});

test('a zero-delay timer started by a timer waits for the next step', () => {
  let runs = 0;
  const s = quiet({ extra: [{ timers: { again(it) { runs++; it.after(0, 'again'); } } }] }), i = emptyInput();
  s.after(0, 'again');
  for (let n = 1; n <= 5; n++) { s.step(i); assert.equal(runs, n); }
});

test('events outside a step and commands from a listener are not lost and arrive once', () => {
  const seen: string[] = [];
  let asked = false;
  const s = quiet({ listeners: [(e) => {
    if (e.type === 'say') seen.push(e.id);
    if (e.type === 'cue' && !asked) { asked = true; s.command({ type: 'clock', date: '2026-01-02', now: 5 }); s.emit('say', { who: '', id: 'from a listener' }); }
  }] });
  s.emit('say', { who: '', id: 'between steps' });
  s.step(emptyInput());
  assert.deepEqual(seen, ['between steps']);
  s.emit('cue', { id: 'x', actor: 0, x: 0, z: 0, value: 0 });
  s.command({ type: 'clock', date: '2026-01-01', now: 1 });
  assert.deepEqual(seen, ['between steps', 'from a listener']);
  assert.deepEqual(s.w.mod.trials, { date: '2026-01-02', now: 5 });
  s.step(emptyInput());
  assert.equal(seen.length, 2);
});

test('resume runs in module order and only on continue', () => {
  const order: string[] = [], modules = all.map((m) => ({ ...m, resume: () => { order.push(m.name); } }));
  const text = quiet().save();
  loadSim(text, { modules });
  assert.deepEqual(order, []);
  loadSim(text, { modules, resume: true });
  assert.deepEqual(order, all.map((m) => m.name));
});

test('difficulty puts its trait on foes, not the hero', () => {
  const s = quiet({ extra: [{ perks: { 'difficulty.dusk': {} } }] });
  s.w.run.difficulty = 'dusk';
  s.ai.spawn('dummy', 4, 0);
  s.step(emptyInput());
  const has = (id: number) => s.actor(id)!.perks.some((p) => p.id === 'difficulty.dusk');
  const foe = s.w.actors.find((a) => a.team === 'foe')!;
  assert.deepEqual([has(foe.id), has(s.w.hero.id)], [true, false]);
});
