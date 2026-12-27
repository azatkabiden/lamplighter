import assert from 'node:assert/strict';
import { test } from 'node:test';
import { status } from '../../core/make.ts';
import { quiet } from '../examples/fight.ts';
import { loadSim } from '../sim.ts';
import { arena, held, options, run, strike, wear } from './probe.test.ts';

const near = (a: number, b: number, eps = 1e-6): void => assert.ok(Math.abs(a - b) <= eps, `${a} instead of ${b}`);
const DEADLY = 1e6;

test('in combat: a foe noticed the hero, while alive and seeing', () => {
  const s = arena();
  assert.equal(s.hero.inCombat(), false);
  const foe = s.ai.spawn('dummy', 13, 0);
  foe.ai.state = 'chase';
  run(s, 400);
  assert.equal(s.hero.inCombat(), true);
  foe.dead = true;
  run(s, 10);
  assert.equal(s.hero.inCombat(), false);
});

test('run ended mid-fight: on results the world stands, the fight is over', () => {
  const s = arena();
  strike(s, 5);
  run(s, 1);
  assert.equal(s.hero.inCombat(), true);
  s.w.run.over = 'lost';
  assert.equal(s.hero.inCombat(), false);
});

test('a sleeping, standing or homebound foe starts no fight', () => {
  for (const state of ['sleep', 'idle', 'home']) {
    const s = arena();
    s.ai.spawn('rustle', 18, 0).ai.state = state;
    run(s, 2);
    assert.equal(s.hero.inCombat(), false, state);
  }
});

test('in combat: 3 s after damage to either side, zero damage does not count', () => {
  const s = arena();
  strike(s, 5);
  run(s, 1);
  run(s, 178);
  assert.equal(s.hero.inCombat(), true);
  run(s, 3);
  assert.equal(s.hero.inCombat(), false);
  strike(s, 0);
  run(s, 1);
  assert.equal(s.hero.inCombat(), false);

  const b = arena(), foe = b.ai.spawn('dummy', 1.5, 0);
  foe.hp = foe.maxHp = 5;
  run(b, 30, { held: held('melee') });
  assert.equal(foe.dead, true);
  run(b, 120);
  assert.equal(b.hero.inCombat(), true);
  run(b, 100);
  assert.equal(b.hero.inCombat(), false);
});

test('no combat in camp: the mannequin does not stop armor swaps', () => {
  const s = quiet(options, { kind: 'camp', level: 'camp' });
  s.ai.spawn('dummy', 1.5, 0).hp = 1e6;
  run(s, 60, { held: held('melee') });
  assert.equal(s.hero.inCombat(), false);
});

test('0.35 s invulnerability after a hit', () => {
  const s = arena(), me = s.hero.actor();
  strike(s, 10);
  run(s, 20);
  strike(s, 10);
  run(s, 1);
  near(me.hp, me.maxHp - 10);
  run(s, 1);
  strike(s, 10);
  run(s, 1);
  near(me.hp, me.maxHp - 20);
});

test('a heavy hit knocks down for 0.6 s, at most once per 3 s', () => {
  const s = arena(), me = s.hero.actor();
  strike(s, 1, { heavy: 1 });
  run(s, 1);
  run(s, 35, { moveX: 1, held: held('melee'), aimX: -9 });
  assert.ok(me.x === 0 && !me.action);
  run(s, 3, { moveX: 1 });
  assert.ok(me.x > 0);
  strike(s, 1, { heavy: 1 });
  run(s, 1);
  assert.ok(s.w.hero.downUntil < s.w.time, 'second time too soon');
  run(s, 145);
  strike(s, 1, { heavy: 1 });
  run(s, 1);
  assert.ok(s.w.hero.downUntil > s.w.time);
});

test('a light hit does not knock down; a roll pressed while down fires on rising', () => {
  const s = arena();
  strike(s, 1);
  run(s, 1);
  assert.equal(s.w.hero.downUntil, 0);
  run(s, 30);
  strike(s, 1, { heavy: 1 });
  run(s, 30);
  assert.ok(run(s, 9, { pressed: ['dodge'] }).some((e) => e.type === 'dodge'));
});

