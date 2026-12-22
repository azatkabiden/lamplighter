import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../../core/api.ts';
import type { GameEvent } from '../../../core/events.ts';
import { hypot } from '../../../core/math.ts';
import type { Difficulty } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { foeHealth } from '../../../data/formulas.ts';
import { emptyInput, quiet } from '../../examples/fight.ts';
import { field, hurt, immortal, pairs, run, smart } from '../../elite/probe.test.ts';
import { loadSim } from '../../sim.ts';
import { trial } from './trial.test.ts';

// Атаки, которые уже привезла папка мира, пробными не подменяются.
const taken = quiet().reg.attacks;
const extra = [{ ...trial, attacks: Object.fromEntries(Object.entries(trial.attacks!).filter(([id]) => !taken[id])) }], o = { extra };
const near = (a: number, b: number, e = 1e-6): void => assert.ok(Math.abs(a - b) <= e, `${a} вместо ${b}`);
const arena = (d: Difficulty = 'dusk'): Sim => field(d, o);
/** Дождаться, пока каркас отпустит босса. */
const awake = (s: Sim): void => { for (let n = 0; n < 600 && (s.boss.active()?.wardUntil ?? 0) > s.w.time - 1 / 60; n++) run(s, 1 / 60, {}, immortal(s)); };

test('вступление: 3 с неуязвим и не бьёт, второй раз за игру его нет', () => {
  const s = arena(), a = s.boss.start('try', 8, 0);
  assert.equal(a.data.again, 0);
  const seen = run(s, 2.9);
  assert.ok(seen.some((e) => e.type === 'bossStart' && !e.again) === false, 'событие ушло до шага');
  assert.ok(!seen.some((e) => e.type === 'windup'));
  assert.equal(hurt(s, a, 50), 0);
  awake(s);
  assert.ok(hurt(s, a, 50) > 0);
  const next = quiet(o), again = (next.w.profile.parts = s.w.profile.parts, next.boss.start('try', 8, 0));
  assert.equal(again.data.again, 1);
  assert.ok(run(next, 1.5).some((e) => e.type === 'windup'));
});

test('фаза: порог держит, 1,5 с неуязвим, снаряды и замах исчезли, призвано не больше 6 и без наград', () => {
  const s = arena(), a = s.boss.start('try', 8, 0);
  awake(s);
  s.ranged.fire({ def: 'try', owner: a.id, team: 'foe', x: -15, z: -12, face: 0, speed: 1, blow: s.reg.attacks['guard.swing'].blow! });
  hurt(s, a, 1e6);
  near(a.hp, a.maxHp * 0.65);
  const seen = run(s, 1 / 60), at = s.w.time;
  assert.equal(seen.filter((e) => e.type === 'phase').length, 1);
  assert.equal(s.boss.phase(a), 1);
  assert.equal(s.w.shots.length, 0);
  assert.equal(a.action, null);
  near(a.wardUntil - at, 1.5);
  assert.equal(hurt(s, a, 1e6), 0);
  const called = s.w.actors.filter((b) => b.master === a.id);
  assert.equal(called.length, 6);
  assert.ok(called.every((b) => b.reward === 0 && b.charge === 0.5));
  assert.equal(s.boss.summon(a, 'shoroh', 1), 0);
  a.hp -= 100;
  s.combat.heal(a, 1e6, 'other');
  near(a.hp, a.maxHp * 0.65);
});

test('паузы: внутри связки 0,35 с, после неё 1,5–2,5 с, на Тьме на четверть короче', () => {
  for (const [d, lo, hi] of [['dusk', 1.5, 2.5], ['dark', 1.125, 1.875]] as const) {
    const s = arena(d), a = s.boss.start('try', 8, 0), gaps: number[] = [];
    a.perks = a.perks.filter((p) => !p.id.startsWith('elite.'));
    let free = 0;
    run(s, 60, {}, () => {
      immortal(s)();
      if (!a.action) free ||= s.w.time;
      else if (free) { gaps.push(s.w.time - free); free = 0; }
    });
    gaps.shift();
    const short = gaps.filter((g) => g < 0.5), long = gaps.filter((g) => g >= 0.5);
    assert.ok(long.length > 5 && Math.abs(short.length / long.length - 2) < 0.35, `${short.length} и ${long.length}`);
    assert.ok(short.every((g) => Math.abs(g - 0.35) < 0.04));
    assert.ok(long.every((g) => g > lo - 0.03 && g < hi + 0.04), `${d}: ${long.map((g) => g.toFixed(2))}`);
  }
});

