import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hypot } from '../../../core/math.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { foeDamage, foeHealth } from '../../../data/formulas.ts';
import { emptyInput } from '../../examples/fight.ts';
import { foe, of, probe, run, until, wall, winding, type Probe } from '../../ai/probe.test.ts';

const near = (a: number, b: number, e = 1e-6): void => assert.ok(Math.abs(a - b) <= e, `${a} instead of ${b}`);
const cues = (p: Probe, id: string) => of(p, 'cue').filter((e) => e.id === id);
const hits = (p: Probe, tag: string) => of(p, 'hit').filter((e) => e.tag === tag && e.target === p.me.id);
const when = (p: Probe, type: string, id: number): number => p.log.find((l) => l.e.type === type && (l.e as { actor?: number }).actor === id)!.t;
const field = (o: Parameters<typeof probe>[0] = {}): Probe => { const p = probe(o); p.s.map.walls.length = 0; p.s.w.navVersion++; return p; };
const dist = (a: Actor, b: Actor): number => hypot(a.x - b.x, a.z - b.z);
/** Guardian in combat, intro over. */
function guard(p: Probe, def: string, x: number): Actor { const a = p.s.boss.start(def, x, 0); run(p, 1.6); return a; }
/** Guardian's own attack right now. */
function own(p: Probe, a: Actor, id: string): void { a.restUntil = 0; a.action = null; assert.ok(p.s.ai.attack(a, id), id); }
const stun = (p: Probe, a: Actor, time = 1): void => p.s.combat.status(a, { id: 'stun', chance: 1, stacks: 1, time, power: 0, scripted: true }, p.me.id, 0);

test('pass table: weight, health, speed, damage and windup', () => {
  const table = [['snowling', 'normal', 85, 2.8, 'snowling.ball', 10, 0.6], ['icepick', 'normal', 75, 4.8, 'icepick.lunge', 11, 0.55], ['blizzard', 'normal', 70, 3, 'blizzard.field', 4, 0.7]] as const;
  for (const [def, weight, hp, speed, id, damage, windup] of table) {
    const p = field(), a = foe(p, def, def === 'snowling' ? 7 : 3, 0);
    a.data.wallAt = 99;
    assert.deepEqual([a.weight, a.maxHp, a.speed], [weight, hp * foeHealth(1), speed]);
    assert.ok(until(p, () => hits(p, id).length > 0, 12), def);
    near(when(p, 'touch', a.id) - when(p, 'windup', a.id), windup, 0.02);
    near(hits(p, id)[0].amount, damage * foeDamage(1));
  }
});

test('Snowling builds a low wall between itself and the hero and throws over it', () => {
  const p = field(), a = foe(p, 'snowling', 7, 0);
  assert.ok(until(p, () => p.s.w.walls.some((w) => w.def === 'snowling.wall'), 6));
  const w = p.s.w.walls.find((it) => it.def === 'snowling.wall')!, x = (w.x + w.x2) / 2, t = p.s.w.time;
  assert.ok(w.low && x > p.me.x && x < a.x, `${x}`);
  near(hypot(w.x2 - w.x, w.z2 - w.z) + 2 * w.r, data.attacks['snowling.wall'].numbers.length, 0.05);
  assert.equal(p.s.nav.ray(p.me.x, p.me.z, a.x, a.z, true) < 1, true);
  assert.ok(until(p, () => hits(p, 'snowling.ball').length > 0, 6), 'the snowball flies over');
  assert.ok(p.s.combat.has(p.me, 'cold'));
  assert.ok(until(p, () => cues(p, 'snowling.melt').length > 0 || w.dead, 12));
  near(p.s.w.time - t, data.attacks['snowling.wall'].numbers.time, 0.1);
});

