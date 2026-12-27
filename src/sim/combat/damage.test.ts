import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shape, status } from '../../core/make.ts';
import type { Actor, Mods } from '../../core/types.ts';
import { charmFactor, foeDamage, foeHealth, growth, xpToNext } from '../../data/formulas.ts';
import type { Sim } from '../../core/api.ts';
import type { PerkBehaviour } from '../../core/hooks.ts';
import { quiet } from '../examples/fight.ts';
import { loadSim } from '../sim.ts';
import { arena, dummy, mine, near, plain, run, theirs } from './probe.test.ts';

const with_ = (set: (m: Mods) => void): PerkBehaviour => ({ mods: (_s, _me, _p, m) => set(m) });
/** Hero with bonuses: a trait, one tick so they gather. */
function hero(set: (m: Mods) => void, more: PerkBehaviour = {}): Sim {
  const s = arena({ extra: [{ perks: { buff: { ...with_(set), ...more } } }] });
  s.addPerk(s.hero.actor(), 'buff');
  run(s, 1 / 60);
  return s;
}
function power(s: Sim, n: number): void { for (const it of s.w.profile.bag) it.power = n; }

test('growth: +20 Power doubles, +1 is 3.5%, rarity, xp to level', () => {
  assert.ok(near(growth(40) / growth(20), 2) && near(growth(1), 1.035, 1e-3));
  assert.ok(near(xpToNext(1), 100) && near(xpToNext(3), 134.56));
  const s = arena(), a = dummy(s), sword = s.hero.weapon('melee')!, bow = s.hero.weapon('ranged')!;
  const b = plain({ scale: 'melee', base: 10 });
  sword.power = 0;
  assert.ok(near(s.combat.hit(a, b, mine(s)), 10));
  sword.power = 20;
  assert.ok(near(s.combat.hit(a, b, mine(s)), 20));
  sword.rarity = 'rare';
  assert.ok(near(s.combat.hit(a, b, mine(s)), 21.2));
  sword.rarity = 'legendary';
  assert.ok(near(s.combat.hit(a, b, mine(s)), 22));
  bow.power = 40;
  assert.ok(near(s.combat.hit(a, plain({ scale: 'ranged', base: 10 }), mine(s)), 40), 'bow grows from its own Power');
});

test('growth: flash and artifacts by hero Power with charms, foe by its own, level danger by level', () => {
  const s = arena(), a = dummy(s), me = s.hero.actor();
  power(s, 45);
  assert.ok(near(s.combat.hit(a, plain({ scale: 'hero', base: 10 }), mine(s)), 10 * growth(45) * charmFactor(45)));
  const foe = dummy(s, 4, 0, { power: 30 });
  me.hp = me.maxHp = 1e5;
  assert.ok(near(s.combat.hit(me, plain({ scale: 'foe', base: 10 }), theirs({ source: foe.id })), 10 * foeDamage(30)));
  me.safeUntil = 0;
  assert.ok(near(s.combat.hit(me, plain({ scale: 'foe', base: 10 }), theirs()), 10 * foeDamage(1)));
  me.safeUntil = 0;
  // The hero's trap and self-hit scale like foe damage, not like a weapon.
  assert.ok(near(s.combat.hit(a, plain({ scale: 'foe', base: 10 }), mine(s)), 10 * foeDamage(1)));
  assert.ok(near(s.combat.hit(me, plain({ scale: 'melee', base: 10 }), { source: me.id, team: 'none', x: 1, z: 0 }), 10 * foeDamage(1)));
  assert.ok(near(foeHealth(45), growth(45) * (1 + 0.45 * 24 / 54)));
});

