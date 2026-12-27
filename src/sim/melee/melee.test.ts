import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import type { PerkBehaviour } from '../../core/hooks.ts';
import { blow, status } from '../../core/make.ts';
import { cos, hypot, PI, sin } from '../../core/math.ts';
import type { Weight } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { HERO } from '../../data/rules.ts';
import { fingerprint } from '../sim.ts';
import { arena, doll, held, HOLD, load, lost, only, run, tune, until, wear } from './probe.test.ts';

const close = (got: number, want: number, eps = 1e-6): void => assert.ok(Math.abs(got - want) < eps, `${got} instead of ${want}`);
const rad = (degrees: number): number => (degrees * PI) / 180;
/** Reach the touch of hit step, holding the button. */
const touchOf = (s: Sim, step: number, i: Partial<Input> = {}) => until(s, 'touch', { ...HOLD, ...i }, (e) => e.step === step);

// ───────────── Table

/** ITEMS: damage, time, length, sector. */
const TABLE: Record<string, [number[], number[], number[], number[]]> = {
  sword: [[15, 15, 22], [0.38, 0.38, 0.54], [2.2, 2.2, 2.2], [110, 110, 143]],
  daggers: [[10, 10, 10, 18], [0.22, 0.22, 0.22, 0.34], [1.3, 1.3, 1.3, 1.3], [80, 80, 80, 80]],
  hammer: [[27, 27, 41], [0.75, 0.75, 1], [2.2, 2.2, 2.5], [120, 120, 360]],
  spear: [[18, 18, 26], [0.42, 0.42, 0.56], [4, 4, 4], [30, 30, 30]],
  scythe: [[22, 22, 31], [0.65, 0.65, 0.9], [2.8, 2.8, 2.8], [225, 225, 225]],
  axe: [[20, 20, 36], [0.5, 0.5, 0.8], [2.2, 2.2, 2.2], [120, 120, 120]],
  censer: [[13, 13, 28], [0.5, 0.5, 0.7], [3.2, 3.2, 3.2], [120, 120, 360]],
  gloves: [[7, 7, 8, 8, 10, 29], [0.2, 0.2, 0.2, 0.2, 0.2, 0.5], [1.6, 1.6, 1.6, 1.6, 1.6, 1.6], [80, 80, 80, 80, 80, 80]],
};
assert.deepEqual(Object.keys(TABLE).sort(), Object.keys(data.melee).sort());

for (const [id, [damage, time, reach, arc]] of Object.entries(TABLE)) {
  test(`${id}: combo damage, hit times, contact at 45%`, () => {
    const s = arena(id), a = doll(s, 1.2), now = data.melee[id].numbers.now ?? 1;
    let start = until(s, 'swing', HOLD), from = s.w.time, hp = a.hp;
    for (let n = 0; n < damage.length * 2; n++) {
      const k = n % damage.length;
      assert.equal(start.step, k);
      close(start.total, time[k]);
      close(start.windup, time[k] * 0.45);
      let hit = 0;
      until(s, 'touch', HOLD);
      // Smolder runs on its own ticks, here only the hit itself.
      for (const e of s.events) if (e.type === 'hit' && e.kind === 'melee') hit += e.amount;
      close(hit, damage[k] * now);
      assert.ok(Math.abs(s.w.time - from - time[k] * 0.45) <= 1.01 / 60);
      start = until(s, 'swing', HOLD);
      assert.ok(Math.abs(s.w.time - from - time[k]) <= 1.01 / 60, `hit ${k}: ${s.w.time - from}`);
      from = s.w.time;
    }
    assert.ok(a.hp < hp);
  });

  test(`${id}: length and arc of every hit`, () => {
    for (let k = 0; k < damage.length; k++) {
      const r = 0.4, d = reach[k] * 0.6, side = r / d, full = arc[k] === 360;
      const reached = (at: number, dist: number): boolean => {
        // Aim assist off: the shape itself is checked.
        const s = arena(id), i = { ...HOLD, assist: false }, a = doll(s, 40);
        until(s, 'swing', i, (e) => e.step === k);
        a.x = cos(at) * dist;
        a.z = sin(at) * dist;
        return touchOf(s, k, i).targets === 1;
      };
      assert.ok(reached(0, reach[k] + r - 0.02), `${k}: far edge`);
      assert.ok(!reached(0, reach[k] + r + 0.02), `${k}: past the edge`);
      for (const sign of [1, -1]) {
        assert.ok(reached(sign * (rad(arc[k] / 2) + (full ? 0 : side) - 0.03), d), `${k}: arc edge`);
        if (!full) assert.equal(reached(sign * (rad(arc[k] / 2) + side + 0.03), d), false, `${k}: outside the arc`);
      }
    }
  });
}

