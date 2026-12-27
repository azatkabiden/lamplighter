import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Content, Sim } from '../../core/api.ts';
import { blow } from '../../core/make.ts';
import { data } from '../../data/index.ts';
import { charmFactor, growth } from '../../data/formulas.ts';
import { arena, dealt, foe, mine, near, run } from './probe.test.ts';

const ALL = Object.keys(data.lenses);
/** Flash without random crit. */
function flash(s: Sim, lens: string): ReturnType<typeof run> {
  const me = s.hero.actor();
  if (!me.perks.some((p) => p.id === 'try.steady')) s.addPerk(me, 'try.steady');
  s.w.profile.lens = lens;
  s.w.hero.flash = 100;
  s.cooldown('flash', 0);
  return run(s, 1, { pressed: ['flash'] });
}
const unit = growth(1) * charmFactor(1);

test('each lens has a flash and table damage, grows with hero Power', () => {
  assert.equal(ALL.length, 6);
  for (const id of ALL) {
    const s = arena(), a = foe(s, 3);
    // Prism: the first beam flies straight at the aim.
    assert.ok(near(dealt(flash(s, id), a.id), data.lenses[id].damage * unit), `${id}: ${1e6 - a.hp}`);
    for (const slot of ['melee', 'ranged', 'armor'] as const) s.hero.weapon(slot)!.power = 41;
    const before = a.hp;
    s.place(a, 3, 0);
    const got = flash(s, id).filter((e) => e.type === 'hit' && e.kind === 'flash').reduce((n, e) => n + (e.type === 'hit' ? e.amount : 0), 0);
    assert.ok(before > a.hp && near(got, data.lenses[id].damage * growth(41) * charmFactor(41)), id);
  }
});

test('plain pushes 2 m, Tide 5 m and slows 4 s, 5 m circle', () => {
  for (const [id, push] of [['plain', 2], ['tide', 5]] as const) {
    const s = arena(), a = foe(s, 3), far = foe(s, 0, 6);
    flash(s, id);
    assert.equal(far.hp, 1e6);
    if (id === 'tide') {
      const slow = a.statuses.find((it) => it.id === 'slow')!;
      assert.ok(near(slow.until - s.w.time, 4, 0.01) && slow.power === 0.3);
    }
    run(s, 90);
    assert.ok(Math.abs(a.x - 3 - push) < 0.05, `${id}: ${a.x - 3}`);
  }
});

test('Heat: fire for 4 s; Rime: 4 cold charges at once, the fifth freezes', () => {
  const s = arena(), a = foe(s, 3);
  flash(s, 'heat');
  const fire = a.statuses.find((it) => it.id === 'fire')!, { hp } = a;
  assert.ok(near(fire.until - s.w.time, 4, 0.01));
  run(s, 245);
  assert.ok(near(hp - a.hp, 45 * unit * 0.4, 1e-3), `${hp - a.hp}`);
  const s2 = arena(), b = foe(s2, 3);
  flash(s2, 'rime');
  assert.equal(b.statuses.find((it) => it.id === 'cold')!.stacks, 4);
  s2.combat.status(b, { id: 'cold', chance: 1, stacks: 1, time: 0, power: 0, scripted: false }, 0, 0);
  assert.ok(s2.combat.has(b, 'frozen'));
});

test('Sunrise: a light circle 5 s heals 3% per second, leaving stops healing, does not heal foes', () => {
  const s = arena(), me = s.hero.actor(), a = foe(s, 3);
  me.hp = me.maxHp * 0.3;
  flash(s, 'sunrise');
  const start = me.hp, hurt = a.hp;
  assert.ok(s.level.lit(4, 0));
  run(s, 330);
  assert.ok(near((me.hp - start) / me.maxHp, 0.15, 1e-3), `${(me.hp - start) / me.maxHp}`);
  assert.ok(!s.level.lit(4, 0));
  assert.equal(a.hp, hurt);
  flash(s, 'sunrise');
  s.place(me, 0, 8);
  const { hp } = me;
  run(s, 120);
  assert.equal(me.hp, hp);
});

// ───────────── Prism