test('the wall does not grow inside the hero or through stone, one per owner', () => {
  const p = field(), a = foe(p, 'snowling', 7, 0);
  wall(p, 6, -5, 6, 5);
  a.data.wallAt = 0;
  assert.ok(p.s.ai.attack(a, 'snowling.wall'));
  run(p, 0.8);
  assert.equal(p.s.w.walls.length, 0);
  const q = field(), b = foe(q, 'snowling', 7, 0);
  for (let i = 0; i < 2; i++) { b.action = null; assert.ok(q.s.ai.attack(b, 'snowling.wall')); run(q, 0.7); }
  assert.equal(q.s.w.walls.filter((w) => !w.dead).length, 1);
  const close = field(), c = foe(close, 'snowling', 2.2, 0);
  assert.ok(close.s.ai.attack(c, 'snowling.wall'));
  run(close, 0.7);
  assert.equal(close.s.w.walls.length, 0);
});

test('Icepick: two lunges in a row, the second shorter, then a breather', () => {
  const p = field(), a = foe(p, 'icepick', 4.6, 0);
  assert.ok(until(p, () => of(p, 'touch').filter((e) => e.actor === a.id).length >= 2, 8));
  const at = (type: string) => p.log.filter((l) => l.e.type === type && (l.e as { actor?: number }).actor === a.id).map((l) => l.t), w = at('windup'), t = at('touch');
  near(w[1] - t[0], 0, 0.04);
  near(t[1] - w[1], data.attacks['icepick.second'].windup, 0.02);
  assert.ok(until(p, () => !a.action, 2) && a.restUntil > p.s.w.time + 0.5);
  assert.ok(dist(a, p.me) > a.r + p.me.r - 0.05);
});

test('Blizzard opens a field and drifts half as fast, the field hits once a second and builds cold', () => {
  const p = field(), a = foe(p, 'blizzard', 6, 0);
  assert.ok(until(p, () => p.s.w.zones.some((z) => z.def === 'blizzard.field'), 6));
  const n = hits(p, 'blizzard.field').length;
  let v = 0;
  run(p, 3, () => { v = Math.max(v, hypot(a.vx, a.vz)); });
  near(v, data.foes.blizzard.speed * data.foes.blizzard.numbers.drift, 0.1);
  assert.ok(Math.abs(hits(p, 'blizzard.field').length - n - 2.5) <= 1, `${hits(p, 'blizzard.field').length - n}`);
  assert.ok(p.s.combat.has(p.me, 'cold') || p.s.combat.has(p.me, 'frozen') || p.s.combat.has(p.me, 'chill-immune'));
});

test("Blizzard's field fades by itself and gives a window: it stands by the hero without freezing, then reopens", () => {
  const p = field(), a = foe(p, 'blizzard', 3, 0), { time, rest } = data.attacks['blizzard.field'].numbers, open = (): boolean => p.s.w.zones.some((z) => z.def === 'blizzard.field' && !z.dead);
  assert.ok(until(p, open, 6));
  const from = p.s.w.time;
  assert.ok(until(p, () => !open(), 6));
  near(p.s.w.time - from, time, 0.05);
  const n = hits(p, 'blizzard.field').length, off = p.s.w.time;
  run(p, 0.4);
  run(p, rest - 0.5, () => assert.ok(!open() && hypot(a.vx, a.vz) < 0.1));
  assert.equal(hits(p, 'blizzard.field').length, n);
  assert.ok(until(p, open, 3));
  assert.ok(p.s.w.time - off >= rest + data.attacks['blizzard.field'].windup - 0.05);
});

test('after icicles Blizzard near the hero drifts instead of hanging still', () => {
  const p = field(), a = foe(p, 'blizzard', 9, 0);
  a.data.iceAt = 0;
  assert.ok(until(p, () => a.action?.id === 'blizzard.icicles', 12));
  assert.ok(until(p, () => !a.action, 4));
  // the hero walked right up themselves
  a.x = a.px = p.me.x + 2.5; a.z = a.pz = p.me.z;
  const left = a.data.openAt - p.s.w.time;
  assert.ok(left > 1.5, `${left}`);
  let still = 0, most = 0;
  run(p, left - 0.1, () => { still = hypot(a.vx, a.vz) < 0.3 ? still + 1 / 60 : 0; most = Math.max(most, still); });
  assert.ok(most < 0.5, `stood ${most.toFixed(1)} s`);
  assert.ok(!p.s.w.zones.some((z) => z.def === 'blizzard.field'));
});

