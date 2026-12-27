import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blow } from '../../../core/make.ts';
import { atan2, hypot, turn } from '../../../core/math.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { foeDamage, foeHealth } from '../../../data/formulas.ts';
import { emptyInput } from '../../examples/fight.ts';
import { foe, of, probe, run, strike, until, winding, zones, type Probe } from '../../ai/probe.test.ts';

const near = (a: number, b: number, e = 1e-6): void => assert.ok(Math.abs(a - b) <= e, `${a} instead of ${b}`);
const cues = (p: Probe, id: string) => of(p, 'cue').filter((e) => e.id === id);
const hits = (p: Probe, tag: string) => of(p, 'hit').filter((e) => e.tag === tag && e.target === p.me.id);
const when = (p: Probe, type: string, id: number): number => p.log.find((l) => l.e.type === type && (l.e as { actor?: number }).actor === id)!.t;
const field = (o: Parameters<typeof probe>[0] = {}): Probe => { const p = probe(o); p.s.map.walls.length = 0; p.s.w.navVersion++; return p; };
const flood = (p: Probe): void => { p.s.map.grounds.push({ kind: 'shallow', x: 0, z: 0, hw: 30, hd: 30, face: 0, level: 0 }); p.s.w.navVersion++; };
/** Guardian in combat, intro over. */
function guard(p: Probe, def: string, x: number): Actor {
  const a = p.s.boss.start(def, x, 0);
  run(p, 1.6);
  return a;
}
/** Guardian's own attack right now. */
function own(p: Probe, a: Actor, id: string): void {
  a.restUntil = 0; a.action = null;
  assert.ok(p.s.ai.attack(a, id), id);
}

test('marshes table: weight, health, speed, damage and windup', () => {
  const table = [['drowner', 'normal', 100, 2.4, 'drowner.grab', 12, 0.6], ['tadpole', 'small', 16, 5, 'tadpole.leap', 6, 0.35], ['rotling', 'normal', 90, 2.6, 'rotling.puddle', 8, 0.7]] as const;
  for (const [def, weight, hp, speed, id, damage, windup] of table) {
    const p = field(), a = foe(p, def, 3, 0);
    assert.deepEqual([a.weight, a.maxHp, a.speed], [weight, hp * foeHealth(1), speed]);
    assert.ok(until(p, () => hits(p, id).length > 0, 12), def);
    near(when(p, 'touch', a.id) - when(p, 'windup', a.id), windup, 0.02);
    near(hits(p, id)[0].amount, damage * foeDamage(1));
  }
});

test('Drowner grabs from five meters, holds a second and pulls in', () => {
  const p = field(), a = foe(p, 'drowner', 4.6, 0);
  assert.ok(until(p, () => cues(p, 'drowner.hold').length > 0));
  const t = p.s.w.time, far = hypot(a.x - p.me.x, a.z - p.me.z);
  assert.ok(far > 3.2, `${far}`);
  assert.ok(until(p, () => cues(p, 'drowner.release').length > 0, 3));
  near(p.s.w.time - t, data.attacks['drowner.grab'].numbers.hold, 0.05);
  const now = hypot(a.x - p.me.x, a.z - p.me.z);
  assert.ok(now < a.r + p.me.r + 0.7 && now > a.r + p.me.r - 0.01, `pulled to ${now}`);
});

test('a caught hero cannot walk away, but breaks free with a roll', () => {
  for (const roll of [false, true]) {
    const p = field();
    foe(p, 'drowner', 4.6, 0);
    assert.ok(until(p, () => cues(p, 'drowner.hold').length > 0));
    const x = p.me.x;
    p.s.w.hero.dodge.charges = 2;
    for (let i = 0; i < 24; i++) { p.me.hp = p.me.maxHp; p.s.step({ ...emptyInput(), moveX: -1, pressed: roll && i === 5 ? ['dodge'] : [] }); }
    assert.equal(p.me.x < x - 1, roll, `${p.me.x}`);
    assert.equal(cues(p, 'drowner.release').length, roll ? 1 : 0);
  }
});

