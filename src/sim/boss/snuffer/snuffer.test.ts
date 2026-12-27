import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../../core/api.ts';
import type { GameEvent } from '../../../core/events.ts';
import { hypot } from '../../../core/math.ts';
import type { Actor, Difficulty, Prop } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { foeDamage } from '../../../data/formulas.ts';
import { loadSim } from '../../sim.ts';
import { quiet } from '../../examples/fight.ts';
import { field, hurt, immortal, run } from '../../elite/probe.test.ts';
import { SCENE } from './finale.ts';

const { snuffer } = data.bosses, N = snuffer.numbers;
const calm = (s: Sim): void => { for (const list of [s.w.zones, s.w.shots, s.w.timers]) for (const o of list) o.dead = true; };
const lamps = (s: Sim, state?: string): Prop[] => s.w.props.filter((p) => p.def === 'city.lamp' && !p.dead && (!state || p.state === state));
/** Fight on, the Snuffer idle in the middle, hero x meters away, nobody starts anything. */
function duel(phase = 0, d: Difficulty = 'dusk', x = 6): { s: Sim; me: Actor; hero: Actor } {
  const s = field(d), me = s.boss.start('snuffer', 0, 0), hero = s.hero.actor();
  me.perks = me.perks.filter((p) => !p.id.startsWith('elite.'));
  const still = (): void => { immortal(s)(); s.place(hero, x, 0); me.data.snuffAt = 1e9; if (!me.drive && !me.action) me.restUntil = s.w.time + 1; };
  run(s, 3.05, {}, still);
  for (let i = 0; i < phase; i++) { hurt(s, me, 1e7); run(s, 3.4, {}, still); }
  for (const a of s.w.actors) if (a.master === me.id) a.dead = true;
  s.ai.interrupt(me); calm(s);
  me.data.callAt = me.data.snuffAt = me.restUntil = 1e9;
  me.data.comboAt = me.data.swing = me.data.tiredUntil = 0;
  s.place(me, 0, 0); s.place(hero, x, 0);
  run(s, 1 / 60);
  hero.hp = hero.maxHp; hero.safeUntil = 0;
  return { s, me, hero };
}
const lost = (s: Sim): number => s.hero.actor().maxHp - s.hero.actor().hp;
const hits = (seen: GameEvent[], tag: string): number => seen.filter((e) => e.type === 'hit' && e.tag === tag && e.amount > 0).length;
const cues = (seen: GameEvent[], id: string): number => seen.filter((e) => e.type === 'cue' && e.id === id).length;
const near = (a: number, b: number, e = 0.01): void => assert.ok(Math.abs(a - b) <= e, `${a} instead of ${b}`);
const windup = (s: Sim, me: Actor, id: string): void => { assert.ok(s.ai.attack(me, id)); run(s, data.attacks[id].windup - 0.05); assert.equal(lost(s), 0, `${id} hurts before the windup ends`); };

test('swing: visible ahead, hits in front, a step aside saves; the second half as strong', () => {
  const { s, me } = duel(0, 'dusk', 2.2);
  windup(s, me, 'snuffer.combo');
  assert.equal(hits(run(s, 0.2), 'snuffer.combo'), 1);
  const first = lost(s);
  near(first, data.attacks['snuffer.combo'].damage * foeDamage(s.w.run.power), 0.5);
  const next = duel(0, 'dusk', 2.2);
  next.me.data.swing = 1; next.me.data.aim = 0;
  windup(next.s, next.me, 'snuffer.combo');
  run(next.s, 0.2);
  near(lost(next.s), first / 2, 0.5);
  const side = duel(0, 'dusk', 2.2);
  windup(side.s, side.me, 'snuffer.combo');
  side.s.place(side.hero, side.me.x - 2, side.me.z);
  assert.equal(hits(run(side.s, 0.2), 'snuffer.combo'), 0);
});

test('clot: one flies along the strip, in the dark a fan of three, a side step saves', () => {
  for (const [phase, n] of [[0, 1], [1, 3]]) {
    const { s, me } = duel(phase);
    windup(s, me, 'snuffer.bolt');
    assert.equal(s.w.zones.filter((z) => z.def === 'warn' && !z.dead).length, n);
    run(s, 0.1);
    assert.equal(s.w.shots.filter((q) => q.def === 'snuffer.bolt' && !q.dead).length, n);
    assert.equal(hits(run(s, 1.5), 'snuffer.bolt'), 1);
    const side = duel(phase);
    windup(side.s, side.me, 'snuffer.bolt');
    side.s.place(side.hero, 6, 1.1);
    assert.equal(hits(run(side.s, 1.5), 'snuffer.bolt'), 0);
  }
});

test('roll carries 5 m, briefly invulnerable, hurts nobody', () => {
  const { s, me } = duel(0, 'dusk', 2.5);
  assert.ok(s.ai.attack(me, 'snuffer.roll'));
  run(s, 0.4);
  assert.equal(hurt(s, me, 100), 0);
  run(s, 0.6);
  assert.ok(hypot(me.x, me.z) > 3.5);
  assert.equal(lost(s), 0);
});

test('the cap puts out one lamp, two on Night, and a flash relights', () => {
  for (const [d, n] of [['dusk', 1], ['night', 2]] as const) {
    const { s, me } = duel(0, d), p = lamps(s)[0];
    assert.equal(lamps(s, 'lit').length, N.lamps);
    s.place(me, p.x * 0.8, p.z * 0.8);
    me.data.lamp = p.id;
    assert.ok(s.ai.attack(me, 'snuffer.snuff', p));
    run(s, data.attacks['snuffer.snuff'].windup + 0.1);
    assert.equal(lamps(s, 'lit').length, N.lamps - n);
    assert.equal(p.state, 'idle');
  }
});