test('two Blizzards nearby breathe together: fields fade at once, and the pair has a window too', () => {
  const p = field();
  foe(p, 'blizzard', 3, 0);
  run(p, 2);
  foe(p, 'blizzard', -3, 0);
  let dark = 0, most = 0;
  run(p, 25, () => { dark = p.s.w.zones.some((z) => z.def === 'blizzard.field' && !z.dead) ? 0 : dark + 1 / 60; if (p.s.w.time > 8) most = Math.max(most, dark); });
  assert.ok(most >= data.attacks['blizzard.field'].numbers.rest, `${most}`);
});

test("Blizzard's field fades on stun and death", () => {
  for (const how of ['stun', 'kill'] as const) {
    const p = field(), a = foe(p, 'blizzard', 4, 0);
    assert.ok(until(p, () => p.s.w.zones.some((z) => z.def === 'blizzard.field'), 6));
    if (how === 'kill') p.s.combat.kill(a, p.me.id, 'test'); else stun(p, a);
    run(p, 0.1);
    assert.ok(!p.s.w.zones.some((z) => z.def === 'blizzard.field' && !z.dead), how);
    assert.equal(cues(p, 'blizzard.calm').length, 1);
  }
});

test('Conductor runs the arena three times, each lane shows for 0.8 s and hits once', () => {
  const p = field(), a = guard(p, 'conductor', 7);
  own(p, a, 'conductor.run');
  const from = p.log.length, far: number[] = [];
  let x = a.x, z = a.z;
  run(p, 5, () => { if (a.action?.phase === 'windup') { x = a.x; z = a.z; } else if (a.action?.data.stop && far.length <= a.action.step) far.push(hypot(a.x - x, a.z - z)); return !a.action; });
  const mine = p.log.slice(from).filter((l) => (l.e as { id?: string }).id === 'conductor.run'), touches = mine.filter((l) => l.e.type === 'touch');
  assert.equal(touches.length, 3);
  assert.equal(cues(p, 'conductor.stop').map((e) => e.value).join(), '0,1,2');
  assert.ok(far.every((d) => d > 8), far.map((d) => d.toFixed(1)).join());
  assert.equal(hits(p, 'conductor.run').length, 3);
  assert.ok(a.restUntil > p.s.w.time);
});

test('Conductor stops at a wall and does not draw the lane past it', () => {
  const p = field(), a = guard(p, 'conductor', 5);
  wall(p, -4, -9, -4, 9);
  own(p, a, 'conductor.run');
  run(p, 0.1);
  const len = p.s.zone(a.action!.zone)!.shape.len;
  assert.ok(len > 7 && len < 10, `${len}`);
  assert.ok(until(p, () => !!a.action?.data.stop, 3));
  assert.ok(a.x > -4, `${a.x}`);
});

test("the avalancher's snowball rolls nine meters a second, hits once and breaks walls", () => {
  const p = field(), a = guard(p, 'avalancher', 8);
  p.s.level.wall({ def: 'snowling.wall', x: 4, z: -1.2, x2: 4, z2: 1.2, low: true });
  own(p, a, 'avalancher.ball');
  assert.ok(until(p, () => p.s.w.zones.some((z) => z.def === 'avalancher.ball'), 2));
  const ball = p.s.w.zones.find((z) => z.def === 'avalancher.ball')!, x = ball.x;
  run(p, 0.5);
  near(x - ball.x, data.attacks['avalancher.ball'].numbers.speed * 0.5, 0.2);
  run(p, 2.5);
  assert.equal(hits(p, 'avalancher.ball').length, 1);
  assert.equal(cues(p, 'snowling.melt').length, 1);
  assert.equal(cues(p, 'avalancher.burst').length, 1);
});

test('pass guardian shows all its attacks in a fight', () => {
  for (const [def, ids] of [['conductor', ['icepick.lunge', 'icepick.second', 'conductor.run']], ['avalancher', ['snowling.ball', 'snowling.wall', 'avalancher.ball']]] as const) {
    const p = field(), a = guard(p, def, 6);
    run(p, 40, () => { a.hp = a.maxHp; });
    const seen = new Set(of(p, 'touch').filter((e) => e.actor === a.id).map((e) => e.id));
    assert.deepEqual(ids.filter((id) => !seen.has(id)), [], def);
  }
});

