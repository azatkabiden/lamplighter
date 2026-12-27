import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PerkBehaviour } from '../../core/hooks.ts';
import { PI } from '../../core/math.ts';
import { quiet } from '../examples/fight.ts';
import { arena, held, probe, run, strike, wear } from './probe.test.ts';

const near = (a: number, b: number, eps = 1e-6): void => assert.ok(Math.abs(a - b) <= eps, `${a} instead of ${b}`);

test('walk 5.2 m/s, speed-up and stop 0.1 s, moves from the first tick', () => {
  const s = arena(), me = s.hero.actor();
  run(s, 1, { moveX: 1 });
  assert.ok(me.x > 0);
  run(s, 5, { moveX: 1 });
  let x = me.x;
  run(s, 30, { moveX: 1 });
  near(me.x - x, 2.6);
  run(s, 3);
  assert.ok(me.move.x > 0 && me.move.x < 1);
  run(s, 3);
  x = me.x;
  run(s, 5);
  assert.equal(me.x, x);
});

test('not faster diagonally', () => {
  const s = arena(), me = s.hero.actor();
  run(s, 10, { moveX: 1, moveZ: 1 });
  const { x, z } = me;
  run(s, 12, { moveX: 1, moveZ: 1 });
  near(Math.sqrt((me.x - x) ** 2 + (me.z - z) ** 2), 1.04);
});

test('black ice: speed-up over env.accel', () => {
  const s = arena(), me = s.hero.actor();
  s.w.env.accel = 0.5;
  run(s, 15, { moveX: 1 });
  near(me.move.x, 0.5);
});

test('40% speed during a strike, 60% with a sword, 80% with daggers and gloves, 0 with an axe', () => {
  for (const [family, share] of [['hammer', 0.4], ['sword', 0.6], ['daggers', 0.8], ['gloves', 0.8], ['axe', 0]] as const) {
    const s = arena(), me = s.hero.actor();
    wear(s, 'melee', family);
    run(s, 10, { moveX: 1, held: held('melee') });
    const x = me.x;
    run(s, 5, { moveX: 1, held: held('melee') });
    near(me.x - x, (5.2 * share * 5) / 60);
  }
});

test('faces movement out of combat, the cursor in combat; standing out of combat does not spin', () => {
  const s = arena(), me = s.hero.actor();
  run(s, 20, { moveZ: 1, aimX: 9, aimZ: 0 });
  near(me.face, PI / 2);
  run(s, 20, { aimX: 9, aimZ: 0 });
  near(me.face, PI / 2);
  strike(s, 1);
  run(s, 20, { moveZ: 1, aimX: -90, aimZ: me.z });
  assert.ok(Math.abs(me.face) > 3.1);
});

test('after a strike or shot out of combat keeps facing the aim 0.6 s and while held, then turns back smoothly', () => {
  for (const [slot, family] of [['ranged', 'crossbow'], ['ranged', 'bow'], ['melee', 'sword']] as const) for (const long of [false, true]) {
    const s = arena(), me = s.hero.actor(), side = { moveZ: 1, aimX: 500, aimZ: 0 };
    wear(s, slot, family);
    run(s, 20, side);
    near(me.face, PI / 2);
    run(s, 1, { ...side, pressed: [slot], held: held(slot) });
    // the first bolt or windup could go out on the next tick
    let idle = 0;
    for (let k = 0; k < 60; k++) {
      run(s, 1, { ...side, held: long ? held(slot) : held() });
      if (k > 12) assert.ok(Math.abs(me.face) < 0.2, `${family}, tick ${k}: face went to ${me.face.toFixed(2)}`);
      idle = me.action || me.restUntil > s.w.time ? 0 : idle + 1;
      if (!long && idle > 30) break;
    }
    let most = 0, last = me.face, n = 0;
    for (; n < 120 && PI / 2 - me.face > 1e-6; n++) { run(s, 1, side); most = Math.max(most, Math.abs(me.face - last)); last = me.face; }
    near(me.face, PI / 2);
    assert.ok(most < 0.31, `${family}: turned ${most.toFixed(2)} in one tick`);
  }
});

