import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { PerkBehaviour } from '../../core/hooks.ts';
import { shape, status } from '../../core/make.ts';
import { int, makeRng, next, pick } from '../../core/rng.ts';
import type { RngState } from '../../core/rng.ts';
import type { Actor, Blow } from '../../core/types.ts';
import { quiet } from '../examples/fight.ts';
import { loadSim } from '../sim.ts';
import { arena, dummy, mine, near, plain, run, theirs } from './probe.test.ts';

const HOOKS = ['dealing', 'taking', 'dealt', 'taken', 'kill', 'died', 'lethal'] as const;

/** Случайная черта-злодейка: на любой крючок отвечает ударом, взрывом, снарядом, лужей, состоянием или лечением и признак «вторичный» не проверяет. */
function wild(r: RngState): PerkBehaviour {
  const b: Blow = plain({ base: 1, secondary: next(r) < 0.5, area: true, push: next(r) < 0.3 ? 1 : 0, kind: pick(r, ['melee', 'echo', 'thorns', 'ranged', 'zone', 'flash'] as const), statuses: next(r) < 0.3 ? [status({ id: pick(r, ['fire', 'poison', 'cold', 'smolder', 'stun'] as const) })] : [] });
  const zero = next(r) < 0.2 ? { ...b, base: 0, push: 1 } : b, act = int(r, 0, 5), hook = pick(r, HOOKS);
  const from = (me: Actor) => ({ source: me.id, team: me.team, x: me.x, z: me.z });
  const go = (s: Sim, me: Actor): void => {
    if (act === 0) { for (const a of [...s.near(me.x, me.z, 6)]) s.combat.hit(a, zero, from(me)); }
    if (act === 1) s.combat.strike(shape({ r: 6 }), me.x, me.z, 0, zero, from(me));
    if (act === 2) s.addZone({ def: 'try', ...from(me), owner: me.id, shape: { r: 6 }, blow: zero, hitAt: s.w.time + 0.05, until: s.w.time + 0.1 });
    if (act === 3) s.ranged.fire({ def: 'try', ...from(me), owner: me.id, face: 0, speed: 20, blow: zero });
    if (act === 4) s.combat.heal(me, 1, 'hit');
    if (act === 5) for (const a of [...s.near(me.x, me.z, 6)]) s.combat.status(a, status({ id: 'fire' }), me.id, 1);
  };
  return { [hook]: (s: Sim, me: Actor) => go(s, me) };
}

test('случайные сочетания черт: цепочка вторичных ударов всегда кончается', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const r = makeRng(seed, 'wild'), perks: Record<string, PerkBehaviour> = {};
    for (let i = 0; i < 6; i++) perks[`p${i}`] = wild(r);
    const s = arena({ extra: [{ perks }] }), me = s.hero.actor();
    for (let i = 0; i < 6; i++) dummy(s, 1 + (i % 3), i - 3, { hp: 1e6, maxHp: 1e6 });
    for (const a of s.w.actors) for (let i = 0; i < 4; i++) s.addPerk(a, `p${int(r, 0, 5)}`);
    const count = (): number => s.events.filter((e) => e.type === 'hit' && e.kind !== 'status').length;
    // Один взмах по шести: на каждого до 4 черт у героя и 4 у цели, каждая отвечает не больше чем по семи.
    s.combat.strike(shape({ r: 9 }), 0, 0, 0, plain({ base: 1, scale: 'foe' }), mine(s));
    assert.ok(count() < 3000, `зерно ${seed}: ${count()} ударов за один взмах`);
    run(s, 6, () => { me.hp = me.maxHp; });
    const late = run(s, 1).filter((e) => e.type === 'hit');
    assert.equal(late.length, 0, `зерно ${seed}: удары идут и через 6 с`);
  }
});

test('вторичный удар: крючки видят признак, новый урон не рождается, лечения нет, толчок без урона проходит', () => {
  const seen: string[] = [];
  const echo = plain({ base: 10, kind: 'echo', secondary: true });
  const s = arena({ extra: [{ perks: {
    echo: { dealt(it, me, _p, h, a) { seen.push(`${h.secondary}`); it.combat.hit(a, echo, mine(it)); assert.equal(it.combat.heal(me, 1, 'hit') > 0, !h.secondary); } },
    thorns: { taken(it, me) { it.combat.hit(it.hero.actor(), plain({ base: 0, push: 1, kind: 'thorns', secondary: true }), theirs({ source: me.id, x: me.x })); } },
  } }] }), a = dummy(s), me = s.hero.actor();
  me.hp = 50;
  s.addPerk(me, 'echo');
  s.addPerk(a, 'thorns');
  s.combat.hit(a, plain(), mine(s));
  assert.deepEqual(seen, ['false', 'true']);
  assert.equal(a.hp, 890);
  assert.deepEqual(s.events.filter((e) => e.type === 'hit' && e.target === a.id).map((e) => e.type === 'hit' && e.secondary), [false, true]);
  assert.ok(me.kx < 0, 'отброс от шипов дошёл');
  seen.length = 0;
  s.combat.hit(a, plain(), mine(s, { secondary: true }));
  assert.deepEqual(seen, ['true']);
});

