import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hypot } from '../../core/math.ts';
import type { EventMap, GameEvent } from '../../core/events.ts';
import type { Difficulty } from '../../core/types.ts';
import { foeHealth } from '../../data/formulas.ts';
import { data } from '../../data/index.ts';
import { emptyInput, quiet } from '../examples/fight.ts';
import { loadSim } from '../sim.ts';
import { field, hurt, immortal, pairs, put, run } from './probe.test.ts';

const near = (a: number, b: number, e = 1e-6): void => assert.ok(Math.abs(a - b) <= e, `${a} instead of ${b}`);
/** Only listeners hear a death between ticks. */
function witness(): { listeners: ((e: GameEvent) => void)[]; dead: EventMap['kill'][] } {
  const dead: EventMap['kill'][] = [];
  return { dead, listeners: [(e) => { if (e.type === 'kill') dead.push(e); }] };
}

test('elite: health by weight, size ×1.25, damage ×1.3; a small one has a retinue of three plain', () => {
  const s = field(), k = data.foes;
  for (const [def, hp] of [['rustle', 300], ['spitter', 450], ['antlerback', 560]] as const) {
    const before = s.w.actors.length, a = s.ai.spawn(def, 10, 5, { elite: [], power: 1 });
    near(a.maxHp, hp * foeHealth(1));
    near(a.r, k[def].r * 1.25);
    assert.equal(a.rank, 'elite');
    const crowd = s.w.actors.slice(before + 1);
    assert.equal(crowd.length, def === 'rustle' ? 3 : 0);
    assert.ok(crowd.every((b) => b.def === def && b.rank === 'plain' && b.reward === 1));
  }
  run(s, 1 / 60);
  near(s.w.actors.find((a) => a.def === 'antlerback')!.mods.damage, 0.3);
});

test('retinue fights along with the elite; a summoned one has none', () => {
  const s = field(), a = s.ai.spawn('rustle', 18, 13, { elite: [] });
  for (const o of s.w.actors) if (o.team === 'foe') o.ai.state = 'sleep';
  a.ai.state = 'chase';
  run(s, 1 / 60);
  assert.equal(s.w.actors.filter((o) => o.def === 'rustle' && o.ai.state === 'chase').length, 4);
  const n = s.w.actors.length;
  s.ai.spawn('rustle', 10, 0, { elite: [], master: a.id });
  assert.equal(s.w.actors.length, n + 1);
});

test('trait choice: by difficulty, no repeats or incompatibles, guard and boss without forbidden', () => {
  const want: Record<Difficulty, number> = { dusk: 6, night: 9, dark: 12 };
  for (const d of ['dusk', 'night', 'dark'] as const) {
    const s = field(d), seen = new Set<string>(), big = new Set<string>(), counts = new Set<number>();
    for (let i = 0; i < 1500; i++) {
      const two = s.elite.roll(2, 'elite').map((id) => id.slice(6));
      assert.equal(two.length, 2);
      assert.ok(two[0] !== two[1] && !data.elites[two[0]].forbids.includes(two[1]) && !data.elites[two[1]].forbids.includes(two[0]));
      two.forEach((id) => seen.add(id));
      s.elite.roll(2, 'boss').forEach((id) => big.add(id));
      counts.add(s.elite.roll(-1, 'elite').length);
    }
    assert.equal(seen.size, want[d], d);
    assert.ok(!['twin', 'teleport', 'last-breath'].some((id) => big.has(`elite.${id}`)));
    assert.deepEqual([...counts].sort(), { dusk: [1], night: [1, 2], dark: [2] }[d]);
    assert.equal(s.elite.roll(-1, 'guard').length, { dusk: 0, night: 1, dark: 2 }[d]);
  }
});

test('Swift: walk and tempo +25%, same windup', () => {
  const s = field(), a = put(s, ['fast'], 6, 0, 'spitter');
  run(s, 1 / 60);
  near(a.mods.move, 0.25);
  near(a.mods.attackSpeed, 0.25);
  const seen = run(s, 4).filter((e) => e.type === 'windup');
  assert.ok(seen.length > 0 && seen.every((e) => e.time === data.attacks[e.id].windup));
});

