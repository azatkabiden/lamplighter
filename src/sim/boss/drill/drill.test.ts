import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../../core/api.ts';
import type { GameEvent } from '../../../core/events.ts';
import { blow, shape } from '../../../core/make.ts';
import { hypot } from '../../../core/math.ts';
import type { Actor, Difficulty, Prop } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { foeDamage } from '../../../data/formulas.ts';
import { FOES } from '../../../data/rules.ts';
import { field, hurt, immortal, run } from '../../elite/probe.test.ts';

const { drill } = data.bosses, BELL = 'mines.bell';
/** Fight on, intro over, Drill idle in the middle, hero x meters away; it won't start anything itself. */
function duel(phase = 0, d: Difficulty = 'dusk', x = 3.4): { s: Sim; me: Actor; hero: Actor } {
  const s = field(d), me = s.boss.start('drill', 0, 0), hero = s.hero.actor();
  me.perks = me.perks.filter((p) => !p.id.startsWith('elite.'));
  const still = (): void => { immortal(s)(); s.place(hero, x, 0); if (!me.drive && !me.action) me.restUntil = s.w.time + 1; };
  run(s, 3.05, {}, still);
  for (let i = 0; i < phase; i++) { hurt(s, me, 1e7); run(s, 3.3, {}, still); }
  for (const a of s.w.actors) if (a.master === me.id) a.dead = true;
  s.ai.interrupt(me);
  for (const list of [s.w.zones, s.w.shots, s.w.timers]) for (const o of list) o.dead = true;
  me.data.callAt = me.restUntil = 1e9;
  s.place(me, 0, 0); s.place(hero, x, 0);
  run(s, 1 / 60);
  hero.hp = hero.maxHp; hero.safeUntil = 0;
  return { s, me, hero };
}
const lost = (s: Sim): number => s.hero.actor().maxHp - s.hero.actor().hp;
const hits = (seen: GameEvent[], tag: string): number => seen.filter((e) => e.type === 'hit' && e.tag === tag && e.amount > 0).length;
const cues = (seen: GameEvent[], id: string): number => seen.filter((e) => e.type === 'cue' && e.id === id).length;
const ids = (seen: GameEvent[], me: Actor): string[] => seen.flatMap((e) => (e.type === 'windup' && e.actor === me.id ? [e.id] : []));
const damage = (s: Sim, base: number): number => base * foeDamage(s.w.run.power);
const near = (a: number, b: number, e = 0.01): void => assert.ok(Math.abs(a - b) <= e, `${a} instead of ${b}`);
const stunned = (s: Sim, me: Actor): boolean => s.combat.has(me, 'stun');
const bells = (s: Sim): Prop[] => s.w.props.filter((p) => p.def === BELL && !p.dead);
const windup = (s: Sim, me: Actor, id: string): void => { assert.ok(s.ai.attack(me, id)); run(s, data.attacks[id].windup - 0.05); assert.equal(lost(s), 0, `${id} hurts before the windup ends`); };
/** Hero hits the bell. */
const toll = (s: Sim, p: Prop): void => void s.combat.strike(shape({ r: 1 }), p.x, p.z, 0, blow({ tag: 'test', base: 1 }), { source: s.w.hero.id, team: 'hero', x: p.x, z: p.z });
/** Keep one bell at the point. */
const lone = (s: Sim, x: number, z: number): Prop => { const [p, ...rest] = bells(s); for (const o of rest) o.dead = true; p.x = x; p.z = z; return p; };

test('claws: 4 m sector ahead, light hit; safe behind and farther', () => {
  const { s, me } = duel();
  windup(s, me, 'drill.claws');
  assert.equal(hits(run(s, 0.3), 'drill.claws'), 1);
  near(lost(s), damage(s, 14));
  for (const [x, z] of [[-3.4, 0], [4 + 0.6, 0]]) { const it = duel(); windup(it.s, it.me, 'drill.claws'); it.s.place(it.hero, x, z); assert.equal(hits(run(it.s, 0.3), 'drill.claws'), 0, `${x}`); }
});