test('kinds add within and multiply among themselves, damage sum up to +100%', () => {
  const s = hero((m) => { m.damage += 0.2; m.meleeDamage += 0.1; m.areaDamage += 0.3; }, { dealing: (_s, _me, _p, h) => { h.add += 0.1; h.cond += 0.2; h.cond += 0.3; h.mul *= 2; } });
  const a = dummy(s);
  assert.ok(near(s.combat.hit(a, plain({ scale: 'foe', base: 10 }), mine(s)), 10 * foeDamage(1) * 1.4 * 1.5 * 2));
  assert.ok(near(s.combat.hit(a, plain({ scale: 'foe', base: 10, area: true, kind: 'ranged' }), mine(s)), 10 * foeDamage(1) * 1.6 * 1.5 * 2));
  assert.equal(s.combat.hit(a, plain({ base: 10 }), mine(s)), 10, 'a ready number gets no bonuses');
  const many = hero(() => {}, { dealing: (_s, _me, _p, h) => { h.cond += 0.7; h.cond += 0.7; } });
  assert.ok(near(many.combat.hit(dummy(many), plain({ scale: 'foe', base: 10 }), mine(many)), 20 * foeDamage(1)), '“conditional” also up to +100%');
  const big = hero((m) => { m.damage += 0.8; m.meleeDamage += 0.8; });
  assert.ok(near(big.combat.hit(dummy(big), plain({ scale: 'foe', base: 10 }), mine(big)), 20 * foeDamage(1)));
});

test('crit: 5% chance and ×1.5, caps 40% and ×2', () => {
  const share = (s: Sim): { rate: number; mul: number } => {
    const a = dummy(s, 3, 0, { hp: 1e9, maxHp: 1e9 });
    let crits = 0, mul = 0;
    for (let i = 0; i < 20000; i++) { const got = s.combat.hit(a, plain({ scale: 'foe', base: 10, critBonus: 0 }), mine(s)) / (10 * foeDamage(1)); if (got > 1.01) { crits++; mul = got; } }
    return { rate: crits / 20000, mul };
  };
  const base = share(arena());
  assert.ok(Math.abs(base.rate - 0.05) < 0.01 && near(base.mul, 1.5, 1e-6));
  const top = share(hero((m) => { m.critChance += 3; m.critMul += 3; }));
  assert.ok(Math.abs(top.rate - 0.4) < 0.015 && near(top.mul, 2, 1e-6));
});

test('stat caps: strikes, shots, run, cooldown, roll, potion', () => {
  const s = hero((m) => { for (const k of ['attackSpeed', 'shotSpeed', 'move', 'artifactRate', 'dodgeRate', 'taken'] as const) m[k] = 5; m.potionFlat = 99; }), m = s.hero.actor().mods;
  assert.deepEqual([m.attackSpeed, m.shotSpeed, m.move, m.artifactRate, m.taken, m.potionFlat], [0.5, 0.5, 0.3, 0.4, 0.6, 10]);
  assert.ok(near(1 / (1 + m.dodgeRate), 0.6));
});

test('damage reduction at most 60% including perk multipliers; foe shield is not affected', () => {
  const s = hero((m) => { m.taken += 0.5; }, { taking: (_s, _me, _p, h) => { h.mul *= 0.5; } }), me = s.hero.actor();
  assert.ok(near(s.combat.hit(me, plain({ base: 10 }), theirs()), 4));
  const a = dummy(s);
  s.addPerk(a, 'buff');
  a.mods.taken = 0;
  assert.ok(near(s.combat.hit(a, plain({ base: 10 }), mine(s)), 5));
  a.mods.taken = 0.9;
  assert.ok(near(s.combat.hit(a, plain({ base: 10 }), mine(s)), 2));
});

test('area: first five full, then −15% each, minimum 40%; no falloff without the area mark', () => {
  const s = arena(), list = Array.from({ length: 12 }, (_, i) => dummy(s, 2 + i, 0));
  const hurt = (area: boolean): number[] => { s.combat.strike(shape({ r: 30 }), 0, 0, 0, plain({ area }), mine(s)); return list.map((a) => { const d = Math.floor(1000 - a.hp + 0.5); a.hp = 1000; return d; }); };
  assert.deepEqual(hurt(true), [100, 100, 100, 100, 100, 85, 70, 55, 40, 40, 40, 40]);
  assert.deepEqual(hurt(false), list.map(() => 100));
});