test('several Blizzard fields do not stack: cold hit once a second however many gather', () => {
  const p = field();
  for (const [x, z] of [[3, 0], [-3, 0], [0, 3]]) foe(p, 'blizzard', x, z);
  assert.ok(until(p, () => p.s.w.zones.filter((z) => z.def === 'blizzard.field' && !z.dead).length === 3, 6));
  const from = p.log.length;
  run(p, 14);
  const at = p.log.slice(from).filter((l) => l.e.type === 'hit' && l.e.tag === 'blizzard.field').map((l) => l.t);
  assert.ok(at.length >= 6, `${at.length} in 14 s`);
  at.slice(1).forEach((t, i) => assert.ok(t - at[i] > 0.9, `after ${t - at[i]}`));
});

test('Icepick leaps into a circle over heads, lands in front of the hero and stays open long', () => {
  const row = data.attacks['icepick.leap'], p = field(), a = foe(p, 'icepick', 5.5, 0);
  own(p, a, row.id);
  let high = false;
  run(p, row.windup + 0.02, () => { high ||= a.layer === 'air'; });
  assert.ok(high && a.layer === 'ground');
  near(dist(a, p.me), a.r + p.me.r, 0.2);
  assert.equal(hits(p, row.id).length, 1);
  const from = p.s.w.time;
  assert.ok(until(p, () => of(p, 'windup').length > 1, 6));
  assert.ok(p.s.w.time - from > row.tail + 0.75, 'window to answer');
  // Left the circle: jump misses.
  const q = field(), b = foe(q, 'icepick', 5.5, 0);
  own(q, b, row.id);
  q.s.place(q.me, 0, 3);
  run(q, 1);
  assert.equal(hits(q, row.id).length, 0);
});
test("Blizzard from afar drops three icicles in turn, the second and third fall along the hero's path; then gives a window", () => {
  const row = data.attacks['blizzard.icicles'], p = field(), a = foe(p, 'blizzard', 9, 0), seen: { x: number; z: number; t: number; hero: number }[] = [], ids = new Set<number>();
  a.data.iceAt = 0;
  for (let n = 0; n < 60 * 6; n++) {
    p.me.hp = p.me.maxHp;
    p.s.step({ ...emptyInput(), moveZ: a.action ? 1 : 0 });
    for (const z of p.s.w.zones) if (z.owner === a.id && z.def === 'warn' && !ids.has(z.id)) { ids.add(z.id); seen.push({ x: z.x, z: z.z, t: p.s.w.time, hero: p.me.z }); }
    if (seen.length === 3 && !a.action) break;
  }
  assert.equal(seen.length, 3);
  assert.equal(of(p, 'windup')[0].id, row.id);
  near(seen[1].t - seen[0].t, row.numbers.gap, 0.05); near(seen[2].t - seen[1].t, row.numbers.gap, 0.05);
  assert.ok(seen[1].z > seen[1].hero + 1 && seen[2].z > seen[2].hero + 1, 'ahead of the hero');
  run(p, 0.5);
  assert.equal(cues(p, 'blizzard.icicle').length, 3);
  // Came up after icicles: the field doesn't open at once.
  const from = p.s.w.time;
  p.s.place(p.me, a.x - 3, a.z);
  assert.ok(until(p, () => of(p, 'windup').some((e) => e.id === 'blizzard.field'), 12));
  assert.ok(p.s.w.time - from > 2, `window ${p.s.w.time - from}`);
});
test('Blizzard stunned: remaining icicles do not fall', () => {
  const p = field(), a = foe(p, 'blizzard', 9, 0);
  own(p, a, 'blizzard.icicles');
  run(p, 0.35);
  stun(p, a, 3);
  run(p, 2);
  assert.equal(hits(p, 'blizzard.icicles').length + cues(p, 'blizzard.icicle').length, 0);
});
