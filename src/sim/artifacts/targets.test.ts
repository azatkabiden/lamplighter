import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import { hypot } from '../../core/math.ts';
import type { Actor } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { bite, cast, field, IDS, kindle, PLACES, ready, rise, step, target } from './probe.test.ts';
import type { Place } from './probe.test.ts';

/** Every artifact on every target: small, normal, heavy, elite, guardian, boss, airborne, burrowed, on a raft, at a wall. */
type Check = (s: Sim, a: Actor, at: Place) => void;
const near = (got: number, want: number, text: string, eps = 1e-6): void => assert.ok(Math.abs(got - want) <= eps * Math.max(1, Math.abs(want)), `${text}: ${got}, not ${want}`);
const lost = (a: Actor): number => a.maxHp - a.hp;
const used = (s: Sim, id: string): void => { assert.ok(cast(s, id, 4), id); assert.ok(!ready(s, id)); };
const refused = (s: Sim, id: string): void => { assert.ok(!cast(s, id, 4)); assert.ok(ready(s, id), 'refusal does not spend the cooldown'); };

const checks: Record<string, Check> = {
  top(s, a, at) {
    used(s, 'top');
    const bait = s.w.actors.find((o) => o.def === 'artifact.top')!, me = s.hero.actor();
    step(s, 4.9);
    assert.equal(s.ai.target(a), at === 'boss' ? me : bait);
    s.combat.hit(bait, bite, { source: a.id, team: 'foe', x: a.x, z: a.z });
    assert.equal(bait.hp, 1);
    const kills = step(s, 0.3).filter((e) => e.type === 'kill');
    assert.equal(s.ai.target(a), me);
    assert.deepEqual([kills.length, s.actor(bait.id)], [0, null]);
  },
  bell(s, a, at) {
    used(s, 'bell');
    assert.equal(a.statuses.find((o) => o.id === 'cold')?.stacks ?? 0, at === 'under' ? 0 : 3);
  },
  fireflies(s, a, at) {
    used(s, 'fireflies');
    step(s, 8.1);
    const all = 128 * rise(s);
    if (at === 'under') assert.equal(lost(a), 0);
    else assert.ok(lost(a) > all * 0.85 && lost(a) < all * 1.4, `${lost(a)} of ${all}`);
    assert.equal(s.w.zones.filter((z) => z.def === 'artifact.firefly').length, 0);
  },
  hook(s, a, at) {
    if (at === 'under') return refused(s, 'hook');
    const me = s.hero.actor(), light = !['heavy', 'elite', 'guard', 'boss'].includes(at), hx = me.x, ax = a.x;
    used(s, 'hook');
    step(s, 0.4);
    const gap = hypot(a.x - me.x, a.z - me.z) - a.r - me.r;
    assert.ok(gap > -0.05 && gap < 0.45, `between bodies ${gap}`);
    near(light ? me.x : a.x, light ? hx : ax, 'who stands', 0.05);
    assert.ok(!a.drive && !me.drive);
  },
  'thunder-jar'(s, a, at) {
    if (at === 'under') return refused(s, 'thunder-jar');
    used(s, 'thunder-jar');
    const hit = 60 * rise(s);
    assert.ok([1, 1.5].some((k) => Math.abs(lost(a) - hit * k) < 1e-6), `${lost(a)}`);
  },
  tar(s, a, at) {
    used(s, 'tar');
    step(s, 1);
    const dry = at === 'air' || at === 'under';
    assert.equal(s.combat.has(a, 'slow'), !dry);
    kindle(s, a.x, a.z);
    step(s, 5.2);
    const all = 35 * rise(s);
    if (dry) assert.equal(lost(a), 0);
    else assert.ok(lost(a) > all - 1e-6 && lost(a) <= all * 1.5, `${lost(a)} of ${all}`);
    assert.ok(!s.w.zones.some((z) => z.def.startsWith('artifact.tar')) && !s.w.props.some((p) => p.def === 'artifact.tar'));
  },
  'owl-feather'(s, a) { used(s, 'owl-feather'); step(s, 0.1); assert.deepEqual([lost(a), a.statuses.length, a.tempo], [0, 0, 1]); },
  drum(s, a) { used(s, 'drum'); step(s, 0.1); assert.deepEqual([lost(a), a.mods.attackSpeed], [0, 0]); },
  mirror(s, a, at) {
    used(s, 'mirror');
    const me = s.hero.actor();
    s.combat.hit(me, bite, { source: a.id, team: 'foe', x: a.x, z: a.z });
    near(me.maxHp - me.hp, 5, 'half to the hero');
    near(lost(a), at === 'under' ? 0 : 5, 'half to the foe');
    step(s, 1.6);
    s.combat.hit(me, bite, { source: a.id, team: 'foe', x: a.x, z: a.z });
    near(me.maxHp - me.hp, 15, 'mirror ran out');
  },
  seed(s, a) {
    const me = s.hero.actor();
    used(s, 'seed');
    const w = s.w.walls.at(-1)!;
    near(hypot(w.x2 - w.x, w.z2 - w.z), 5, 'length');
    near(w.x, 2, 'in front of the hero');
    step(s, 0.1);
    assert.ok(!s.nav.sees(me, a));
    assert.ok(s.nav.free(a.x, a.z, a.r - 0.02) || a.layer !== 'ground', 'target not in the bush');
    step(s, 6);
    assert.ok(s.nav.sees(me, a) && !s.w.walls.length);
  },
  hourglass(s, a, at) {
    used(s, 'hourglass');
    step(s, 2.9);
    assert.equal(a.tempo, at === 'guard' || at === 'boss' ? 0.8 : 0.5);
    assert.equal(s.hero.actor().tempo, 1);
    step(s, 0.2);
    assert.equal(a.tempo, 1);
  },
  'warm-stone'(s, a) {
    const me = s.hero.actor();
    me.hp = 10;
    a.hp = 5000;
    used(s, 'warm-stone');
    step(s, 6.2);
    near(me.hp, 10 + me.maxHp * 0.18, 'healing');
    assert.equal(a.hp, 5000);
  },
  burrow(s, a) {
    const me = s.hero.actor();
    used(s, 'burrow');
    step(s, 0.5, { moveX: 1 });
    assert.ok(me.x > 2.8, `came out at ${me.x}`);
    step(s, 0.5);
    assert.ok(s.nav.free(me.x, me.z, me.r - 0.02));
    if (a.layer === 'ground') assert.ok(hypot(a.x - me.x, a.z - me.z) > a.r + me.r - 0.05, 'not inside a foe');
    step(s, 12);
    assert.ok(!s.w.props.some((p) => p.def === 'artifact.burrow'));
  },
  'glow-jar'(s, a, at) {
    used(s, 'glow-jar');
    step(s, 0.2);
    assert.ok(!s.combat.has(a, 'light'), 'still flying');
    step(s, 5.9);
    assert.equal(s.combat.has(a, 'light'), at !== 'under');
    assert.ok(s.level.lit(4, 0));
    step(s, 0.4);
    assert.ok(!s.combat.has(a, 'light') && !s.level.lit(4, 0));
  },
};

test('every artifact of the table is checked', () => assert.deepEqual(Object.keys(checks).sort(), [...IDS].sort()));
for (const id of IDS) for (const at of PLACES) test(`${data.artifacts[id].name}: ${at}`, () => { const s = field(); checks[id](s, target(s, at), at); });