test('dive and burst: unreachable and harmless under the floor, mound catches up, 4 m circle shown 0.9 s, heavy hit; you can leave the circle', () => {
  for (const away of [false, true]) {
    const { s, me, hero } = duel(0, 'dusk', 8);
    me.data.mode = 1;
    assert.ok(s.ai.attack(me, 'drill.dig'));
    run(s, 0.75);
    assert.equal(me.layer, 'under');
    assert.equal(hurt(s, me, 10), 0);
    const seen: GameEvent[] = [];
    for (let i = 0; i < 180 && me.action?.id !== 'drill.surface'; i++) seen.push(...run(s, 1 / 60));
    const zone = s.zone(me.action!.zone)!;
    near(zone.shape.r, 4);
    assert.ok(hypot(hero.x - zone.x, hero.z - zone.z) < 1);
    assert.equal(lost(s), 0);
    if (away) s.place(hero, zone.x + 4 + hero.r + 0.1, zone.z);
    seen.push(...run(s, 0.95));
    assert.equal(hits(seen, 'drill.surface'), away ? 0 : 1);
    if (!away) near(lost(s), damage(s, 28));
    assert.equal(me.layer, 'ground');
    near(hypot(me.x - zone.x, me.z - zone.z), 0, 0.1);
  }
});

test('under the floor no faster than the watchdog limit and no longer than two seconds from dive to windup', () => {
  const { s, me, hero } = duel(0, 'dusk', 13);
  me.data.mode = 1;
  s.ai.attack(me, 'drill.dig');
  run(s, 0.75);
  let time = 0, top = 0, x = me.x, z = me.z;
  while (me.action?.id !== 'drill.surface' && time < 3) { run(s, 1 / 60, {}, () => s.place(hero, 13, 0)); time += 1 / 60; if (!me.drive) top = Math.max(top, hypot(me.x - x, me.z - z) * 60); x = me.x; z = me.z; }
  assert.ok(time < 2, `${time}`);
  assert.ok(top > 4 && top <= 5.85, `${top}`);
});

test('stones: first under the hero, five circles ahead and apart, fall at once after a second, safe between', () => {
  const { s, me, hero } = duel(0, 'dusk', 6);
  windup(s, me, 'drill.rocks');
  const marks = s.w.zones.filter((z) => z.def === 'drill.rock' && !z.dead);
  assert.equal(marks.length, data.attacks['drill.rocks'].numbers.count);
  assert.ok(hypot(marks[0].x - hero.x, marks[0].z - hero.z) < 0.1);
  for (const a of marks) for (const b of marks) if (a !== b) assert.ok(hypot(a.x - b.x, a.z - b.z) >= 3.3);
  const seen = run(s, 0.3);
  assert.equal(hits(seen, 'drill.rocks'), 1);
  assert.equal(cues(seen, 'drill.rock'), marks.length);
  near(lost(s), damage(s, 14));
  hero.hp = hero.maxHp;
  assert.equal(hits(run(s, 1.5), 'drill.rocks'), 0, 'a fallen stone does not hit');
});

test('dash: 30 × 2.5 m strip shown a second, hits once and only with the body, safe beside it', () => {
  const { s, me } = duel(0, 'dusk', 6);
  me.data.lines = 1;
  windup(s, me, 'drill.rush');
  const z = s.w.zones.find((o) => o.def === 'drill.fault')!;
  assert.deepEqual([z.shape.len, z.shape.w], [30, 2.5]);
  assert.equal(hits(run(s, 1.2), 'drill.rush'), 1);
  near(lost(s), damage(s, 28));
  const side = duel(0, 'dusk', 6);
  side.me.data.lines = 1;
  windup(side.s, side.me, 'drill.rush');
  side.s.place(side.hero, 6, 1.25 + side.hero.r + 0.1);
  assert.equal(hits(run(side.s, 1.2), 'drill.rush'), 0);
});

test('bell: deaf in phase one; later runs to the ringing, headbutts and goes deaf 4 s; same one not a third time', () => {
  const first = duel(0, 'dusk', 6);
  toll(first.s, lone(first.s, 0, 9));
  assert.ok(!first.me.data.bell && !ids(run(first.s, 1), first.me).length);
  const { s, me } = duel(1, 'dusk', 6), p = lone(s, 0, 9);
  for (const [n, state] of [[1, 'half'], [2, 'lit']] as const) {
    me.statuses.length = 0; s.place(me, 0, 0);
    toll(s, p);
    const seen = run(s, 0.8, {}, immortal(s));
    assert.deepEqual([me.action?.id, stunned(s, me)], ['drill.bell', false], 'windup visible');
    seen.push(...run(s, 1.2, {}, immortal(s)));
    assert.equal(cues(seen, 'drill.crash'), 1);
    near(me.statuses.find((o) => o.id === 'stun')!.until - s.w.time, 4, 1.3);
    assert.deepEqual([p.uses, p.state], [n, state]);
    run(s, 4.2, {}, immortal(s));
  }
  assert.ok(p.light > 0, 'the rung one glows');
  toll(s, p);
  assert.ok(!ids(run(s, 1, {}, immortal(s)), me).includes('drill.bell'));
});