// ───────────── Family specials

/** Damage of one first hit on a mannequin. */
function first(s: Sim, a: ReturnType<typeof doll>): number {
  const hp = a.hp;
  until(s, 'touch', { pressed: ['melee'], assist: false });
  return hp - a.hp;
}

test('daggers: +25% from behind and on stunned, but not twice', () => {
  const s = arena('daggers'), a = doll(s, 1.2);
  const hits = (face: number, stunned: boolean): number => {
    a.face = face;
    a.statuses.length = 0;
    a.data = {};
    if (stunned) s.combat.status(a, status({ id: 'stun' }), 0, 0);
    s.w.hero.combo = 0;
    const got = first(s, a);
    run(s, 60);
    return got;
  };
  close(hits(PI, false), 10);
  close(hits(0, false), 12.5);
  close(hits(rad(59), false), 12.5);
  close(hits(rad(61), false), 10);
  close(hits(PI, true), 12.5);
  close(hits(0, true), 12.5);
});

test('scythe: blade edge +20%, the boundary moves with the length', () => {
  const at = (x: number, area = 0): number => { const s = arena('scythe'); tune(s, 'area', area); run(s, 1); return first(s, doll(s, x)); };
  close(at(2.1), 22);
  close(at(2.3), 26.4);
  close(at(3.1), 26.4);
  close(at(2.3, 0.44), 22);
  close(at(3.36 - 0.5, 0.44), 26.4);
});

test('axe: beyond 1.6 m damage to heavies +15%', () => {
  const at = (x: number, weight: Weight): number => { const s = arena('axe'), a = doll(s, x); a.weight = weight; return first(s, a); };
  close(at(1.7, 'heavy'), 23);
  close(at(1.5, 'heavy'), 20);
  close(at(1.7, 'normal'), 20);
});

test('hammer: only the third hit breaks shields', () => {
  for (const id of Object.keys(data.melee)) {
    const s = arena(id);
    doll(s, 1.2);
    const steps = data.melee[id].hits.length;
    for (let k = 0; k < steps; k++) {
      touchOf(s, k);
      assert.deepEqual(only(s.events, 'hit').filter((e) => e.kind === 'melee').map((e) => [e.heavy, e.last]), [[id === 'hammer' && k === 2, k === steps - 1]]);
    }
  }
  const s = arena('hammer'), guard = s.ai.spawn('shieldbearer', 1.6, 0);
  const amount = (): number => { guard.hp = guard.maxHp = 1e5; guard.face = PI; guard.x = s.hero.actor().x + 1.6; guard.z = s.hero.actor().z; return 0; };
  const hurt: number[] = [];
  for (let k = 0; k < 3; k++) {
    until(s, 'swing', HOLD, (e) => e.actor === s.w.hero.id && e.step === k);
    while (s.hero.actor().action!.phase !== 'tail') { amount(); run(s, 1, HOLD); hurt[k] = lost(guard); }
  }
  assert.ok(hurt[0] < 27 * 0.3 && hurt[1] < 27 * 0.3, `shield holds: ${hurt}`);
  close(hurt[2], 41);
});

test('spear pierces everyone in line', () => {
  const s = arena('spear'), line = [1, 1.9, 2.8, 3.7].map((x) => doll(s, x)), aside = doll(s, 2, 1.6);
  assert.equal(touchOf(s, 0).targets, 4);
  for (const a of line) close(lost(a), 18);
  assert.equal(lost(aside), 0);
});

test('censer: 60% at once, 40% as smolder over 3 s, each hit smolders separately', () => {
  const s = arena('censer'), a = doll(s, 1.5);
  touchOf(s, 0);
  close(lost(a), 13 * 0.6);
  touchOf(s, 1);
  assert.equal(a.statuses.filter((st) => st.id === 'smolder').length, 2);
  assert.ok(!s.combat.has(a, 'fire'));
  run(s, 200);
  close(lost(a), 26);
});

// ───────────── Series

test('holding continues the combo, the combo loops', () => {
  const s = arena('daggers'), steps: number[] = [];
  for (let n = 0; n < 9; n++) steps.push(until(s, 'swing', HOLD).step);
  assert.deepEqual(steps, [0, 1, 2, 3, 0, 1, 2, 3, 0]);
});

test('one press: one hit. One step from press to windup', () => {
  const s = arena();
  assert.equal(only(run(s, 1, { pressed: ['melee'] }), 'swing').length, 1);
  assert.equal(only(run(s, 120), 'swing').length, 0);
});