test('the hand opens if the Drowner is stunned or killed', () => {
  for (const how of ['stun', 'kill'] as const) {
    const p = field(), a = foe(p, 'drowner', 4.6, 0);
    assert.ok(until(p, () => cues(p, 'drowner.hold').length > 0));
    if (how === 'kill') p.s.combat.kill(a, p.me.id, 'test');
    else p.s.combat.status(a, { id: 'stun', chance: 1, stacks: 1, time: 1, power: 0, scripted: true }, p.me.id, 0);
    run(p, 0.05);
    assert.ok(!p.me.drive, how);
  }
});

test('Tadpole: quick in water, twice as slow on land', () => {
  const best = [false, true].map((wet) => {
    const p = field(), a = foe(p, 'tadpole', 12, 0);
    if (wet) flood(p);
    let v = 0;
    run(p, 1.2, () => { v = Math.max(v, hypot(a.vx, a.vz)); });
    return v;
  });
  near(best[1], data.foes.tadpole.speed, 0.1);
  near(best[0], data.foes.tadpole.speed * data.foes.tadpole.numbers.land, 0.1);
});

test('Tadpole jumps a meter and a half and ends the jump with a hit', () => {
  const p = field(), a = winding(p, 'tadpole', 1.9), x = a.x;
  assert.ok(until(p, () => a.action?.phase === 'tail', 1));
  assert.ok(x - a.x > 0.3 && x - a.x <= 1.5, `${x - a.x}`);
  assert.equal(hits(p, 'tadpole.leap').length, 1);
});

test('a Tadpole swarm circles one way', () => {
  const p = field();
  flood(p);
  const all = Array.from({ length: 6 }, (_, i) => foe(p, 'tadpole', 5 + (i % 3) * 0.8, i < 3 ? 0.6 : -0.6));
  let same = 0, n = 0;
  run(p, 12, () => {
    if (p.s.w.time < 3) return;
    const sides = all.filter((a) => !a.action && !a.drive && a.move.mode === 'dir' && hypot(a.vx, a.vz) > 1).map((a) => Math.sign(turn(atan2(a.z, a.x), atan2(a.z + a.vz * 0.1, a.x + a.vx * 0.1))));
    if (sides.length < 2) return;
    n++;
    if (Math.abs(sides.reduce((v, k) => v + k, 0)) >= sides.length - 1) same++;
  });
  assert.ok(n > 100 && same / n > 0.6, `${same} of ${n}`);
});

test('Rotling keeps its distance, the lump flies half a second, the puddle lies six seconds and poisons', () => {
  const p = field(), a = foe(p, 'rotling', 7, 0);
  assert.ok(until(p, () => of(p, 'shot').some((e) => e.def === 'rotling.glob')));
  const t = p.s.w.time;
  assert.ok(until(p, () => cues(p, 'rotling.splash').length > 0, 2));
  near(p.s.w.time - t, 0.5, 0.03);
  a.restUntil = 1e9;
  const pool = p.s.w.zones.find((z) => z.def === 'rotling.pool')!;
  near(pool.until - p.s.w.time, 6, 0.02);
  p.s.place(p.me, pool.x, pool.z);
  const from = hits(p, 'rotling.pool').length;
  run(p, 2);
  const got = hits(p, 'rotling.pool').slice(from).reduce((v, e) => v + e.amount, 0);
  near(got / 2, data.attacks['rotling.puddle'].numbers.puddle * foeDamage(1), 1.1);
  assert.ok(p.s.combat.has(p.me, 'poison'));
  run(p, 5);
  assert.ok(!p.s.w.zones.some((z) => z.def === 'rotling.pool') && !p.s.w.props.some((q) => q.def === 'rotling.pool'));
});

test('a thrown lump arrives even if the Rotling is knocked; before the throw a knock cancels all', () => {
  for (const thrown of [true, false]) {
    const p = field(), a = foe(p, 'rotling', 7, 0);
    assert.ok(until(p, () => (thrown ? !!a.action?.data.thrown : !!a.action)));
    p.s.combat.kill(a, p.me.id, 'test');
    run(p, 1);
    assert.equal(cues(p, 'rotling.splash').length, thrown ? 1 : 0);
    assert.equal(hits(p, 'rotling.puddle').length, thrown ? 1 : 0);
  }
});