test('Fire Trail: 4 s strip, overlap burns 4 per second, not double', () => {
  const s = field(), a = put(s, ['fire-trail']), me = s.hero.actor();
  s.place(me, -15, 0);
  for (let i = 0; i <= 6; i++) { s.place(a, 6 + i * 1.2, 0); run(s, 1 / 60); }
  const lines = s.w.zones.filter((z) => z.def === 'elite.fire');
  assert.equal(lines.length, 6);
  near(lines[0].until - lines[0].from, 4);
  a.data.peace = 1;
  s.place(me, 9.6, 0);
  run(s, 0.4);
  let lost = 0;
  for (const e of run(s, 2)) if (e.type === 'hit' && e.target === me.id) lost += e.amount;
  near(lost, 4 * 2 * 1.3, 4);
  run(s, 2.5);
  assert.ok(!s.w.zones.some((z) => z.def === 'elite.fire'));
});

test('Light Shield: 25%, guard 2% and new after 25 s, flash breaks, new 15 s after breaking', () => {
  const s = field(), a = put(s, ['light-shield']), g = s.ai.spawn('dummy', -6, 0, { rank: 'guard' });
  g.hp = g.maxHp = 900;
  g.ai.state = 'chase';
  s.elite.make(g, ['elite.light-shield']);
  run(s, 1 / 60);
  near(a.shield, a.maxHp * 0.25);
  near(g.shield, 18);
  // A started shield doesn't repair, however long you wait.
  hurt(s, a, a.maxHp * 0.1);
  run(s, 20);
  near(a.shield, a.maxHp * 0.15);
  hurt(s, a, 30, 'flash');
  hurt(s, g, 30, 'flash');
  assert.equal(a.shield + g.shield, 0);
  const broken = s.w.time;
  run(s, 14.8 - (s.w.time - broken));
  assert.equal(a.shield, 0);
  run(s, 0.4);
  near(a.shield, a.maxHp * 0.25);
  run(s, 24.8 - (s.w.time - broken));
  assert.equal(g.shield, 0);
  run(s, 0.4);
  near(g.shield, g.maxHp * 0.02);
});

test('Light Shield: a weak weapon, 1% health per second, still finishes', () => {
  const s = field(), a = put(s, ['light-shield']);
  let time = 0;
  for (; time < 400 && !a.dead; time++) { hurt(s, a, a.maxHp * 0.01); run(s, 1); }
  assert.ok(time >= 120 && time < 300, `${time} s`);
});

test('Twin: splits at exactly half into two of 25%, one reward, from the last half', () => {
  const w = witness(), s = field('dusk', w), a = put(s, ['twin', 'leader']), full = a.maxHp;
  hurt(s, a, full * 0.9);
  near(a.hp, full / 2);
  run(s, 1 / 60);
  const two = s.w.actors.filter((o) => o.def === 'dummy');
  assert.equal(two.length, 2);
  for (const o of two) { near(o.hp, full / 4); near(o.maxHp, full / 4); assert.equal(o.rank, 'elite'); assert.deepEqual(o.perks.filter((p) => p.id.startsWith('elite.')).map((p) => p.id).sort(), ['elite.leader', 'elite.twin']); }
  hurt(s, two[1], full);
  run(s, 0.2);
  hurt(s, two[0], full);
  run(s, 0.2);
  assert.deepEqual(w.dead.map((e) => [e.target, e.reward, e.charge]), [[two[1].id, 0, 0], [two[0].id, 1, 1]]);
});

test('Twin with a shield: the shield splits with the health', () => {
  const s = field(), a = put(s, ['twin']), full = a.maxHp;
  s.combat.shield(a, full * 0.2, 60);
  a.hp = full / 2;
  run(s, 1 / 60);
  near(a.maxHp, full / 4);
  near(a.shield, full * 0.05);
});

test('Twin: both halves in one hit give one reward, a small one calls no retinue when splitting', () => {
  const w = witness(), s = field('dusk', w), a = put(s, ['twin'], 6, 0, 'rustle');
  hurt(s, a, 1e4);
  run(s, 1 / 60);
  assert.equal(s.w.actors.filter((o) => o.def === 'rustle').length, 5);
  for (const o of s.w.actors) if (o.rank === 'elite') hurt(s, o, 1e4);
  run(s, 1 / 60);
  assert.deepEqual(w.dead.map((e) => e.reward).sort(), [0, 1]);
});

