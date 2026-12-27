import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../../core/api.ts';
import type { GameEvent } from '../../../core/events.ts';
import { blow, shape } from '../../../core/make.ts';
import { atan2, cos, hypot, sin } from '../../../core/math.ts';
import type { Actor, Difficulty } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { foeDamage } from '../../../data/formulas.ts';
import { field, hurt, immortal, run } from '../../elite/probe.test.ts';

const N = data.bosses.owl.numbers;
/** Fight on, Owl idle in the middle, hero x meters away, won't start anything. Braziers moved out of the way. */
function duel(phase = 0, d: Difficulty = 'dusk', x = 6): { s: Sim; me: Actor; hero: Actor } {
  const s = field(d), me = s.boss.start('owl', 0, 0), hero = s.hero.actor();
  me.perks = me.perks.filter((p) => !p.id.startsWith('elite.'));
  const still = (): void => { immortal(s)(); s.place(hero, x, 0); if (!me.drive && !me.action) me.restUntil = s.w.time + 1; };
  run(s, 3.05, {}, still);
  for (let i = 0; i < phase; i++) { hurt(s, me, 1e7); run(s, 3.3, {}, still); }
  s.ai.interrupt(me);
  for (const o of [...s.w.shots, ...s.w.zones]) o.dead = true;
  for (const p of braziers(s)) { p.x *= 1.7; p.z *= 1.7; }
  me.data.snuffAt = me.data.frostAt = me.restUntil = 1e9;
  s.place(me, 0, 0); s.place(hero, x, 0);
  run(s, 1 / 60);
  hero.statuses.length = 0; hero.hp = hero.maxHp; hero.safeUntil = 0;
  return { s, me, hero };
}
const braziers = (s: Sim) => s.w.props.filter((p) => p.def === 'owl.brazier' && !p.dead);
const mirrors = (s: Sim) => s.w.props.filter((p) => p.def === 'owl.mirror' && !p.dead);
const zones = (s: Sim, def: string) => s.w.zones.filter((z) => z.def === def && !z.dead);
const lost = (s: Sim): number => s.hero.actor().maxHp - s.hero.actor().hp;
const hits = (seen: GameEvent[], tag: string): number => seen.filter((e) => e.type === 'hit' && e.tag === tag && e.amount > 0).length;
const cues = (seen: GameEvent[], id: string): number => seen.filter((e) => e.type === 'cue' && e.id === id).length;
const damage = (s: Sim, base: number): number => base * foeDamage(s.w.run.power);
const near = (a: number, b: number, e = 0.01): void => assert.ok(Math.abs(a - b) <= e, `${a} instead of ${b}`);
const cold = (s: Sim): boolean => s.combat.has(s.hero.actor(), 'cold');
const flash = (s: Sim, x: number, z: number): void => void s.combat.strike(shape({ r: 1 }), x, z, 0, blow({ tag: 'test', kind: 'flash', base: 1 }), { source: s.w.hero.id, team: 'hero', x, z });
const windup = (s: Sim, me: Actor, id: string): GameEvent[] => { assert.ok(s.ai.attack(me, id)); const seen = run(s, data.attacks[id].windup - 0.05); assert.equal(lost(s), 0, `${id} hurts before the windup ends`); return seen; };

test('dive: 2.5 m strip shown the whole windup, one heavy hit, flies through; a side step saves', () => {
  const { s, me } = duel();
  windup(s, me, 'owl.dive');
  const line = zones(s, 'warn')[0];
  assert.equal(line.shape.w, 2.5);
  assert.equal(hits(run(s, 1.2), 'owl.dive'), 1);
  near(lost(s), damage(s, 28));
  assert.ok(me.x > 9, 'did not fly past the hero');
  const side = duel();
  windup(side.s, side.me, 'owl.dive');
  side.s.place(side.hero, 6, 1.25 + side.hero.r + 0.1);
  assert.equal(hits(run(side.s, 1.2), 'owl.dive'), 0);
});

test('dive ends at a wall: strip shorter and exactly to it', () => {
  const { s, me } = duel(0, 'dusk', 4);
  s.level.wall({ def: 'test', x: 8, z: -5, x2: 8, z2: 5 });
  windup(s, me, 'owl.dive');
  assert.ok(zones(s, 'warn')[0].shape.len! < 8.1);
  assert.equal(cues(run(s, 1), 'owl.bump'), 1);
  assert.ok(me.x < 8);
});

