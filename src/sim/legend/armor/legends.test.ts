import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../../core/api.ts';
import type { GameEvent } from '../../../core/events.ts';
import { blow, status } from '../../../core/make.ts';
import type { Actor, Blow } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { emptyInput, quiet } from '../../examples/fight.ts';
import { fingerprint, loadSim } from '../../sim.ts';
import { boss, cues, doll, from, held, hold, N, near, only, options, run, strikes } from '../melee/probe.test.ts';

const close = (got: number, want: number, what = ''): void => assert.ok(near(got, want, 1e-6), `${what} ${got} instead of ${want}`);
const has = (a: Actor, id: string) => a.statuses.find((st) => st.id === id);
const zones = (s: Sim, id: string) => s.w.zones.filter((z) => z.def === `legend.${id}` && !z.dead);
const roll = { pressed: ['dodge' as const], moveX: 1 };
/** A foe hit on the hero. */
const bite = (s: Sim, by: Actor, base = 10, o: Partial<Blow> = {}): number => {
  const me = s.hero.actor();
  me.safeUntil = 0;
  return s.combat.hit(me, blow({ tag: 'try.bite', scale: 'raw', base, ...o }), { source: by.id, team: 'foe', x: by.x, z: by.z });
};
/** Hero with artifacts ready. */
const cast = (s: Sim, id: string): GameEvent[] => {
  const p = s.w.profile;
  if (!p.artifacts.includes(id)) p.artifacts.push(id);
  p.artifactSlots[0] = id;
  s.cooldown(`artifact:${id}`, 0);
  return run(s, 1, { pressed: ['art1'], aimX: 3 });
};
/** One shot: press and release. */
const shoot = (s: Sim, after = 40, aimX = 6): GameEvent[] => [...run(s, 1, { pressed: ['ranged'], aimX }), ...run(s, after, { aimX })];
function arm(s: Sim, family: string): Sim {
  const p = s.w.profile, it = { ...p.bag.find((b) => b.uid === p.worn.armor)!, uid: `r.${family}`, slot: 'ranged' as const, family, legend: '', charms: [] };
  p.bag.push(it);
  s.command({ type: 'equip', uid: it.uid });
  run(s, 1);
  return s;
}

test('First Fire: for 5 s after a flash a hit applies Light and heals 0.5% once per swing, then not', () => {
  const s = hold('first-fire'), me = s.hero.actor(), a = doll(s, 1.2, 0.3), b = doll(s, 1.2, -0.3), n = N('first-fire');
  strikes(s, 1, 30);
  assert.equal(has(a, 'light'), undefined, 'no light before the flash');
  s.w.hero.flash = 100;
  run(s, 2, { pressed: ['flash'] });
  // The flash pushed them off.
  s.place(a, 1.2, 0.3); s.place(b, 1.2, -0.3);
  a.statuses.length = b.statuses.length = 0;
  me.hp = me.maxHp / 2;
  strikes(s, 1);
  assert.ok(has(a, 'light') && has(b, 'light'));
  close(me.hp, me.maxHp * (0.5 + n.heal));
  run(s, n.time * 60);
  s.place(a, 1.2, 0);
  a.statuses.length = 0;
  strikes(s, 1);
  assert.equal(has(a, 'light'), undefined);
});

test("Ignat's Cloak: stores two charges, two flashes in a row; without it the second is lost", () => {
  const s = hold('ignat-cloak'), h = s.w.hero;
  s.hero.addFlash(1e4);
  run(s, 2);
  assert.equal(h.flash, 200);
  assert.equal(zones(s, 'ignat-cloak').length, 1);
  let n = 0;
  for (let i = 0; i < 600; i++) n += only(run(s, 1, { pressed: ['flash'] }), 'flash').length;
  assert.equal(n, 2);
  assert.equal(zones(s, 'ignat-cloak').length, 0);
});

test('Draft: foes within 7 m hit a double for a second, one double, safe and leaves itself without reward', () => {
  const s = hold('draft'), a = doll(s, 3), out = doll(s, -9), big = boss(s, 5);
  s.place(s.hero.actor(), 0, 0);
  const twin = () => s.w.actors.filter((o) => o.def === 'legend.draft' && !o.dead);
  run(s, 1, roll);
  assert.equal(twin().length, 1);
  const it = twin()[0];
  assert.equal(s.ai.target(a), it);
  assert.equal(s.ai.target(out), s.hero.actor());
  assert.equal(s.ai.target(big), s.hero.actor(), 'cannot fool the boss');
  s.combat.hit(it, blow({ tag: 'try', scale: 'raw', base: 999 }), { source: a.id, team: 'foe', x: a.x, z: a.z });
  assert.ok(it.hp > 0);
  run(s, 25);
  run(s, 1, roll);
  assert.equal(twin().length, 1, 'a new one instead of the old');
  const seen = run(s, N('draft').time * 60 + 2);
  assert.equal(twin().length, 0);
  assert.equal(only(seen, 'kill').length, 0);
  assert.equal(s.ai.target(a), s.hero.actor());
});

