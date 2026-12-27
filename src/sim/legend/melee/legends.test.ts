import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { cues, doll, from, held, hold, N, near, only, run, series, strikes, UNIT } from './probe.test.ts';

const hits = data.melee, H = (id: string) => hits[data.legends[id].family].hits;
const close = (got: number, want: number, what = ''): void => assert.ok(near(got, want, 1e-6), `${what} ${got} instead of ${want}`);
const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0);
const has = (s: Sim, a: Actor, id: 'poison' | 'fire' | 'stun' | 'slow') => a.statuses.find((st) => st.id === id);
/** A foe hit on the hero without consequences for trials. */
const bite = (s: Sim, by: Actor): number => {
  const me = s.hero.actor();
  me.safeUntil = 0;
  return s.combat.hit(me, blow({ tag: 'try.bite', scale: 'raw', base: 10 }), { source: by.id, team: 'foe', x: by.x, z: by.z });
};
/** Roll right. */
const roll = { pressed: ['dodge' as const], moveX: 1 };

test('Furnace: ground burns after the third hit, 8 per second for 4 seconds; a new one nearby replaces the old', () => {
  const s = hold('forge'), a = doll(s, 1.5), n = N('forge');
  assert.deepEqual(from(strikes(s, 2, 60), a, 'legend.forge'), [], 'the first two do not burn');
  run(s, 60);
  const seen = strikes(s, 3, n.time * 60 + 10), burnt = from(seen, a, 'legend.forge');
  assert.equal(burnt.length, n.time / 0.5);
  close(burnt[0], n.damage * 0.5 * UNIT);
  assert.ok(only(seen, 'hit').every((e) => e.tag !== 'legend.forge' || e.secondary));
  strikes(s, 3);
  strikes(s, 3);
  assert.equal(s.w.zones.filter((z) => z.def === 'legend.forge').length, 1);
});

test('Heavy Sigh: holding grows the third hit to 5 m and +40%, releasing at once changes nothing', () => {
  const s = hold('deep-breath'), a = doll(s, 1.5), far = doll(s, -(N('deep-breath').radius + 0.2)), seen = strikes(s, 3);
  close(from(seen, a, 'hammer')[2], 41 * 1.4 * UNIT, 'full windup');
  assert.equal(from(seen, far, 'hammer').length, 1, 'circle reached behind up to 5 m');
  assert.equal(cues(seen, 'deep-breath.full').length, 1);
  assert.equal(s.w.zones.filter((z) => z.def === 'legend.deep-breath' && !z.dead).length, 0, 'circle out');

  const tap = hold('deep-breath'), b = doll(tap, 1.5), behind = doll(tap, -3.5), got = strikes(tap, 2, 25);
  got.push(...run(tap, 1, { pressed: ['melee'] }), ...run(tap, 70));
  close(from(got, b, 'hammer')[2], 41 * UNIT, 'without holding');
  assert.deepEqual(from(got, behind, 'hammer'), []);
});

test('Heavy Sigh: a windup cut by a roll puts out the circle, “Sweep” stacks with it', () => {
  const s = hold('deep-breath');
  strikes(s, 2);
  run(s, 70, { held: held('melee') });
  assert.equal(s.w.zones.length, 1);
  run(s, 2, { ...roll, held: held() });
  assert.equal(s.w.zones.length, 0);
  const wide = hold('deep-breath', { sweep: 3 }), reach = N('deep-breath').radius * Math.sqrt(1 + data.charms.sweep.levels.area[2]);
  const far = doll(wide, -(reach + 0.3)), out = doll(wide, 0, reach + 0.6);
  const seen = strikes(wide, 3);
  assert.equal(from(seen, far, 'hammer').length, 1);
  assert.equal(from(seen, out, 'hammer').length, 0);
});