test('a heavy hit at the tail of a roll cuts it', () => {
  const s = arena(), me = s.hero.actor();
  run(s, 17, { pressed: ['dodge'] });
  strike(s, 1, { heavy: 1 });
  run(s, 1);
  const x = me.x;
  assert.equal(me.data.roll, 0);
  run(s, 10);
  assert.ok(me.x < 4 && Math.abs(me.x - x) < 0.3);
});

test('death: 3 attempts, return after 2 s at full health, then defeat', () => {
  const s = arena(), me = s.hero.actor();
  for (const left of [2, 1]) {
    run(s, 30, { moveX: 1 });
    strike(s, DEADLY);
    const seen = run(s, 2, { moveX: 1 });
    assert.deepEqual(seen.filter((e) => e.type === 'heroDown'), [{ type: 'heroDown', triesLeft: left }]);
    const x = me.x;
    run(s, 119, { moveX: 1, pressed: ['dodge', 'potion', 'flash'] });
    assert.ok(me.hp === 0 && me.x === x);
    const back = run(s, 2);
    assert.ok(back.some((e) => e.type === 'revive'));
    assert.deepEqual([me.hp, me.x, me.z], [me.maxHp, 0, 0]);
    run(s, 130);
  }
  strike(s, DEADLY);
  const seen = run(s, 400);
  assert.equal(s.w.run.tries, 0);
  assert.equal(seen.filter((e) => e.type === 'runOver').length, 1);
  assert.equal(s.w.run.over, 'lost');
  assert.equal(me.hp, 0);
});

test('return at the last campfire; a campfire heals, returns the potion and serves once', () => {
  const s = arena(), me = s.hero.actor(), rest = s.w.props.find((p) => p.def === 'rest')!;
  s.place(me, rest.x + 1, rest.z);
  me.hp = 10;
  s.cooldown('potion', 25);
  run(s, 1, { pressed: ['use'] });
  assert.equal(me.hp, me.maxHp);
  assert.ok(s.ready('potion'));
  assert.equal(s.w.run.rest, rest.spot);
  me.hp = 10;
  run(s, 1, { pressed: ['use'] });
  assert.equal(me.hp, 10);
  s.place(me, 0, 0);
  strike(s, DEADLY);
  run(s, 125);
  assert.ok(Math.abs(me.x - rest.x) < 1 && Math.abs(me.z - rest.z) < 1);
});

test('return: statuses removed, 2 s invulnerability, old presses forgotten', () => {
  const s = arena(), me = s.hero.actor();
  s.combat.status(me, status({ id: 'poison', time: 60 }), 0, 1);
  strike(s, DEADLY);
  run(s, 120);
  const seen = run(s, 3, { pressed: ['dodge'] });
  assert.ok(seen.some((e) => e.type === 'revive') && !seen.some((e) => e.type === 'dodge'));
  assert.equal(me.statuses.length, 0);
  assert.ok(me.wardUntil > s.w.time + 1.9 && me.wardUntil <= s.w.time + 2);
});

test('after return guard and boss +15% but not above the phase threshold, elite full, normal as was, killed stay dead', () => {
  const s = arena(), me = s.hero.actor();
  const put = (rank: 'plain' | 'elite' | 'guard') => { const a = s.ai.spawn('dummy', 14, 8, { rank }); a.maxHp = 1000; a.hp = 300; return a; };
  const plain = put('plain'), elite = put('elite'), guard = put('guard'), gone = put('plain');
  gone.dead = true;
  const boss = s.boss.start('try.boss', -14, 8);
  boss.hp = boss.maxHp * 0.5;
  run(s, 2);
  assert.equal(s.boss.phase(boss), 1);
  boss.hp = boss.maxHp * 0.45;
  strike(s, DEADLY);
  run(s, 100);
  assert.equal(guard.hp, 300);
  run(s, 30);
  assert.equal(me.hp, me.maxHp);
  assert.deepEqual([plain.hp, elite.hp, guard.hp], [300, 1000, 450]);
  near(boss.hp, boss.maxHp * 0.5);
  assert.ok(!s.w.actors.includes(gone));
});