test('one shot: shards and bounces together up to 120% per target, another shot and another target count apart', () => {
  const s = arena(), a = dummy(s), b = dummy(s, 4, 0), arrow = plain({ kind: 'ranged', scale: 'foe', base: 100 }), unit = 100 * foeDamage(1);
  const shoot = (target = a, swing = 900, mul = 1, o = arrow): number => s.combat.hit(target, o, mine(s, { swing, mul })) / unit;
  assert.ok(near(shoot(), 1));
  assert.ok(near(shoot(a, 900, 0.6, { ...arrow, secondary: true }), 0.2));
  assert.ok(near(shoot(a, 900, 0.6), 0));
  assert.ok(near(shoot(b, 900, 0.6), 0.6));
  assert.ok(near(shoot(a, 901), 1));
  // Fan: five arrows at 45% give 120%, not 225% and not 54%.
  let fan = 0;
  for (let i = 0; i < 5; i++) fan += shoot(a, 902, 0.45);
  assert.ok(near(fan, 1.2));
  // A drawn shot is bigger itself: the cap is from it.
  assert.ok(near(shoot(a, 903, 2.2) + shoot(a, 903, 1.32), 2.64));
  // A disc hits out and back in full if it declared the full damage.
  const disc = s.ranged.fire({ def: 'disc', owner: s.w.hero.id, team: 'hero', x: 0, z: 5, face: 0, speed: 1, blow: arrow, data: { full: 2 } });
  const pass = (): number => s.combat.hit(a, arrow, mine(s, { swing: 904, via: disc.id })) / unit;
  assert.ok(near(pass(), 1) && near(pass(), 1) && near(pass(), 0.4));
  // A melee swing isn't subject to the rule.
  const fresh = dummy(s);
  assert.equal(s.combat.hit(fresh, plain(), mine(s, { swing: 905 })) + s.combat.hit(fresh, plain(), mine(s, { swing: 905 })), 200);
});

test('health share: 40% for normal, 10% elite, 6% guard and boss once per 12 s, bonuses do not apply', () => {
  const s = hero((m) => { m.damage += 1; }), b = plain({ scale: 'percent', base: 0.9, kind: 'hazard' });
  const got = (rank: 'plain' | 'elite' | 'guard' | 'boss'): number => s.combat.hit(dummy(s, 3, 0, { rank }), b, mine(s));
  assert.deepEqual([got('plain'), got('elite'), got('guard'), got('boss')], [400, 100, 60, 60]);
  assert.ok(near(s.combat.hit(dummy(s), { ...b, base: 0.25 }, mine(s)), 250));
  const guard = dummy(s, 5, 5, { rank: 'guard' });
  assert.equal(s.combat.hit(guard, b, mine(s)), 60);
  run(s, 11.9);
  assert.equal(s.combat.hit(guard, b, mine(s)), 0);
  run(s, 0.1);
  assert.equal(s.combat.hit(guard, b, mine(s)), 60);
  const small = dummy(s);
  s.combat.kill(small, 0, 'fall');
  assert.ok(small.dead, 'the chasm kills a small one outright');
});

test('flash at most once per 8 s', () => {
  const s = arena(), h = s.w.hero;
  h.flash = 100;
  assert.ok(s.enchants.flash());
  run(s, 7.9);
  h.flash = 100;
  assert.ok(!s.enchants.flash());
  run(s, 0.2);
  assert.ok(s.enchants.flash());
});

test('healing: hits 2% per second, all together 5%, potion and campfire free, foes uncapped', () => {
  const s = arena(), me = s.hero.actor();
  me.maxHp = 1000;
  me.hp = 100;
  // hero recalculates health from the hero's armor, so measure within one tick and in fractions.
  assert.ok(near(s.combat.heal(me, 15, 'hit') + s.combat.heal(me, 15, 'hit'), 20));
  assert.ok(near(s.combat.heal(me, 100, 'zone'), 30));
  assert.equal(s.combat.heal(me, 100, 'regen') + s.combat.heal(me, 100, 'other'), 0);
  assert.equal(s.combat.heal(me, 200, 'potion'), 200);
  assert.equal(s.combat.heal(me, 1e9, 'rest'), 650);
  assert.equal(me.hp, 1000);
  const foe = dummy(s, 3, 0, { hp: 100 });
  assert.equal(s.combat.heal(foe, 500, 'hit'), 500);
  me.hp = 0;
  assert.equal(s.combat.heal(me, 50, 'potion'), 0, 'does not heal the dead');
});