test('wing: 150° at 5 m, light hit and shove; safe behind and beyond 5 m', () => {
  const { s, me, hero } = duel(0, 'dusk', 4);
  windup(s, me, 'owl.wing');
  assert.equal(hits(run(s, 0.4), 'owl.wing'), 1);
  near(lost(s), damage(s, 14));
  assert.ok(hero.x > 5.5, 'did not shove');
  for (const [x, z] of [[-3.5, 0], [5.6 + hero.r, 0], [cos(1.6) * 4, sin(1.6) * 4]]) {
    const it = duel(0, 'dusk', 4);
    windup(it.s, it.me, 'owl.wing');
    it.s.place(it.hero, x, z);
    assert.equal(hits(run(it.s, 0.4), 'owl.wing'), 0, `${x},${z}`);
  }
});

test('feathers in phase one: seven rays, a feather flies along its ray, safe between, nothing sticks', () => {
  const { s, me } = duel(0, 'dusk', 7);
  windup(s, me, 'owl.feathers');
  assert.equal(zones(s, 'warn').length, 7);
  const seen = run(s, 1.6);
  assert.equal(hits(seen, 'owl.feathers'), 1);
  near(lost(s), damage(s, 14));
  assert.equal(zones(s, 'owl.quill').length, 0);
  const gap = duel(0, 'dusk', 7);
  windup(gap.s, gap.me, 'owl.feathers');
  gap.s.place(gap.hero, cos(Math.PI / 24) * 7, sin(Math.PI / 24) * 7);
  assert.equal(hits(run(gap.s, 1.6), 'owl.feathers'), 0);
});

test('feathers in the blizzard: stick in, after 2 s a cold blast of 1.5 m; circle shown ahead; melt by fire', () => {
  const { s, me, hero } = duel(1, 'dusk', 7);
  windup(s, me, 'owl.feathers');
  s.place(hero, 0, 14);
  run(s, 1);
  const all = zones(s, 'owl.quill'), z = all[3];
  assert.ok(all.length >= 6, `${all.length}`);
  near(z.shape.r!, 1.5);
  s.place(hero, z.x, z.z);
  hero.hp = hero.maxHp;
  assert.equal(hits(run(s, z.hitAt! - s.w.time - 0.05), 'owl.feathers'), 0);
  const seen = run(s, 0.7);
  assert.ok(hits(seen, 'owl.feathers') >= 1);
  assert.ok(cues(seen, 'owl.burst') >= 6);
  const warm = duel(1, 'dusk', 7), p = braziers(warm.s)[0];
  p.x = 6; p.z = 0;
  flash(warm.s, 6, 0);
  windup(warm.s, warm.me, 'owl.feathers');
  warm.s.place(warm.hero, 0, 14);
  const melted = cues(run(warm.s, 1.2), 'owl.melt');
  assert.ok(melted >= 3, `${melted}`);
  for (const q of zones(warm.s, 'owl.quill')) assert.ok(hypot(q.x - 6, q.z) > N.light);
});

test('cross: three dives from different sides, after the third stuck in ice 4 s, hits on it are 1.5x stronger', () => {
  const { s, me, hero } = duel(2);
  const plain = hurt(s, me, 10);
  const ways: number[] = [], dodge = (): void => { immortal(s)(); if (me.action?.id === 'owl.cross' && me.action.data.n === ways.length) ways.push(me.action.face); };
  assert.ok(s.ai.attack(me, 'owl.cross'));
  let stuck = 0;
  const seen = run(s, 5.2, {}, () => { dodge(); s.place(hero, 0, 0); if (!stuck && s.combat.has(me, 'stun')) stuck = s.w.time; });
  assert.equal(ways.length, 3);
  for (let i = 0; i < 3; i++) for (let k = 0; k < i; k++) assert.ok(cos(ways[i] - ways[k]) < 0.5, 'two sides almost the same');
  assert.equal(cues(seen, 'owl.stuck'), 1);
  near(me.statuses.find((o) => o.id === 'stun')!.until - stuck, N.stun, 0.05);
  near(hurt(s, me, 10) / plain, 1.5);
  me.restUntil = 1e9;
  run(s, stuck + N.stun + 0.1 - s.w.time, {}, () => { immortal(s)(); me.restUntil = 1e9; });
  assert.ok(!s.combat.has(me, 'stun'));
  near(hurt(s, me, 10) / plain, 1);
});