test('Letter Without an Address: 3 s unharmed give +10% run and damage, a hit removes, count restarts', () => {
  const s = hold('blank-letter'), me = s.hero.actor(), a = doll(s, 1.2), n = N('blank-letter'), plain = from(strikes(s, 1), a, 'sword')[0], move = me.mods.move;
  run(s, n.wait * 60);
  close(me.mods.move, move + n.move);
  close(from(strikes(s, 1), a, 'sword')[0], plain * (1 + n.damage));
  bite(s, a);
  run(s, 1);
  close(me.mods.move, move);
  run(s, n.wait * 60 - 5);
  close(me.mods.move, move);
  run(s, 6);
  close(me.mods.move, move + n.move);
});

test('Word of Stone: stood a second, damage 20% less; step, roll and push remove it', () => {
  const s = hold('stone-word'), a = doll(s, 4), n = N('stone-word'), stand = (): void => { run(s, n.wait * 60 + 12); };
  run(s, 10, { moveX: 1 });
  run(s, 1);
  const full = bite(s, a);
  for (const go of [{ moveX: 0.5 }, roll]) {
    stand();
    close(bite(s, a), full * (1 - n.taken));
    run(s, 2, go);
    run(s, 1);
    close(bite(s, a), full, 'moved');
    run(s, 30);
  }
  stand();
  bite(s, a, 1, { push: 1 });
  run(s, 2);
  close(bite(s, a), full, 'pushed');
});

test('Beacon Door: a lethal hit leaves 1 health and 2 s of full protection, again only after 30 s', () => {
  const s = hold('beacon-door'), me = s.hero.actor(), a = doll(s, 2), n = N('beacon-door');
  bite(s, a, 1e6);
  assert.equal(me.hp, 1);
  run(s, n.safe * 60 - 5);
  bite(s, a, 1e6, { kind: 'status' });
  assert.equal(me.hp, 1, 'and fire does not hurt');
  run(s, 10);
  const mine = s.w.profile.worn.armor, old = s.w.profile.bag.find((b) => b.slot === 'armor' && b.uid !== mine)!;
  for (const uid of [old.uid, mine]) s.command({ type: 'equip', uid });
  bite(s, a, 1e6);
  assert.ok(me.hp <= 0, 'once per 30 s, and removing and wearing does not help');
  const t = hold('beacon-door'), b = doll(t, 2);
  bite(t, b, 1e6);
  run(t, n.cooldown * 60 + 1);
  bite(t, b, 1e6);
  assert.equal(t.hero.actor().hp, 1);
});

test('Evening Bell: knockback slows and is ready in 5 s instead of 8, not spent with no foes near', () => {
  const s = hold('evening-bell'), a = doll(s, 1.5), far = doll(s, 9), n = N('evening-bell');
  bite(s, far);
  close(has(a, 'slow')!.power, n.slow);
  assert.equal(has(far, 'slow'), undefined);
  const rings = (): number => { s.place(a, 1.5, 0); return only((() => { const at = s.events.length; bite(s, far); return s.events.slice(at); })(), 'cue').filter((e) => e.id === 'kit.chain').length; };
  run(s, n.cooldown * 60 - 5);
  assert.equal(rings(), 0);
  run(s, 6);
  assert.equal(rings(), 1);
  run(s, n.cooldown * 60 + 1);
  s.place(a, 20, 0);
  s.combat.hit(s.hero.actor(), blow({ tag: 'try', scale: 'raw', base: 0 }), { source: far.id, team: 'foe', x: 9, z: 0 });
  assert.equal(rings(), 1, 'an empty knockback cost nothing');
});

test('Third Blow: every third hit taken returns 200%, fire does not count, shield does', () => {
  const s = hold('third-blow'), a = doll(s, 4), n = N('third-blow'), back = (): number => { const was = a.hp; bite(s, a); return was - a.hp; };
  assert.deepEqual([back(), back()], [0, 0]);
  assert.equal(zones(s, 'third-blow').length, 1, 'ready');
  bite(s, a, 10, { kind: 'status' });
  close(back(), 10 * n.share);
  assert.equal(zones(s, 'third-blow').length, 0);
  s.combat.shield(s.hero.actor(), 100, 9);
  assert.deepEqual([back(), back()], [0, 0]);
  close(back(), 10 * n.share);
  // Two such hits and the shooter's death: the return goes to the next living one.
  back(); back();
  const gone = doll(s, 6);
  gone.dead = true;
  bite(s, gone);
  close(back(), 10 * n.share);
});