test('Daybreaker: a 7 m wave, half damage, spares those the hit itself touched and those behind walls', () => {
  const s = hold('dawn'), a = doll(s, 1.5), far = doll(s, 6.5), out = doll(s, 8.6), side = doll(s, 5, 2);
  const seen = strikes(s, 3, 60);
  assert.deepEqual(from(seen, a, 'legend.dawn'), []);
  assert.deepEqual(from(seen, far, 'legend.dawn').map((v) => +v.toFixed(6)), [+(22 * 0.5 * UNIT).toFixed(6)]);
  assert.deepEqual([...from(seen, out, 'legend.dawn'), ...from(seen, side, 'legend.dawn')], []);
  s.level.wall({ def: 'test', x: 4, z: -2, x2: 4, z2: 2 });
  run(s, 60);
  assert.deepEqual(from(strikes(s, 3, 60), far, 'legend.dawn'), []);
});

test('The Debt: rolling through an attack doubles one hit, a miss does not clear the debt, forgotten after 2 s', () => {
  const dodge = (s: Sim, by: Actor): void => { run(s, 4, roll); assert.equal(bite2(s, by), 0); run(s, 20); s.place(s.hero.actor(), 0, 0); };
  const bite2 = (s: Sim, by: Actor): number => s.combat.hit(s.hero.actor(), blow({ tag: 'try.bite', scale: 'raw', base: 10 }), { source: by.id, team: 'foe', x: by.x, z: by.z });
  const s = hold('debt'), a = doll(s, 1.5, 0), away = { aimX: -1, aimZ: 0 };
  dodge(s, a);
  const seen = [...strikes(s, 1, 0, away), ...strikes(s, 2)];
  assert.deepEqual(from(seen, a, 'sword').map((v) => Math.round((v / UNIT) * 100) / 100), [30, 22]);
  assert.equal(cues(seen, 'debt.paid').length, 1);
  run(s, 60);
  dodge(s, a);
  run(s, N('debt').window * 60);
  close(from(strikes(s, 1), a, 'sword')[0], 15 * UNIT, 'time ran out');
});

test('Whisper and Shout: the sixth hit strikes again all wounded in 3 s within 6 m, no others', () => {
  const s = hold('whisper'), a = doll(s, 1), b = doll(s, 0, 1), whole = doll(s, -2), n = N('whisper');
  strikes(s, 1, 0, { aimX: 0, aimZ: 1 });
  const seen = strikes(s, 5, 5), base = H('whisper')[1].damage * n.share * UNIT;
  assert.deepEqual(from(seen, whole, 'legend.whisper'), []);
  for (const o of [a, b]) { assert.equal(from(seen, o, 'legend.whisper').length, 1); close(from(seen, o, 'legend.whisper')[0], base); }
  s.place(b, 0, 7);
  run(s, 10);
  const again = strikes(s, 6);
  assert.equal(from(again, a, 'legend.whisper').length, 1);
  assert.deepEqual(from(again, b, 'legend.whisper'), [], 'beyond 6 m');
});

test('Wasp Sting: rolling through a foe applies 2 poison, as from a hit of 10; charge cap shared', () => {
  const s = hold('wasp'), a = doll(s, 1.5);
  run(s, 25, roll);
  const st = has(s, a, 'poison')!;
  assert.equal(st.stacks, 2);
  close(st.power, 10 * UNIT * 0.08);
  for (let i = 0; i < 3; i++) { run(s, 160); s.place(s.hero.actor(), 0, 0); run(s, 25, roll); }
  assert.equal(has(s, a, 'poison')!.stacks, data.statuses.poison.max);
});

test('Beacon Needle: the spear flies 9 m, wounds each once and returns', () => {
  const s = hold('needle'), a = doll(s, 2), far = doll(s, 8.5), out = doll(s, 10);
  const seen = strikes(s, 3), first = s.w.shots[0];
  assert.equal(first.def, 'legend.needle');
  s.place(s.hero.actor(), 0, 3);
  const cross = doll(s, 5, 1.6);
  seen.push(...run(s, 90, { aimZ: 3 }));
  assert.equal(from(seen, a, 'legend.needle').length, 0, 'touched by the hit itself');
  assert.equal(from(seen, far, 'legend.needle').length, 1);
  assert.equal(from(seen, cross, 'legend.needle').length, 1, 'on the way back');
  assert.equal(from(seen, out, 'legend.needle').length, 0);
  close(from(seen, far, 'legend.needle')[0], 26 * UNIT);
  assert.equal(only(seen, 'shotEnd').at(-1)!.why, 'caught');
  assert.equal(s.w.shots.length, 0);
});