test('input buffer: a press at any moment of a hit waits for its end and gives exactly one next hit', () => {
  for (const [ahead, starts] of [[1, 1], [8, 1], [14, 1], [22, 1]]) {
    const s = arena();
    run(s, 1, { pressed: ['melee'] });
    // Hit 0.38 s: 23 ticks.
    run(s, 23 - ahead);
    assert.equal(only(run(s, 30, { pressed: ['melee'] }), 'swing').length, starts, `in ${ahead} steps`);
  }
});

test('combo resets after 0.8 s idle', () => {
  for (const [wait, next] of [[46, 1], [50, 0]]) {
    const s = arena(), me = s.hero.actor();
    run(s, 1, { pressed: ['melee'] });
    while (me.action) run(s, 1);
    run(s, wait);
    assert.equal(until(s, 'swing', { pressed: ['melee'] }).step, next);
  }
});

test('roll resets the combo and interrupts a hit before and after contact', () => {
  for (const phase of ['windup', 'tail'] as const) {
    const s = arena(), me = s.hero.actor(), a = doll(s, 1.5);
    until(s, 'swing', HOLD, (e) => e.step === 1);
    while (me.action!.phase !== phase) run(s, 1, HOLD);
    const hp = a.hp;
    run(s, 1, { pressed: ['dodge'], moveZ: 1 });
    assert.equal(me.action, null);
    run(s, 10);
    assert.equal(a.hp, hp, 'a cancelled hit does not land');
    assert.equal(until(s, 'swing', HOLD).step, 0);
  }
});

test('does not strike while rolling, a held button strikes right after', () => {
  const s = arena(), me = s.hero.actor();
  run(s, 1, { ...HOLD, pressed: ['dodge', 'melee'] });
  while (me.drive && me.drive.t < me.drive.time) { assert.equal(me.action, null); run(s, 1, HOLD); }
  run(s, 1, HOLD);
  assert.ok(me.action);
});

test('flash cuts the recovery and keeps the combo, does not stop the windup', () => {
  const s = arena(), me = s.hero.actor();
  touchOf(s, 0);
  s.w.hero.flash = 100;
  const seen = run(s, 1, { ...HOLD, pressed: ['flash'] });
  assert.ok(only(seen, 'flash').length && only(seen, 'swing')[0].step === 1);
  s.cooldown('flash', 0);
  s.w.hero.flash = 100;
  const act = me.action;
  assert.ok(only(run(s, 1, { pressed: ['flash'] }), 'flash').length);
  assert.equal(me.action, act);
  assert.equal(until(s, 'touch').step, 1);
});

test('shot waits for the recovery to end', () => {
  const s = arena(), me = s.hero.actor();
  run(s, 1, { pressed: ['melee'] });
  let shots = 0;
  while (me.action?.id === 'sword') { assert.equal(shots, 0); shots += only(run(s, 1, { held: held('ranged') }), 'shot').length; }
  shots += only(run(s, 90, { held: held('ranged') }), 'shot').length;
  assert.ok(shots > 0);
});

test('knocked down or frozen: the hit does not go and no new one starts', () => {
  const s = arena(), me = s.hero.actor();
  run(s, 3, HOLD);
  s.combat.status(me, status({ id: 'frozen' }), 0, 0);
  run(s, 1, HOLD);
  const t = me.action!.t;
  run(s, 10, HOLD);
  assert.equal(me.action!.t, t);
  run(s, 60);
  s.melee.cancel('down');
  s.w.hero.downUntil = s.w.time + 0.5;
  assert.equal(only(run(s, 28, HOLD), 'swing').length, 0);
  assert.equal(only(run(s, 4, HOLD), 'swing').length, 1);
});

// ───────────── Switching hands and items

test('first hit after a shot connects no sooner than 0.18 s at any speed, the next as usual', () => {
  for (const id of Object.keys(data.melee)) for (const speed of [0, 0.5]) {
    const s = arena(id), me = s.hero.actor();
    tune(s, 'speed', speed);
    run(s, 1, { pressed: ['ranged'] });
    while (me.action) run(s, 1);
    const want = [Math.max(HERO.swapTouch, (data.melee[id].hits[0].time * 0.45) / (1 + speed)), (data.melee[id].hits[1].time * 0.45) / (1 + speed)];
    for (const windup of want) {
      const e = until(s, 'swing', HOLD), from = s.w.time;
      close(e.windup, windup);
      close(e.total - e.windup, (data.melee[id].hits[e.step].time * 0.55) / (1 + speed));
      until(s, 'touch', HOLD);
      assert.ok(s.w.time - from >= windup - 1 / 60 - 1e-9);
      if (e.step === 0) assert.ok(s.w.time - from >= HERO.swapTouch - 1e-9 || windup > HERO.swapTouch);
    }
  }
});