test('Thrower: a 3 m circle every 6 s, shown 0.8 s, damage 12', () => {
  const s = field(), a = put(s, ['thrower']), me = s.hero.actor(), at: number[] = [];
  let shown = 0, dealt = 0;
  run(s, 15, {}, () => {
    immortal(s)();
    for (const e of s.events) {
      if (e.type === 'windup' && e.actor === a.id) { at.push(s.w.time); shown = e.time; const z = s.w.zones.find((o) => o.id === a.action!.zone)!; assert.ok(z.shape.r === 3 && hypot(z.x - me.x, z.z - me.z) < 0.5); }
      if (e.type === 'hit' && e.target === me.id) dealt = e.amount;
    }
  });
  assert.equal(at.length, 3);
  assert.ok(Math.abs(at[1] - at[0] - 6) < 0.1);
  near(shown, 0.8);
  near(dealt, 12 * 1.3 * 2 ** (1 / 20), 1);
});

test('Leader: neighbors +20%, not itself, two leaders do not stack, died: no bonus', () => {
  const s = field(), a = put(s, ['leader']), b = put(s, ['leader'], 7, 1), c = s.ai.spawn('dummy', 8, 0), far = s.ai.spawn('dummy', -10, 0);
  run(s, 1 / 60);
  near(c.mods.damage, 0.2);
  near(a.mods.damage, 0.5);
  near(far.mods.damage, 0);
  hurt(s, a, 1e5);
  hurt(s, b, 1e5);
  run(s, 2 / 60);
  near(c.mods.damage, 0);
});

test('Vampire: 4% per hit, 0.5% for a guard, no healing from ground fire', () => {
  const s = field(), me = s.hero.actor();
  for (const rank of ['elite', 'guard'] as const) {
    const a = rank === 'elite' ? put(s, ['vampire']) : s.ai.spawn('dummy', 6, 3, { rank });
    if (rank === 'guard') { a.maxHp = 900; s.elite.make(a, ['elite.vampire']); }
    a.hp = a.maxHp / 2;
    me.safeUntil = 0;
    const from = { source: a.id, team: 'foe' as const, x: a.x, z: a.z }, fang = { tag: 'x', element: 'none', scale: 'raw', base: 1, secondary: false, area: false, heavy: false, hitsAir: false, push: 0, critBonus: 0, step: -1, last: false, statuses: [] } as const;
    s.combat.hit(me, { ...fang, kind: 'melee', statuses: [] }, from);
    near(a.hp, a.maxHp * (0.5 + (rank === 'elite' ? 0.04 : 0.005)));
    const hp = a.hp;
    s.combat.hit(me, { ...fang, kind: 'zone', statuses: [] }, from);
    assert.equal(a.hp, hp);
  }
});

test('Icy: after death a circle shown 0.8 s chills by 3 charges', () => {
  const s = field(), a = put(s, ['icy'], 1.5, 0), me = s.hero.actor();
  hurt(s, a, 1e5);
  run(s, 0.7);
  const z = s.w.zones.find((o) => o.def === 'elite.icy')!;
  assert.equal(z.shape.r, data.elites.icy.numbers.radius);
  assert.ok(!s.combat.has(me, 'cold'));
  run(s, 0.2);
  assert.equal(me.statuses.find((st) => st.id === 'cold')?.stacks, 3);
});

test('Teleporter: every 8 s, point shown 0.6 s, appears by the hero; a stunned one does not jump', () => {
  const s = field(), a = put(s, ['teleport'], 12, 0), me = s.hero.actor(), at: number[] = [];
  let shown = 0;
  run(s, 19, {}, () => {
    for (const e of s.events) {
      if (e.type === 'zone' && e.def === 'elite.blink') shown = s.w.time;
      if (e.type === 'cue' && e.id === 'elite.blink' && e.value === 1) { near(s.w.time - shown, 0.6, 0.05); at.push(s.w.time); assert.ok(hypot(a.x - me.x, a.z - me.z) <= 6.01); }
    }
  });
  assert.equal(at.length, 3);
  near(at[1] - at[0], 8, 0.1);
  s.combat.status(a, { id: 'stun', chance: 1, stacks: 1, time: 20, power: 0, scripted: true }, 0, 0);
  assert.ok(!run(s, 10).some((e) => e.type === 'cue' && e.id === 'elite.blink'));
});