test('взрыв за убийство не взрывает дальше, а предсмертные взрывы идут цепочкой до последнего', () => {
  const boom = (o: Partial<Blow>): Blow => plain({ base: 1e4, area: false, ...o });
  const row = (perk: PerkBehaviour, own: boolean): number => {
    const s = arena({ extra: [{ perks: { boom: perk } }] }), list = Array.from({ length: 30 }, (_, i) => dummy(s, i - 15, 5));
    for (const a of own ? [s.hero.actor()] : list) s.addPerk(a, 'boom');
    s.combat.hit(list[0], boom({}), mine(s));
    return list.filter((a) => a.dead).length;
  };
  const blast = (s: Sim, at: Actor, by: Actor, team: 'hero' | 'none', secondary: boolean): void => { s.combat.strike(shape({ r: 1.2 }), at.x, at.z, 0, boom({ secondary }), { source: by.id, team, x: at.x, z: at.z }); };
  assert.equal(row({ kill(s, me, _p, _h, v) { blast(s, v, me, 'hero', true); } }, true), 2);
  assert.equal(row({ died(s, me) { blast(s, me, me, 'none', false); } }, false), 30);
});

test('снаряд осколком от удара: сам вторичный, а от вторичного удара не рождается', () => {
  const s = arena({ extra: [{ perks: { split: { dealt(it, me) { it.ranged.fire({ def: 'try', owner: me.id, team: me.team, x: 0, z: 0, face: 0, speed: 20, blow: plain({ base: 1 }) }); } } } }] }), a = dummy(s, 3);
  s.addPerk(s.hero.actor(), 'split');
  s.combat.hit(a, plain(), mine(s));
  assert.ok(near(s.w.shots.length, 1) && s.w.shots[0].blow.secondary);
  run(s, 2);
  assert.equal(a.hp, 899);
});

test('черта без проверки hit.secondary бьёт через таймер, зону и снаряд своим ударом: один вторичный ответ, цепочки нет и после загрузки', () => {
  const b = plain({ base: 1 }), from = (me: Actor) => ({ source: me.id, team: me.team, x: me.x, z: me.z });
  const all = (s: Sim, me: Actor): void => { for (const a of [...s.near(3, 0, 1)]) if (a.team !== me.team) s.combat.hit(a, b, from(me)); };
  const owner = (s: Sim, id: number): Actor => s.actor(id)!;
  const zone = (s: Sim, me: Actor, o: object): void => { s.addZone({ def: 'late', owner: me.id, team: me.team, x: 3, z: 0, shape: { r: 1 }, until: s.w.time + 0.2, ...o }); };
  const shoot = (s: Sim, me: Actor, def: string): void => { s.ranged.fire({ def, owner: me.id, team: me.team, x: 3, z: 3, face: 1.57, speed: 20, maxDist: 1, blow: b }); };
  const extra = { extra: [{
    zones: { late: { hit: (s: Sim, z: { owner: number }) => all(s, owner(s, z.owner)) }, bye: { end: (s: Sim, z: { owner: number }) => all(s, owner(s, z.owner)) } },
    timers: { late: (s: Sim, t: { owner: number }) => all(s, owner(s, t.owner)), pool: (s: Sim, t: { owner: number }) => zone(s, owner(s, t.owner), { hitAt: s.w.time + 0.1 }), bow: (s: Sim, t: { owner: number }) => shoot(s, owner(s, t.owner), 'late') },
    shots: { late: { end: (s: Sim, o: { owner: number }) => all(s, owner(s, o.owner)) } },
    perks: {
      timer: { dealt: (s, me) => { s.after(0.1, 'late', { owner: me.id }); } },
      own: { dealt: (s, me) => { s.after(0.1, 'own', { owner: me.id }); }, timer: (s, me) => all(s, me) },
      pool: { dealt: (s, me) => zone(s, me, { hitAt: s.w.time + 0.1 }) },
      bye: { dealt: (s, me) => zone(s, me, { def: 'bye', until: s.w.time + 0.1 }) },
      shot: { dealt: (s, me) => shoot(s, me, 'late') },
      both: { dealt: (s, me) => { s.after(0.1, 'pool', { owner: me.id }); } },
      bow: { dealt: (s, me) => { s.after(0.1, 'bow', { owner: me.id }); } },
      // Таймер заводит снаряд, а отвечает на его попадание.
      loop: { dealt: (s, me) => shoot(s, me, 'plain'), shotEnd: (s, me) => all(s, me) },
    } satisfies Record<string, PerkBehaviour>,
  }] };
  for (const [id, want] of [['timer', 1], ['own', 1], ['pool', 1], ['bye', 1], ['shot', 1], ['both', 1], ['bow', 1], ['loop', 0]] as const) for (const reload of [false, true]) {
    let s = quiet(extra);
    dummy(s, 3);
    s.addPerk(s.hero.actor(), id);
    s.combat.hit(s.near(3, 0, 0.1)[0], plain(), mine(s));
    if (reload) s = loadSim(s.save(), extra);
    const hits = run(s, 3).filter((e) => e.type === 'hit');
    assert.equal(hits.length, want, `${id}, загрузка ${reload}`);
    assert.ok(hits.every((e) => e.type === 'hit' && e.secondary), id);
    assert.equal(s.w.chain, 0);
    assert.ok(!s.w.timers.length && !s.w.zones.some((z) => z.def === 'late'), 'ничего не ждёт');
  }
});