test('Prism: five rays in different directions, safe off a ray', () => {
  const s = arena(), at = (deg: number, d: number) => { const a = (deg * Math.PI) / 180; return foe(s, Math.cos(a) * d, Math.sin(a) * d); };
  const on = [0, 72, 144, 216, 288].map((d) => at(d, 8)), off = [36, 108, 180, 252, 324].map((d) => at(d, 8));
  flash(s, 'prism');
  for (const a of on) assert.ok(near(1e6 - a.hp, 45 * unit));
  for (const a of off) assert.equal(a.hp, 1e6);
  assert.equal(s.w.zones.filter((z) => z.def === 'prism-ray').length, 5);
  run(s, 25);
  assert.equal(s.w.zones.length, 0);
});

test('Prism: a ray reflects off a wall once and hits on the way back', () => {
  const s = arena();
  s.level.wall({ def: 'try', x: 6, z: -8, x2: 6, z2: 8 });
  // A wall right opposite the aim returns the beam along the same line: two hits on one target.
  const a = foe(s, 4);
  flash(s, 'prism');
  assert.ok(near(1e6 - a.hp, 90 * unit), `${(1e6 - a.hp) / unit}`);
  // At an angle: the target stands where the beam only reaches by bouncing.
  const s2 = arena(), z = 3;
  s2.level.wall({ def: 'try', x: -8, z, x2: 20, z2: z });
  const wall = z - 0.4, deg = Math.PI / 180, hitX = wall / Math.tan(72 * deg), b = foe(s2, hitX + 2 / Math.tan(72 * deg), wall - 2, { r: 0.2 });
  flash(s2, 'prism');
  assert.ok(b.hp < 1e6, 'reflected ray reached');
  // Corridor: the second wall reflects nothing.
  const s3 = arena();
  s3.level.wall({ def: 'try', x: 3, z: -8, x2: 3, z2: 8 });
  s3.level.wall({ def: 'try', x: -3, z: -8, x2: -3, z2: 8 });
  flash(s3, 'prism');
  assert.equal(s3.w.zones.filter((it) => it.def === 'prism-ray').length, 10);
});

test('Prism: at most two rays into one target, however the walls stand', () => {
  for (let i = 0; i < 40; i++) {
    const s = arena({ seed: i + 1 });
    for (let n = 0; n < 6; n++) { const a = (n / 6) * Math.PI * 2 + i, x = Math.cos(a) * 3, z = Math.sin(a) * 3; s.level.wall({ def: 'try', x: x - z, z: z + x, x2: x + z, z2: z - x }); }
    const big = foe(s, 1.2, 0, { r: 1.5 });
    flash(s, 'prism');
    assert.ok(1e6 - big.hp <= 90 * unit + 1e-3, `${(1e6 - big.hp) / unit}`);
    assert.ok(1e6 - big.hp > 0);
  }
});

// ───────────── Flash rules

test('needs 100, at most once per 8 s, not for the dead', () => {
  const s = arena(), h = s.w.hero;
  h.flash = 99.9;
  assert.ok(!s.enchants.flash());
  h.flash = 100;
  assert.ok(s.enchants.flash());
  assert.equal(h.flash, 0);
  h.flash = 100;
  run(s, 470);
  assert.ok(!s.enchants.flash());
  run(s, 12);
  s.hero.actor().hp = 0;
  assert.ok(!s.enchants.flash());
  assert.equal(h.flash, 100);
});

test('the flash hook changes damage, radius and cost', () => {
  const extra: Content = { perks: { 'try.big': { flash(_s, _me, _p, ctx) { ctx.base *= 2; ctx.r = 9; ctx.cost = 40; } } } };
  const s = arena({}, { extra: [extra] }), a = foe(s, 8);
  s.addPerk(s.hero.actor(), 'try.big');
  flash(s, 'heat');
  assert.ok(near(1e6 - a.hp, 90 * unit));
  assert.equal(s.w.hero.flash, 60);
});

