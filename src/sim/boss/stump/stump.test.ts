import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../../core/api.ts';
import type { GameEvent } from '../../../core/events.ts';
import { inside } from '../../../core/make.ts';
import { atan2, cos, hypot, sin, turn } from '../../../core/math.ts';
import type { Actor, Difficulty } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { foeDamage } from '../../../data/formulas.ts';
import { field, hurt, immortal, run } from '../../elite/probe.test.ts';
import { quiet } from '../../examples/fight.ts';
import { loadSim } from '../../sim.ts';

const { stump } = data.bosses;
/** Fight on, intro over, the old man idle and won't start anything. */
function duel(phase = 0, d: Difficulty = 'dusk'): { s: Sim; me: Actor; hero: Actor } {
  const s = field(d), me = s.boss.start('stump', 0, 0), hero = s.hero.actor();
  me.perks = me.perks.filter((p) => !p.id.startsWith('elite.'));
  s.place(hero, 6, 0);
  run(s, 3.1, {}, () => { immortal(s)(); s.place(me, 0, 0); s.place(hero, 6, 0); me.action = null; me.restUntil = s.w.time + 1; });
  for (let i = 0; i < phase; i++) { hurt(s, me, 1e7); run(s, 3.3, {}, immortal(s)); }
  for (const a of s.w.actors) if (a.master === me.id) a.dead = true;
  for (const list of [s.w.zones, s.w.shots]) for (const o of list) o.dead = true;
  s.ai.interrupt(me);
  s.place(me, 0, 0); s.place(hero, 6, 0);
  me.restUntil = 1e9;
  run(s, 1 / 60);
  hero.hp = hero.maxHp; hero.safeUntil = 0;
  return { s, me, hero };
}
const lost = (s: Sim): number => (s.hero.actor().maxHp - s.hero.actor().hp);
const hits = (seen: GameEvent[], tag: string): number => seen.filter((e) => e.type === 'hit' && e.tag === tag).length;
const damage = (s: Sim, base: number): number => base * foeDamage(s.w.run.power);
const near = (a: number, b: number, e = 0.01): void => assert.ok(Math.abs(a - b) <= e, `${a} instead of ${b}`);
/** The windup lasts as in the table and hurts nobody before the hit. */
function windup(s: Sim, me: Actor, id: string): GameEvent[] {
  assert.ok(s.ai.attack(me, id));
  const seen = run(s, data.attacks[id].windup - 0.05);
  assert.equal(lost(s), 0, `${id} hurts before the windup ends`);
  return seen;
}

test('roots: three strips, shown 0.8 s, hit light 14, safe between strips', () => {
  const { s, me } = duel();
  windup(s, me, 'stump.roots');
  assert.equal(s.w.zones.filter((z) => z.def === 'stump.root' && !z.dead).length, 3);
  assert.equal(hits(run(s, 0.4), 'stump.roots'), 1);
  near(lost(s), damage(s, 14));
  const next = duel(), a = data.attacks['stump.roots'].numbers.spread / 2;
  windup(next.s, next.me, 'stump.roots');
  next.s.place(next.hero, cos(a) * 9, sin(a) * 9);
  assert.equal(hits(run(next.s, 0.2), 'stump.roots'), 0);
  next.s.place(next.hero, 6, 0);
  assert.ok(next.s.w.zones.some((z) => z.def === 'stump.root' && !z.dead));
  assert.equal(hits(run(next.s, 0.6), 'stump.roots'), 0, 'roots stick out but no longer hurt');
});

test("fist: 4 m circle at the hero's spot, heavy; whoever left is safe", () => {
  const { s, me, hero } = duel();
  windup(s, me, 'stump.fist');
  const z = s.zone(me.action!.zone)!;
  near(z.x, 6, 0.1); near(z.shape.r, 4);
  assert.equal(hits(run(s, 0.3), 'stump.fist'), 1);
  near(lost(s), damage(s, 28));
  const next = duel();
  windup(next.s, next.me, 'stump.fist');
  next.s.place(next.hero, 6, 4.6);
  assert.equal(hits(run(next.s, 0.5), 'stump.fist'), 0);
  assert.ok(hero.id);
});