test('healing: no 1 s window exceeds the cap, a spark gives its whole 6%', () => {
  const s = arena(), me = s.hero.actor(), healed: number[] = [];
  me.hp = me.maxHp * 0.1;
  for (let i = 0; i < 300; i++) { run(s, 1 / 60); const hp = me.hp; if (i % 7 === 0) s.combat.heal(me, me.maxHp * 0.011, 'hit'); healed.push((me.hp - hp) / me.maxHp); }
  for (let i = 0; i + 60 <= healed.length; i++) assert.ok(healed.slice(i, i + 60).reduce((a, b) => a + b, 0) <= 0.02 + 1e-9);
  assert.ok(healed.reduce((a, b) => a + b, 0) > 0.09);
  run(s, 1);
  const hp = me.hp;
  assert.ok(near(s.combat.heal(me, me.maxHp * 0.06, 'spark'), me.maxHp * 0.05));
  run(s, 1.1);
  assert.ok(near(me.hp - hp, me.maxHp * 0.06));
});

test("shield: absorbs, expires, a weak one does not replace a strong one, flash puts out a foe's shield", () => {
  const s = arena(), a = dummy(s);
  s.combat.shield(a, 150, 1);
  s.combat.shield(a, 20, 9);
  assert.equal(s.combat.hit(a, plain(), mine(s)), 0);
  assert.equal(s.combat.hit(a, plain(), mine(s)), 50);
  s.combat.shield(a, 70, 1);
  run(s, 1.1);
  assert.equal(a.shield, 0);
  s.combat.shield(a, 500, 9);
  assert.equal(s.combat.hit(a, plain({ kind: 'flash' }), mine(s)), 100);
  assert.equal(a.shield, 0);
});

test('push in meters, pull does not overshoot, does not move guard or boss', () => {
  const s = arena(), a = dummy(s, 3), b = dummy(s, 0, 4), boss = dummy(s, -4, 0, { rank: 'boss' });
  s.combat.hit(a, plain({ push: 2 }), mine(s));
  s.combat.hit(b, plain({ push: -9 }), mine(s, { z: 1 }));
  s.combat.hit(boss, plain({ push: 2 }), mine(s));
  run(s, 1.5);
  assert.ok(near(a.x, 5, 0.01), `${a.x}`);
  assert.ok(b.z > 1.4 && b.z < 2.2, `${b.z}`);
  assert.equal(boss.x, -4);
});

test('after a hit 0.35 s rest: no direct damage, pools and statuses yes; ward blocks all', () => {
  const s = arena(), me = s.hero.actor(), hit = plain({ base: 5 }), pool = plain({ base: 5, kind: 'zone' });
  assert.equal(s.combat.hit(me, hit, theirs()), 5);
  assert.equal(s.combat.hit(me, hit, theirs()), 0);
  assert.equal(s.combat.hit(me, pool, theirs()), 5);
  run(s, 0.37);
  assert.equal(s.combat.hit(me, hit, theirs()), 5);
  run(s, 0.4);
  me.wardUntil = s.w.time + 1;
  assert.equal(s.combat.hit(me, hit, theirs()) + s.combat.hit(me, pool, theirs()) + s.combat.hit(me, plain({ kind: 'status' }), theirs()), 0);
});

test('roll: dodges only in the first 0.25 s, cancelled hits do not count as hit', () => {
  const s = arena({ extra: [{ perks: { spy: { dodgeThrough: (_s, _me, p) => { p.data.n = (p.data.n ?? 0) + 1; } } } }] }), me = s.hero.actor(), circle = shape({ r: 5 });
  s.addPerk(me, 'spy');
  const perk = me.perks.find((p) => p.id === 'spy')!;
  s.nav.dash(me, 4, 0, 0.38, true);
  me.safeUntil = s.w.time + 5;
  assert.equal(s.combat.strike(circle, 0, 0, 0, plain(), theirs()), 0);
  assert.equal(perk.data.n, 1);
  me.drive!.t = 0.3;
  assert.equal(s.combat.strike(circle, 0, 0, 0, plain(), theirs()), 0);
  assert.equal(perk.data.n, 1);
  dummy(s, 1, 0, { safeUntil: 1e9 });
  dummy(s, 2, 0);
  assert.equal(s.combat.strike(circle, 0, 0, 0, plain(), mine(s)), 1);
});