test('предмет арены: рывок в ствол оглушает на 4 с и ломает ствол', () => {
  const s = arena(), a = s.boss.start('try', 0, 0), me = s.hero.actor();
  awake(s);
  hurt(s, a, 1e6);
  const trunk = s.w.props.find((p) => p.def === 'trunk')!;
  let stunned = 0;
  run(s, 14, {}, () => {
    immortal(s)();
    s.place(me, trunk.x * 1.5, trunk.z * 1.5);
    for (const b of s.w.actors) if (b.master === a.id) b.dead = true;
    if (s.combat.has(a, 'stun')) stunned += 1 / 60;
  });
  assert.ok(stunned > 3.9);
  assert.ok(s.w.props.filter((p) => p.def === 'trunk').length < 4);
});

test('пробный босс проходит от начала до конца: три фазы, одна победа, призванные рассыпались', () => {
  for (const d of ['dusk', 'night', 'dark'] as const) for (let k = 0; k < 4; k++) {
    const seen: GameEvent[] = [], s = quiet({ ...o, listeners: [(e) => { if (['phase', 'bossEnd', 'bossStart', 'kill'].includes(e.type)) seen.push(e); }] }, { difficulty: d, seed: k + 1 }), i = emptyInput();
    s.boss.start('try', 8, 0);
    let ticks = 0;
    for (; ticks < 300 * 60 && s.boss.active(); ticks++) { immortal(s)(); s.step(smart(s, i)); }
    run(s, 0.1);
    assert.ok(!s.boss.active(), `${d}: бой не кончился`);
    assert.deepEqual(seen.filter((e) => e.type === 'phase').map((e) => e.phase), [1, 2]);
    assert.equal(seen.filter((e) => e.type === 'bossEnd').length, 1);
    assert.equal(s.ai.alive(), 0);
  }
});

test('каждая пара свойств на боссе и страже: бой кончается, щит 5%', () => {
  const worst = { boss: 0, guard: 0 };
  for (const [n, pair] of pairs(true).entries()) for (const def of ['try', 'kosolap']) {
    const s = quiet(o, { difficulty: 'dusk', seed: n + 1 }), i = emptyInput(), a = s.boss.start(def, 8, 0);
    s.elite.make(a, pair.map((p) => `elite.${p}`));
    assert.equal(a.perks.filter((p) => p.id.startsWith('elite.')).length, 2);
    let ticks = 0;
    for (; ticks < 300 * 60 && s.boss.active(); ticks++) {
      immortal(s)();
      s.step(smart(s, i));
      assert.ok(a.dead || a.shield <= a.maxHp * 0.05 + 1e-6);
    }
    assert.ok(!s.boss.active(), `${def} ${pair}: не кончился`);
    worst[a.rank as 'boss' | 'guard'] = Math.max(worst[a.rank as 'boss' | 'guard'], ticks / 60);
  }
  console.log(`самый долгий бой: босс ${worst.boss.toFixed(0)} с, страж ${worst.guard.toFixed(0)} с`);
});

test('все десять стражей готовы без кода: здоровье 900, свойства по сложности, удар вблизи 12', () => {
  for (const [id, row] of Object.entries(data.guards)) {
    const s = arena('dark'), a = s.boss.start(id, 6, 0), me = s.hero.actor();
    near(a.maxHp, 900 * foeHealth(a.power));
    assert.deepEqual([a.rank, a.r], ['guard', row.r]);
    assert.equal(a.perks.filter((p) => p.id.startsWith('elite.')).length, 2);
    assert.equal(s.boss.active(), a);
    const seen = run(s, 20, {}, immortal(s));
    assert.ok(seen.some((e) => e.type === 'windup' && e.def === id), `${id} не бьёт`);
    const crowd = s.w.actors.filter((b) => b.def === id);
    assert.equal(crowd.length, row.numbers.bodies ?? 1);
    s.place(me, -15, 0);
    hurt(s, crowd.at(-1)!, 1e6);
    run(s, 2 / 60);
    assert.ok(!s.w.actors.some((b) => b.def === id), `${id}: общее здоровье`);
  }
});

test('страж: атака основы с уроном стража, удар вблизи, своя атака', () => {
  const s = arena(), a = s.boss.start('kosolap', 6, 0), ids = new Set<string>(), called = new Set<number>();
  run(s, 40, {}, () => {
    immortal(s)();
    for (const e of s.events) if (e.type === 'windup' && e.actor === a.id) ids.add(e.id);
    for (const b of s.w.actors) if (b.master === a.id) called.add(b.id);
  });
  assert.ok(ids.has('guard.swing') && ids.has('kosolap.roar') && called.size >= 3, [...ids].join());
  const b = s.boss.start('prikazchik', 0, 0), me = s.hero.actor(), row = data.attacks['kamenschik.slam'];
  me.safeUntil = me.wardUntil = 0;
  me.hp = me.maxHp;
  const lost = s.combat.hit(me, { ...s.reg.attacks['guard.swing'].blow!, tag: row.id, base: row.damage }, { source: b.id, team: 'foe', x: 0, z: 0 });
  near(lost, 22 * 2 ** (1 / 20), 0.01);
});