test('darkness: damage 40% less, more by a lit lamp, nearby light dazzles, lamp goes out by itself', () => {
  const { s, me } = duel(1);
  assert.ok(s.w.env.dark);
  assert.equal(lamps(s, 'lit').length, 0);
  const dark = hurt(s, me, 1000);
  near(dark, 1000 * (1 - N.darkGuard), 1);
  const p = lamps(s)[0];
  s.place(me, p.x * 0.8, p.z * 0.8);
  s.place(s.hero.actor(), p.x * 0.88, p.z * 0.88 + 1);
  const seen = run(s, N.hold + 0.3, { held: { use: true } as never, pressed: ['use'] }, immortal(s));
  if (p.state !== 'lit') assert.fail(`lamp ${p.state}`);
  assert.equal(cues(seen, 'snuffer.blind'), 1);
  assert.ok(s.combat.has(me, 'stun'));
  assert.ok(hurt(s, me, 300) > 300);
  run(s, N.lampTime + 0.5, {}, () => { immortal(s)(); me.restUntil = 1e9; });
  assert.equal(p.state, 'idle');
});

test('memory: roots, jump, dive and swoop shown the whole windup, hurt inside the drawing and spare outside', () => {
  for (const id of ['snuffer.roots', 'snuffer.jump', 'snuffer.burrow', 'snuffer.dive']) {
    const go = (dodge: boolean): number => {
      const { s, me, hero } = duel(2);
      assert.ok(s.ai.attack(me, id));
      assert.ok(s.w.zones.some((z) => !z.dead && z.owner === me.id), `${id} without drawing`);
      const seen = run(s, data.attacks[id].windup - 0.05);
      assert.equal(hits(seen, id), 0, id);
      if (dodge) s.place(hero, 0, id === 'snuffer.roots' || id === 'snuffer.dive' ? 7 : -9);
      return hits(run(s, 1), id);
    };
    assert.equal(go(false), 1, id);
    assert.equal(go(true), 0, id);
  }
});

test('Darkness: a shadow repeats the swing, a second later and weaker', () => {
  const echo = (d: Difficulty): number => {
    const { s, me } = duel(0, d, 2.2);
    windup(s, me, 'snuffer.combo');
    run(s, 0.2);
    s.ai.interrupt(me);
    const zone = s.w.zones.find((z) => z.def === 'snuffer.echo' && !z.dead);
    assert.equal(!!zone, d === 'dark');
    return hits(run(s, 1.2, {}, () => { me.data.comboAt = 0; }), 'snuffer.echo');
  };
  assert.equal(echo('night'), 0);
  assert.equal(echo('dark'), 1);
});

/** Get to the scene: health at the bottom, the Snuffer waits in the middle. */
function asked(): ReturnType<typeof duel> {
  const it = duel(2);
  it.s.place(it.me, 4, 3);
  hurt(it.s, it.me, 1e7);
  assert.ok(!it.me.dead, 'a hit cannot take the last drops');
  run(it.s, 1.5, {}, immortal(it.s));
  assert.ok(it.me.data.peace);
  near(hypot(it.me.x, it.me.z), 0, 0.3);
  return it;
}
test('finale: waits on the mosaic and no longer strikes; lantern, lights in turn, Ignat sits instead', () => {
  const { s, me, hero } = asked();
  s.place(hero, 1.5, 0);
  assert.equal(hurt(s, me, 1e7), 0);
  run(s, 10);
  assert.equal(lost(s), 0);
  assert.ok(!me.dead);
  const seen = run(s, N.hold + 0.3, { held: { use: true } as never, pressed: ['use'] });
  assert.equal(cues(seen, 'snuffer.offer'), 1);
  assert.equal(lamps(s, 'lit').length, 0);
  run(s, SCENE.lamp + SCENE.step * 3);
  const some = lamps(s, 'lit').length;
  assert.ok(some > 1 && some < N.lamps, `lit ${some}`);
  const end = run(s, SCENE.end);
  assert.ok(me.dead && end.some((e) => e.type === 'bossEnd'));
  assert.equal(lamps(s, 'lit').length, N.lamps);
  assert.ok(!s.w.env.dark);
});

/** The clearing is cleared in trials, but loading rebuilds the map: take the map signature from the intact one. */
const again = (s: Sim, resume: boolean): Sim => loadSim(JSON.stringify({ ...JSON.parse(s.save()), map: JSON.parse(quiet().save()).map }), { resume });
test('load mid-scene: scene plays to the end; return to the fight restarts the hall', () => {
  const { s, hero } = asked();
  s.place(hero, 1.5, 0);
  run(s, N.hold + 0.3, { held: { use: true } as never, pressed: ['use'] });
  const t = again(s, false);
  run(t, SCENE.end + 0.5);
  assert.equal(lamps(t, 'lit').length, N.lamps);
  assert.ok(!t.boss.active());
  const back = again(duel(1).s, true);
  assert.ok(!back.w.env.dark);
  assert.equal(lamps(back, 'lit').length, N.lamps);
});

test("Ignat's Shadow in the Abyss waits for no lantern: falls from a hit, no scene", () => {
  const { s, me } = duel(1);
  s.abyss.memory = () => true;
  hurt(s, me, 1e7);
  run(s, 3.4, {}, immortal(s));
  hurt(s, me, 1e7);
  assert.ok(me.dead);
  run(s, 1);
  assert.ok(!s.w.props.some((p) => !p.dead && p.def === 'snuffer.offer'));
});