test('weapon swap breaks the windup but does not cancel the recovery', () => {
  const s = arena('hammer'), me = s.hero.actor();
  run(s, 5, HOLD);
  wear(s, 'gloves');
  assert.equal(me.action, null);
  close(until(s, 'swing', HOLD).windup, HERO.swapTouch);
  const b = arena('hammer');
  touchOf(b, 1);
  const left = 0.75 * 0.55, from = b.w.time;
  wear(b, 'gloves');
  const e = until(b, 'swing', HOLD);
  assert.ok(b.w.time - from >= left - 1.01 / 60, 'new weapon waited for the recovery to end');
  assert.equal(e.step, 0);
});

// ───────────── Aim assist, walking

test('aim assist: nearest in a 25° arc up to 1.3 lengths, can be turned off', () => {
  const face = (at: number, dist: number, assist = true, more: [number, number][] = []): number => {
    const s = arena('spear');
    for (const [a, d] of [[at, dist] as [number, number], ...more]) doll(s, cos(rad(a)) * d, sin(rad(a)) * d);
    return (until(s, 'swing', { pressed: ['melee'], assist }).face * 180) / PI;
  };
  const far = 4 * 1.3 + 0.4, wide = 12.5 + (0.4 / 3 / PI) * 180;
  close(face(10, 3), 10, 1e-3);
  close(face(-10, 3), -10, 1e-3);
  close(face(10, 3, false), 0, 1e-3);
  close(face(5, far - 0.02), 5, 1e-3);
  close(face(5, far + 0.02), 0, 1e-3);
  close(face(wide - 0.5, 3), wide - 0.5, 1e-3);
  close(face(wide + 0.5, 3), 0, 1e-3);
  close(face(8, 3, true, [[-8, 2]]), -8, 1e-3);
});

test('aim assist: does not reveal hidden ones, follows the foe through the windup, face and hit together', () => {
  const s = arena('spear'), a = doll(s, 3, 0.4);
  a.hidden = true;
  close(until(s, 'swing', { pressed: ['melee'] }).face, 0);
  const b = arena('hammer'), me = b.hero.actor(), walker = doll(b, 2);
  until(b, 'swing', { pressed: ['melee'] });
  for (let n = 0; n < 15; n++) { walker.z += 0.02; run(b, 1); }
  assert.ok(me.action!.face > 0.1 && me.face === me.action!.face);
});

test('cursor on the hero itself: strikes where the hero faces', () => {
  const s = arena(), me = s.hero.actor();
  me.face = 2;
  close(until(s, 'swing', { pressed: ['melee'], aimX: me.x, aimZ: me.z }).face, 2);
});

test('axe: takes 30% less while striking, full otherwise', () => {
  const s = arena('axe'), me = s.hero.actor(), from = doll(s, 1.5);
  const take = (): number => { me.safeUntil = 0; return s.combat.hit(me, blow({ tag: 'try', kind: 'melee', scale: 'raw', base: 10, critBonus: -1 }), { source: from.id, team: 'foe', x: from.x, z: from.z }); };
  const idle = take();
  until(s, 'swing', HOLD);
  close(take() / idle, 0.7);
});

test('walking during a hit 40%, sword 60%, daggers and gloves 80%, axe roots you', () => {
  for (const [id, share] of [['spear', 0.4], ['sword', 0.6], ['daggers', 0.8], ['gloves', 0.8], ['axe', 0]] as const) {
    const s = arena(id), me = s.hero.actor(), i = { ...HOLD, moveX: 1 };
    // Acceleration and the hit-start tick: hero computes walking earlier.
    run(s, 12, i);
    const x = me.x;
    run(s, 60, i);
    close(me.x - x, HERO.run * share, 1e-3);
  }
});

// ───────────── Hit landing

test("a hit deflects the Spitter's projectile", () => {
  const s = arena(), me = s.hero.actor();
  const foe = s.ai.spawn('spitter', 9, 0);
  let parried = 0, missed = 0;
  for (let n = 0; n < 60 * 30; n++) {
    const danger = s.w.shots.some((o) => o.team === 'foe' && hypot(o.x - me.x, o.z - me.z) < 4);
    for (const e of run(s, 1, { ...(danger ? HOLD : {}), aimX: foe.x, aimZ: foe.z })) {
      // Outer spits of the fan miss: count only those that reached the hero.
      if (e.type === 'shotEnd' && e.why === 'parried') parried++;
      if (e.type === 'shotEnd' && e.why === 'hit') missed++;
    }
    s.w.actors.forEach((a) => { if (a.team === 'foe') a.hp = a.maxHp; });
  }
  assert.ok(parried > 3 && parried > missed, `deflected ${parried}, missed ${missed}`);
});