test('Magnet: pulls 1.5 s every 10 s, stun cuts it off', () => {
  const s = field(), a = put(s, ['magnet'], 7, 0), me = s.hero.actor();
  run(s, 2.5);
  assert.ok(Math.abs(me.x) < 0.01, 'visible first');
  run(s, 2.5);
  assert.ok(me.x > 3.8 && me.x < 5, `pulled to ${me.x}`);
  s.place(me, 0, 0);
  run(s, 6.5);
  assert.ok(Math.abs(me.x) < 0.01);
  run(s, 1);
  s.combat.status(a, { id: 'stun', chance: 1, stacks: 1, time: 5, power: 0, scripted: true }, 0, 0);
  run(s, 2 / 60);
  const { x } = me;
  run(s, 1);
  near(me.x, x, 0.01);
});

test('Mirror: for 2 s after a windup a projectile flies back, earlier and later it hits', () => {
  const s = field(), a = put(s, ['mirror'], 6, 0), me = s.hero.actor(), b = s.reg.attacks['elite.throw'].blow!;
  me.wardUntil = 1e9;
  const shoot = (): boolean => {
    const hp = a.hp;
    s.ranged.fire({ def: 'try', owner: me.id, team: 'hero', x: a.x - 2, z: 0, face: 0, speed: 20, blow: { ...b, scale: 'raw', base: 5, tag: 'try' } });
    let back = false;
    run(s, 0.3, {}, () => { back ||= s.w.shots.some((o) => o.team === 'foe'); });
    assert.equal(a.hp < hp, !back);
    return back;
  };
  assert.equal(shoot(), false);
  assert.ok(s.ai.attack(a, 'elite.throw'));
  run(s, 0.9);
  assert.equal(shoot(), true);
  run(s, 2);
  assert.equal(shoot(), false);
});

test('Mirror: a reflected one hits no harder than a light hit, a weak one stays as is', () => {
  const s = field(), a = put(s, ['mirror'], 6, 0), me = s.hero.actor(), b = s.reg.attacks['elite.throw'].blow!;
  me.wardUntil = 1e9;
  assert.ok(s.ai.attack(a, 'elite.throw'));
  run(s, 0.9);
  for (const [base, mul, want] of [[42, 1.6, 12], [5, 1, 5]]) {
    s.ranged.fire({ def: 'try', owner: me.id, team: 'hero', x: a.x - 1.5, z: 0, face: 0, speed: 20, mul, blow: { ...b, base, tag: 'try' } });
    let got = 0;
    run(s, 0.2, {}, () => { const o = s.w.shots.find((it) => it.team === 'foe'); if (o) got ||= o.blow.base * o.mul; });
    near(got, want, 1e-9);
    for (const o of s.w.shots) o.dead = true;
    run(s, 0.05);
  }
});

test('Last Breath: fights 3 s after death, does not heal, flash puts it out at once', () => {
  const w = witness(), s = field('dusk', w), a = put(s, ['last-breath', 'vampire']), start = s.w.time;
  hurt(s, a, 1e5);
  s.combat.heal(a, 1e5, 'other');
  assert.equal(a.hp, 1);
  let end = 0;
  run(s, 4, {}, () => { if (!end && a.dead) end = s.w.time; });
  near(end - start, 3, 0.05);
  assert.deepEqual(w.dead.map((e) => [e.source, e.reward]), [[s.w.hero.id, 1]]);
  const b = put(s, ['last-breath']);
  hurt(s, b, 1e5);
  run(s, 0.5);
  hurt(s, b, 1, 'flash');
  run(s, 2 / 60);
  assert.ok(b.dead);
  const c = put(s, ['last-breath']);
  hurt(s, c, 1e5, 'flash');
  assert.ok(c.dead, 'killed by flash does not rise');
});

test('guard and boss: no elite health, damage or size, forbidden traits are not put on', () => {
  const s = field(), g = s.ai.spawn('dummy', 5, 0, { rank: 'guard' }), before = { hp: g.hp, r: g.r };
  s.elite.make(g, ['elite.twin', 'elite.teleport', 'elite.last-breath', 'elite.icy', 'elite.fast']);
  assert.deepEqual({ hp: g.hp, r: g.r }, before);
  assert.deepEqual(g.perks.filter((p) => p.id.startsWith('elite')).map((p) => p.id), ['elite.fast']);
  assert.equal(pairs().length, 63);
});