test('cones: five rays ahead, five projectiles exactly along them', () => {
  const { s, me } = duel();
  windup(s, me, 'stump.cones');
  const rays = s.w.zones.filter((z) => !z.dead && z.def === 'warn').map((z) => z.face).sort((a, b) => a - b);
  assert.equal(rays.length, 5);
  run(s, 0.1);
  const shots = s.w.shots.map((o) => atan2(o.vz, o.vx)).sort((a, b) => a - b);
  assert.equal(shots.length, 5);
  shots.forEach((a, i) => near(a, rays[i], 1e-6));
  near(turn(shots[0], shots[4]), data.attacks['stump.cones'].numbers.spread, 1e-6);
  assert.equal(hits(run(s, 1.5), 'stump.cones'), 1);
  near(lost(s), damage(s, 14));
});

test('rolling: line stays, hit width as drawn, hit a trunk: trunk broken, stunned 4 s', () => {
  const { s, me, hero } = duel(1), trunk = s.w.props.find((p) => p.def === 'trunk' && !p.dead)!, far = hypot(trunk.x, trunk.z), x = trunk.x / far, z = trunk.z / far;
  s.place(hero, x * 5, z * 5);
  windup(s, me, 'stump.roll');
  const seen = run(s, 1);
  assert.equal(hits(seen, 'stump.roll'), 1);
  near(lost(s), damage(s, 28));
  assert.ok(trunk.dead);
  assert.equal(s.w.props.find((p) => p.def === 'stump.log')!.state, 'broken');
  assert.ok(s.combat.has(me, 'stun'));
  const left = me.statuses.find((o) => o.id === 'stun')!.until - s.w.time;
  assert.ok(left > 3 && left < 4, `${left}`);
  assert.ok(!s.w.zones.some((o) => o.def === 'fire'), 'fire only on Darkness');
  run(s, 4);
  assert.ok(!s.combat.has(me, 'stun'));
  // A second time at the same spot: the trunk is gone.
  s.ai.interrupt(me); s.place(me, 0, 0); me.restUntil = 1e9;
  s.ai.attack(me, 'stump.roll', { x: trunk.x, z: trunk.z });
  run(s, 2.5, {}, immortal(s));
  assert.ok(!s.combat.has(me, 'stun'));
  assert.ok(hypot(me.x, me.z) > far);
});

test('rolling: a knocked one is thrown aside, not carried along', () => {
  const { s, me, hero } = duel(1);
  s.place(me, -8, 0); s.place(hero, 0, 0);
  s.ai.attack(me, 'stump.roll', { x: 0, z: 0 });
  assert.equal(hits(run(s, 2.2, {}, immortal(s)), 'stump.roll'), 1);
  assert.ok(me.x > 6, `the old man only rolled to ${me.x}`);
  assert.ok(hypot(hero.x, hero.z) < 3.5, `hero carried ${hypot(hero.x, hero.z)} m`);
});

test('rolling: a step past the line edge saves', () => {
  const { s, me, hero } = duel(1);
  windup(s, me, 'stump.roll');
  s.place(hero, 6, data.attacks['stump.roll'].warn!.w! / 2 + hero.r + 0.1);
  assert.equal(hits(run(s, 1.2, {}, () => { hero.x = 6; }), 'stump.roll'), 0);
});

test('phases: at 65% calls four Rustles, not at 30%; no new ones while servants live', () => {
  const s = field(), me = s.boss.start('stump', 0, 0), servants = (): number => s.w.actors.filter((a) => a.def === 'rustle' && a.master === me.id && !a.dead).length;
  run(s, 3.1, {}, immortal(s));
  hurt(s, me, 1e7);
  near(me.hp / me.maxHp, 0.65);
  run(s, 0.1);
  assert.equal(servants(), 4);
  s.place(s.hero.actor(), 300, 0);
  run(s, 30, {}, immortal(s));
  assert.equal(servants(), 4);
  hurt(s, me, 1e7);
  near(me.hp / me.maxHp, 0.3);
  run(s, 1, {}, immortal(s));
  assert.equal(s.boss.phase(me), 2);
  assert.equal(servants(), 4);
});