test('deflects only what can be deflected, and only within the arc', () => {
  const s = arena(), me = s.hero.actor(), base = { def: 'spit', owner: 0, team: 'foe' as const, face: 0, speed: 0, blow: { ...data.attacks['spitter.spit'], tag: 'spit' } as never };
  until(s, 'swing', { pressed: ['melee'] });
  while (me.action!.t + 1 / 60 < me.action!.windup) run(s, 1);
  const [ahead, tough, behind, mine] = [[1.5, true], [1.5, false], [-1.5, true], [1.5, true]].map(([x, parry]) => s.ranged.fire({ ...base, x: x as number, z: 0, parry: parry as boolean }));
  mine.team = 'hero';
  const ends = only(run(s, 1), 'shotEnd').filter((e) => e.why === 'parried').map((e) => e.shot);
  assert.deepEqual(ends, [ahead.id]);
  assert.ok(!tough.dead && !behind.dead && !mine.dead);
});

test('ammo returns once per swing if at least one foe is hit', () => {
  const s = arena(), h = s.w.hero;
  h.ammo = 3;
  h.ammoRefillAt = 1e6;
  touchOf(s, 0);
  assert.equal(h.ammo, 3);
  for (const z of [-0.9, 0, 0.9]) doll(s, 1.5, z);
  assert.equal(touchOf(s, 1).targets, 3);
  close(h.ammo, 3 + data.ranged.bow.ammoPerSwing);
});

test('area grows length by the square root, reach directly', () => {
  const s = arena();
  tune(s, 'area', 0.21);
  doll(s, 2.2 * 1.1 + 0.4 - 0.01);
  assert.equal(touchOf(s, 0).targets, 1);
  tune(s, 'area', 0);
  assert.equal(touchOf(s, 1).targets, 0);
  tune(s, 'reach', 0.2);
  assert.equal(touchOf(s, 2).targets, 1);
});

test("speed no higher than +50%, even if the hit's own trait raises it", () => {
  const s = arena();
  s.addPerk(s.hero.actor(), 'try.haste');
  close(until(s, 'swing', HOLD).total, 0.38 / 1.5);
});

test('same hits and targets at any speed, time divides exactly by speed', () => {
  for (const id of Object.keys(data.melee)) {
    const play = (speed: number) => {
      const s = arena(id), list: [number, number][] = [];
      tune(s, 'speed', speed);
      doll(s, 1.2);
      doll(s, 2.4, 0.9);
      const from = until(s, 'swing', HOLD) && s.w.time;
      while (list.length < 60) { const e = until(s, 'touch', HOLD); list.push([e.step, e.targets]); }
      return { list, time: s.w.time - from };
    };
    const slow = play(0);
    for (const speed of [0.07, 0.15, 0.29, 0.5]) {
      const fast = play(speed);
      assert.deepEqual(fast.list, slow.list, `${id} +${speed}`);
      assert.ok(Math.abs(fast.time * (1 + speed) - slow.time) < 3 / 60, `${id} +${speed}: ${fast.time * (1 + speed)} and ${slow.time}`);
    }
  }
});

// ───────────── Walls

/** Wall across the view, gap from z = from to z = to. */
function gapWall(s: Sim, x: number, from: number, to: number, low = false): void {
  s.level.wall({ def: 'try', x, z: -6, x2: x, z2: from - 0.2, r: 0.2, low });
  s.level.wall({ def: 'try', x, z: to + 0.2, x2: x, z2: 6, r: 0.2, low });
}

test('no family hits through a wall, low ones included', () => {
  for (const id of Object.keys(data.melee)) for (const low of [false, true]) {
    const s = arena(id), a = doll(s, 1.6);
    s.level.wall({ def: 'try', x: 0.8, z: -3, x2: 0.8, z2: 3, r: 0.2, low });
    run(s, 200, HOLD);
    assert.equal(lost(a), 0, id);
  }
});

test('in a doorway hits whoever shows even a side, but not the neighbor behind the jamb', () => {
  const s = arena('scythe'), side = doll(s, 1.7, 0.75), hid = doll(s, 1.7, 1.9);
  gapWall(s, 1, -0.5, 0.5);
  assert.equal(s.nav.ray(0, 0, side.x, side.z, true) === 1, true);
  side.z = 0.98;
  assert.ok(s.nav.ray(0, 0, side.x, side.z, true) < 1, 'middle is blocked');
  touchOf(s, 0, { assist: false });
  assert.ok(lost(side) > 0);
  assert.equal(lost(hid), 0);
});

test('aim assist does not lead to a foe behind a wall and drops one that steps behind it', () => {
  const s = arena('spear');
  s.level.wall({ def: 'try', x: 1.5, z: 0.2, x2: 1.5, z2: 3, r: 0.1 });
  doll(s, 2.5, 0.7);
  close(until(s, 'swing', { pressed: ['melee'] }).face, 0);
  const b = arena('hammer'), me = b.hero.actor(), a = doll(b, 2);
  until(b, 'swing', { pressed: ['melee'] });
  b.level.wall({ def: 'try', x: 1, z: -3, x2: 1, z2: 3, r: 0.1 });
  a.z = 0.3;
  run(b, 3);
  close(me.action!.face, 0);
});