test('Wolf Shadow: after a roll +40% to the whole shot of any weapon, nothing to the second', () => {
  for (const family of Object.keys(data.ranged)) {
    const s = arm(hold('wolf-shadow'), family), n = N('wolf-shadow'), adds: number[] = [];
    const fire = (): number[] => { adds.length = 0; for (const e of only(shoot(s, 1), 'shot')) { const o = s.w.shots.find((q) => q.id === e.shot); if (o) adds.push(o.add ?? 0); } for (let i = 0; i < 40; i++) for (const e of only(run(s, 1, { aimX: 6 }), 'shot')) { const o = s.w.shots.find((q) => q.id === e.shot); if (o) adds.push(o.add ?? 0); } return [...adds]; };
    if (family === 'wand') continue; // the beam lives one instant: checked by damage below
    const plain = fire();
    run(s, 60);
    run(s, 1, roll);
    run(s, 40);
    assert.deepEqual(fire(), plain.map((v) => v + n.damage), family);
    run(s, 60);
    assert.deepEqual(fire(), plain, `${family}: second`);
  }
  const s = arm(hold('wolf-shadow'), 'wand'), a = doll(s, 5), hurt = (): number => { s.place(s.hero.actor(), 0, 0); return from(shoot(s, 12, 5), a, 'wand')[0]; };
  const plain = hurt();
  run(s, 1, roll);
  run(s, 40);
  close(hurt(), plain * (1 + N('wolf-shadow').damage));
  close(hurt(), plain);
});

test('Good Hunt: a shot kill returns 2 charges, a blade kill none, ammo does not overflow', () => {
  const s = hold('good-hunt'), h = s.w.hero, n = N('good-hunt');
  h.ammo = 5;
  doll(s, 4, 0, { hp: 1, maxHp: 1 });
  shoot(s);
  assert.equal(h.ammo, 5 - 1 + n.ammo);
  const before = h.ammo;
  doll(s, 1.2, 0, { hp: 1, maxHp: 1 });
  assert.equal(cues(strikes(s, 1), 'good-hunt').length, 0);
  assert.ok(h.ammo < before + 1, 'only the usual per hit');
  h.ammo = h.ammoMax;
  doll(s, 4, 0, { hp: 1, maxHp: 1 });
  shoot(s);
  assert.equal(h.ammo, h.ammoMax);
});

test('Mint Wind: a sip removes statuses and slows foes within 5 m', () => {
  const s = hold('mint-wind'), me = s.hero.actor(), a = doll(s, 4), out = doll(s, 7), n = N('mint-wind');
  me.hp = me.maxHp / 2;
  s.combat.status(me, status({ id: 'poison', stacks: 3 }), a.id, 10);
  run(s, 1, { pressed: ['potion'] });
  assert.equal(has(me, 'poison'), undefined);
  close(has(a, 'slow')!.power, n.slow);
  assert.equal(has(out, 'slow'), undefined);
});

test('Tea for Two: drinkable at full health and gives a 30% shield for 8 s, none when wounded', () => {
  const s = hold('tea-for-two'), me = s.hero.actor(), n = N('tea-for-two');
  assert.equal(only(run(s, 1, { pressed: ['potion'] }), 'potion').length, 1);
  close(me.shield, me.maxHp * n.shield);
  run(s, n.time * 60 - 5);
  assert.ok(me.shield > 0 && zones(s, 'tea-for-two').length === 1);
  run(s, 10);
  assert.ok(me.shield === 0 && zones(s, 'tea-for-two').length === 0);
  s.cooldown('potion', 0);
  me.hp = me.maxHp / 2;
  run(s, 1, { pressed: ['potion'] });
  assert.equal(me.shield, 0);
});

test('Last Lamp: below 30% health it is bright nearby, foes in the light hit 20% weaker', () => {
  const s = hold('last-lamp'), me = s.hero.actor(), a = doll(s, 3), out = doll(s, 6), n = N('last-lamp');
  const full = bite(s, a);
  me.hp = me.maxHp * n.below - 1;
  run(s, 1);
  assert.ok(zones(s, 'last-lamp')[0].light);
  close(bite(s, a), full * (1 - n.weaken));
  close(bite(s, out), full);
  me.hp = me.maxHp;
  run(s, 1);
  assert.equal(zones(s, 'last-lamp').length, 0);
  close(bite(s, a), full);
});

test('Bedrock: each elite +4% health, at most 20%; summoned and small fry do not count', () => {
  const s = hold('bedrock'), me = s.hero.actor(), base = me.maxHp, n = N('bedrock');
  const slay = (o: Partial<Actor>): void => { const a = doll(s, 1.2, 0, { hp: 1, maxHp: 1, ...o }); strikes(s, 1, 2); assert.ok(a.dead); };
  slay({});
  slay({ rank: 'elite', reward: 0 });
  close(me.maxHp, base);
  for (let i = 1; i <= 7; i++) { slay({ rank: 'elite' }); close(me.maxHp, base * (1 + Math.min(n.max, n.health * i)), `${i}`); }
  close(me.hp, me.maxHp, 'health share intact');
});

