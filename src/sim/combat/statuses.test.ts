import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import { emptyMods, status } from '../../core/make.ts';
import { STATS } from '../../core/types.ts';
import type { Actor, StatusId, StatusSpec } from '../../core/types.ts';
import { arena, dummy, mine, near, plain, run } from './probe.test.ts';

const put = (s: Sim, a: Actor, o: Partial<StatusSpec> & { id: StatusId }, damage = 100): void => s.combat.status(a, status(o), s.w.hero.id, damage);
/** How many seconds the status lasts, to hundredths. */
function lasts(s: Sim, a: Actor, id: StatusId): number {
  const from = s.w.time;
  while (s.combat.has(a, id)) { run(s, 1 / 60); assert.ok(s.w.time - from < 30); }
  return Math.floor((s.w.time - from) * 100 + 0.5) / 100;
}
const loss = (s: Sim, a: Actor, seconds: number): number => { const hp = a.hp; run(s, seconds); return hp - a.hp; };

test('fire: 30% damage over 3 s, does not stack, the strongest stays', () => {
  const s = arena(), a = dummy(s);
  put(s, a, { id: 'fire' });
  assert.ok(near(loss(s, a, 4), 30));
  put(s, a, { id: 'fire' });
  put(s, a, { id: 'fire', power: 0.9 });
  run(s, 1);
  put(s, a, { id: 'fire' });
  assert.equal(a.statuses.length, 1);
  assert.ok(near(1000 - 30 - a.hp + loss(s, a, 4), 90, 1e-6), 'a weak one did not extend a strong one');
});

test('cold: −10% per charge, 4 s, five charges: 1.5 s freeze, then 6 s immunity', () => {
  const s = arena(), a = dummy(s);
  put(s, a, { id: 'cold', stacks: 3 });
  run(s, 1 / 60);
  assert.ok(near(a.mods.move, -0.3));
  assert.ok(Math.abs(lasts(s, a, 'cold') - 3.98) < 0.03);
  put(s, a, { id: 'cold', stacks: 4 });
  put(s, a, { id: 'cold' });
  assert.ok(s.combat.has(a, 'frozen') && !s.combat.has(a, 'cold'));
  run(s, 1 / 60);
  assert.equal(a.tempo, 0);
  assert.ok(Math.abs(lasts(s, a, 'frozen') - 1.48) < 0.03);
  run(s, 5.9);
  put(s, a, { id: 'cold', stacks: 5 });
  assert.ok(!s.combat.has(a, 'cold') && !s.combat.has(a, 'frozen'));
  run(s, 0.2);
  put(s, a, { id: 'cold', stacks: 5 });
  assert.ok(s.combat.has(a, 'frozen'));
});

test('poison: 8% damage per second per charge, 5 s, up to four; charge power averaged', () => {
  const s = arena(), a = dummy(s);
  put(s, a, { id: 'poison' });
  assert.ok(near(loss(s, a, 6), 40));
  for (let i = 0; i < 7; i++) put(s, a, { id: 'poison' });
  assert.equal(a.statuses[0].stacks, 4);
  assert.ok(near(loss(s, a, 6), 160));
  put(s, a, { id: 'poison' }, 400);
  for (let i = 0; i < 3; i++) put(s, a, { id: 'poison' }, 0);
  assert.ok(near(loss(s, a, 6), 160), 'weak charges do not multiply a heavy one');
});

test('stun: 1 s, each next within 6 s half as long, half on elites, scripted in full', () => {
  const s = arena(), a = dummy(s);
  const stun = (o: Partial<StatusSpec> = {}): number => { put(s, a, { id: 'stun', ...o }); return lasts(s, a, 'stun'); };
  const about = (got: number, want: number): void => assert.ok(Math.abs(got - want) < 0.03, `${got} instead of ${want}`);
  about(stun(), 1);
  about(stun(), 0.5);
  about(stun({ scripted: true, time: 2.5 }), 2.5);
  about(stun(), 0.25);
  run(s, 6);
  about(stun(), 1);
  run(s, 6);
  a.rank = 'elite';
  about(stun(), 0.5);
  about(stun({ scripted: true }), 1);
  put(s, a, { id: 'stun', scripted: true });
  run(s, 1 / 60);
  assert.equal(a.tempo, 0);
});

test('stun breaks a windup', () => {
  const s = arena(), a = dummy(s);
  a.action = { id: 'rustle.bite', step: 0, phase: 'windup', t: 0, windup: 9, total: 9, speed: 1, held: 0, area: 1, power: 1, swing: 1, face: 0, x: 0, z: 0, zone: 0, data: {} };
  put(s, a, { id: 'stun' });
  assert.equal(a.action, null);
});