test('Beacon Needle: walls and mirrors do not take the spear', () => {
  const s = hold('needle');
  s.level.wall({ def: 'test', x: 5, z: -2, x2: 5, z2: 2 });
  assert.equal(only(strikes(s, 3, 90), 'shotEnd').at(-1)!.why, 'caught');
  const m = hold('needle'), a = doll(m, 6);
  strikes(m, 3);
  run(m, 8);
  m.ranged.reflect(m.w.shots[0], a);
  run(m, 90);
  assert.equal(m.w.shots.length, 0, 'the reflected one flew off and ended');
});

test('Hitching Post: the third hit holds the first foe 1.5 s, neighbors get 30% of its damage', () => {
  const s = hold('hitch'), a = doll(s, 2), b = doll(s, 3.2), side = doll(s, 2, 2), out = doll(s, 2, 4);
  const seen = strikes(s, 3), st = has(s, a, 'stun')!;
  close(st.until - s.w.time, N('hitch').pin);
  assert.equal(has(s, b, 'stun'), undefined);
  for (const o of [b, side]) assert.deepEqual(from(seen, o, 'legend.hitch').map((v) => +v.toFixed(6)), [+(26 * UNIT * 0.3).toFixed(6)]);
  assert.deepEqual(from(seen, out, 'legend.hitch'), []);
  assert.deepEqual(from(seen, a, 'legend.hitch'), []);
});

test('Harvest: the third hit pulls foes from 5 m, a guard cannot be moved', () => {
  const s = hold('harvest'), a = doll(s, 5), b = doll(s, 0, -4), guard = doll(s, -4, 0, { rank: 'guard' }), out = doll(s, 6, 6);
  strikes(s, 2);
  assert.ok(a.x > 4.9);
  strikes(s, 1, 30);
  for (const o of [a, b]) assert.ok(Math.hypot(o.x, o.z) < N('harvest').stop + o.r + 0.3, `${o.x} ${o.z}`);
  assert.ok(guard.x < -3.9 && out.x > 5.9);
});

test('Moon Sickle: each kill speeds the next strike by 8%, at most 40%, once', () => {
  const speed = (kills: number): number[] => {
    const s = hold('moon-sickle');
    for (let i = 0; i < kills; i++) doll(s, 1.5, (i - kills / 2) * 0.2, { hp: 1 });
    return only(strikes(s, 3), 'swing').map((e) => e.total);
  };
  const [, bare, third] = speed(0);
  close(bare / speed(2)[1], 1.16);
  close(bare / speed(8)[1], 1.4);
  close(speed(8)[2], third);
});

test('Woodcutter: hits on one target in a row +6%, up to 18%; a neighbor does not break the count, another target restarts', () => {
  const s = hold('woodcutter'), a = doll(s, 1.4), blows = (list: number[]): number[] => list.map((v, i) => Math.round((v / UNIT / [20, 20, 36][i % 3]) * 100) / 100);
  assert.deepEqual(blows(from(strikes(s, 6), a, 'axe')), [1, 1.06, 1.12, 1.18, 1.18, 1.18]);
  const b = doll(s, 1, 0.3);
  assert.deepEqual(blows(from(strikes(s, 3), a, 'axe')), [1.18, 1.18, 1.18]);
  a.dead = true;
  assert.deepEqual(blows(from(strikes(s, 3), b, 'axe')), [1, 1.06, 1.12]);
});

