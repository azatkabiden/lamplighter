import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hypot } from '../../../core/math.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { foeDamage, foeHealth } from '../../../data/formulas.ts';
import { emptyInput } from '../../examples/fight.ts';
import { foe, of, probe, run, until, wall, winding, type Probe } from '../../ai/probe.test.ts';

const near = (a: number, b: number, e = 1e-6): void => assert.ok(Math.abs(a - b) <= e, `${a} instead of ${b}`);
const cues = (p: Probe, id: string) => of(p, 'cue').filter((e) => e.id === id);
const hits = (p: Probe, tag: string) => of(p, 'hit').filter((e) => e.tag === tag && e.target === p.me.id);
const when = (p: Probe, type: string, id: number): number => p.log.find((l) => l.e.type === type && (l.e as { actor?: number }).actor === id)!.t;
const field = (o: Parameters<typeof probe>[0] = {}): Probe => { const p = probe(o); p.s.map.walls.length = 0; p.s.w.navVersion++; return p; };
const dist = (a: Actor, b: Actor): number => hypot(a.x - b.x, a.z - b.z);
/** Guardian in combat, intro over. */
function guard(p: Probe, def: string, x: number): Actor { const a = p.s.boss.start(def, x, 0); run(p, 1.6); return a; }
/** Guardian's own attack right now. */
function own(p: Probe, a: Actor, id: string): void { a.restUntil = 0; a.action = null; assert.ok(p.s.ai.attack(a, id), id); }
const stun = (p: Probe, a: Actor, time = 1): void => p.s.combat.status(a, { id: 'stun', chance: 1, stacks: 1, time, power: 0, scripted: true }, p.me.id, 0);

const roll = (p: Probe, x: number, z: number): void => { p.s.w.hero.dodge.charges = 2; p.s.step({ ...emptyInput(), moveX: x, moveZ: z, pressed: ['dodge'] }); };
const lamp = (p: Probe, x: number, z: number, def = 'lamp') => p.s.level.prop(def, x, z, { light: 5, state: 'lit' });

test('city table: weight, health, speed, damage and windup', () => {
  const table = [['shade', 'normal', 115, 4.6, 'shade.strike', 20, 0.45], ['mannequin', 'heavy', 270, 5.2, 'mannequin.slam', 30, 0.7], ['lampthief', 'normal', 115, 3.2, 'lampthief.strike', 16, 0.5]] as const;
  for (const [def, weight, hp, speed, id, damage, windup] of table) {
    const p = field(), a = foe(p, def, -3, 0);
    assert.deepEqual([a.weight, a.maxHp, a.speed], [weight, hp * foeHealth(1), speed]);
    p.me.face = 0;
    assert.ok(until(p, () => hits(p, id).length > 0, 12), def);
    near(when(p, 'touch', a.id) - when(p, 'windup', a.id), windup, 0.02);
    near(hits(p, id)[0].amount, damage * foeDamage(1));
  }
});

test("Shade repeats the hero's roll after 0.3 s in the same direction and strikes at once", () => {
  const p = field(), a = foe(p, 'shade', 3.4, 0);
  a.restUntil = 99;
  run(p, 0.2);
  const t = p.s.w.time, z = a.z;
  roll(p, 0, 1);
  assert.ok(until(p, () => cues(p, 'shade.roll').length > 0, 1));
  near(p.s.w.time - t, data.foes.shade.numbers.delay, 0.05);
  run(p, 0.45);
  assert.ok(a.z - z > 2, `${a.z - z}`);
  assert.equal(cues(p, 'shade.roll').length, 1);
  a.x = p.me.x + 1.4; a.z = p.me.z; a.data.eager = 1;
  run(p, 0.05);
  assert.equal(a.action?.id, 'shade.strike');
});

test('in world light the Shade freezes and drops the windup, in darkness it comes alive', () => {
  const p = field(), a = winding(p, 'shade'), l = lamp(p, a.x, a.z, 'city.window');
  run(p, 0.05);
  assert.ok(!a.action);
  const x = a.x, z = a.z, n = of(p, 'windup').length;
  run(p, 3);
  near(hypot(a.x - x, a.z - z), 0, 0.3);
  assert.equal(of(p, 'windup').length, n);
  l.light = 0;
  assert.ok(until(p, () => a.action?.phase === 'windup', 3));
});