test('order: phase one has no rolling or ring, phase two no ring, phase three starts with it', () => {
  const s = field(), me = s.boss.start('stump', 0, 0), ids = (seen: GameEvent[]): Set<string> => new Set(seen.flatMap((e) => (e.type === 'windup' && e.actor === me.id ? [e.id] : [])));
  const each = (): void => { immortal(s)(); for (const a of s.w.actors) if (a.def === 'rustle') a.dead = true; };
  assert.deepEqual([...ids(run(s, 40, {}, each))].sort(), ['stump.cones', 'stump.fist', 'stump.roots']);
  hurt(s, me, 1e7);
  assert.deepEqual([...ids(run(s, 60, {}, each))].sort(), ['stump.cones', 'stump.fist', 'stump.roll', 'stump.roots']);
  hurt(s, me, 1e7);
  assert.equal([...ids(run(s, 9, {}, each))][0], 'stump.ring');
});

test('ring: three in a row, gaps safe, nearest within a quarter circle, one standing in the way is hit once per ring', () => {
  const { s, me, hero } = duel(2);
  let rings = 0, calm = 0;
  s.ai.attack(me, 'stump.ring');
  const seen = run(s, 5.4, {}, () => {
    immortal(s)();
    const z = s.w.zones.find((o) => o.def === 'warn' && o.shape.kind === 'ring' && !o.dead);
    if (!z || z.data.seen) return;
    z.data.seen = 1; rings++;
    assert.equal(z.shape.gaps.length, 4);
    near(z.shape.gaps[1], data.attacks['stump.ring'].numbers.gap);
    const own = turn(z.face, atan2(hero.z - z.z, hero.x - z.x)), best = Math.min(...[0, 2].map((i) => Math.abs(turn(z.shape.gaps[i], own))));
    assert.ok(best < 1.6, `to the gap ${best}`);
    // Wait out the first ring in a gap, the rest on the path.
    if (rings > 1) { s.place(hero, z.x + cos(z.face) * 6, z.z + sin(z.face) * 6); return; }
    const a = z.face + z.shape.gaps[0];
    s.place(hero, cos(a) * 6, sin(a) * 6);
    assert.ok(!inside(z.shape, z.x, z.z, z.face, hero.x, hero.z, hero.r));
    calm = s.w.time + 2;
  });
  assert.equal(rings, 3);
  assert.ok(calm > 0);
  assert.equal(hits(seen, 'stump.ring'), 2);
});

test('shoot: grown after the third ring, a hit on it hurts the old man double, does not break and withers', () => {
  const { s, me } = duel(2);
  s.ai.attack(me, 'stump.ring');
  run(s, 5.4, {}, immortal(s));
  const green = s.w.actors.find((a) => a.def === 'stump.sprout')!;
  assert.ok(green);
  const was = me.hp;
  hurt(s, green, 40);
  near(was - me.hp, 40 * stump.numbers.sprout);
  assert.ok(green.hp === green.maxHp && !green.dead);
  const at = { x: me.x, z: me.z };
  assert.equal(run(s, 3, {}, immortal(s)).filter((e) => e.type === 'windup' && e.actor === me.id).length, 0, 'while the shoot stands the old man is chained');
  near(hypot(me.x - at.x, me.z - at.z), 0, 0.3);
  run(s, 1.5, {}, immortal(s));
  assert.ok(!s.w.actors.some((a) => a.def === 'stump.sprout' && !a.dead));
});

test('the shoot finishes the old man: fight over, no shoot or servants', () => {
  const { s, me } = duel(2);
  s.ai.attack(me, 'stump.ring');
  run(s, 5.4, {}, immortal(s));
  me.hp = 10;
  hurt(s, s.w.actors.find((a) => a.def === 'stump.sprout')!, 50);
  assert.ok(me.dead && !s.boss.active());
  run(s, 0.1);
  assert.ok(!s.w.actors.some((a) => a.master === me.id && !a.dead));
});

test('broken windup: zones go out, ring count restarts', () => {
  const { s, me } = duel(2);
  for (const id of ['stump.roots', 'stump.cones', 'stump.ring']) {
    s.ai.attack(me, id);
    run(s, 0.5);
    s.ai.interrupt(me);
    run(s, 1.5);
    assert.equal(lost(s), 0, id);
    me.restUntil = 1e9;
  }
  assert.equal(me.data.rings, 0);
});

