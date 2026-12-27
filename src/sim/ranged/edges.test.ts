import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Content, Sim } from '../../core/api.ts';
import type { Actor } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { AMMO } from '../../data/rules.ts';
import { makeItem } from '../loot/index.ts';
import { beam, fly } from './flight.ts';
import { dry, dummy, held, hurt, of, range, run, shot, tap } from './stand.test.ts';

const { sling, crossbow, wand } = data.ranged;
const RMB = { held: held('ranged') }, LMB = { held: held('melee') };
const perks: Content['perks'] = {
  'try.mirror': { shotMeet(s, me, _p, it) { s.ranged.reflect(it, me); } },
  'try.fast': { mods(_s, _me, _p, m) { m.shotSpeed += 0.5; } },
};
const field = (id: string): Sim => range(id, { extra: [{ perks }] });
/** Two identical items: each call equips the other. */
function twins(s: Sim, id: string): () => void {
  const first = s.hero.weapon('ranged')!, second = makeItem(s.w.profile, 'ranged', id, 1);
  s.w.profile.bag.push(second);
  let n = 0;
  return () => { s.command({ type: 'equip', uid: (n++ % 2 ? first : second).uid }); };
}
/** Passed during the tick from (x0, z0) to (x, z). */
const moved = (a: Actor, x0: number, z0: number, x: number, z: number): void => { Object.assign(a, { px: x0, pz: z0, x, z }); };

// ───────────── Tempo and hand

test('swapping to the same item speeds up no family', () => {
  for (const f of Object.values(data.ranged)) {
    const count = (swap: boolean): number => {
      const s = field(f.id), other = twins(s, f.id);
      let shots = 0;
      for (let n = 0; n < 360; n++) {
        s.w.hero.ammo = s.w.hero.ammoMax;
        if (swap) other();
        shots += of(run(s, 1, { ...RMB, pressed: ['ranged'], aimX: 5 }), 'shot').length;
      }
      return shots;
    };
    const plain = count(false), swapped = count(true);
    assert.ok(plain > 0 && swapped <= plain, `${f.id}: ${swapped} vs ${plain}`);
  }
});

test('swapping to the same item does not free the hand for a hit, a roll does', () => {
  const s = field('sling'), me = s.hero.actor(), other = twins(s, 'sling');
  tap(s, { aimX: 5 });
  other();
  assert.equal(of(run(s, 60, LMB), 'swing').length, 0);
  assert.equal(of(run(s, 10, LMB), 'swing').length, 1);
  run(s, 60);
  tap(s, { aimX: 5 });
  run(s, 1, { pressed: ['dodge'], moveX: 1 });
  while (me.drive) run(s, 1);
  assert.ok(!s.ready('ranged:shot'), 'shot tempo remains');
  assert.equal(of(run(s, 3, LMB), 'swing').length, 1);
});

test('roll does not clear another pause', () => {
  const s = field('sling'), me = s.hero.actor();
  tap(s, { aimX: 5 });
  const until = me.restUntil = s.w.time + 3;
  run(s, 5, { pressed: ['dodge'], moveX: 1 });
  assert.equal(me.restUntil, until);
});

test('ammo grows exactly once per 6 s', () => {
  const s = field('bow'), h = s.w.hero;
  tap(s);
  h.ammo = 0;
  const at: number[] = [];
  let was = 0;
  run(s, AMMO.refill * 60 * 5 + 5, {}, () => { if (h.ammo > was) { at.push(s.w.tick); was = h.ammo; } });
  assert.equal(at.length, 5);
  assert.deepEqual(at.slice(1).map((t, i) => t - at[i]), [360, 360, 360, 360]);
});

test('burst pause shrinks with tempo', () => {
  const gaps = (fast: boolean): number[] => {
    const s = field('crossbow'), at: number[] = [];
    if (fast) s.addPerk(s.hero.actor(), 'try.fast');
    run(s, 1);
    for (let n = 0; n < 30; n++) for (const _ of of(n ? run(s, 1) : tap(s), 'shot')) at.push(n);
    return at.map((n) => n - at[0]);
  };
  const step = crossbow.numbers.gap * 60;
  assert.deepEqual(gaps(false), [0, step, step * 2]);
  assert.deepEqual(gaps(true), [0, step / 1.5, step * 2 / 1.5]);
});

// ───────────── Flight

test('a target crossing the projectile path within one step is hit', () => {
  const s = field('bow'), a = dummy(s, 0.8, 3);
  moved(a, 0.8, -3, 0.8, 3);
  const it = shot(s, { speed: 60, maxDist: 9 });
  fly(s, 1 / 60);
  assert.deepEqual(it.hits, [a.id]);
});