test('a projectile behind a wall cannot be deflected', () => {
  const s = arena(), me = s.hero.actor();
  s.level.wall({ def: 'try', x: 0.8, z: -3, x2: 0.8, z2: 3, r: 0.1 });
  until(s, 'swing', { pressed: ['melee'] });
  while (me.action!.t + 1 / 60 < me.action!.windup) run(s, 1);
  s.ranged.fire({ def: 'spit', owner: 0, team: 'foe', x: 1.6, z: 0, face: 0, speed: 0, parry: true, blow: blow({ tag: 'try' }) });
  assert.ok(!only(run(s, 1), 'shotEnd').some((e) => e.why === 'parried'));
});

test('a prop behind a wall is not hit, the stash door in the wall itself breaks', () => {
  const struck: number[] = [];
  const s = arena('sword', { props: { 'try.vase': { hit(_s, p) { struck.push(p.id); } } } });
  s.level.wall({ def: 'try', x: 1.2, z: -2, x2: 1.2, z2: 2, r: 0.5 });
  const near = s.level.prop('try.vase', 0.3, 0.6, { r: 0.2 }), wide = s.level.prop('try.vase', 1.2, 0, { r: 1 }), slim = s.level.prop('try.vase', 1.2, 0.3, { r: 0.3 });
  s.level.prop('try.vase', 2.1, 0, { r: 0.3 });
  touchOf(s, 0);
  assert.deepEqual(struck, [near.id, wide.id, slim.id]);
});

test('rolling into a wall does not eat the recovery: gaps between hits are no shorter', () => {
  const s = arena('hammer'), me = s.hero.actor();
  s.level.wall({ def: 'try', x: 0, z: 0.7, x2: 3, z2: 0.7, r: 0.2 });
  touchOf(s, 1);
  const from = s.w.time;
  run(s, 1, { ...HOLD, pressed: ['dodge'], moveZ: 1 });
  assert.equal(me.action, null);
  until(s, 'swing', HOLD);
  assert.ok(s.w.time - from >= HERO.dodge.time - 1e-6, `${s.w.time - from}`);
  // Tail shorter than a roll: no point waiting longer.
  const b = arena('daggers');
  b.level.wall({ def: 'try', x: 0, z: 0.7, x2: 3, z2: 0.7, r: 0.2 });
  touchOf(b, 1);
  const left = b.w.time + 0.22 * 0.55;
  run(b, 1, { ...HOLD, pressed: ['dodge'], moveZ: 1 });
  until(b, 'swing', HOLD);
  assert.ok(b.w.time - left < 3 / 60);
});

test("flash and roll interrupt the previous weapon's recovery", () => {
  const wait = (press: Partial<Input>): number => {
    const s = arena('hammer');
    touchOf(s, 2);
    const from = s.w.time;
    wear(s, 'sword');
    s.w.hero.flash = 100;
    const seen = run(s, 1, { ...HOLD, ...press });
    if (!only(seen, 'swing').length) until(s, 'swing', HOLD);
    return s.w.time - from;
  };
  assert.ok(wait({}) >= 0.55 - 2 / 60);
  assert.ok(wait({ pressed: ['flash'] }) < 2 / 60);
  const rolled = wait({ pressed: ['dodge'], moveZ: 1 });
  assert.ok(rolled >= HERO.dodge.time - 1e-6 && rolled < 0.45, `${rolled}`);
});

test('flash does not clear another ranged pause', () => {
  const s = arena(), me = s.hero.actor();
  // Had its own pause, but ranged set a longer one over it.
  s.w.mod.melee.rest = 4;
  me.restUntil = 5;
  s.melee.cancel('flash');
  s.melee.cancel('dodge');
  assert.equal(me.restUntil, 5);
});

// ───────────── Aim assist: whom and how far

test('aim assist takes the one under the cursor first', () => {
  const pick = (x: number, z: number): number => {
    const s = arena('spear');
    doll(s, 1.5, -0.2);
    doll(s, 3.5, 0.5);
    return s.actor(until(s, 'swing', { pressed: ['melee'], aimX: x, aimZ: z }) && s.hero.actor().action!.data.mark)!.x;
  };
  close(pick(3.6, 0.6), 3.5, 0.01);
  close(pick(2.5, 0.1), 1.5, 0.01);
  close(pick(1.5, 0), 1.5, 0.01);
});