test('death mid-roll: no more rolling, hooks in pairs', () => {
  const s = arena(), me = s.hero.actor();
  run(s, 18, { pressed: ['dodge'] });
  strike(s, DEADLY);
  run(s, 2);
  const x = me.x;
  run(s, 60);
  assert.ok(me.x === x && x < 4 && !me.drive);
  assert.equal(me.data.roll, 0);
});

test('death mid-potion: healing does not revive or save the attempt', () => {
  const s = arena(), me = s.hero.actor();
  me.hp = 20;
  run(s, 20, { pressed: ['potion'] });
  assert.ok(me.hp > 20);
  strike(s, DEADLY);
  run(s, 3);
  s.combat.heal(me, 50, 'zone');
  run(s, 60);
  assert.equal(me.hp, 0);
  assert.equal(s.w.run.tries, 2);
  run(s, 60);
  assert.equal(me.hp, me.maxHp);
});

test('death on the flash tick: flash fired, charge spent, one attempt', () => {
  const s = arena(), foe = s.ai.spawn('dummy', 2, 0);
  foe.hp = foe.maxHp = 1000;
  s.w.hero.flash = 100;
  strike(s, DEADLY);
  const seen = run(s, 5, { pressed: ['flash'] });
  assert.ok(foe.hp < 1000 && seen.some((e) => e.type === 'flash'));
  assert.equal(s.w.hero.flash, 0);
  assert.equal(s.w.run.tries, 2);
});

test('beacon already lit: death spends no attempt and no defeat, hero rises in place', () => {
  const s = arena(), me = s.hero.actor();
  s.w.run.tries = 1;
  s.w.run.done = true;
  run(s, 30, { moveX: 1 });
  strike(s, DEADLY);
  run(s, 1);
  const x = me.x;
  run(s, 122);
  assert.equal(s.w.run.tries, 1);
  assert.notEqual(s.w.run.over, 'lost');
  assert.equal(me.hp, me.maxHp);
  assert.ok(Math.abs(me.x - x) < 0.6);
});

test('death after the run ended: no attempt, no heroDown, same result', () => {
  for (const over of ['win', 'left', 'lost'] as const) {
    const s = arena(), me = s.hero.actor();
    s.w.run.over = over;
    strike(s, DEADLY);
    const seen = run(s, 130);
    assert.ok(!seen.some((e) => e.type === 'heroDown' || e.type === 'runOver'), over);
    assert.deepEqual([s.w.run.tries, s.w.run.over], [3, over]);
    assert.equal(me.hp, over === 'win' ? me.maxHp : 0);
  }
});

test('hero and guard died from one hit: a win, attempt intact', () => {
  const s = quiet(options, { kind: 'campaign', level: '1-1' }), guard = s.ai.spawn('dummy', 1.5, 0, { rank: 'guard' });
  s.after(0, 'try.kill', { target: guard.id });
  strike(s, DEADLY);
  const seen = run(s, 130);
  assert.deepEqual([s.w.run.done, s.w.run.over, s.w.run.tries], [true, '', 3]);
  assert.ok(!seen.some((e) => e.type === 'heroDown'));
});

test('resuming a run: hero at the campfire, no healing, doing nothing', () => {
  let s = arena(), me = s.hero.actor();
  const rest = s.level.spot('rest')[0];
  s.w.run.rest = rest.id;
  me.hp = 7;
  s.w.hero.flash = 40;
  s.w.hero.dodge.charges = 1;
  run(s, 5, { pressed: ['dodge'], held: held('melee') });
  // A normal load doesn't touch the world, continuing from the menu puts you at the campfire.
  const text = s.save();
  assert.equal(loadSim(text, options).save(), text);
  s = loadSim(text, { ...options, resume: true });
  me = s.hero.actor();
  assert.ok(Math.abs(me.x - rest.x) < 1 && Math.abs(me.z - rest.z) < 1);
  assert.deepEqual([me.hp, s.w.hero.flash, s.w.run.tries, me.action, me.drive, me.data.roll], [7, 40, 3, null, null, 0]);
  assert.ok(me.wardUntil > s.w.time);
  const { x } = me;
  run(s, 10);
  assert.equal(me.x, x);
});