test('Night: three doubles, scatter at one hit and give no rewards; none in Dusk', () => {
  const twins = (s: Sim): Actor[] => s.w.actors.filter((a) => a.def === 'stump.twin' && !a.dead);
  const s = field('night'), me = s.boss.start('stump', 0, 0);
  run(s, 3.1, {}, immortal(s));
  me.hp = me.hpFloor;
  run(s, 0.1, {}, immortal(s));
  assert.equal(twins(s).length, 3);
  const spots = [me, ...twins(s)];
  spots.forEach((a, i) => spots.forEach((b, k) => assert.ok(i === k || hypot(a.x - b.x, a.z - b.z) > 6)));
  const seen: GameEvent[] = [];
  hurt(s, twins(s)[0], 1);
  seen.push(...run(s, 0.1));
  assert.equal(twins(s).length, 2);
  assert.ok(spots.slice(1).every((a) => a.reward === 0));
  const dusk = field(), it = dusk.boss.start('stump', 0, 0);
  run(dusk, 3.1, {}, immortal(dusk));
  it.hp = it.hpFloor;
  run(dusk, 1, {}, immortal(dusk));
  assert.equal(twins(dusk).length, 0);
});

test('Darkness: trunk catches fire and leaves fire, 4 per second', () => {
  const { s, me, hero } = duel(1, 'dark'), trunk = s.w.props.find((p) => p.def === 'trunk')!;
  s.place(hero, -9, 9);
  s.ai.attack(me, 'stump.roll', { x: trunk.x, z: trunk.z });
  run(s, 2.2, {}, immortal(s));
  assert.equal(s.w.props.find((p) => p.def === 'stump.log')!.state, 'burnt');
  const fire = s.w.zones.find((z) => z.def === 'fire')!;
  s.place(hero, trunk.x, trunk.z);
  hero.hp = hero.maxHp;
  run(s, 2, {}, () => { hero.x = trunk.x; hero.z = trunk.z; });
  assert.ok(Math.abs(lost(s) / foeDamage(s.w.run.power) / (1 - hero.mods.taken) - 8) <= 2.1, `${lost(s) / foeDamage(s.w.run.power)}`);
  assert.ok(fire.until < 1e6);
});

test('quit mid-fight: trunks whole again, no shoot', () => {
  // With the trial arena walls: a save remembers the map.
  const s = quiet();
  s.boss.start('stump', 0, 0);
  run(s, 3.1, {}, immortal(s));
  const trunk = s.w.props.find((p) => p.def === 'trunk')!;
  trunk.dead = true;
  s.level.prop('stump.log', trunk.x, trunk.z);
  const next = loadSim(s.save(), { resume: true }), list = next.w.props.filter((p) => p.def === 'trunk' && !p.dead);
  assert.equal(list.length, stump.numbers.trunks);
  assert.ok(list.every((p) => p.solid));
  assert.ok(!next.w.props.some((p) => p.def === 'stump.log' && !p.dead));
});

test('rolling: hero pinned at a trunk, the old man still hit it and is stunned', () => {
  const { s, me, hero } = duel(), trunk = s.w.props.find((p) => p.def === 'trunk' && !p.dead)!, k = 1 - (trunk.r + hero.r + 0.05) / hypot(trunk.x, trunk.z);
  s.place(hero, trunk.x * k, trunk.z * k);
  s.ai.attack(me, 'stump.roll', { x: trunk.x, z: trunk.z });
  run(s, 2.2, {}, () => { hero.hp = hero.maxHp; });
  assert.ok(trunk.dead, 'trunk intact');
  assert.ok(s.combat.has(me, 'stun'));
});

test("win: a sleeping stump remains in the old man's place, a new fight removes it", () => {
  const { s, me } = duel(2);
  me.hpFloor = 0;
  hurt(s, me, 1e7);
  run(s, 0.1);
  const bed = s.w.props.filter((p) => p.def === 'stump.asleep' && !p.dead);
  assert.equal(bed.length, 1);
  near(bed[0].x, me.x); near(bed[0].z, me.z);
  s.boss.start('stump', 0, 0);
  assert.ok(bed[0].dead);
});

test('the wave look gets the same gaps as the hit', () => {
  const { s, me } = duel(2);
  s.ai.attack(me, 'stump.ring');
  run(s, 1.3, {}, immortal(s));
  const { data: d, shape } = s.w.zones.find((z) => z.def === 'stump.wave')!;
  assert.deepEqual([d.from, d.gap, d.to, d.gap], shape.gaps);
});