test('braziers: burn in phase one, blizzard puts them out; relight with flash, fire or holding E a second, not a sword hit', () => {
  const { s, hero } = duel(0);
  assert.deepEqual(braziers(s).map((p) => p.state), ['lit', 'lit', 'lit']);
  const it = duel(1), [a, b, c] = braziers(it.s);
  assert.ok(braziers(it.s).every((p) => p.state === 'idle' && !p.light));
  const at = { source: it.hero.id, team: 'hero' as const, x: 0, z: 0 };
  it.s.combat.strike(shape({ r: 1 }), a.x, a.z, 0, blow({ tag: 'test', base: 5 }), at);
  assert.equal(a.state, 'idle');
  flash(it.s, a.x, a.z);
  it.s.combat.strike(shape({ r: 1 }), b.x, b.z, 0, blow({ tag: 'test', base: 5, element: 'fire' }), at);
  assert.equal(a.state, 'lit'); assert.equal(b.state, 'lit');
  it.s.place(it.hero, c.x - 1.2, c.z);
  run(it.s, 0.8, { held: { use: true } as never }, immortal(it.s));
  assert.equal(c.state, 'idle', 'lit in under a second');
  run(it.s, 0.4, { held: { use: true } as never }, immortal(it.s));
  assert.equal(c.state, 'lit');
  assert.ok(hero.hp > 0);
});

test('blizzard: visibility 10 m, cold builds away from fire, thaws at a brazier; phase three has clear sky and lit fires', () => {
  const { s, me, hero } = duel(1), p = braziers(s)[0];
  assert.equal(s.w.env.sight, 10);
  me.data.frostAt = 0;
  run(s, 2, {}, immortal(s));
  assert.ok(cold(s));
  flash(s, p.x, p.z);
  s.place(hero, p.x + 3, p.z);
  run(s, 2, {}, immortal(s));
  assert.ok(!cold(s));
  run(s, 4, {}, immortal(s));
  assert.ok(!cold(s), 'freezing by the fire');
  const last = duel(2);
  assert.ok(last.s.w.env.sight > 1000);
  assert.ok(braziers(last.s).every((q) => q.state === 'lit'));
  assert.ok(duel(0).s.w.env.sight > 1000);
});

test('Darkness: a brazier lit in the blizzard burns exactly 10 s, does not go out in Dusk', () => {
  for (const [d, state] of [['dark', 'idle'], ['dusk', 'lit']] as const) {
    const { s } = duel(1, d), p = braziers(s)[0];
    flash(s, p.x, p.z);
    run(s, N.brazierDark - 0.2, {}, immortal(s));
    assert.equal(p.state, 'lit');
    run(s, 0.4, {}, immortal(s));
    assert.equal(p.state, state);
    run(s, 15, {}, immortal(s));
    assert.equal(zones(s, 'owl.warmth').length, state === 'lit' ? 1 : 0);
  }
});

test('takeoff: puts out braziers only after they warmed; out of sword reach in the air, can be broken and she lands', () => {
  const { s, me, hero } = duel(1), p = braziers(s)[0];
  flash(s, p.x, p.z);
  s.ai.attack(me, 'owl.snuff');
  run(s, 1, {}, immortal(s));
  assert.equal(me.layer, 'air');
  assert.ok(me.z < hero.z - 4, 'hovered not north of the hero');
  assert.equal(p.state, 'lit');
  assert.equal(hurt(s, me, 10), 0);
  run(s, 2, {}, immortal(s));
  assert.equal(p.state, 'idle'); assert.equal(zones(s, 'owl.warmth').length, 0);
  assert.equal(me.layer, 'ground');
  s.ai.attack(me, 'owl.snuff');
  run(s, 1);
  s.ai.interrupt(me);
  assert.equal(me.layer, 'ground');
  const it = duel(1), q = braziers(it.s)[0];
  it.me.restUntil = it.me.data.snuffAt = 0;
  flash(it.s, q.x, q.z);
  let when = 0;
  const from = it.s.w.time;
  run(it.s, 25, {}, () => { immortal(it.s)(); it.me.data.frostAt = 1e9; if (!when && q.state === 'idle') when = it.s.w.time - from; });
  assert.ok(when > 8 && when < 20, `went out after ${when}`);
});