test('Two Smokes: the third hit repeats after 0.4 s in the same place, 30%', () => {
  const s = hold('two-smokes'), a = doll(s, 1.5), seen = strikes(s, 3), hit = s.w.time;
  assert.deepEqual(from(seen, a, 'legend.two-smokes'), []);
  s.place(s.hero.actor(), 0, 9);
  let at = 0, amount = 0;
  for (let i = 0; i < 40; i++) for (const v of from(run(s, 1), a, 'legend.two-smokes')) { at = s.w.time - hit; amount += v; }
  assert.ok(Math.abs(at - N('two-smokes').delay) < 0.02, `${at}`);
  close(amount, 36 * 0.3 * UNIT);
});

test('Easter Smoke: foes in the smoke hit 15% weaker, those who left at full power, no smoke after 3 s', () => {
  const s = hold('easter-smoke'), a = doll(s, 1.5), out = doll(s, 6);
  close(bite(s, a), 10);
  strikes(s, 1);
  close(bite(s, a), 8.5);
  close(bite(s, out), 10);
  strikes(s, 5);
  assert.equal(s.w.zones.filter((z) => z.def === 'legend.easter-smoke').length, 1, 'one smoke');
  run(s, N('easter-smoke').time * 60 + 2);
  close(bite(s, a), 10);
});

test('Constellation: after a combo six circles over 3 s at 35% of average hit, follows the hero, a new combo restarts', () => {
  const s = hold('constellation'), a = doll(s, 1.5), n = N('constellation');
  strikes(s, 3, 26);
  s.place(s.hero.actor(), 20, 0);
  const b = doll(s, 22), seen = run(s, 220, { aimX: 21 });
  const got = [...from(seen, b, 'legend.constellation')];
  assert.equal(got.length, n.time / n.every);
  close(got[0], (54 / 3) * n.share * UNIT);
  assert.deepEqual(from(seen, a, 'legend.constellation'), []);
  strikes(s, 9);
  assert.equal(s.w.zones.filter((z) => z.def === 'legend.constellation').length, 1);
});

test('Ember Fists: a full combo lights the hands for 5 s, no burning before and after', () => {
  const s = hold('ember-fists'), a = doll(s, 1);
  strikes(s, 6);
  assert.equal(has(s, a, 'fire'), undefined);
  strikes(s, 1);
  close(has(s, a, 'fire')!.power, (7 * UNIT * 0.3) / 3);
  run(s, N('ember-fists').time * 60);
  a.statuses.length = 0;
  strikes(s, 1);
  assert.equal(has(s, a, 'fire'), undefined);
});
test('Ember Fists: only the fist burns, fire does not renew itself', () => {
  const s = hold('ember-fists'), a = doll(s, 1), me = s.hero.actor(), far = doll(s, 6);
  strikes(s, 7);
  const until = has(s, a, 'fire')!.until;
  run(s, 40);
  assert.equal(has(s, a, 'fire')!.until, until);
  s.combat.hit(far, blow({ tag: 'bow', kind: 'ranged', scale: 'raw', base: 5 }), { source: me.id, team: me.team, x: me.x, z: me.z });
  assert.equal(has(s, far, 'fire'), undefined);
});

test('Thunderclap: the last hit stuns all within 3 m, once per 7 s, not spent in vain', () => {
  const s = hold('thunderclap');
  strikes(s, 6, 20);
  const a = doll(s, 1), back = doll(s, -2.5), out = doll(s, -4);
  strikes(s, 6);
  assert.ok(has(s, a, 'stun') && has(s, back, 'stun'));
  assert.equal(has(s, out, 'stun'), undefined);
  a.statuses.length = 0;
  strikes(s, 6);
  assert.equal(has(s, a, 'stun'), undefined, 'cooldown');
  // Swapped the item and back: same cooldown.
  assert.equal(Object.keys(s.w.cooldowns).filter((k) => k.endsWith(':clap')).length, 1);
});

test('each of the 16 items has a perk', () => {
  const s = hold('forge');
  for (const l of Object.values(data.legends).filter((it) => it.slot === 'melee')) { assert.ok(s.reg.perks[`legend.${l.id}`], l.id); assert.ok(series(l.id)); }
});