test('with any lens: reveals the hidden, puts out the shadow shield, tears a Candlesnuff thread, lights objects once', () => {
  const lit: Content = { props: { 'try.lamp': { hit(s, p, hit) { if (hit.blow.kind === 'flash') { p.uses++; s.level.setProp(p, 'lit'); } } } } };
  for (const id of ALL) {
    const s = arena({}, { extra: [lit] }), hidden = foe(s, -2, 3), shady = foe(s, -3, -1.5);
    hidden.hidden = true;
    s.combat.shield(shady, 1e5, 30);
    const close = s.level.prop('try.lamp', 0, 4), far = s.level.prop('try.lamp', 0, -9);
    const keeper = s.ai.spawn('candlesnuff', -4, 2), ward = foe(s, -4, -2, { hp: 1e5, team: 'foe' });
    keeper.hp = keeper.maxHp = 1e6;
    s.addZone({ def: 'thread', owner: keeper.id, team: 'foe', x: -4, z: 2, shape: { kind: 'line', len: 4, w: 0.2 }, hitAt: s.w.time + 9, until: s.w.time + 10, swing: 77, data: { to: ward.id, heal: 1 } });
    flash(s, id);
    run(s, 1);
    assert.ok(hidden.revealUntil > s.w.time + 3, `${id}: revealed`);
    assert.equal(shady.shield, 0, `${id}: shield`);
    assert.ok(!s.w.zones.some((z) => z.def === 'thread' && z.swing === 77), `${id}: thread`);
    assert.deepEqual([close.state, close.uses, far.uses], ['lit', 1, 0], `${id}: lamp`);
  }
});

// ───────────── Charge

test('charge for kills: 3, 6, 10, elite 25, summoned half, a hero decoy nothing', () => {
  const s = arena(), h = s.w.hero;
  s.command({ type: 'equip', uid: s.w.profile.bag.find((it) => it.slot === 'armor')!.uid });
  const gain = 1 + s.hero.actor().mods.flashGain;
  const paid = (o: Parameters<typeof foe>[3], master = 0): number => {
    h.flash = 0;
    const a = Object.assign(s.ai.spawn('dummy', 6, 0, { master }), o);
    s.combat.kill(a, h.id, 'try');
    run(s, 1);
    return h.flash / (1 + s.hero.actor().mods.flashGain);
  };
  assert.ok(gain >= 1);
  for (const [o, want] of [[{ weight: 'small' }, 3], [{ weight: 'normal' }, 6], [{ weight: 'heavy' }, 10], [{ rank: 'elite' }, 25], [{ team: 'hero' }, 0], [{ rank: 'guard' }, 0]] as const) assert.ok(near(paid(o), want), JSON.stringify(o));
  assert.ok(near(paid({ weight: 'normal' }, 999), 3));
});

test('guard and boss: 5 per 2% health, shield damage the same, shared health counts together, no build above 100', () => {
  for (const rank of ['guard', 'boss'] as const) {
    const s = arena(), h = s.w.hero, a = foe(s, 5, 0, { rank, hp: 1000, maxHp: 1000 }), twin = foe(s, 7, 0, { rank, body: a.id });
    run(s, 1);
    const k = 1 + s.hero.actor().mods.flashGain, hit = (to: typeof a, base: number): number => { h.flash = 0; s.combat.hit(to, blow({ tag: 'try', scale: 'raw', base }), mine(s)); run(s, 1); return h.flash / k; };
    assert.ok(near(hit(a, 20), 5));
    assert.ok(near(hit(a, 50), 12.5));
    assert.ok(near(hit(twin, 20), 5));
    s.combat.shield(a, 100, 9);
    assert.ok(near(hit(a, 40), 10), 'into the shield');
    assert.equal(a.hp, 910);
    hit(a, 700);
    assert.equal(h.flash, 100);
  }
  const s = arena(), a = foe(s, 5);
  s.combat.shield(a, 1e5, 9);
  s.combat.hit(a, blow({ tag: 'try', scale: 'raw', base: 5000 }), mine(s));
  run(s, 1);
  assert.equal(s.w.hero.flash, 0, "a normal foe's shield gives no charge");
});

test('lens is changed among found ones and out of combat', () => {
  const s = arena(), p = s.w.profile;
  const no = (id: string): boolean => run(s, 1, { commands: [{ type: 'lens', id }] }).some((e) => e.type === 'denied');
  assert.ok(no('heat'));
  p.lenses.push('heat');
  s.w.hero.combatUntil = s.w.time + 1;
  assert.ok(no('heat'));
  run(s, 70);
  assert.ok(!no('heat'));
  assert.equal(p.lens, 'heat');
});