test('layers, sides, dead', () => {
  const s = arena(), a = dummy(s), can = (o = {}): boolean => s.combat.canHit('hero', a, plain(o));
  assert.ok(can());
  a.layer = 'air';
  assert.ok(!can() && can({ hitsAir: true }));
  a.layer = 'under';
  assert.ok(!can({ hitsAir: true }));
  a.layer = 'ground';
  assert.ok(!s.combat.canHit('foe', a, plain()) && s.combat.canHit('none', a, plain()));
  s.combat.kill(a, 0, 'x');
  assert.ok(!can());
});

test('shared health: damage, threshold and invulnerability on the shared body, one reward', () => {
  const s = arena(), body = dummy(s, 3, 0, { rank: 'guard', hpFloor: 400 }), twin = dummy(s, 4, 0, { rank: 'guard', body: body.id });
  assert.equal(s.combat.hit(twin, plain(), mine(s)), 100);
  assert.equal(body.hp, 900);
  body.wardUntil = s.w.time + 1;
  assert.equal(s.combat.hit(twin, plain(), mine(s)), 0);
  body.wardUntil = 0;
  assert.equal(s.combat.hit(twin, plain({ base: 1e6 }), mine(s)), 500);
  assert.equal(body.hp, 400, 'exactly the threshold');
  assert.equal(s.combat.heal(twin, 50, 'other'), 50);
  body.hpCap = 460;
  assert.equal(s.combat.heal(body, 50, 'other'), 10, 'not above the last phase threshold');
  body.hpFloor = 0;
  const kills = (s.combat.hit(twin, plain({ base: 1e6 }), mine(s)), s.events.filter((e) => e.type === 'kill'));
  assert.ok(body.dead && twin.dead);
  assert.deepEqual(kills.map((e) => [e.reward, e.charge]), [[1, 1], [0, 0]]);
});

test('hooks run in order, a lethal hit can be cancelled, one death', () => {
  const log: string[] = [];
  const names = ['dealing', 'taking', 'dealt', 'taken', 'lethal', 'died', 'kill'] as const;
  const spy = (who: string): PerkBehaviour => Object.fromEntries(names.map((n) => [n, () => { log.push(`${who}.${n}`); }]));
  const s = arena({ extra: [{ perks: { me: spy('me'), foe: spy('foe'), save: { lethal: (_s, a) => { a.hp = 1; } } } }] }), a = dummy(s);
  s.addPerk(s.hero.actor(), 'me');
  s.addPerk(a, 'foe');
  s.addPerk(a, 'save');
  const hit = (): void => { s.combat.hit(a, plain({ scale: 'foe', base: 1e6 }), mine(s)); };
  hit();
  assert.equal(a.hp, 1);
  s.dropPerk(a, 'save');
  log.length = 0;
  hit();
  assert.deepEqual(log, ['me.dealing', 'foe.taking', 'me.dealt', 'foe.taken', 'foe.lethal', 'foe.died', 'me.kill']);
  hit();
  const kills = s.events.filter((e) => e.type === 'kill');
  assert.equal(kills.length, 1);
  assert.equal(kills[0].source, s.w.hero.id);
});