test('save mid fight with twin, magnet and last breath: all the same after', () => {
  // Rocks stay: loading rebuilds the map and checks it.
  const s = quiet({}, { difficulty: 'dark' }), i = emptyInput(), of = (id: string) => s.w.actors.find((a) => a.perks.some((p) => p.id === `elite.${id}`))!;
  for (const [n, p] of [['twin', 'magnet'], ['last-breath', 'thrower'], ['fire-trail', 'teleport']].entries()) put(s, p, 5, n * 3 - 3, 'spitter');
  hurt(s, of('last-breath'), 1e5);
  run(s, 2, {}, immortal(s));
  hurt(s, of('twin'), 1e5);
  const again = loadSim(s.save());
  for (let n = 0; n < 300; n++) { for (const it of [s, again]) { immortal(it)(); it.step(i); } }
  assert.ok(s.w.actors.filter((a) => a.perks.some((p) => p.id === 'elite.twin')).length === 2);
  assert.equal(again.save(), s.save());
});

test('Magnet: the warning circle rides with the owner, stunned before start: no pull', () => {
  const s = field(), a = put(s, ['magnet'], 5, 0), me = s.hero.actor();
  const circle = () => s.w.zones.find((z) => z.def === 'elite.magnet' && !z.dead);
  for (let n = 0; n < 300 && !circle(); n++) run(s, 1 / 60);
  s.place(a, 5, 3);
  run(s, 2 / 60);
  const z = circle()!;
  assert.ok(z.from > s.w.time && hypot(z.x - a.x, z.z - a.z) < 0.05, `${z.x} ${z.z}`);
  s.combat.status(a, { id: 'stun', chance: 1, stacks: 1, time: 0.2, power: 0, scripted: true }, 0, 0);
  const { x } = me;
  run(s, 2);
  near(me.x, x, 0.01);
});

test('Teleporter: not closer than 3 m to the old spot, hero visible from there, no jumping off or onto a raft', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const s = field(), a = put(s, ['teleport'], 3, 0), me = s.hero.actor();
    for (let n = 0; n < seed; n++) s.rnd('ai');
    // A wall beside the hero: hidden behind it.
    s.level.wall({ def: 'try', x: -1.5, z: -6, x2: -1.5, z2: 6, r: 0.2 });
    const at = { x: a.x, z: a.z };
    let spot: { x: number; z: number } | undefined;
    run(s, 2.5, {}, () => { immortal(s)(); spot ??= s.w.zones.filter((z) => z.def === 'elite.blink').map((z) => ({ x: z.x, z: z.z }))[0]; });
    if (!spot) continue;
    assert.ok(hypot(spot.x - at.x, spot.z - at.z) > 3, `${seed}: jumped in place`);
    assert.ok(s.nav.ray(spot.x, spot.z, me.x, me.z, true) === 1, `${seed}: behind a wall`);
  }
  for (const who of ['foe', 'hero']) {
    const s = field(), a = put(s, ['teleport'], 8, 0), me = s.hero.actor(), it = who === 'foe' ? a : me;
    s.w.platforms.push({ id: s.newId(), def: 'try', x: it.x, z: it.z, px: it.x, pz: it.z, hw: 2, hd: 2, face: 0, speed: 0, path: [], at: 0, moving: false, closed: false, dead: false, data: {} });
    run(s, 0.1);
    assert.ok(it.platform, who);
    assert.ok(!run(s, 6, {}, immortal(s)).some((e) => e.type === 'zone' && e.def === 'elite.blink'), who);
  }
});

test('Leader does not help the other side', () => {
  const s = field(), a = put(s, ['leader']), b = s.ai.spawn('dummy', a.x + 1, 0, { team: 'hero' });
  s.place(s.hero.actor(), a.x - 1, 0);
  run(s, 1 / 60);
  near(b.mods.damage, 0);
  near(s.hero.actor().mods.damage, 0);
});

