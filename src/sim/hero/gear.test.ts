import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PerkBehaviour } from '../../core/hooks.ts';
import { data } from '../../data/index.ts';
import { quiet } from '../examples/fight.ts';
import { createSim } from '../sim.ts';
import { arena, item, probe, run, strike, wear } from './probe.test.ts';

const near = (a: number, b: number, eps = 1e-6): void => assert.ok(Math.abs(a - b) <= eps, `${a} вместо ${b}`);

test('здоровье 100 × комплект × рост Силы × редкость, сразу после смены', () => {
  const s = arena(), me = s.hero.actor();
  wear(s, 'armor', 'shell', 20);
  near(me.maxHp, 260);
  near(me.hp, 260);
  wear(s, 'armor', 'cloak', 40, 'legendary');
  near(me.maxHp, 440);
  run(s, 1);
  near(me.maxHp, 440);
});

test('смена брони сохраняет долю здоровья, туда и обратно без прибыли; полное остаётся полным', () => {
  const s = arena(), me = s.hero.actor(), cloak = s.w.profile.worn.armor;
  const shell = item(s, 'armor', 'shell', 33).uid;
  for (const uid of [shell, cloak]) { s.command({ type: 'equip', uid }); assert.equal(me.hp, me.maxHp); }
  me.hp = 1;
  const share = me.hp / me.maxHp;
  for (let n = 0; n < 500; n++) for (const uid of [shell, cloak]) {
    s.command({ type: 'equip', uid });
    assert.ok(me.hp > 0);
    near(me.hp / me.maxHp, share, 1e-9);
  }
  near(me.hp, 1, 1e-9);
});

test('смена при 1 здоровье на слабую броню не убивает', () => {
  const s = arena(), me = s.hero.actor();
  me.hp = 1;
  wear(s, 'armor', 'mantle');
  run(s, 5);
  assert.ok(me.hp > 0 && me.hp < 1);
  assert.equal(s.w.run.tries, 3);
});

test('запас сохраняет долю', () => {
  const s = arena(), h = s.w.hero;
  assert.deepEqual([h.ammo, h.ammoMax], [12, 12]);
  h.ammo = 6;
  wear(s, 'ranged', 'crossbow');
  assert.deepEqual([h.ammo, h.ammoMax], [4, 8]);
  wear(s, 'ranged', 'sling');
  assert.deepEqual([h.ammo, h.ammoMax], [2.5, 5]);
});

test('запас в бою: меньшее из доли и прежнего числа, перекладыванием зарядов не добыть; вне боя доля', () => {
  const s = arena(), h = s.w.hero, bow = s.w.profile.worn.ranged, sling = item(s, 'ranged', 'sling').uid;
  const swap = (uid: string): void => s.command({ type: 'equip', uid });
  h.ammo = 2;
  s.w.hero.combatUntil = s.w.time + 9;
  swap(sling);
  near(h.ammo, 2 / 12 * 5);
  h.ammo = 2;
  swap(bow);
  assert.deepEqual([h.ammo, h.ammoMax], [2, 12]);
  h.combatUntil = 0;
  h.ammo = 6;
  swap(sling);
  swap(bow);
  assert.equal(h.ammo, 6);
});

test('в бою можно менять оружие, броню нельзя', () => {
  const s = arena(), armor = s.w.profile.worn.armor;
  const shell = item(s, 'armor', 'shell').uid, axe = item(s, 'melee', 'axe').uid, bow2 = item(s, 'ranged', 'crossbow').uid;
  strike(s, 1);
  run(s, 1);
  const seen = run(s, 1, { commands: [{ type: 'equip', uid: shell }, { type: 'equip', uid: axe }, { type: 'equip', uid: bow2 }] });
  assert.deepEqual(seen.filter((e) => e.type === 'denied'), [{ type: 'denied', what: 'equip' }]);
  assert.deepEqual(s.w.profile.worn, { melee: axe, ranged: bow2, armor });
  run(s, 190);
  s.command({ type: 'equip', uid: shell });
  assert.equal(s.w.profile.worn.armor, shell);
});

test('надеть можно только из сумки', () => {
  const s = arena(), before = { ...s.w.profile.worn }, axe = item(s, 'melee', 'axe');
  s.w.profile.chest.push(s.w.profile.bag.pop()!);
  s.command({ type: 'equip', uid: axe.uid });
  s.command({ type: 'equip', uid: 'нет' });
  assert.deepEqual(s.w.profile.worn, before);
});

test('смена ближнего оружия обрывает удар, дальнего нет', () => {
  const s = arena(), me = s.hero.actor();
  run(s, 3, { pressed: ['melee'] });
  wear(s, 'ranged', 'crossbow');
  assert.ok(me.action);
  wear(s, 'melee', 'axe');
  assert.equal(me.action, null);
});

test('черты: оставшаяся вещь не переодевается и помнит счётчики, снятая молчит, перезарядка идёт в сумке', () => {
  const calls: string[] = [];
  const watch: PerkBehaviour = { equip(_s, _m, p) { calls.push(`+${p.from}`); }, unequip(_s, _m, p) { calls.push(`-${p.from}`); } };
  const s = quiet({ extra: [probe, { perks: { 'legend.try-axe': watch } }] }), me = s.hero.actor();
  const sword = s.w.profile.worn.melee, it = item(s, 'melee', 'axe'), axe = it.uid;
  it.legend = 'try-axe';
  s.command({ type: 'equip', uid: axe });
  const perk = () => me.perks.find((p) => p.id === 'legend.try-axe');
  perk()!.data.count = 2;
  s.cooldown(`${axe}:try`, 5);
  wear(s, 'armor', 'shell');
  s.hero.refresh();
  assert.equal(perk()!.data.count, 2);
  assert.deepEqual(calls, [`+${axe}`]);
  s.command({ type: 'equip', uid: sword });
  assert.equal(perk(), undefined);
  assert.deepEqual(calls, [`+${axe}`, `-${axe}`]);
  run(s, 290);
  assert.ok(!s.ready(`${axe}:try`));
  run(s, 11);
  assert.ok(s.ready(`${axe}:try`));
});