test('aim assist does not follow one that took off, hid or left the arc', () => {
  const go = (change: (a: ReturnType<typeof doll>) => void): number => {
    const s = arena('hammer'), a = doll(s, 2, 0.1);
    until(s, 'swing', { pressed: ['melee'] });
    const was = s.hero.actor().action!.face;
    change(a);
    run(s, 2);
    return s.hero.actor().action!.face - was;
  };
  assert.ok(go((a) => { a.z = 0.4; }) > 0.05, 'follows an ordinary one');
  close(go((a) => { a.z = 0.4; a.layer = 'air'; }), 0);
  close(go((a) => { a.z = 0.4; a.hidden = true; }), 0);
  close(go((a) => { a.x = 0.5; a.z = 1.9; }), 0);
  const s = arena('spear');
  doll(s, 3, 0.4).layer = 'air';
  close(until(s, 'swing', { pressed: ['melee'] }).face, 0);
});

test('the dagger trait does not boost secondary hits', () => {
  const s = arena('daggers'), a = doll(s, 1.2), me = s.hero.actor();
  a.face = 0;
  const echo = (secondary: boolean): number => s.combat.hit(a, blow({ tag: 'daggers', scale: 'melee', base: 10, secondary }), { source: me.id, team: me.team, x: me.x, z: me.z });
  close(echo(true), 10);
  close(echo(false), 12.5);
});

test('target count restarts with each combo, after a cancelled one too', () => {
  const sums: number[] = [];
  const s = arena('sword', { perks: { 'try.sum': { comboEnd: (_s, _me, _p, ctx) => { sums.push(ctx.hits); } } } });
  s.addPerk(s.hero.actor(), 'try.sum');
  doll(s, 1.5);
  for (let n = 0; n < 2; n++) touchOf(s, 2);
  touchOf(s, 0);
  s.melee.cancel('down');
  touchOf(s, 2);
  run(s, 40);
  assert.deepEqual(sums, [3, 3, 3]);
});

test('the projectile and its owner both learn it was deflected', () => {
  const told: string[] = [];
  const s = arena('sword', { shots: { 'try.shot': { end: (_s, _o, why) => { told.push(why); } } }, perks: { 'try.owner': { shotEnd: (_s, a) => { told.push(a.def); } } } });
  const me = s.hero.actor(), far = doll(s, 9);
  s.addPerk(far, 'try.owner');
  until(s, 'swing', { pressed: ['melee'] });
  while (me.action!.t + 1 / 60 < me.action!.windup) run(s, 1);
  s.ranged.fire({ def: 'try.shot', owner: far.id, team: 'foe', x: 1.5, z: 0, face: 0, speed: 0, parry: true, blow: blow({ tag: 'try' }) });
  run(s, 1);
  assert.deepEqual(told, ['parried', 'dummy']);
});

test('hero tempo slows windup, recovery and hold', () => {
  const s = arena('sword', { perks: { 'try.slow': { mods: (_s, me) => { me.tempo = 0.5; } } } }), me = s.hero.actor();
  s.addPerk(me, 'try.slow');
  until(s, 'swing', HOLD);
  const from = s.w.time;
  until(s, 'touch', HOLD);
  assert.ok(Math.abs(s.w.time - from - 0.38 * 0.45 * 2) <= 1.01 / 60);
  assert.ok(Math.abs(me.action!.held - 0.38 * 0.45) <= 1.01 / 60);
  until(s, 'swing', HOLD);
  assert.ok(Math.abs(s.w.time - from - 0.76) <= 1.01 / 60);
});

// ───────────── Hooks

test('order of hit hooks', () => {
  const calls: string[] = [];
  const names = ['swingStart', 'swingHold', 'swingTouch', 'dealing', 'dealt', 'kill', 'ammoGain', 'swingDone', 'swingEnd', 'comboEnd'] as const;
  const spy = Object.fromEntries(names.map((n) => [n, () => { if (calls.at(-1) !== n) calls.push(n); }])) as PerkBehaviour;
  spy.comboEnd = (_s, _me, _p, ctx) => { calls.push(`comboEnd ${ctx.id} ${ctx.steps} ${ctx.hits}`); };
  const s = arena('sword', { perks: { 'try.spy': spy } });
  s.addPerk(s.hero.actor(), 'try.spy');
  s.w.hero.ammo = 1;
  doll(s, 1.5).hp = 1;
  const usual = ['swingStart', 'swingHold', 'swingTouch', 'dealing', 'dealt', 'ammoGain', 'swingDone', 'swingEnd'];
  touchOf(s, 0);
  assert.deepEqual(calls.splice(0), ['swingStart', 'swingHold', 'swingTouch', 'dealing', 'dealt', 'kill', 'ammoGain', 'swingDone']);
  doll(s, 1.5);
  touchOf(s, 1);
  calls.length = 0;
  while (s.hero.actor().action) run(s, 1);
  until(s, 'touch', { pressed: ['melee'] });
  while (s.hero.actor().action) run(s, 1);
  assert.deepEqual(calls, ['swingEnd', ...usual.filter((n) => n !== 'swingHold'), 'comboEnd sword 3 3']);
});