test('death: a windup does not fire, a fired pool stays and hits with old power, a load does not change it', () => {
  const extra = { extra: [{ perks: { rage: with_((m) => { m.damage += 0.5; }) } }] };
  // Map untouched: otherwise loading won't accept it.
  const s = quiet(extra), a = dummy(s, 3, 0, { power: 40 }), me = s.hero.actor();
  s.addPerk(a, 'rage');
  run(s, 1 / 60);
  const b = plain({ scale: 'foe', base: 1 }), circle = { r: 3 };
  a.action = { id: 'x', step: 0, phase: 'windup', t: 0, windup: 1, total: 2, speed: 1, held: 0, area: 1, power: 1, swing: 777, face: 0, x: 0, z: 0, zone: 0, data: {} };
  const own = { owner: a.id, team: 'foe' as const, x: 0, z: 0, shape: circle, blow: b, swing: 777 };
  const warn = s.addZone({ ...own, def: 'warn', hitAt: s.w.time + 1 }), pool = s.addZone({ ...own, def: 'fire', every: 0.5, until: s.w.time + 9 }), other = s.addZone({ ...own, def: 'warn', swing: 5, hitAt: s.w.time + 5 });
  s.combat.kill(a, me.id, 'x');
  assert.deepEqual([warn.dead, pool.dead, other.dead], [true, false, false]);
  a.action = null;
  const want = foeDamage(40) * 1.5, amounts: number[] = [], again = loadSim(s.save(), extra);
  for (const e of [...run(s, 0.6), ...run(again, 0.6)]) if (e.type === 'hit') amounts.push(e.amount);
  assert.ok(amounts.length === 4 && amounts.every((n) => near(n, want)), amounts.join());
});

test('item: hit share reaches, invulnerable and distant do not count', () => {
  const got: number[] = [];
  const s = arena({ extra: [{ props: { bell: { hit: (_s, _p, h) => { got.push(h.mul, h.amount); } } } }] });
  s.level.prop('bell', 1, 0);
  s.level.prop('bell', 9, 0);
  assert.equal(s.combat.strike(shape({ r: 3 }), 0, 0, 0, plain(), mine(s, { mul: 0.3 })), 0);
  assert.deepEqual(got, [0.3, 30]);
});

test('Light does not land in fire twice', () => {
  const s = arena(), a = dummy(s);
  s.combat.status(a, status({ id: 'light', time: 60 }), 0, 0);
  assert.ok(near(s.combat.hit(a, plain({ statuses: [status({ id: 'fire' })] }), mine(s)), 110));
  a.hp = 1000;
  run(s, 3.2);
  assert.ok(near(1000 - a.hp, 33));
});

test('a projectile bakes growth and bonuses: item swap and owner death in flight do not change damage', () => {
  const extra = { extra: [{ perks: { rage: with_((m) => { m.rangedDamage += 0.5; }), cond: { dealing: (_s, _me, _p, h) => { h.cond += 1; } } } satisfies Record<string, PerkBehaviour> }] };
  const fly = (change: (s: Sim, foe: Actor) => void, mineShot: boolean): number => {
    const s = arena(extra), me = s.hero.actor(), foe = dummy(s, mineShot ? 6 : -6, 0, { power: 20 }), owner = mineShot ? me : foe;
    s.addPerk(owner, 'rage');
    run(s, 1 / 60);
    s.ranged.fire({ def: 'try', owner: owner.id, team: owner.team, x: owner.x, z: owner.z, face: 0, speed: 20, blow: plain({ kind: 'ranged', scale: mineShot ? 'ranged' : 'foe', base: 1 }) });
    change(s, foe);
    const hit = run(s, 1).find((e) => e.type === 'hit');
    return hit?.type === 'hit' ? hit.amount : 0;
  };
  assert.ok(near(fly((s) => { s.hero.weapon('ranged')!.power = 100; s.dropPerk(s.hero.actor(), 'rage'); }, true), growth(1) * 1.5));
  assert.ok(near(fly((s, foe) => { s.addPerk(foe, 'cond'); s.combat.kill(foe, 0, 'x'); }, false), foeDamage(20) * 1.5), "dead one's hook is silent");
  assert.ok(near(fly((s, foe) => { s.addPerk(foe, 'cond'); }, false), foeDamage(20) * 3), "living one's hook acts");
});

test('a baked number beats the source power, same sum cap for bonuses', () => {
  const s = arena(), a = dummy(s), b = plain({ kind: 'ranged', scale: 'ranged', base: 10 });
  assert.ok(near(s.combat.hit(a, b, mine(s, { grown: 3, add: 0.4 })), 42));
  assert.ok(near(s.combat.hit(a, b, mine(s, { grown: 3, add: 7 })), 60));
  assert.ok(near(s.combat.hit(a, plain({ base: 10 }), mine(s, { grown: 1, add: 0.4 })), 10));
});