test('Mannequin stands while watched and walks when the hero turns away; finishes a started hit', () => {
  const p = field(), a = foe(p, 'mannequin', 7, 0);
  const look = (face: number): void => { p.s.w.hero.aimX = p.me.x + Math.cos(face) * 5; p.s.w.hero.aimZ = p.me.z + Math.sin(face) * 5; p.me.face = face; };
  run(p, 1, () => look(0));
  const x = a.x;
  run(p, 2, () => look(0));
  near(a.x, x, 0.05);
  assert.equal(cues(p, 'mannequin.freeze').length, 1);
  run(p, 0.8, () => look(Math.PI));
  assert.ok(a.x < x - 2, `${a.x}`);
  assert.equal(cues(p, 'mannequin.wake').length, 1);
  assert.ok(until(p, () => { look(a.action ? 0 : Math.PI); return hits(p, 'mannequin.slam').length > 0; }, 6));
});

test('Lampthief walks to a fire and puts it out in a second and a half, leaves the beacon and secret lamp alone', () => {
  const p = field(), a = foe(p, 'lampthief', 6, 0), l = lamp(p, 6, 5), keep = [lamp(p, 6, 3, 'beacon'), lamp(p, 6, -3, 'deadlamp')];
  assert.ok(until(p, () => a.action?.id === 'lampthief.snuff', 6));
  const t = p.s.w.time;
  assert.ok(until(p, () => l.light === 0, 3));
  near(p.s.w.time - t, data.attacks['lampthief.snuff'].windup, 0.05);
  assert.equal(cues(p, 'lampthief.out').length, 1);
  assert.ok(keep.every((k) => k.light === 5));
});

test('a knocked Lampthief does not put it out', () => {
  const p = field(), a = foe(p, 'lampthief', 6, 0), l = lamp(p, 6, 1.5);
  assert.ok(until(p, () => a.action?.id === 'lampthief.snuff', 6));
  run(p, 1);
  stun(p, a);
  run(p, 0.8);
  assert.equal(l.light, 5);
});

test("in a Lampthief's darkness others hit 15% harder, it and the lit ones do not", () => {
  const blow = (setup: (p: Probe) => void): number => {
    const p = field(), a = foe(p, 'rustle', 1.6, 0);
    setup(p);
    assert.ok(until(p, () => { a.ai.state = 'chase'; return hits(p, 'rustle.bite').length > 0; }, 8));
    return hits(p, 'rustle.bite')[0].amount;
  };
  const plain = blow(() => {});
  const gloom = (p: Probe): void => { const f = foe(p, 'lampthief', 3, 2); f.restUntil = 99; f.data.snuffAt = 99; };
  near(blow(gloom) / plain, 1 + data.foes.lampthief.numbers.damage, 0.001);
  near(blow((p) => { gloom(p); lamp(p, 0, 0); }) / plain, 1, 0.001);
});

test('Street Sweeper sweeps an arc: darkness stays four seconds and puts out fires under it', () => {
  const p = field(), a = guard(p, 'sweeper', 4);
  own(p, a, 'sweeper.sweep');
  const l = lamp(p, 1, 1), behind = lamp(p, a.x + 3, 0);
  assert.ok(until(p, () => cues(p, 'sweeper.dark').length > 0, 2));
  assert.deepEqual([l.light, behind.light, hits(p, 'sweeper.sweep').length], [0, 5, 1]);
  const t = p.s.w.time;
  assert.ok(until(p, () => !p.s.w.zones.some((z) => z.def === 'sweeper.dark' && !z.dead), 6));
  near(p.s.w.time - t, data.attacks['sweeper.sweep'].numbers.dark, 0.05);
});