test('Хор бьёт по очереди: два тела не замахиваются разом', () => {
  const s = arena();
  s.boss.start('hor', 6, 0);
  let both = 0, hits = 0;
  run(s, 30, {}, () => {
    immortal(s)();
    if (s.w.actors.filter((a) => a.def === 'hor' && a.action?.phase === 'windup').length > 1) both++;
    hits += s.events.filter((e) => e.type === 'windup' && e.def === 'hor').length;
  });
  assert.ok(hits > 8 && both === 0, `ударов ${hits}, вместе ${both}`);
});

test('герой вышел с арены или погиб: страж неуязвим и дома, вернулся: бой идёт дальше с того же места', () => {
  const s = arena(), me = s.hero.actor();
  s.map.pieces.push({ piece: 'x', x: 10, z: 0, quarter: 0, mirror: false, w: 18, d: 24, layout: 0, role: 'arena' });
  s.place(me, 5, 0);
  const a = s.boss.start('try', 10, 0);
  awake(s);
  hurt(s, a, 500);
  const { hp } = a;
  s.place(me, -10, 0);
  run(s, 4, {}, immortal(s));
  assert.equal(hurt(s, a, 50), 0);
  assert.ok(hypot(a.x - 10, a.z) < 0.6 && !a.action);
  s.place(me, 6, 0);
  const seen = run(s, 3, {}, immortal(s));
  assert.ok(seen.some((e) => e.type === 'bossStart' && e.again) && seen.some((e) => e.type === 'windup'));
  assert.equal(a.hp, hp);
});

test('герой ушёл от стража: «в бою» гаснет, вернулся: снова в бою', () => {
  const s = arena(), me = s.hero.actor();
  s.map.pieces.push({ piece: 'x', x: 10, z: 0, quarter: 0, mirror: false, w: 18, d: 24, layout: 0, role: 'arena' });
  s.place(me, 5, 0);
  const a = s.boss.start(Object.keys(data.guards)[0], 10, 0);
  awake(s);
  run(s, 1, {}, immortal(s));
  assert.equal(s.hero.inCombat(), true);
  s.place(me, -10, 0);
  run(s, 1, {}, immortal(s));
  assert.equal(a.ai.state, 'boss');
  assert.equal(s.hero.inCombat(), false);
  s.place(me, 6, 0);
  run(s, 1, {}, immortal(s));
  assert.equal(s.hero.inCombat(), true);
});

test('сохранение посреди второй фазы: точная копия идёт так же, а продолжение начинает бой заново', () => {
  const s = quiet(o, { difficulty: 'dark' }), i = emptyInput(), me = s.hero.actor();
  s.w.hero.flash = 30;
  const a = s.boss.start('try', 8, 0), kinds = a.perks.map((p) => p.id);
  awake(s);
  hurt(s, a, 1e6);
  run(s, 5, {}, immortal(s));
  s.w.hero.flash = 90;
  me.hp = me.maxHp * 0.5;
  const text = s.save(), same = loadSim(text, o);
  for (let n = 0; n < 300; n++) { s.step(i); same.step(i); }
  assert.equal(same.save(), s.save());
  const again = loadSim(text, { ...o, resume: true }), b = again.boss.active()!, h = again.hero.actor();
  assert.deepEqual([b.hp, b.maxHp, again.boss.phase(b), b.x, b.z, b.shield], [a.maxHp, a.maxHp, 0, 8, 0, 0]);
  near(b.hpFloor, b.maxHp * 0.65);
  assert.deepEqual(b.perks.map((p) => p.id), kinds);
  assert.equal(again.w.hero.flash, 30);
  near(h.hp, h.maxHp * 0.5, 1e-6);
  const seen = run(again, 6, {}, immortal(again));
  assert.ok(!again.w.actors.some((c) => c.master === b.id));
  assert.equal(again.w.props.filter((p) => p.def === 'trunk').length, 4);
  assert.ok(seen.some((e) => e.type === 'windup' && e.actor === b.id));
  hurt(again, b, 1e6);
  near(b.hp, b.maxHp * 0.65);
});

test('выходом не вылечиться: зелье, выпитое в бою, не остаётся', () => {
  const s = quiet(o), me = s.hero.actor();
  me.hp = me.maxHp * 0.3;
  s.boss.start('try', 8, 0);
  me.hp = me.maxHp;
  const h = loadSim(s.save(), { ...o, resume: true }).hero.actor();
  near(h.hp, h.maxHp * 0.3, 0.01);
});