test('roll: 4 m in 0.38 s, along movement, without it toward the cursor', () => {
  for (const i of [{ moveX: 0, moveZ: -1, aimX: 5, aimZ: 0 }, { aimX: 0, aimZ: -5 }]) {
    const s = arena(), me = s.hero.actor();
    run(s, 22, { ...i, pressed: ['dodge'] });
    assert.ok(me.z > -4 && me.drive);
    run(s, 1, i);
    near(me.z, -4);
    near(me.x, 0);
  }
});

test('a roll with the cursor on the hero goes where they look', () => {
  const s = arena(), me = s.hero.actor();
  me.face = PI / 2;
  run(s, 23, { aimX: 0, aimZ: 0, pressed: ['dodge'] });
  near(me.z, 4);
});

test('invulnerable only the first 0.25 s of a roll', () => {
  for (const [steps, hurt] of [[1, false], [14, false], [16, true], [21, true]] as const) {
    const s = arena(), me = s.hero.actor();
    run(s, steps, { pressed: ['dodge'] });
    strike(s, 10);
    const seen = run(s, 1);
    assert.equal(me.hp < me.maxHp, hurt, `tick ${steps}`);
    assert.equal(seen.some((e) => e.type === 'dodgedThrough'), !hurt);
  }
});

test('roll through a foe: hook once per foe, dodgeStart and dodgeEnd in pairs', () => {
  const calls: string[] = [];
  const spy: PerkBehaviour = {
    dodgeStart() { calls.push('start'); }, dodgeEnd() { calls.push('end'); }, dodgePass(_s, _me, _p, a) { calls.push(`pass ${a.x}`); }, dodgeThrough() { calls.push('through'); },
  };
  const s = quiet({ extra: [probe, { perks: { spy } }] }), me = s.hero.actor();
  s.addPerk(me, 'spy');
  const foes = [s.ai.spawn('dummy', 1.5, 0), s.ai.spawn('dummy', 2.8, 0)];
  strike(s, 5);
  run(s, 40, { moveX: 1, pressed: ['dodge'] });
  assert.ok(me.x > 4);
  assert.deepEqual(calls, ['start', 'through', `pass ${foes[0].x}`, `pass ${foes[1].x}`, 'end']);
});

test('two charges, each returns in 2.5 s in turn', () => {
  const s = arena(), h = s.w.hero;
  run(s, 23, { pressed: ['dodge'] });
  run(s, 23, { pressed: ['dodge'], aimX: -9 });
  assert.equal(h.dodge.charges, 0);
  const seen = run(s, 23, { pressed: ['dodge'] });
  assert.ok(!seen.some((e) => e.type === 'dodge'));
  run(s, 149 - 69);
  assert.equal(h.dodge.charges, 0);
  run(s, 3);
  assert.equal(h.dodge.charges, 1);
  run(s, 147);
  assert.equal(h.dodge.charges, 1);
  run(s, 4);
  assert.equal(h.dodge.charges, 2);
  assert.equal(h.dodge.refillAt, 0);
  run(s, 600);
  assert.equal(h.dodge.charges, 2);
});

test('pressed any moment of a roll fires once it ends: strike, shot, flash, second roll', () => {
  for (const [button, type] of [['melee', 'swing'], ['ranged', 'shot'], ['flash', 'flash'], ['dodge', 'dodge']] as const) for (const at of [1, 8, 15, 22]) {
    const s = arena();
    s.w.hero.flash = 100;
    run(s, at, { pressed: ['dodge'] });
    const early = run(s, 24 - at, { pressed: [button], aimX: -9 }).filter((e) => e.type === type).length, seen = run(s, 2, { aimX: -9 }).filter((e) => e.type === type).length;
    assert.equal(early + seen, 1, `${button} at tick ${at}: ${early}, ${seen}`);
  }
});