test('hooks of an interrupted hit: windup is silent, recovery counts', () => {
  const calls: string[] = [];
  const s = arena('sword', { perks: { 'try.spy': { swingEnd: () => { calls.push('swingEnd'); }, comboEnd: () => { calls.push('comboEnd'); } } } });
  s.addPerk(s.hero.actor(), 'try.spy');
  run(s, 3, HOLD);
  run(s, 60, { pressed: ['dodge'] });
  assert.deepEqual(calls, []);
  touchOf(s, 2);
  calls.length = 0;
  run(s, 1, { pressed: ['dodge'] });
  assert.deepEqual(calls, ['swingEnd', 'comboEnd']);
});

// ───────────── Legendary sketches on these hooks

test('Heavy Sigh: circle up to 5 m and +40% damage after 1.5 s of holding, release earlier: strikes at once', () => {
  const s = arena('hammer'), me = s.hero.actor(), near = doll(s, 1.2), far = doll(s, 5.3);
  s.addPerk(me, 'try.breath');
  touchOf(s, 1);
  let hp = near.hp;
  until(s, 'swing', HOLD);
  const from = s.w.time;
  assert.equal(until(s, 'touch', HOLD).targets, 2);
  assert.ok(Math.abs(s.w.time - from - 1.5) < 3 / 60, `${s.w.time - from}`);
  assert.ok(Math.abs((hp - near.hp) / 41 - 1.4) < 0.02);
  assert.ok(lost(far) > 0);
  touchOf(s, 1);
  hp = near.hp;
  until(s, 'swing', HOLD);
  run(s, 45, HOLD);
  assert.equal(only(run(s, 2), 'touch').length, 1);
  assert.ok((hp - near.hp) / 41 > 1.15 && (hp - near.hp) / 41 < 1.25);
});

test('Constellation: 6 strikes of 23% average within 3 s after a combo, also after rolling in the recovery', () => {
  for (const roll of [false, true]) {
    const s = arena('censer'), a = doll(s, 1.5);
    s.addPerk(s.hero.actor(), 'try.stars');
    touchOf(s, 2);
    let sum = 0, count = 0;
    for (let n = 0; n < 240; n++) for (const e of run(s, 1, roll && n === 0 ? { pressed: ['dodge'], moveX: -0.1 } : {})) if (e.type === 'hit' && e.tag === 'try.stars') { sum += e.amount; count++; }
    if (roll) assert.ok(s.w.zones.length === 0 && lost(a) > 0);
    else { assert.equal(count, 6); close(sum, 6 * 0.23 * 18); }
  }
});

test('Two Smokes: third hit echoes after 0.4 s, 30%, at the same spot', () => {
  const s = arena('axe'), a = doll(s, 1.5);
  s.addPerk(s.hero.actor(), 'try.smoke');
  touchOf(s, 2);
  const hp = a.hp, from = s.w.time;
  const e = until(s, 'hit', { moveX: -1 }, (it) => it.tag === 'try.smoke');
  assert.ok(Math.abs(s.w.time - from - 0.4) < 1.5 / 60 && e.secondary);
  close(hp - a.hp, 36 * 0.3);
});

// ───────────── Saving

test('saving at any moment of a hit gives the same fingerprint', () => {
  const script: Record<number, Partial<Input>> = { 0: { pressed: ['ranged'] }, 95: { pressed: ['dodge'], moveZ: 1 }, 130: { pressed: ['flash'] } };
  for (const [id, perk] of [['censer', 'try.stars'], ['hammer', 'try.breath'], ['axe', 'try.smoke'], ['gloves', 'try.calm']]) {
    const go = (s: Sim, n: number): void => void run(s, 1, { ...(n > 40 && n < 50 ? {} : HOLD), moveX: 0.3, ...script[n] });
    const s = arena(id);
    s.addPerk(s.hero.actor(), perk);
    s.w.hero.flash = 100;
    s.ai.spawn('rustle', 4, 1);
    doll(s, 1.4);
    const saves: string[] = [], steps = 200;
    for (let n = 0; n < steps; n++) { saves.push(s.save()); go(s, n); }
    const end = fingerprint(s);
    for (let from = 0; from < steps; from++) {
      const b = load(saves[from]);
      assert.equal(b.save(), saves[from]);
      for (let n = from; n < steps; n++) go(b, n);
      assert.equal(fingerprint(b), end, `${id}: step ${from}`);
    }
  }
});