test('взрыв погибшего через таймер бьёт как первичный, а вторичный удар лечить не может: привал и зона могут', () => {
  const got: number[] = [];
  const s = arena({ extra: [{
    timers: { boom: (it, t) => { it.combat.strike(shape({ r: 2 }), t.x, t.z, 0, plain({ base: 7 }), { source: t.owner, team: 'none', x: t.x, z: t.z }); } },
    perks: {
      boom: { died: (it, me) => { it.after(0.1, 'boom', { owner: me.id, x: me.x, z: me.z }); } },
      heal: { dealt: (it, me, _p, h) => { if (h.secondary) for (const why of ['hit', 'spark', 'regen', 'other', 'zone', 'rest'] as const) got.push(it.combat.heal(me, 1, why)); } },
    },
  }] }), a = dummy(s, 6), b = dummy(s, 7), me = s.hero.actor();
  s.addPerk(a, 'boom');
  s.addPerk(me, 'heal');
  me.hp = 50;
  s.combat.hit(a, plain({ base: 1e6 }), mine(s, { secondary: true }));
  assert.deepEqual(got, [0, 0, 0, 0, 1, 1]);
  const boom = run(s, 0.5).filter((e) => e.type === 'hit');
  assert.deepEqual(boom.map((e) => e.type === 'hit' && [e.target, e.amount, e.secondary]), [[b.id, 7, false]]);
});

test('предмет, который бьёт кругом из своего hit: себя не задевает, цепочка разных предметов доходит до конца', () => {
  const seen: number[] = [];
  const s = arena({ extra: [{ props: { keg: { hit: (it, p) => { seen.push(p.x); it.combat.strike(shape({ r: 1.2 }), p.x, p.z, 0, plain({ base: 5, kind: 'hazard' }), { source: 0, team: 'none', x: p.x, z: p.z }); } } } }] });
  for (let i = 0; i < 6; i++) s.level.prop('keg', 5 + i, 0);
  s.combat.strike(shape({ r: 0.3 }), 5, 0, 0, plain(), mine(s));
  assert.deepEqual(seen, [5, 6, 7, 8, 9, 10]);
  // Запрет только на время своего hit: следующий удар снова доходит.
  s.combat.strike(shape({ r: 0.3 }), 10, 0, 0, plain(), mine(s));
  assert.deepEqual(seen.slice(6), [10, 9, 8, 7, 6, 5]);
});

test('крючки снаряда: из первичного рождается вторичное, из вторичного и отскочившего урона нет', () => {
  const all = (s: Sim, me: Actor, x: number): void => { for (const a of [...s.near(x, 0, 0.6)]) s.combat.hit(a, plain({ base: 1 }), mine(s, { source: me.id })); };
  const hits = (perk: PerkBehaviour, o: Partial<Blow>, data: Record<string, number>): boolean[] => {
    const s = arena({ extra: [{ perks: { it: perk } }] }), me = s.hero.actor();
    dummy(s, 3);
    s.addPerk(me, 'it');
    const shot = s.ranged.fire({ def: 'try', owner: me.id, team: 'hero', x: 1, z: 0, face: 0, speed: 20, maxDist: 5, blow: plain({ kind: 'ranged', base: 10, ...o }), data });
    assert.equal(shot.chain, 0);
    return run(s, 2).filter((e) => e.type === 'hit').map((e) => e.type === 'hit' && e.secondary);
  };
  const again = (s: Sim, me: Actor): void => { s.ranged.fire({ def: 'try', owner: me.id, team: 'hero', x: 1, z: 0, face: 0, speed: 20, maxDist: 5, blow: plain({ base: 1 }) }); };
  for (const perk of [{ shotHit: (s, me) => all(s, me, 3) }, { shotEnd: (s, me) => all(s, me, 3) }, { shotHit: again }, { shotEnd: again }, { shotHit: (s, me) => { s.after(0.1, 'it', { owner: me.id }); }, timer: (s, me) => all(s, me, 3) }] satisfies PerkBehaviour[]) {
    assert.deepEqual(hits(perk, {}, {}), [false, true]);
    assert.deepEqual(hits(perk, { secondary: true }, {}), [true], 'blow.secondary');
    assert.deepEqual(hits(perk, {}, { second: 1 }), [true], 'отскок');
  }
});