test('The Twins: the one you look at stands, the other walks; the pincers close together', () => {
  const p = field(), a = p.s.boss.start('twins', 6, 0), b = p.s.w.actors.find((it) => it.body === a.id)!;
  let one = 0, both = 0, n = 0;
  run(p, 40, () => {
    a.hp = a.maxHp;
    p.me.face = Math.atan2(a.z - p.me.z, a.x - p.me.x);
    if (p.s.w.time < 2 || a.action || b.action) return;
    n++;
    if (a.data.own) one++;
    if (a.data.own && b.data.own) both++;
  });
  assert.ok(one > n * 0.5 && both === 0, `${one} ${both} ${n}`);
  assert.ok(of(p, 'touch').some((e) => e.actor === b.id));
  const q = field(), c = guard(q, 'twins', 5);
  run(q, 60, () => { c.hp = c.maxHp; q.me.face += 0.05; });
  const seen = new Set(of(q, 'touch').filter((e) => q.s.actor(e.actor)?.def === 'twins').map((e) => e.id));
  assert.deepEqual(['mannequin.slam', 'guard.swing', 'twins.pincer'].filter((id) => !seen.has(id)), []);
});

test('Street Sweeper shows all its attacks in a fight', () => {
  const p = field(), a = guard(p, 'sweeper', 6);
  lamp(p, 3, 6);
  run(p, 45, () => { a.hp = a.maxHp; });
  const seen = new Set(of(p, 'touch').filter((e) => e.actor === a.id).map((e) => e.id));
  assert.deepEqual(['lampthief.strike', 'lampthief.snuff', 'sweeper.sweep'].filter((id) => !seen.has(id)), []);
});

test('frozen Mannequin and lit Shade do not hold others off: Rustles hit as usual', () => {
  for (const def of ['mannequin', 'shade']) {
    const p = field(), a = foe(p, def, 3, 0), rest = [foe(p, 'rustle', -4, 2), foe(p, 'rustle', -4, -2)];
    if (def === 'shade') lamp(p, 3, 0, 'city.window');
    let still = 0;
    run(p, 40, () => { p.s.w.hero.aimX = p.me.x + 5; p.s.w.hero.aimZ = p.me.z; p.me.face = 0; if (a.move.mode === 'stay') still++; });
    assert.ok(still > 2200, `${def} stood ${still}`);
    for (const r of rest) {
      const at = of(p, 'windup').filter((e) => e.actor === r.id).length;
      assert.ok(at >= 8, `${def}: Rustle hit ${at} times in 40 s`);
    }
  }
});

test('a lit Shade the hero left behind a wall goes home after 6 s', () => {
  const p = field(), a = foe(p, 'shade', 3, 0);
  lamp(p, 3, 0, 'city.window');
  run(p, 8);
  assert.equal(a.ai.state, 'chase');
  wall(p, 1.5, -9, 1.5, 9);
  assert.ok(until(p, () => a.ai.state === 'home', 7), a.ai.state);
});

test('a lit Shade behind a wall does not go home while its area is in combat and the hero is there', () => {
  const p = field(), a = foe(p, 'shade', 3, 0);
  p.s.map.pieces[0] = { ...p.s.map.pieces[0], x: 0, z: 0, w: 40, d: 40 };
  p.s.w.mod.level.rooms[0] = { ...p.s.w.mod.level.rooms[0], state: 'fight' };
  a.ai.group = 10;
  lamp(p, 3, 0, 'city.window');
  run(p, 1);
  wall(p, 1.5, -9, 1.5, 9);
  run(p, 12, () => assert.equal(a.ai.state, 'chase'));
});

test('Shade keeps a half-second breather after a roll too, and does not stand idle behind a frozen friend', () => {
  const p = field(), a = winding(p, 'shade');
  while (a.action) run(p, 1 / 60);
  const end = p.s.w.time, n = of(p, 'windup').length;
  a.restUntil = 99; a.data.eager = 1; a.x = p.me.x + 1.4; a.z = p.me.z;
  assert.ok(until(p, () => of(p, 'windup').length > n, 2));
  assert.ok(p.s.w.time - end >= 0.45 && p.s.w.time - end < 0.7, `${p.s.w.time - end}`);

  const q = field(), first = foe(q, 'shade', 1.3, 0), next = foe(q, 'shade', 3, 0);
  wall(q, -2, -0.9, 6, -0.9); wall(q, -2, 0.9, 6, 0.9); lamp(q, 1.3, 0, 'city.window').light = 0.9;
  // Farther it leaves the corridor and finds a way around: that's navigation's job.
  let from = 0, most = 0, x = next.x, z = next.z;
  run(q, 4, () => { assert.ok(first.data.lit || q.s.w.time < 0.1); if (next.action || next.data.lit || hypot(next.x - x, next.z - z) > 0.05) { from = q.s.w.time; x = next.x; z = next.z; } most = Math.max(most, q.s.w.time - from); });
  assert.ok(most < 2.6, `stood ${most}`);
});