test('hears the ringing even under the floor and mid-combo', () => {
  const { s, me } = duel(1, 'dusk', 8), p = lone(s, -7, 0);
  me.data.mode = 1; me.data.comboAt = 1;
  s.ai.attack(me, 'drill.dig');
  run(s, 0.8, {}, immortal(s));
  assert.equal(me.layer, 'under');
  toll(s, p);
  const seen = run(s, 2.6, {}, immortal(s));
  assert.equal(cues(seen, 'drill.crash'), 1);
  assert.equal(me.layer, 'ground');
});

test('dash flew into the bell itself: deaf too, lines ended; just bumped into the wall', () => {
  const { s, me, hero } = duel(2, 'dusk', 6), p = lone(s, 9, 0);
  s.place(hero, 5, 0);
  assert.ok(s.ai.attack(me, 'drill.rush', { x: 9, z: 0 }));
  s.place(hero, 0, 8);
  const seen = run(s, 2.4, {}, () => { immortal(s)(); s.place(hero, 0, 8); });
  assert.equal(cues(seen, 'drill.crash'), 1);
  assert.ok(stunned(s, me) && p.uses === 1);
  assert.deepEqual(ids(seen, me), [], 'no second line');
  const wall = duel(2, 'dusk', 6);
  for (const b of bells(wall.s)) b.dead = true;
  wall.s.level.wall({ def: 'test', x: 8, z: -4, x2: 8, z2: 4 });
  wall.me.data.lines = 1;
  wall.s.ai.attack(wall.me, 'drill.rush');
  assert.equal(cues(run(wall.s, 1.6, {}, immortal(wall.s)), 'drill.bump'), 1);
  assert.ok(!stunned(wall.s, wall.me));
});

test('third phase: circle under the floor and two lines straight through in a row', () => {
  const { s, me } = duel(2, 'dusk', 5);
  for (const b of bells(s)) b.dead = true;
  me.data.mode = 2;
  s.ai.attack(me, 'drill.dig');
  const seen = run(s, 7, {}, () => { immortal(s)(); s.place(s.hero.actor(), 1, 1); });
  assert.equal(ids(seen, me).filter((id) => id === 'drill.rush').length, 2);
  assert.equal(me.layer, 'ground');
  assert.ok(!hits(seen, 'drill.surface'));
});

test('Shards: three from phase two, crushes its own underfoot', () => {
  const s = field(), me = s.boss.start('drill', 0, 0), each = (): void => { immortal(s)(); s.place(s.hero.actor(), 40, 0); me.restUntil = Math.max(me.restUntil, s.w.time + 0.5); }, kids = (): Actor[] => s.w.actors.filter((a) => a.master === me.id && a.def === 'shard' && !a.dead);
  run(s, 3.05, {}, each);
  assert.equal(kids().length, 0);
  hurt(s, me, 1e7);
  run(s, 3.4, {}, each);
  assert.equal(kids().length, drill.numbers.summon);
  const [prey] = kids();
  s.place(prey, me.x + 1, me.z);
  s.ai.attack(me, 'drill.surface', { x: me.x + 1, z: me.z });
  run(s, 1, {}, immortal(s));
  assert.ok(prey.dead);
});

test('order: phase one has no lines or Shards; phase three starts with lines', () => {
  const s = field(), me = s.boss.start('drill', 0, 0), each = (): void => { immortal(s)(); s.place(s.hero.actor(), 2.6, 0); for (const a of s.w.actors) if (a.def === 'shard') a.dead = true; };
  assert.deepEqual([...new Set(ids(run(s, 30, {}, each), me))].sort(), ['drill.claws', 'drill.dig', 'drill.rocks', 'drill.surface']);
  hurt(s, me, 1e7); run(s, 0.1, {}, each); run(s, 3.3, {}, each); hurt(s, me, 1e7); run(s, 0.1, {}, each);
  assert.equal(s.boss.phase(me), 2);
  assert.deepEqual(ids(run(s, 11, {}, each), me).slice(0, 3), ['drill.dig', 'drill.rush', 'drill.rush']);
});