test('fall: roll and post-hit rest do not save, full protection does', () => {
  const s = arena({ extra: [{ perks: { spy: { dodgeThrough: (_s, _me, p) => { p.data.n = 1; } } } }] }), me = s.hero.actor();
  const fall = plain({ tag: 'fall', kind: 'hazard', scale: 'percent', base: 0.1, secondary: true, hitsAir: true }), from = theirs({ team: 'none' });
  s.addPerk(me, 'spy');
  s.nav.dash(me, 4, 0, 0.38, true);
  me.safeUntil = s.w.time + 5;
  assert.equal(s.combat.hit(me, { ...fall, tag: 'spikes' }, from), 0);
  const perk = me.perks.find((p) => p.id === 'spy')!;
  assert.equal(perk.data.n, 1);
  perk.data.n = 0;
  assert.ok(near(s.combat.hit(me, fall, from), me.maxHp * 0.1));
  me.wardUntil = s.w.time + 1;
  assert.equal(s.combat.hit(me, fall, from), 0);
  assert.equal(perk.data.n, 0);
});

test('rolling into a real chasm costs 10% health', () => {
  const s = arena(), me = s.hero.actor();
  s.map.grounds.push({ kind: 'pit', x: 4, z: 0, hw: 2.5, hd: 6, face: 0, level: 0 });
  s.nav.dash(me, 4, 0, 0.38, true);
  me.safeUntil = s.w.time + 5;
  const seen = run(s, 1.5);
  assert.ok(seen.some((e) => e.type === 'fall'));
  assert.ok(near(me.hp, me.maxHp * 0.9), `${me.hp} of ${me.maxHp}`);
});

test("a dead one's pool and timer hit with its power, even if the pool comes from a projectile after death", () => {
  const pool = plain({ scale: 'foe', base: 1, kind: 'zone' }), s = arena({ extra: [{
    shots: { jar: { end: (it, o) => { it.addZone({ def: 'try', owner: o.owner, team: o.team, x: 0, z: 0, shape: { r: 3 }, hitAt: it.w.time + 0.3, until: it.w.time + 0.4, blow: pool }); } } },
    timers: { boom: (it, t) => { it.combat.hit(it.hero.actor(), pool, { source: t.owner, team: 'none', x: 1, z: 0 }); } },
  }] });
  const throwJar = (id: number): void => { s.ranged.fire({ def: 'jar', owner: id, team: 'foe', x: 9, z: 9, face: 0, speed: 10, maxDist: 3, blow: plain({ scale: 'foe' }) }); };
  for (const start of [throwJar, (id: number) => { s.after(0.3, 'boom', { owner: id }); }]) {
    const a = dummy(s, 8, 0, { power: 45 });
    start(a.id);
    s.combat.kill(a, 0, 'x');
    const hit = run(s, 1).find((e) => e.type === 'hit');
    assert.ok(hit?.type === 'hit' && near(hit.amount, foeDamage(45)), `${hit?.type === 'hit' && hit.amount}`);
    assert.equal(s.w.mod.combat.ghosts.length, 0, 'memory of the dead one cleared');
  }
});

test('own-kind bonuses: artifacts and flash; negative sum not below −90%', () => {
  const s = hero((m) => { m.artifactDamage += 0.3; m.flashDamage += 0.6; m.meleeDamage -= 0.4; m.rangedDamage -= 5; }), a = dummy(s);
  const got = (kind: 'artifact' | 'flash' | 'melee' | 'ranged' | 'echo'): number => s.combat.hit(a, plain({ scale: 'foe', base: 10, kind }), mine(s)) / (10 * foeDamage(1));
  for (const [kind, want] of [['artifact', 1.3], ['flash', 1.6], ['melee', 0.6], ['ranged', 0.1], ['echo', 1]] as const) assert.ok(near(got(kind), want), kind);
});