test('Rustle does not stand idle behind a frozen Mannequin: goes around and hits', () => {
  const p = field(), a = foe(p, 'mannequin', 2, 0), b = foe(p, 'rustle', 4.2, 0);
  let still = 0, most = 0;
  run(p, 20, () => { p.s.w.hero.aimX = p.me.x + 5; p.s.w.hero.aimZ = p.me.z; p.me.face = 0; still = b.action || hypot(b.vx, b.vz) > 0.1 ? 0 : still + 1 / 60; most = Math.max(most, still); });
  assert.ok(a.data.still && most < 2.2, `stood ${most}`);
  assert.ok(of(p, 'windup').filter((e) => e.actor === b.id).length >= 4);
});

test('Shade vanishes and strikes from behind: marker and lane visible from windup start, it is there at the end', () => {
  const row = data.attacks['shade.blink'], p = field(), a = foe(p, 'shade', 5, 0);
  own(p, a, row.id);
  const z = p.s.w.zones.find((o) => o.owner === a.id && o.def === 'warn')!;
  run(p, 0.02);
  const [mark] = cues(p, 'shade.mark');
  assert.ok(z.x < -1.5 && z.hitAt > p.s.w.time + 0.75, 'behind the hero');
  assert.deepEqual([mark.x, mark.z], [z.x, z.z]);
  run(p, row.windup);
  near(hypot(a.x - z.x, a.z - z.z), 0, 0.3);
  near(hits(p, row.id)[0].amount, row.damage * foeDamage(1));
});
test('Shade does not rise in light or behind a wall, does not jump from light, light cancels the hit', () => {
  const p = field(), a = foe(p, 'shade', 5, 0), can = (): boolean => p.s.reg.mobs.shade.can!(p.s, a, 'shade.blink');
  assert.ok(can());
  // Window behind the hero: takes a side spot, not there.
  const l = lamp(p, -3.5, 0, 'city.window');
  l.light = 2;
  assert.ok(p.s.level.lit(-2.2, 0));
  own(p, a, 'shade.blink');
  assert.ok(!p.s.level.lit(a.action!.data.x, a.action!.data.z));
  const lit = lamp(p, a.x, a.z, 'city.window');
  run(p, 0.1);
  assert.ok(!a.action && !p.s.w.zones.some((z) => z.owner === a.id && !z.dead && z.def === 'warn'));
  assert.ok(!can(), 'itself in light');
  lit.light = 0; l.light = 9;
  assert.ok(!can(), 'light around the hero');
});
test('Mannequin up close spins up, not while watched', () => {
  const p = field(), a = foe(p, 'mannequin', 2, 0), look = (face: number) => (): void => { p.s.w.hero.aimX = p.me.x + Math.cos(face) * 5; p.s.w.hero.aimZ = p.me.z + Math.sin(face) * 5; p.me.face = face; };
  run(p, 25, look(0));
  const can = (): boolean => p.s.reg.mobs.mannequin.can!(p.s, a, 'mannequin.spin');
  assert.ok(!of(p, 'windup').some((e) => e.id === 'mannequin.spin') && !can(), 'does not spin while watched');
  run(p, 0.2, look(Math.PI));
  assert.ok(can());
  assert.ok(until(p, () => { look(Math.PI)(); return hits(p, 'mannequin.spin').length > 0; }, 25));
});
test('Lampthief throws a dark lamp in a circle from afar, up close hits with the pole', () => {
  const p = field(), a = foe(p, 'lampthief', 7.5, 0), at: [string, number][] = [];
  run(p, 40, () => { for (const e of p.s.events) if (e.type === 'windup') at.push([e.id, dist(a, p.me)]); if (at.length % 3 === 2 && !a.action) p.s.place(a, p.me.x + 7, p.me.z); });
  assert.ok(at.some((x) => x[0] === 'lampthief.toss') && at.some((x) => x[0] === 'lampthief.strike'));
  for (const [id, d] of at) assert.ok(id === 'lampthief.toss' ? d > 4.4 : d < 2.6, `${id} from ${d}`);
  assert.ok(hits(p, 'lampthief.toss').length > 0);
});