test('Night: two false mounds part and vanish, none in Dusk', () => {
  for (const [d, n] of [['night', 2], ['dusk', 0]] as const) {
    const { s, me } = duel(0, d, 8);
    me.data.mode = 1;
    s.ai.attack(me, 'drill.dig');
    run(s, 1.4);
    const lies = s.w.zones.filter((z) => z.def === 'drill.lie' && !z.dead);
    assert.equal(lies.length, n);
    if (n) assert.ok(hypot(lies[0].x - lies[1].x, lies[0].z - lies[1].z) > 2);
    run(s, 4, {}, immortal(s));
    assert.ok(!s.w.zones.some((z) => z.def === 'drill.lie' && !z.dead));
  }
});

test('Darkness: crystals near it go out, distant ones burn; on Night all burn', () => {
  for (const d of ['dark', 'night'] as const) {
    const { s, me } = duel(0, d, 6), near2 = s.level.prop('mines.crystal', 5, 3), far = s.level.prop('mines.crystal', 12, 3);
    for (const p of [near2, far]) { s.level.setProp(p, 'lit'); p.light = 5; }
    me.restUntil = s.w.time + 1;
    run(s, 0.3);
    assert.deepEqual([near2.state, near2.light > 0, far.state], d === 'dark' ? ['idle', false, 'lit'] : ['lit', true, 'lit']);
    assert.equal(me.data.dim, d === 'dark' ? 1 : 0);
  }
});

test('threshold hit under the floor: look changes on top; broken windup hurts nobody', () => {
  const { s, me } = duel(0, 'dusk', 8);
  me.data.mode = 1;
  s.ai.attack(me, 'drill.dig');
  run(s, 0.8);
  me.hp = 0.6501 * me.maxHp;
  s.combat.hit(me, blow({ tag: 'fire', kind: 'status', element: 'fire', scale: 'raw', base: 1e6 }), { source: s.w.hero.id, team: 'hero', x: 0, z: 0 });
  if (s.boss.phase(me) === 1) assert.equal(me.layer, 'ground');
  const it = duel();
  for (const id of ['drill.claws', 'drill.rush', 'drill.dig']) { it.me.data.mode = 1; it.s.ai.attack(it.me, id); run(it.s, 0.3); it.s.ai.interrupt(it.me); it.me.restUntil = 1e9; run(it.s, 1.4); assert.equal(lost(it.s), 0, id); assert.equal(it.me.layer, 'ground', id); }
});

test('win: sleeps in place, on top; a new fight removes it, bells whole again', () => {
  const { s, me } = duel(2, 'dusk', 8), p = bells(s)[0];
  p.uses = 2; p.light = 7; s.level.setProp(p, 'lit');
  me.data.mode = 1;
  s.ai.attack(me, 'drill.dig');
  run(s, 0.8);
  me.hpFloor = 0;
  s.combat.kill(me, s.w.hero.id, 'test');
  run(s, 0.1);
  const bed = s.w.props.filter((o) => o.def === 'drill.asleep' && !o.dead);
  assert.equal(bed.length, 1);
  assert.equal(me.layer, 'ground');
  s.boss.start('drill', 0, 0);
  assert.ok(bed[0].dead);
  assert.deepEqual(bells(s).map((o) => [o.uses, o.light, o.state]), Array.from({ length: drill.numbers.bells }, () => [0, 0, 'idle']));
});

test("small Shards are summons too: no more than six together, and the Drill's death removes them", () => {
  const s = field(), me = s.boss.start('drill', 0, 0), kids = (): Actor[] => s.w.actors.filter((a) => a.def === 'shard' && !a.dead), each = (): void => { immortal(s)(); s.place(s.hero.actor(), 12, 0); };
  let most = 0;
  run(s, 3.05, {}, each);
  hurt(s, me, 1e7);
  run(s, 3.4, {}, each);
  // Big ones are finished off right away, small ones are left alone.
  run(s, 70, {}, () => { each(); for (const a of kids()) if (!a.data.shard && s.w.time - a.bornAt > 1) s.combat.kill(a, 0, 'test'); most = Math.max(most, kids().length); });
  assert.equal(most, FOES.summoned);
  assert.ok(kids().every((a) => a.master === me.id));
  for (let i = 0; i < 4 && s.boss.active(); i++) { hurt(s, me, 1e7); run(s, 3.4, {}, each); }
  assert.equal(s.boss.active(), null);
  assert.equal(kids().length, 0);
});