test('своё поведение отскочившего снаряда бьёт вторично', () => {
  for (const [o, data, want] of [[{}, {}, false], [{ secondary: true }, {}, true], [{}, { second: 1 }, true]] as const) {
    const s = arena({ extra: [{ shots: { jar: { end: (it) => { it.combat.hit(it.near(3, 5, 0.5)[0], plain({ base: 7 }), mine(it)); } } } }] });
    dummy(s, 3, 5);
    s.ranged.fire({ def: 'jar', owner: s.w.hero.id, team: 'hero', x: 1, z: 0, face: 0, speed: 20, maxDist: 1, blow: plain(o), data: { ...data } });
    const hit = run(s, 1).find((e) => e.type === 'hit');
    assert.ok(hit?.type === 'hit' && hit.secondary === want);
  }
});

test('chain равен 0 после каждого шага, и в том шаге, где сработал таймер из крючка', () => {
  let rang = 0;
  const s = arena({ extra: [{ perks: { late: { dealt: (it, me) => { it.after(0.05, 'late', { owner: me.id }); }, timer: (it) => { rang = it.w.tick; assert.equal(it.w.chain, 1); } } } }] });
  s.addPerk(s.hero.actor(), 'late');
  s.combat.hit(dummy(s), plain(), mine(s));
  assert.equal(s.w.chain, 0);
  let after = -1;
  run(s, 0.2, () => { if (rang === s.w.tick) after = s.w.chain; assert.equal(s.w.chain, 0); });
  assert.equal(after, 0);
});

test('из крючка вторичного удара: толчок без урона проходит, удар нет; предмет видит, что его задели вторично', () => {
  const seen: boolean[] = [];
  const s = arena({ extra: [{
    props: { bell: { hit: (_s, _p, h) => { seen.push(h.secondary!); } } },
    perks: { back: { taken(it, me) { for (const base of [0, 5]) it.combat.hit(it.hero.actor(), plain({ base, push: base ? 0 : 1 }), theirs({ source: me.id, x: me.x })); } }, ring: { dealt(it) { it.combat.strike(shape({ r: 0.5 }), 6, 6, 0, plain(), mine(it)); } } },
  }] }), a = dummy(s), me = s.hero.actor();
  s.addPerk(a, 'back');
  s.combat.hit(a, plain(), mine(s, { secondary: true }));
  assert.ok(me.kx < 0 && me.hp === me.maxHp);
  s.level.prop('bell', 6, 6);
  s.combat.strike(shape({ r: 0.5 }), 6, 6, 0, plain(), mine(s));
  s.addPerk(me, 'ring');
  s.combat.hit(dummy(s, 9), plain(), mine(s));
  assert.deepEqual(seen, [false, true]);
});

test('призванный из крючка тика яда бьёт своими таймерами и зонами в полную силу, а чужие таймеры того же крючка молчат', () => {
  const bite = (s: Sim, me: Actor): void => { s.combat.hit(s.hero.actor(), plain({ base: 1, kind: 'zone' }), { source: me.id, team: me.team, x: me.x, z: me.z }); };
  const s = arena({ extra: [{ perks: {
    own: { equip(it, me) { it.after(0.1, 'own', { owner: me.id }); it.addZone({ def: 'try', owner: me.id, team: 'foe', x: 0, z: 0, shape: { r: 1 }, hitAt: it.w.time + 0.2, until: it.w.time + 0.3, blow: plain({ base: 2, kind: 'zone' }) }); }, timer: (it, me) => { bite(it, me); if (it.w.time < 3) it.after(0.5, 'own', { owner: me.id }); } },
    call: { taken(it, me, p, h) { if (h.blow.kind !== 'status' || p.data.done) return; p.data.done = 1; it.addPerk(dummy(it, 7), 'own'); it.after(0.1, 'call', { owner: me.id }); }, timer: bite },
  } }] }), a = dummy(s);
  s.addPerk(a, 'call');
  s.combat.status(a, status({ id: 'poison' }), 0, 10);
  const got = run(s, 3).filter((e) => e.type === 'hit' && e.target === s.w.hero.id);
  assert.ok(got.length >= 5 && got.every((e) => e.type === 'hit' && !e.secondary && e.source !== a.id));
  assert.deepEqual([...new Set(got.map((e) => e.type === 'hit' && e.amount))].sort(), [1, 2]);
});