test('Сила героя: среднее трёх вещей без округления', () => {
  const s = arena();
  wear(s, 'melee', 'axe', 5);
  wear(s, 'armor', 'shell', 8);
  near(s.hero.power(), 14 / 3);
});

// ───────────── Комплекты

test('у всех восьми комплектов есть черта, бег по таблице', () => {
  assert.equal(Object.keys(data.armor).length, 8);
  for (const id of Object.keys(data.armor)) {
    const s = arena(), me = s.hero.actor(), it = wear(s, 'armor', id);
    assert.ok(me.perks.some((p) => p.id === `kit.${id}` && p.from === it.uid), id);
    run(s, 10, { moveX: 1 });
    const x = me.x;
    run(s, 10, { moveX: 1 });
    near(me.x - x, (5.2 * (1 + data.armor[id].move)) / 6);
  }
});

test('стёганка: третий заряд копится за своё время и пропадает со снятой', () => {
  const s = arena(), h = s.w.hero, cloak = s.w.profile.worn.armor, jacket = wear(s, 'armor', 'jacket').uid;
  run(s, 1);
  assert.equal(h.dodge.charges, 2);
  run(s, 151);
  assert.equal(h.dodge.charges, 3);
  s.command({ type: 'equip', uid: cloak });
  run(s, 1);
  assert.equal(h.dodge.charges, 2);
  s.command({ type: 'equip', uid: jacket });
  run(s, 140);
  assert.equal(h.dodge.charges, 2);
});

test('стёганка с начала вылазки: три заряда сразу', () => {
  const s = arena();
  wear(s, 'armor', 'jacket');
  assert.equal(createSim(s.w.run, s.w.profile).w.hero.dodge.charges, 3);
});

test('панцирь: тяжёлый удар не сбивает', () => {
  const s = arena();
  wear(s, 'armor', 'shell');
  run(s, 1);
  strike(s, 1, { heavy: 1 });
  run(s, 1);
  assert.equal(s.w.hero.downUntil, 0);
});

test('кольчуга: от урона отбрасывает врагов в 3 м, раз в 8 с, впустую не тратится, от тиков не звонит', () => {
  const s = arena();
  wear(s, 'armor', 'chain');
  strike(s, 1);
  assert.ok(!run(s, 30).some((e) => e.type === 'cue'));
  const close = s.ai.spawn('dummy', 2, 0), far = s.ai.spawn('dummy', 0, 6);
  for (const a of [close, far]) a.hp = a.maxHp = 100;
  strike(s, 1, { status: 1 });
  assert.ok(!run(s, 30).some((e) => e.type === 'cue'));
  strike(s, 1);
  assert.ok(run(s, 60).some((e) => e.type === 'cue' && e.id === 'kit.chain'));
  assert.ok(close.x > 3.7 && close.x < 4.3, String(close.x));
  assert.deepEqual([close.hp, far.hp, far.z], [100, 100, 6]);
  s.place(close, 2, 0);
  strike(s, 1);
  assert.ok(!run(s, 380).some((e) => e.type === 'cue'));
  run(s, 45);
  strike(s, 1);
  assert.ok(run(s, 1).some((e) => e.type === 'cue'));
});

test('куртка: запас +25%, доля та же', () => {
  const s = arena(), h = s.w.hero;
  h.ammo = 6;
  wear(s, 'armor', 'hunter');
  assert.deepEqual([h.ammo, h.ammoMax], [7.5, 15]);
  wear(s, 'ranged', 'sling');
  assert.deepEqual([h.ammo, h.ammoMax], [3, 6]);
});

test('роба травника: зелье через 20 с', () => {
  const s = arena(), me = s.hero.actor();
  wear(s, 'armor', 'herbalist');
  run(s, 1);
  me.hp = 1;
  run(s, 1, { pressed: ['potion'] });
  near(s.w.cooldowns.potion.ready - s.w.cooldowns.potion.from, 20);
});

test('шахтёрская роба: урон по площади −20%, обычный как был, свет шире', () => {
  const s = arena(), me = s.hero.actor();
  wear(s, 'armor', 'miner');
  run(s, 1);
  assert.ok(me.mods.light > 0);
  let hp = me.hp;
  strike(s, 10, { area: 1 });
  run(s, 30);
  near(hp - me.hp, 8);
  hp = me.hp;
  strike(s, 10);
  run(s, 1);
  near(hp - me.hp, 10);
});

test('мантия: артефакты на 15% быстрее', () => {
  const s = arena();
  wear(s, 'armor', 'mantle');
  s.w.profile.artifactSlots[0] = 'bell';
  run(s, 1);
  run(s, 1, { pressed: ['art1'] });
  const c = s.w.cooldowns['artifact:bell'];
  near(c.ready - c.from, data.artifacts.bell.cooldown * 0.85);
});