test('Night: a mirror reflection repeats the dive, same strip but harmless; a broken mirror is silent', () => {
  const { s, me, hero } = duel(0, 'night', 5);
  assert.equal(mirrors(s).length, 3);
  assert.equal(mirrors(duel(0).s).length, 0);
  assert.ok(s.ai.attack(me, 'owl.dive'));
  const [real, fake] = [s.zone(me.action!.zone)!, zones(s, 'warn').find((z) => z.id !== me.action!.zone)!];
  assert.equal(fake.shape.w, real.shape.w);
  near(fake.hitAt!, real.hitAt!, 0.02);
  assert.equal(zones(s, 'owl.phantom').length, 1);
  // Stand on a decoy strip far from the real one.
  const spots = [2, 4, 6, 8, 10, 12, 14].filter((d) => d < fake.shape.len!).map((d) => ({ x: fake.x + cos(fake.face) * d, z: fake.z + sin(fake.face) * d }));
  const at = spots.find((p) => Math.abs(p.z) > 2.5 || p.x < -2.5)!;
  run(s, 1.7, {}, () => s.place(hero, at.x, at.z));
  assert.equal(lost(s), 0);
  for (const p of mirrors(s)) s.combat.strike(shape({ r: 1 }), p.x, p.z, 0, blow({ tag: 'test', base: 5 }), { source: hero.id, team: 'hero', x: 0, z: 0 });
  assert.ok(mirrors(s).every((p) => p.state === 'open'));
  me.restUntil = 1e9;
  s.ai.interrupt(me);
  s.ai.attack(me, 'owl.dive');
  assert.equal(zones(s, 'owl.phantom').length, 0);
});

test('broken windup: zones go out, hurts nobody, the cross then restarts', () => {
  const { s, me } = duel(2);
  for (const id of ['owl.dive', 'owl.feathers', 'owl.wing', 'owl.cross']) {
    assert.ok(s.ai.attack(me, id), id);
    run(s, 0.3);
    s.ai.interrupt(me);
    me.restUntil = 1e9;
    run(s, 1.5);
    assert.equal(lost(s), 0, id);
    assert.equal(zones(s, 'warn').length, 0, id);
    s.place(me, 0, 0);
  }
  assert.equal(me.data.cross, 0);
});

test('order: phase one has no cross or takeoff; phase three starts with the cross; hero far, does not flap a wing for nothing', () => {
  const s = field(), me = s.boss.start('owl', 0, 0), ids = (seen: GameEvent[]): string[] => seen.flatMap((e) => (e.type === 'windup' && e.actor === me.id ? [e.id] : []));
  const by = (d: number) => (): void => { immortal(s)(); if (me.action) return; const h = s.hero.actor(), a = atan2(h.z - me.z, h.x - me.x), k = hypot(me.x, me.z) > 6 ? atan2(-me.z, -me.x) : a; s.place(h, me.x + cos(k) * d, me.z + sin(k) * d); };
  assert.deepEqual([...new Set(ids(run(s, 40, {}, by(3.5))))].sort(), ['owl.dive', 'owl.feathers', 'owl.wing']);
  assert.ok(!ids(run(s, 20, {}, by(9))).includes('owl.wing'));
  hurt(s, me, 1e7); run(s, 3.3, {}, by(4)); hurt(s, me, 1e7); run(s, 0.05, {}, by(4));
  assert.equal(s.boss.phase(me), 2);
  assert.deepEqual(ids(run(s, 9, {}, by(4))).slice(0, 3), ['owl.cross', 'owl.cross', 'owl.cross']);
});

test('approaches a distant hero faster than walking, but no faster than 5.85 m/s', () => {
  const { s, me, hero } = duel(0, 'dusk', 14);
  let top = 0;
  run(s, 1.5, {}, () => { me.restUntil = s.w.time + 1; s.place(hero, 14, 0); top = Math.max(top, hypot(me.vx, me.vz)); });
  assert.ok(top > 5 && top <= 5.85, `${top}`);
});

test('win: blizzard stopped, braziers burn, no mirrors, a kind owl sleeps on the ice; a new fight removes it', () => {
  const { s, me } = duel(1, 'night');
  me.hpFloor = 0;
  s.combat.kill(me, s.w.hero.id, 'test');
  run(s, 0.1);
  const bed = s.w.props.filter((p) => p.def === 'owl.asleep' && !p.dead);
  assert.equal(bed.length, 1); assert.equal(mirrors(s).length, 0);
  assert.ok(s.w.env.sight > 1000);
  assert.ok(braziers(s).every((p) => p.state === 'lit'));
  s.boss.start('owl', 0, 0);
  assert.ok(bed[0].dead);
});

test('the Owl approaches no faster than 5.85 m/s, even “Swift”', () => {
  for (const fast of [false, true]) {
    const { s, me, hero } = duel(0, 'night', 9);
    if (fast) s.addPerk(me, 'elite.fast');
    let most = 0;
    for (let k = 0; k < 90; k++) { me.restUntil = s.w.time + 1; s.place(hero, -9, 0); run(s, 1 / 60); most = Math.max(most, hypot(me.vx, me.vz)); }
    assert.ok(most > 5 && most < 5.86, `${fast}: ${most}`);
  }
});