test('last partial step: the target stands where it was at step start, not end', () => {
  for (const [z0, z, hit] of [[0, 10, true], [-10, 0, false]] as const) {
    const s = field('bow'), a = dummy(s, 0.6, z);
    moved(a, 0.6, z0, 0.6, z);
    const it = shot(s, { speed: 600, maxDist: 1 });
    fly(s, 1 / 60);
    assert.equal(it.hits.includes(a.id), hit, `from ${z0} to ${z}`);
  }
});

test('beam is instant: hits where the target is now', () => {
  for (const [z0, z, hit] of [[-5, 0, true], [0, 5, false]] as const) {
    const s = field('wand'), a = dummy(s, 4, z);
    moved(a, 4, z0, 4, z);
    beam(s, shot(s, { speed: 1, maxDist: wand.range }));
    assert.equal(a.hp < a.maxHp, hit, `from ${z0} to ${z}`);
  }
});

test('beam neighbors get a secondary hit, the main target an ordinary one', () => {
  const s = field('wand'), a = dummy(s, 4), b = dummy(s, 5, 2);
  const seen = of(tap(s, RMB), 'hit');
  assert.deepEqual(seen.map((e) => [e.target, e.secondary]), [[a.id, false], [b.id, true]]);
});

test('a beam into a mirror dies on it and does not reach neighbors', () => {
  const s = field('wand'), a = dummy(s, 4), b = dummy(s, 5, 1.5), me = s.hero.actor();
  s.addPerk(a, 'try.mirror');
  const seen = tap(s, RMB), over = of(seen, 'shotEnd');
  assert.equal(of(seen, 'hit').length, 0);
  assert.ok(a.hp === a.maxHp && b.hp === b.maxHp && me.hp === me.maxHp);
  assert.deepEqual(over.map((e) => e.why), ['hit']);
  assert.ok(over[0].x < 4 && me.action!.x < 4 && me.action!.data.main === 0, `${over[0].x}`);
  assert.equal(s.w.shots.filter((o) => !o.dead).length, 0);
});

test('a reflected one flies full range from the reflection point', () => {
  const s = field('bow'), me = s.hero.actor();
  s.addPerk(me, 'try.mirror');
  const it = shot(s, { team: 'foe', x: 6, z: 0, face: Math.PI, maxDist: 8 });
  while (it.team === 'foe') run(s, 1);
  const x = it.x, over = of(run(s, 60), 'shotEnd');
  assert.ok(Math.abs(over[0].x - x - 8) < 1e-6 && over[0].why === 'range', `${over[0].x - x}`);
});

// ───────────── Arc

test('bomb: shotHit only for those it could hurt', () => {
  const met: number[] = [];
  const s = range('sling', { extra: [{ perks: { spy: { shotHit(_s, _me, _p, _it, a) { met.push(a.id); } } } }] });
  s.addPerk(s.hero.actor(), 'spy');
  const a = dummy(s, 5), b = dummy(s, 5, 1.5);
  b.safeUntil = 1e9;
  const seen = [...tap(s, { aimX: 5 }), ...run(s, 50, { aimX: 5 })];
  assert.deepEqual(met, [a.id]);
  assert.deepEqual(hurt(seen, a), [sling.damage]);
  assert.equal(of(seen, 'blocked').length, 1, 'the invulnerable one is told about the dodge');
});

test('a mirror in the circle returns the whole arc, an invulnerable mirror is silent', () => {
  for (const safe of [false, true]) {
    const s = field('sling'), me = s.hero.actor(), near = dummy(s, 5), mirror = dummy(s, 5, 1.5);
    s.addPerk(mirror, 'try.mirror');
    if (safe) mirror.safeUntil = 1e9;
    const seen = [...tap(s, { aimX: 5 }), ...run(s, 95, { aimX: 5 })];
    assert.equal(near.hp < near.maxHp, safe, 'the reflected one hurt none of its own');
    assert.equal(me.hp < me.maxHp, !safe, 'returned to the thrower');
    assert.equal(of(seen, 'blocked').filter((e) => e.why === 'mirror').length, safe ? 0 : 1);
  }
});

test("a foe's arc reflects into its owner", () => {
  const s = field('bow'), me = s.hero.actor(), foe = dummy(s, 5);
  s.addPerk(me, 'try.mirror');
  shot(s, { team: 'foe', owner: foe.id, x: 5, total: 0.5, tx: 0, tz: 0, blow: dry(), data: { area: 1 } });
  run(s, 70);
  assert.equal(me.hp, me.maxHp);
  assert.equal(foe.maxHp - foe.hp, 10);
});