test('Short Circuit: a spark to the four nearest from each use, not through walls', () => {
  const s = hold('short-circuit'), list = [2, 3, 4, 5, 6].map((x) => doll(s, x)), far = doll(s, -9), seen = cast(s, 'drum');
  assert.deepEqual(list.map((a) => from(seen, a, 'legend.short-circuit').length), [1, 1, 1, 1, 0]);
  assert.deepEqual(from(seen, far, 'legend.short-circuit'), []);
  assert.equal(only(seen, 'hit').filter((e) => e.secondary).length, N('short-circuit').targets);
});

test('Fox Stars: the third artifact within 10 s is ready at once, once per 20 s, three slow ones do not count', () => {
  const s = hold('fox-stars'), n = N('fox-stars'), ready = (id: string): boolean => s.ready(`artifact:${id}`);
  cast(s, 'drum'); run(s, 60); cast(s, 'mirror'); run(s, n.window * 60); cast(s, 'warm-stone');
  assert.ok(!ready('warm-stone'), 'third was late');
  run(s, 60); cast(s, 'drum'); run(s, 60);
  const seen = cast(s, 'mirror');
  assert.ok(ready('mirror') && !ready('drum'));
  assert.equal(cues(seen, 'fox-stars').length, 1);
  for (const id of ['drum', 'mirror', 'warm-stone']) { cast(s, id); run(s, 30); }
  assert.ok(!ready('warm-stone'), 'once per 20 s');
});

test('removed armor takes its own with it', () => {
  for (const id of ['blank-letter', 'stone-word', 'ignat-cloak', 'last-lamp']) {
    const s = hold(id), me = s.hero.actor();
    s.hero.addFlash(1e4);
    run(s, 200);
    if (id === 'last-lamp') { me.hp = 1; run(s, 1); }
    assert.equal(zones(s, id).length, 1, id);
    assert.ok(zones(s, id)[0].until < s.w.time + 5, `${id}: short duration, a forgotten zone goes out by itself`);
    const old = s.w.profile.bag.find((b) => b.slot === 'armor' && b.legend === '')!;
    s.command({ type: 'equip', uid: old.uid });
    run(s, 2);
    assert.equal(zones(s, id).length, 0, id);
  }
});

const ids = Object.values(data.legends).filter((l) => l.slot === 'armor').map((l) => l.id);
for (const id of ids) test(`${id}: a crowd with elites and a boss, all buttons; own hits only secondary and finite; same fight from a save`, () => {
  const s = hold(id, {}, quiet(options)), p = s.w.profile, me = s.hero.actor();
  p.artifacts.push('drum');
  p.artifactSlots[0] = 'drum';
  boss(s, 2.4);
  for (let i = 0; i < 6; i++) s.ai.spawn('rustle', 1.2 + (i % 3) * 0.6, (i - 2.5) * 0.4);
  for (const [x, z, elite] of [[2, 1.2, 'elite.mirror'], [1.8, -1.4, 'elite.fast']] as const) s.ai.spawn('rustle', x, z, { rank: 'elite', elite: [elite] });
  const go = (to: Sim, n: number): void => {
    // Keep the hero on the edge: the lamp and door need wounds.
    if (n % 60 === 0) { const a = to.hero.actor(); a.hp = a.maxHp * (n % 120 ? 0.2 : 1); to.w.hero.flash = 200; to.cooldown('potion', 0); to.cooldown('artifact:drum', 0); }
    to.step({ ...emptyInput(), aimX: 3, held: held(n % 120 < 70 ? 'melee' : 'ranged'), pressed: n % 60 === 5 ? ['flash', 'art1', 'potion'] : n % 90 === 40 ? ['dodge'] : [] });
  };
  me.hp = me.maxHp;
  const saves: [number, string][] = [], seen: GameEvent[] = [];
  let worst = 0;
  for (let n = 0; n < 420; n++) {
    if (n % 31 === 7) saves.push([n, s.save()]);
    go(s, n);
    worst = Math.max(worst, s.events.length);
    seen.push(...s.events);
  }
  assert.ok(only(seen, 'hit').every((e) => !e.tag.startsWith('legend.') || e.secondary));
  assert.ok(worst < 160, `events per tick: ${worst}`);
  const end = fingerprint(s);
  for (const [n, text] of saves) {
    const b = loadSim(text, options);
    for (let k = n; k < 420; k++) go(b, k);
    assert.equal(fingerprint(b), end, `from save at tick ${n}`);
  }
});