test('poison burns: from a fire hit and a burning foe, a neighbor puddle catches next, burns its own too', () => {
  for (const by of ['hit', 'body'] as const) {
    const p = field(), { s } = p;
    for (const x of [10, 13]) s.after(0, 'rotling.land', { x, z: 0, data: { mul: 1 } });
    run(p, 0.1);
    const a = foe(p, 'shieldbearer', 9.6, 0.5);
    a.restUntil = 1e9;
    if (by === 'hit') s.combat.strike({ kind: 'circle', r: 1, r0: 0, arc: 0, len: 0, w: 0, gaps: [] }, 11, 0, 0, blow({ tag: 'test', element: 'fire', base: 1 }), { source: p.me.id, team: 'hero', x: 11, z: 0 });
    else s.combat.status(a, { id: 'fire', chance: 1, stacks: 1, time: 1, power: 0, scripted: true }, p.me.id, 10);
    run(p, 0.2);
    assert.equal(s.w.zones.filter((z) => z.def === 'rotling.fire').length, 2, by);
    run(p, 1);
    assert.ok(of(p, 'hit').some((e) => e.tag === 'rotling.fire' && e.target === a.id), by);
    run(p, 3);
    assert.ok(!s.w.zones.some((z) => z.def.startsWith('rotling')) && !s.w.props.some((q) => q.def === 'rotling.pool'));
  }
});

test('Pool Lurker: four arms in a cross, one at the hero, clear between them', () => {
  for (const aside of [false, true]) {
    const p = field(), a = guard(p, 'lurker', 4);
    p.log.length = 0;
    own(p, a, 'lurker.hands');
    const hands = zones(p, a).filter((z) => z.blow);
    assert.equal(hands.length, 4);
    near(Math.abs(turn(hands[0].face, hands[1].face)), Math.PI / 2, 1e-6);
    if (aside) p.s.place(p.me, a.x - 2.6, a.z + 2.6);
    run(p, 1);
    assert.equal(hits(p, 'lurker.hands').length, aside ? 0 : 1);
    if (!aside) near(hits(p, 'lurker.hands')[0].amount, 22 * foeDamage(1));
  }
});

test('Pool Lurker grabs with an arm like a Drowner, but hits for 12', () => {
  const p = field();
  guard(p, 'lurker', 5);
  assert.ok(until(p, () => cues(p, 'drowner.hold').length > 0, 12));
  near(hits(p, 'drowner.grab')[0].amount, 12 * foeDamage(1));
});

test('Bellringer holds a shield in front, a heavy hit knocks it down', () => {
  const p = field(), a = guard(p, 'bellringer', 5);
  a.face = Math.PI;
  const front = strike(p, a, { base: 50 }), back = strike(p, a, { base: 50 }, { x: a.x + 3, z: a.z });
  near(front / back, 1 - data.guards.bellringer.numbers.guard, 0.01);
  strike(p, a, { base: 50, heavy: true });
  near(strike(p, a, { base: 50 }), back, 0.01);
});

test('Bellringer: three rings 1.7 s apart, each hits once and fades at ten meters', () => {
  const p = field(), a = guard(p, 'bellringer', 5), row = data.attacks['bellringer.bell'].numbers;
  p.log.length = 0;
  own(p, a, 'bellringer.bell');
  let reach = 0;
  run(p, 6, () => {
    p.me.safeUntil = 0;
    for (const z of p.s.w.zones) if (z.def === 'bellringer.wave') reach = Math.max(reach, z.shape.r);
    a.restUntil = 1e9;
  });
  const tolls = p.log.filter((l) => l.e.type === 'cue' && l.e.id === 'bellringer.toll');
  assert.equal(tolls.length, row.waves);
  near(tolls[1].t - tolls[0].t, row.gap, 0.02);
  assert.equal(hits(p, 'bellringer.bell').length, row.waves);
  near(reach, row.radius, 0.2);
});

test('both marsh guardians fight it out: each of three attacks gets used', () => {
  for (const def of ['lurker', 'bellringer']) {
    const p = field(), a = guard(p, def, 6);
    // Hero returns point-blank: a shield shove knocks them farther than a plain hit.
    run(p, 40, () => { a.hp = a.maxHp; if (!a.action && !p.me.drive) p.s.place(p.me, a.x - 2, a.z); });
    const seen = new Set(of(p, 'windup').filter((e) => e.actor === a.id).map((e) => e.id));
    for (const id of data.guards[def].attacks) assert.ok(seen.has(id), `${def}: no ${id}`);
  }
});