test('health share: armor once, with perk multiplier at most 60%, vulnerability not above cap, cannot heal', () => {
  let mul = 1;
  const s = hero(() => {}, { taking: (_s, _me, _p, h) => { h.mul *= mul; } }), me = s.hero.actor();
  const got = (base: number, taken: number, m: number): number => { me.hp = me.maxHp; me.safeUntil = 0; me.mods.taken = taken; mul = m; return s.combat.hit(me, plain({ scale: 'percent', kind: 'hazard', base }), theirs()) / me.maxHp; };
  assert.ok(near(got(0.2, 0.5, 1), 0.1));
  assert.ok(near(got(0.2, 0.5, 0.5), 0.08), '75% together, we let 60% through');
  assert.ok(near(got(0.2, 0, 0.1), 0.08), 'one perk: same cap');
  assert.ok(near(got(0.8, 0.5, 1), 0.4), 'armor first, then cap');
  assert.ok(near(got(0.2, -0.5, 1), 0.3) && near(got(0.35, -0.5, 1), 0.4));
  assert.equal(got(0.2, 0, -1), 0);
  const a = dummy(s);
  a.mods.taken = 0.5;
  s.combat.hit(a, plain({ scale: 'percent', kind: 'hazard', base: 0.2, statuses: [status({ id: 'fire' })] }), mine(s));
  assert.ok(near(a.statuses[0].power * 3, 200 * 0.3), 'fire is counted before armor');
  const b = dummy(s);
  s.combat.hit(b, plain({ scale: 'percent', kind: 'hazard', base: 0.2, statuses: [status({ id: 'poison' })] }), mine(s, { mul: -1 }));
  assert.equal(b.statuses[0].power, 0, 'and never negative');
});

test('only a direct hit gives rest: pool and status do not', () => {
  const s = arena(), me = s.hero.actor();
  for (const kind of ['zone', 'status'] as const) s.combat.hit(me, plain({ base: 5, kind }), theirs());
  assert.ok(me.safeUntil <= s.w.time);
  assert.equal(s.combat.hit(me, plain({ base: 5 }), theirs()), 5);
  assert.ok(near(me.safeUntil - s.w.time, 0.35));
});

test('shield event: how much taken and whether broken; absorbed in the hit', () => {
  const s = arena(), a = dummy(s);
  s.combat.shield(a, 150, 9);
  for (let i = 0; i < 3; i++) s.combat.hit(a, plain(), mine(s));
  assert.deepEqual(s.events.filter((e) => e.type === 'shield').map((e) => e.type === 'shield' && [e.target, e.amount, e.broken]), [[a.id, 100, false], [a.id, 50, true]]);
  assert.deepEqual(s.events.filter((e) => e.type === 'hit').map((e) => e.type === 'hit' && [e.absorbed, e.amount]), [[100, 0], [50, 50], [0, 100]]);
});

test('push no farther than 5 m however many hits add up', () => {
  const s = arena(), a = dummy(s, 2);
  for (let i = 0; i < 4; i++) s.combat.hit(a, plain({ push: 3 }), mine(s));
  assert.ok(near(a.kx, 40));
  run(s, 2);
  assert.ok(near(a.x, 7, 0.02), `${a.x}`);
});

test('healing from hits is counted apart: other healing does not spend their 2%', () => {
  const s = arena(), me = s.hero.actor();
  me.maxHp = 1000;
  me.hp = 100;
  assert.ok(near(s.combat.heal(me, 25, 'zone'), 25));
  assert.ok(near(s.combat.heal(me, 90, 'hit'), 20));
  assert.equal(s.combat.heal(me, 90, 'hit'), 0);
  assert.ok(near(s.combat.heal(me, 90, 'regen'), 5));
});

test('an item inside an item hit gets its own hit, not the shared one', () => {
  const seen: number[] = [];
  const s = arena({ extra: [{ props: { bell: { hit: (it, p, h) => {
    if (p.x < 2) it.combat.strike(shape({ r: 0.5 }), 5, 0, 0, plain({ base: 7 }), mine(it));
    seen.push(h.amount);
  } } } }] });
  s.level.prop('bell', 1, 0);
  s.level.prop('bell', 5, 0);
  s.combat.strike(shape({ r: 2 }), 0, 0, 0, plain(), mine(s));
  assert.deepEqual(seen, [7, 100]);
});