test('one last press is remembered, only during an action and 0.15 s after', () => {
  const s = arena();
  run(s, 2, { pressed: ['dodge'] });
  run(s, 2, { pressed: ['melee'] });
  const seen = [...run(s, 1, { pressed: ['ranged'] }), ...run(s, 40)];
  assert.deepEqual(['shot', 'swing'].map((t) => seen.filter((e) => e.type === t).length), [1, 0]);
  // A second roll without a charge: waits for the first to end plus 0.15 s, not until the charge returns.
  const t = arena();
  t.w.hero.dodge.charges = 1;
  run(t, 3, { pressed: ['dodge'] });
  assert.equal([...run(t, 1, { pressed: ['dodge'], aimX: -9 }), ...run(t, 200)].filter((e) => e.type === 'dodge').length, 0);
});

test('roll into a wall: within 25° of head-on stops and returns the charge with protection, at an angle slides at 60% or more', () => {
  const roll = (deg: number, x = 0.8): { far: number; charges: number; safe: boolean; steps: number } => {
    const s = arena(), me = s.hero.actor(), a = (deg / 180) * PI;
    s.map.walls.push({ x: 1.5, z: -9, x2: 1.5, z2: 9, r: 0.3, low: false });
    s.w.navVersion++;
    s.place(me, x, 0);
    let steps = 0;
    const move = { moveX: Math.cos(a), moveZ: Math.sin(a) };
    run(s, 1, { pressed: ['dodge'], ...move });
    while (me.data.roll && steps++ < 40) run(s, 1, move);
    return { far: Math.hypot(me.x - x, me.z), charges: s.w.hero.dodge.charges, safe: me.safeUntil > s.w.time, steps };
  };
  for (const deg of [0, 10, 20]) { const r = roll(deg); assert.ok(r.far < 0.3 && r.charges === 2 && !r.safe, `${deg}°: ${JSON.stringify(r)}`); }
  for (const deg of [30, 45, 60, 80]) { const r = roll(deg); assert.ok(r.far > 2.4 && r.charges === 1, `${deg}°: ${JSON.stringify(r)}`); }
  assert.equal(roll(0, -1).charges, 1, 'rolled into the wall: the roll happened');
});

test('press on the last frame of a roll: the next starts without a pause', () => {
  const s = arena();
  run(s, 22, { pressed: ['dodge'] });
  run(s, 1, { pressed: ['dodge'], aimX: -9 });
  assert.equal(s.w.hero.dodge.charges, 1);
  const seen = run(s, 1, { aimX: -9 });
  assert.ok(seen.some((e) => e.type === 'dodge'));
});

test('roll cuts a strike before and after contact', () => {
  for (const steps of [3, 14]) {
    const s = arena(), me = s.hero.actor();
    run(s, steps, { pressed: ['melee'] });
    assert.equal(me.action?.phase, steps === 3 ? 'windup' : 'tail');
    const seen = run(s, 1, { pressed: ['dodge'] });
    assert.ok(!me.action && seen.some((e) => e.type === 'dodge'));
  }
});

test("roll breaks free of a grab but does not interrupt another's dash", () => {
  const s = arena(), me = s.hero.actor();
  s.nav.pull(me, 3, 0, 1);
  assert.ok(run(s, 1, { moveX: -1, pressed: ['dodge'] }).some((e) => e.type === 'dodge'));
  const b = arena();
  b.nav.dash(b.hero.actor(), 3, 0, 1);
  assert.ok(!run(b, 1, { moveX: -1, pressed: ['dodge'] }).some((e) => e.type === 'dodge'));
});