test('Thrower waits while two shooters attack', () => {
  const s = field(), a = put(s, ['thrower']), shooters = [put(s, ['thrower'], 6, 4), put(s, ['thrower'], 6, -4)];
  const busy = (): void => { immortal(s)(); for (const b of shooters) { b.perks = b.perks.filter((p) => p.id !== 'elite.thrower'); if (!b.action) s.ai.attack(b, 'elite.throw'); } };
  busy();
  const thrown = (list: ReturnType<typeof run>) => list.some((e) => e.type === 'windup' && e.actor === a.id);
  let most = 0;
  const count = (): void => { busy(); most = Math.max(most, s.w.actors.filter((b) => b.action?.id === 'elite.throw').length); };
  assert.ok(!thrown(run(s, 5, {}, count)));
  assert.equal(most, 2);
  shooters.forEach((b) => { b.dead = true; });
  assert.ok(thrown(run(s, 1, {}, immortal(s))));
});

test('Twin splits only once landed', () => {
  const s = field(), a = put(s, ['twin']), count = () => s.w.actors.filter((b) => b.def === 'dummy').length;
  hurt(s, a, a.maxHp);
  s.nav.leap(a, 9, 0, 1);
  run(s, 0.8);
  assert.equal(count(), 1);
  near(a.hp, a.maxHp / 2);
  run(s, 0.4);
  assert.equal(count(), 2);
});

test('Magnet: a stun mid-pull puts out the circle itself, not only for the stun', () => {
  const s = field(), a = put(s, ['magnet'], 7, 0), me = s.hero.actor();
  for (let n = 0; n < 400 && me.x < 0.3; n++) run(s, 1 / 60);
  const z = s.w.zones.find((it) => it.def === 'elite.magnet')!;
  assert.ok(z.from < s.w.time && z.until > s.w.time + 1);
  s.combat.status(a, { id: 'stun', chance: 1, stacks: 1, time: 0.1, power: 0, scripted: true }, 0, 0);
  run(s, 3 / 60);
  const { x } = me;
  run(s, 0.8);
  assert.ok(!s.combat.has(a, 'stun'));
  near(me.x, x, 0.01);
});

test('fight ended by the world: traits are silent', () => {
  const s = field(), all = ['thrower', 'teleport', 'fire-trail', 'light-shield', 'magnet'].map((id, n) => put(s, [id], 4, n * 2 - 4));
  for (const a of all) a.data.peace = 1;
  const seen = run(s, 5, {}, () => { for (const a of all) if (s.w.tick % 60 === 0) s.place(a, a.x + 0.5, a.z); });
  assert.ok(all.every((a) => a.shield === 0));
  assert.ok(!seen.some((e) => e.type === 'windup' || (e.type === 'zone' && e.def.startsWith('elite.'))));
  for (const a of all) a.data.peace = 0;
  assert.ok(run(s, 3, {}, immortal(s)).some((e) => e.type === 'windup') && all[3].shield > 0);
});

test('Abyss: the boss has one trait at any difficulty, the Shadow two', () => {
  for (const d of ['dusk', 'dark'] as const) {
    const s = field(d);
    s.w.run.kind = 'abyss';
    for (const [depth, n] of [[10, 1], [40, 1], [50, 2]]) {
      s.abyss.depth = () => depth;
      assert.equal(s.elite.roll(-1, 'boss').length, n, `${d} ${depth}`);
    }
  }
});

test('Mirror: a bounced bomb flies back no faster than a normal one and always shows where it falls', () => {
  const s = field(), a = put(s, ['mirror'], 6, 0), me = s.hero.actor(), b = s.reg.attacks['elite.throw'].blow!;
  me.wardUntil = 1e9;
  assert.ok(s.ai.attack(a, 'elite.throw'));
  run(s, 0.9);
  const { flight } = data.ranged.sling.numbers;
  s.ranged.fire({ def: 'ricochet-bomb', owner: me.id, team: 'hero', x: a.x - 3, z: 0, face: 0, speed: 1, total: flight / 2, tx: a.x, tz: 0, data: { area: 2 }, blow: { ...b, base: 5, tag: 'try' } });
  let time = 0, wide = 9;
  run(s, 1.2, {}, () => { const o = s.w.shots.find((it) => it.team === 'foe' && it.def === 'ricochet-bomb'); if (o) { time += 1 / 60; wide = Math.min(wide, o.data.area); near(o.tx, a.x - 3, 0.1); } });
  near(time, flight, 0.04);
  assert.equal(wide, 2);
});