test('flash: needs 100, starts at 0, on Q, cloak builds 15% faster, no build above 100', () => {
  const s = arena(), h = s.w.hero;
  assert.equal(h.flash, 0);
  run(s, 1);
  s.hero.addFlash(10);
  near(h.flash, 11.5);
  h.flash = 99;
  assert.ok(run(s, 1, { pressed: ['flash'] }).some((e) => e.type === 'denied'));
  s.hero.addFlash(50);
  assert.equal(h.flash, 100);
  assert.ok(run(s, 1, { pressed: ['flash'] }).some((e) => e.type === 'flash'));
  assert.equal(h.flash, 0);
});

test('flash: pressed mid-roll waits for its end, 5 m circle', () => {
  const s = arena(), close = s.ai.spawn('dummy', 4, 4.5), far = s.ai.spawn('dummy', 4, -6);
  for (const a of [close, far]) a.hp = a.maxHp = 1000;
  s.w.hero.flash = 100;
  run(s, 18, { pressed: ['dodge'] });
  assert.ok(!run(s, 4, { pressed: ['flash'] }).some((e) => e.type === 'flash'));
  assert.ok(run(s, 4).some((e) => e.type === 'flash'));
  assert.ok(close.hp < 1000);
  assert.equal(far.hp, 1000);
});

test('flash charge for kills: 3, 6, 10, elite 25', () => {
  const s = arena(), me = s.hero.actor();
  wear(s, 'armor', 'shell');
  run(s, 1);
  for (const [weight, rank, gain] of [['small', 'plain', 3], ['normal', 'plain', 6], ['heavy', 'plain', 10], ['normal', 'elite', 25]] as const) {
    const foe = s.ai.spawn('dummy', 6, 0, { rank });
    foe.weight = weight;
    const before = s.w.hero.flash;
    s.combat.kill(foe, me.id, 'try');
    // Events outside a tick are dispatched by the command.
    s.command({ type: 'equip', uid: s.w.profile.worn.armor });
    near(s.w.hero.flash - before, gain);
    run(s, 1);
  }
});

test('potion: 60% over 1 s, 25 s cooldown', () => {
  const s = arena(), me = s.hero.actor();
  me.hp = 10;
  run(s, 30, { pressed: ['potion'] });
  assert.ok(me.hp > 10 && me.hp < 10 + me.maxHp * 0.6);
  run(s, 32);
  near(me.hp, 10 + me.maxHp * 0.6);
  assert.ok(run(s, 1, { pressed: ['potion'] }).some((e) => e.type === 'denied'));
  run(s, 25 * 60 - 62);
  assert.ok(run(s, 1, { pressed: ['potion'] }).some((e) => e.type === 'potion'));
});

test('artifacts on 1, 2, 3 from their slots', () => {
  const s = arena();
  s.w.profile.artifactSlots = ['', 'bell', ''];
  assert.ok(run(s, 1, { pressed: ['art1'] }).every((e) => e.type !== 'artifact'));
  assert.ok(run(s, 1, { pressed: ['art2'] }).some((e) => e.type === 'artifact' && e.slot === 1));
});

test('a hit into a shield also starts a fight', () => {
  const s = arena(), me = s.hero.actor();
  s.combat.shield(me, 50, 5);
  s.after(0, 'try.hit', { data: { base: 10 }, x: 1 });
  run(s, 1);
  assert.equal(me.hp, me.maxHp);
  assert.ok(s.hero.inCombat());
});