test('E: press, hold, reset on release, second time only after release', () => {
  const s = arena(), h = s.w.hero;
  const lever = s.level.prop('test-lever', 1, 0), button = s.level.prop('button', 0, -1.6);
  run(s, 1);
  assert.equal(h.useProp, lever.id);
  near(h.useTime, 0.5);
  run(s, 29, { held: held('use') });
  run(s, 1);
  run(s, 29, { held: held('use') });
  assert.equal(lever.uses, 0);
  run(s, 1, { held: held('use') });
  assert.equal(lever.uses, 1);
  run(s, 90, { held: held('use') });
  assert.equal(lever.uses, 1);
  run(s, 1);
  run(s, 30, { held: held('use') });
  assert.equal(lever.uses, 2);
  lever.dead = true;
  run(s, 2);
  assert.equal(h.useProp, button.id);
  run(s, 5, { pressed: ['use'], held: held('use') });
  assert.equal(button.uses, 1);
  s.place(s.hero.actor(), 0, 3);
  run(s, 1);
  assert.equal(h.useProp, 0);
});

test('freeze: no step or roll, the press waits for the end', () => {
  const s = arena(), me = s.hero.actor();
  s.combat.status(me, { id: 'frozen', chance: 1, stacks: 1, time: 0.2, power: 0, scripted: false }, 0, 0);
  run(s, 8, { moveX: 1 });
  assert.equal(me.x, 0);
  assert.ok(run(s, 8, { moveX: 1, pressed: ['dodge'] }).some((e) => e.type === 'dodge'));
  assert.ok(me.x > 0);
});


test('E does not act through a wall: a chest right behind it, a lever on its other side', () => {
  for (const x of [1.6, 1.3]) for (const low of [false, true]) {
    const s = arena(), h = s.w.hero;
    s.level.wall({ def: 'try', x: 0.8, z: -3, x2: 0.8, z2: 3, r: 0.3, low });
    const p = s.level.prop('button', x, 0, { r: x > 1.5 ? 0.5 : 0.4 });
    run(s, 1, { pressed: ['use'] });
    assert.deepEqual([h.useProp, p.uses], [0, 0], `${x} ${low}`);
  }
});

test('E: a chest at a wall, a lever on a wall and a door in a wall work, head-on and from the side', () => {
  for (const [name, x, r] of [['chestBox', 1, 0.5], ['lever on the face', 1.5, 0.4], ['lever in the wall', 1.7, 0.25], ['door', 1.8, 0.5], ['wide door', 1.8, 2]] as const) {
    for (const z of [0, 1.2]) {
      const s = arena();
      s.level.wall({ def: 'try', x: 1.8, z: -3, x2: 1.8, z2: 3, r: 0.3 });
      const p = s.level.prop('button', x, 0, { r });
      s.place(s.hero.actor(), 0.5, z);
      run(s, 1, { pressed: ['use'] });
      assert.equal(p.uses, 1, `${name}, from side ${z}`);
    }
  }
});

test('E: a door opens from both sides, behind a wall the reachable object is picked, not the nearest', () => {
  for (const x of [0.5, 3.1]) {
    const s = arena();
    s.level.wall({ def: 'try', x: 1.8, z: -3, x2: 1.8, z2: 3, r: 0.3 });
    const p = s.level.prop('button', 1.8, 0);
    s.place(s.hero.actor(), x, 0);
    run(s, 1, { pressed: ['use'] });
    assert.equal(p.uses, 1);
  }
  const s = arena();
  s.level.wall({ def: 'try', x: 0.8, z: -3, x2: 0.8, z2: 3, r: 0.3 });
  s.level.prop('button', 1.6, 0);
  const open = s.level.prop('button', -1.8, 0);
  run(s, 1);
  assert.equal(s.w.hero.useProp, open.id);
});