test('slow: −30%, the strongest stays and does not stack with cold', () => {
  const s = arena(), a = dummy(s);
  put(s, a, { id: 'slow' });
  put(s, a, { id: 'slow', power: 0.1, time: 9 });
  put(s, a, { id: 'cold', stacks: 2 });
  run(s, 1 / 60);
  assert.ok(near(a.mods.move, -0.3));
  put(s, a, { id: 'slow', power: 0.5 });
  run(s, 1 / 60);
  assert.ok(near(a.mods.move, -0.5));
});

test('light: +10% damage for 4 s, does not stack', () => {
  const s = arena(), a = dummy(s);
  put(s, a, { id: 'light' });
  put(s, a, { id: 'light' });
  assert.ok(near(s.combat.hit(a, plain(), mine(s)), 110));
  assert.ok(Math.abs(lasts(s, a, 'light') - 4) < 0.03);
  assert.equal(s.combat.hit(a, plain(), mine(s)), 100);
});

test('smolder of each hit runs apart and stacks, does not interfere with fire', () => {
  const s = arena(), a = dummy(s);
  for (let i = 0; i < 3; i++) put(s, a, { id: 'smolder', power: 0.4 });
  put(s, a, { id: 'fire' });
  assert.equal(a.statuses.length, 4);
  assert.ok(near(loss(s, a, 4), 150));
  put(s, a, { id: 'smolder' });
  run(s, 1);
  put(s, a, { id: 'smolder' });
  put(s, a, { id: 'light', time: 9 });
  const ends = run(s, 4).filter((e) => e.type === 'status' && !e.on);
  assert.deepEqual(ends.map((e) => e.type === 'status' && e.status), ['smolder'], 'one end, when the last burned out');
});

test('guard and boss: freeze and stun become a 20% slow, scripted acts in full', () => {
  for (const rank of ['guard', 'boss'] as const) {
    const s = arena(), a = dummy(s, 3, 0, { rank });
    put(s, a, { id: 'stun', time: 2 });
    assert.ok(!s.combat.has(a, 'stun'));
    run(s, 1 / 60);
    assert.ok(near(a.mods.move, -0.2) && a.tempo === 1);
    assert.ok(Math.abs(lasts(s, a, 'slow') - 1.98) < 0.03);
    put(s, a, { id: 'cold', stacks: 5 });
    assert.ok(!s.combat.has(a, 'frozen') && s.combat.has(a, 'chill-immune'));
    assert.ok(Math.abs(lasts(s, a, 'slow') - 1.5) < 0.03);
    for (let i = 0; i < 2; i++) { put(s, a, { id: 'stun', time: 4, scripted: true }); assert.ok(Math.abs(lasts(s, a, 'stun') - 4) < 0.03); }
  }
});

test('hero: freeze 0.8 s, no stun or Light, Calm shortens and damage too, removal leaves resistance', () => {
  const s = arena({ extra: [{ perks: { calm: { mods: (_s, _me, _p, m) => { m.statusTime += 0.45; } } } }] }), me = s.hero.actor();
  put(s, me, { id: 'stun', scripted: true });
  put(s, me, { id: 'light' });
  assert.equal(me.statuses.length, 0);
  put(s, me, { id: 'cold', stacks: 5 });
  assert.ok(Math.abs(lasts(s, me, 'frozen') - 0.8) < 0.03);
  assert.ok(s.combat.has(me, 'chill-immune'));
  for (const id of ['fire', 'poison', 'slow'] as const) { put(s, me, { id }); assert.ok(s.combat.has(me, id)); }
  s.combat.cleanse(me);
  assert.deepEqual(me.statuses.map((st) => st.id), ['chill-immune']);
  s.addPerk(me, 'calm');
  run(s, 1 / 60);
  put(s, me, { id: 'fire' });
  assert.ok(near(loss(s, me, 3), 30 * 0.55, 1e-6));
});

test('chance and statusOn hook: zero cancels, the shared description is not spoiled', () => {
  const s = arena({ extra: [{ perks: { deny: { statusOn: (_s, _me, _p, spec) => { spec.chance = 0; } } } }] }), a = dummy(s), b = dummy(s, 4, 0), spec = status({ id: 'light' });
  s.addPerk(a, 'deny');
  s.combat.status(a, spec, 0, 0);
  s.combat.status(b, spec, 0, 0);
  assert.ok(!s.combat.has(a, 'light') && s.combat.has(b, 'light') && spec.chance === 1);
  let n = 0;
  for (let i = 0; i < 4000; i++) { b.statuses.length = 0; put(s, b, { id: 'light', chance: 0.25 }); n += b.statuses.length; }
  assert.ok(Math.abs(n / 4000 - 0.25) < 0.03);
});

