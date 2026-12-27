import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Content, Sim } from '../../core/api.ts';
import { blow } from '../../core/make.ts';
import type { StatusId } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { arena, near, run } from './probe.test.ts';

/** Hero with health fraction share drinks a potion. */
function sip(id: string, share = 0.1, o: Parameters<typeof arena>[1] = {}): Sim {
  const s = arena({}, o), me = s.hero.actor();
  s.w.profile.potion = id;
  me.hp = me.maxHp * share;
  run(s, 1, { pressed: ['potion'] });
  return s;
}
const share = (s: Sim): number => s.hero.actor().hp / s.hero.actor().maxHp;
const hurt = (s: Sim, kind: 'melee' | 'status' | 'zone', base = 1): number => s.combat.hit(s.hero.actor(), blow({ tag: 'try', kind, scale: 'raw', base }), { source: 0, team: 'foe', x: 3, z: 0 });
const status = (s: Sim, id: StatusId): void => s.combat.status(s.hero.actor(), { id, chance: 1, stacks: 2, time: 0, power: 0, scripted: false }, 0, 10);

test('four potions: how much and how long they heal, 25 s cooldown', () => {
  assert.equal(Object.keys(data.potions).length, 4);
  for (const def of Object.values(data.potions)) {
    const s = sip(def.id);
    run(s, Math.floor((def.time * 60) / 2));
    assert.ok(share(s) > 0.1 + def.heal * 0.35 && share(s) < 0.1 + def.heal * 0.65, `${def.id}: halfway ${share(s)}`);
    run(s, Math.floor((def.time * 60) / 2) + 2);
    assert.ok(near(share(s), 0.1 + def.heal), `${def.id}: ${share(s)}`);
    run(s, 60);
    assert.ok(near(share(s), 0.1 + def.heal), `${def.id}: heals no further`);
    const c = s.w.cooldowns.potion;
    assert.ok(near(c.ready - c.from, 25));
    assert.ok(!s.enchants.drink());
  }
});

test('Mint Ice: removes statuses and blocks new ones for 6 s', () => {
  const s = arena(), me = s.hero.actor();
  s.w.profile.potion = 'mint-ice';
  me.hp = 50;
  for (const id of ['fire', 'poison', 'cold', 'slow'] as const) status(s, id);
  assert.equal(me.statuses.length, 4);
  run(s, 1, { pressed: ['potion'] });
  assert.equal(me.statuses.length, 0);
  run(s, 355);
  for (const id of ['fire', 'poison', 'cold', 'slow', 'frozen'] as const) status(s, id);
  assert.equal(me.statuses.length, 0);
  run(s, 6);
  status(s, 'poison');
  assert.equal(me.statuses.length, 1);
  assert.ok(!me.perks.some((p) => p.id.startsWith('potion.')));
});

test('Boiling Water: run +20% for 5 s', () => {
  const s = sip('boiler'), me = s.hero.actor();
  run(s, 20, { moveX: 1 });
  let x = me.x;
  run(s, 60, { moveX: 1 });
  assert.ok(near(me.x - x, 5.2 * 1.2, 1e-3), `${me.x - x}`);
  run(s, 240);
  run(s, 20, { moveX: -1 });
  x = me.x;
  run(s, 60, { moveX: -1 });
  assert.ok(near(x - me.x, 5.2, 1e-3));
});

test('Long Tea: a hit interrupts, fire, poison and pool do not, nor a dodged hit; Resin cannot be interrupted', () => {
  for (const [kind, stops] of [['melee', true], ['status', false], ['zone', false]] as const) {
    const s = sip('long-tea');
    run(s, 120);
    hurt(s, kind);
    run(s, 1);
    const now = share(s);
    run(s, 420);
    assert.equal(near(share(s), now), stops, kind);
  }
  const safe = sip('long-tea');
  safe.hero.actor().safeUntil = safe.w.time + 1;
  hurt(safe, 'melee');
  run(safe, 482);
  assert.ok(near(share(safe), 0.9));
  const resin = sip('resin'), got = hurt(resin, 'melee');
  run(resin, 62);
  assert.ok(got > 0 && near(share(resin), 0.7 - got / resin.hero.actor().maxHp));
});

test('not at full health unless an item allows (potionFull); cooldown not spent', () => {
  const extra: Content = { perks: { 'try.full': { mods(_s, _me, _p, m) { m.potionFull = 1; }, potion(s, me) { s.combat.shield(me, 30, 8); } } } };
  const s = arena({}, { extra: [extra] }), me = s.hero.actor();
  assert.ok(!s.enchants.drink());
  assert.ok(s.ready('potion'));
  s.addPerk(me, 'try.full');
  run(s, 1);
  assert.ok(run(s, 1, { pressed: ['potion'] }).some((e) => e.type === 'potion'));
  assert.equal(me.shield, 30);
  assert.ok(!s.ready('potion'));
});

test('potion hook changes healing, time and cooldown', () => {
  const extra: Content = { perks: { 'try.mix': { potion(_s, _me, _p, ctx) { ctx.heal = 0.2; ctx.time = 2; ctx.cooldown = 9; } } } };
  const s = arena({}, { extra: [extra] }), me = s.hero.actor();
  s.addPerk(me, 'try.mix');
  me.hp = me.maxHp * 0.1;
  run(s, 1, { pressed: ['potion'] });
  run(s, 60);
  assert.ok(share(s) > 0.18 && share(s) < 0.22);
  run(s, 62);
  assert.ok(near(share(s), 0.3));
  assert.ok(near(s.w.cooldowns.potion.ready - s.w.cooldowns.potion.from, 9));
});

test('death spills the potion: after return it does not finish healing', () => {
  const s = sip('long-tea'), me = s.hero.actor();
  hurt(s, 'status', 1e6);
  assert.equal(me.hp, 0);
  run(s, 130);
  assert.equal(me.hp, me.maxHp);
  assert.equal(s.w.mod.enchants.drink, null);
});

test('potion is changed in camp and only among owned', () => {
  const no = (s: Sim, id: string): boolean => run(s, 1, { commands: [{ type: 'potion', id }] }).some((e) => e.type === 'denied');
  const s = arena({ kind: 'camp', level: 'camp' });
  assert.ok(no(s, 'boiler'));
  s.w.profile.potions.push('boiler');
  assert.ok(!no(s, 'boiler'));
  assert.equal(s.w.profile.potion, 'boiler');
  const far = arena();
  far.w.profile.potions.push('boiler');
  assert.ok(no(far, 'boiler'));
});