test('E: one hold, one action; a second after release or a new press', () => {
  const s = arena(), a = s.level.prop('test-lever', 1, 0), b = s.level.prop('test-lever', -1.2, 0), c = s.level.prop('button', 0, 1.6);
  run(s, 31, { pressed: ['use'], held: held('use') });
  assert.equal(a.uses, 1);
  a.dead = true;
  run(s, 60, { held: held('use') });
  assert.deepEqual([s.w.hero.useProp, b.uses, c.uses], [b.id, 0, 0]);
  run(s, 1);
  run(s, 15, { held: held('use') });
  // Halfway done on b and it vanished: the hold doesn't carry to the neighbor.
  b.dead = true;
  const d = s.level.prop('test-lever', 1, 0);
  run(s, 60, { held: held('use') });
  assert.deepEqual([b.uses, c.uses, d.uses], [0, 0, 0]);
  run(s, 31, { pressed: ['use'], held: held('use') });
  assert.equal(d.uses, 1);
});

test('E: after a pressed button holding does not start a neighbor lever, and a fall does not reset this', () => {
  const s = arena(), c = s.level.prop('button', 0.9, 0), a = s.level.prop('test-lever', -1.2, 0);
  run(s, 2, { pressed: ['use'], held: held('use') });
  assert.equal(c.uses, 1);
  c.dead = true;
  strike(s, 1, { heavy: 1 });
  run(s, 90, { held: held('use') });
  assert.equal(a.uses, 0);
  run(s, 1);
  run(s, 31, { held: held('use') });
  assert.equal(a.uses, 1);
});

test("E: object middle behind a wall but its edge on the hero's side: reaches", () => {
  const s = arena();
  s.level.wall({ def: 'try', x: 1.5, z: -3, x2: 1.5, z2: 3, r: 0.3 });
  const p = s.level.prop('button', 1.7, 0, { r: 0.9 });
  run(s, 1, { pressed: ['use'] });
  assert.equal(p.uses, 1);
});

test('E: an object exactly on the wall axis and thinner than it is reached from both sides', () => {
  for (const x of [0, 3]) {
    const s = arena();
    s.level.wall({ def: 'try', x: 1.5, z: -3, x2: 1.5, z2: 3, r: 0.3 });
    const p = s.level.prop('button', 1.5, 0, { r: 0.2 });
    s.place(s.hero.actor(), x, 0);
    run(s, 1, { pressed: ['use'] });
    assert.equal(p.uses, 1, `hero at ${x}`);
  }
});

test('E: lever vanished after 3 ticks of holding: the same press does not press the next button', () => {
  const s = arena(), lever = s.level.prop('test-lever', 1, 0), near = s.level.prop('button', 0, -1.6);
  run(s, 3, { pressed: ['use'], held: held('use') });
  lever.dead = true;
  run(s, 12, { held: held('use') });
  assert.deepEqual([s.w.hero.useProp, near.uses], [near.id, 0]);
});

test('roll into an inner corner: charge intact, and no free invulnerability', () => {
  for (const deg of [30, 45, 60]) {
    const s = arena(), me = s.hero.actor(), a = (deg / 180) * PI, move = { moveX: Math.cos(a), moveZ: Math.sin(a) };
    s.map.walls.push({ x: 1.5, z: -9, x2: 1.5, z2: 1.5, r: 0.3, low: false }, { x: -9, z: 1.5, x2: 1.5, z2: 1.5, r: 0.3, low: false });
    s.w.navVersion++;
    s.place(me, 0.75, 0.75);
    run(s, 1, { pressed: ['dodge'], ...move });
    let steps = 0;
    while (me.data.roll && steps++ < 40) run(s, 1, move);
    assert.ok(Math.hypot(me.x - 0.75, me.z - 0.75) < 0.3, `${deg}°: ${me.x}, ${me.z}`);
    assert.equal(s.w.hero.dodge.charges, 2, `${deg}°`);
    assert.ok(steps < 8 && me.safeUntil <= s.w.time, `${deg}°: ticks ${steps}`);
  }
});