test('a kill by status counts for whoever applied it', () => {
  const s = arena(), a = dummy(s, 3, 0, { hp: 5 });
  put(s, a, { id: 'fire' });
  const kill = run(s, 2).find((e) => e.type === 'kill');
  assert.ok(kill?.type === 'kill' && kill.source === s.w.hero.id && kill.kind === 'status');
});

test('bonuses are rebuilt every tick, all of them', () => {
  const s = arena(), a = dummy(s);
  for (const k of STATS) a.mods[k] = 7;
  run(s, 1 / 60);
  assert.deepEqual(a.mods, emptyMods());
});

test('fire and poison total exact at any duration and tick offset, extension gives no free damage', () => {
  const s = arena();
  for (const time of [0.1, 0.47, 1.3, 3]) for (let i = 0; i < 6; i++) {
    const a = dummy(s, 3, i);
    put(s, a, { id: 'poison', time });
    assert.ok(near(loss(s, a, time + 0.1), 8 * time, 1e-6), `${time} s, id ${a.id}`);
    put(s, a, { id: 'poison', time: 1 });
    run(s, 0.5);
    put(s, a, { id: 'poison', time: 1, power: 0 });
    a.statuses[0].stacks = 1;
    assert.ok(near(1000 - a.hp + loss(s, a, 2), 8 * (time + 1.5), 1e-6));
  }
});

test('freeze breaks a windup on the same tick, only scripted for a guard', () => {
  const act = (a: Actor): void => { a.action = { id: 'rustle.bite', step: 0, phase: 'windup', t: 0, windup: 9, total: 9, speed: 1, held: 0, area: 1, power: 1, swing: 1, face: 0, x: 0, z: 0, zone: 0, data: {} }; };
  const s = arena(), a = dummy(s), guard = dummy(s, 5, 0, { rank: 'guard' });
  act(a);
  put(s, a, { id: 'cold', stacks: 5 });
  assert.equal(a.action, null);
  act(guard);
  put(s, guard, { id: 'cold', stacks: 5 });
  assert.ok(guard.action);
  put(s, guard, { id: 'frozen', scripted: true });
  assert.equal(guard.action, null);
});

test('a weak long slow plays after a strong short one, no excess builds up, events one at a time', () => {
  const s = arena(), a = dummy(s), move = (): number => { run(s, 1 / 60); return a.mods.move; };
  put(s, a, { id: 'slow', power: 0.5, time: 1 });
  put(s, a, { id: 'slow', power: 0.2, time: 3 });
  put(s, a, { id: 'slow', power: 0.2, time: 2 });
  put(s, a, { id: 'slow', power: 0.1, time: 2 });
  assert.equal(a.statuses.length, 2);
  assert.equal(s.events.filter((e) => e.type === 'status').length, 1);
  assert.ok(near(move(), -0.5));
  let off = run(s, 1).filter((e) => e.type === 'status').length;
  assert.ok(near(move(), -0.2) && off === 0);
  off = run(s, 2.1).filter((e) => e.type === 'status' && !e.on).length;
  assert.ok(move() === 0 && off === 1 && !s.combat.has(a, 'slow'));
  put(s, a, { id: 'slow', power: 0.2, time: 1 });
  put(s, a, { id: 'slow', power: 0.4, time: 2 });
  assert.equal(a.statuses.length, 1, 'strong and long replaces');
  put(s, a, { id: 'slow', power: 0.6, time: 1 });
  run(s, 1.1);
  assert.ok(near(move(), -0.4), 'strong short over long does not erase it');
});

test('world tempo: foeTempo on normal and elite, bossTempo on guards and bosses, hero keeps own', () => {
  const s = arena(), list = (['plain', 'elite', 'guard', 'boss'] as const).map((rank, i) => dummy(s, 3 + i, 0, { rank }));
  s.w.env.foeTempo = 0.4;
  s.w.env.bossTempo = 0.7;
  run(s, 1 / 60);
  assert.deepEqual([...list, s.hero.actor()].map((a) => a.tempo), [0.4, 0.4, 0.7, 0.7, 1]);
});

test('removing two slows and two smolders: one event each', () => {
  const s = arena(), a = dummy(s);
  put(s, a, { id: 'slow', power: 0.5, time: 1 });
  put(s, a, { id: 'slow', power: 0.2, time: 3 });
  for (let i = 0; i < 2; i++) put(s, a, { id: 'smolder' });
  assert.equal(a.statuses.length, 4);
  s.combat.cleanse(a);
  const off = s.events.flatMap((e) => (e.type === 'status' && !e.on ? [e.status] : []));
  assert.deepEqual([a.statuses.length, off.sort()], [0, ['slow', 'smolder']]);
});
