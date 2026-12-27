import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { EventMap, GameEvent } from '../../core/events.ts';
import { DT, type World } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { makeFeel } from './index.ts';
import { BACK, LIMIT, makeLag } from './lag.ts';
import { FLASH, FLY, Recoil } from './recoil.ts';
import { BOSS, ELITE, HEAVY, punchOf } from './rules.ts';

const ME = 1, FOE = 2;
const hit = (o: Partial<EventMap['hit']> = {}): GameEvent => ({ type: 'hit', source: ME, target: FOE, targetDef: 'rustle', tag: 'sword', kind: 'melee', element: 'none', amount: 10, absorbed: 0, crit: false, heavy: false, secondary: false, last: false, x: 0, z: 0, dirX: 1, dirZ: 0, ...o });
const kill = (rank: 'plain' | 'elite' | 'guard' | 'boss', o: Partial<EventMap['kill']> = {}): GameEvent => ({ type: 'kill', source: ME, target: FOE, def: 'x', rank, weight: 'small', kind: 'melee', tag: 'sword', reward: 1, charge: 1, power: 1, x: 0, z: 0, elite: [], ...o });
/** A world where one foe moves a meter per second. */
const world = (): World => ({ time: 0, tick: 0, env: { warm: 0 }, hero: { id: ME, held: {} }, actors: [{ id: FOE, x: 0, px: 0, z: 0, pz: 0, ai: {}, data: {}, drive: null, action: null, statuses: [] }], shots: [], zones: [], props: [], platforms: [], drops: [], walls: [] }) as unknown as World;
const step = (w: World): void => { w.tick++; w.time = w.tick / 60; const a = w.actors[0]; a.px = a.x; a.x = w.time; };
const seen = (w: World['actors'][number] | { px: number; x: number }, k: number): number => w.px + (w.x - w.px) * k;

test('hit stop grows with weight: light 30, heavy 70, elite 120, boss 300 ms', () => {
  const stop = (e: GameEvent): number => punchOf(e, ME)?.stop ?? 0;
  assert.equal(stop(hit({ tag: 'daggers' })), 0.03);
  assert.ok(stop(hit({ tag: 'daggers' })) < stop(hit({ tag: 'axe' })) && stop(hit({ tag: 'axe' })) < stop(hit({ tag: 'hammer' })));
  assert.equal(stop(hit({ tag: 'hammer', heavy: true })), 0.07);
  assert.equal(stop(kill('elite')), 0.12); assert.equal(ELITE, 0.12);
  assert.ok(Math.abs(BOSS.stop + BOSS.slow - 0.3) < 1e-9 && punchOf(kill('boss'), ME)!.slow === BOSS.slow);
  for (const tag of [...Object.keys(data.melee), ...Object.keys(data.ranged)]) for (const crit of [true, false]) assert.ok(stop(hit({ tag, crit, last: true })) <= HEAVY, tag);
});

test("fire, poison, shards and others' fights do not hold the picture", () => {
  for (const e of [hit({ kind: 'status' }), hit({ secondary: true }), hit({ source: 5 }), hit({ amount: 0 }), hit({ kind: 'artifact' })]) assert.equal(punchOf(e, ME), null);
});

test('only heavy shakes, but light has a push', () => {
  assert.equal(punchOf(hit(), ME)!.shake, 0);
  assert.ok(punchOf(hit(), ME)!.kick > 0);
  assert.ok(punchOf(hit({ heavy: true }), ME)!.shake > 0 && punchOf(hit({ target: ME, source: FOE, heavy: true }), ME)!.shake > 0);
  assert.ok(punchOf({ type: 'shield', target: FOE, amount: 0, broken: true }, ME)!.stop > 0);
  // shake up to 0.12 m, no more than that combined with the kick
  for (const e of [hit({ heavy: true }), hit({ heavy: true, target: ME, source: FOE })]) { const p = punchOf(e, ME)!; assert.ok(p.kick + p.shake * 0.12 <= 0.12); }
});

test('the picture stands, sim runs, then catches up in 80 ms', () => {
  const w = world(), lag = makeLag(w, (e) => { if (e.type === 'hit') lag.stop(0.07); });
  for (let i = 0; i < 10; i++) { step(w); lag.step(); lag.frame(DT, 1); }
  step(w); lag.on(hit()); lag.step();
  const at = w.time;
  for (let t = 0; t < 4; t++) {
    const { k, dt } = lag.frame(DT, 1);
    assert.ok(Math.abs(seen(lag.shown.actors[0], k) - at) < 1e-9, `frame ${t} stands`);
    assert.equal(dt, 0);
    step(w); lag.step();
  }
  let last = at, n = 0;
  while (lag.behind > 1e-9) {
    const { k } = lag.frame(DT, 1), x = seen(lag.shown.actors[0], k);
    assert.ok(x >= last, 'does not go back'); last = x; n++;
    step(w); lag.step();
    assert.ok(n < 10);
  }
  assert.ok(n <= Math.ceil(BACK / DT) + 1, `caught up in ${n} frames`);
  assert.equal(lag.frame(DT, 1).k, 1);
  assert.ok(Math.abs(seen(lag.shown.actors[0], 1) - w.time) < 1e-9);
});

test('several targets: one stop, not a sum; frequent hits do not drag the picture into the past', () => {
  const w = world(), lag = makeLag(w, () => lag.stop(0.03));
  step(w); for (let i = 0; i < 6; i++) lag.on(hit()); lag.step();
  let stood = 0;
  for (let i = 0; i < 6; i++) { if (lag.frame(DT, 1).dt === 0) stood++; step(w); lag.step(); }
  assert.ok(stood <= 2, `stood ${stood} frames`);
  let worst = 0;
  for (let i = 0; i < 300; i++) { if (i % 3 === 0) lag.on(hit()); step(w); lag.step(); lag.frame(DT, 1); worst = Math.max(worst, lag.behind); }
  assert.ok(worst <= LIMIT + 2 * DT, `lagged by ${worst}`);
});

test('an event is shown when the picture reaches it, each once in order', () => {
  const w = world(), got: number[] = [], lag = makeLag(w, (e) => { got.push((e as EventMap['hit'] & { type: 'hit' }).amount); if (got.length === 1) lag.stop(0.07); });
  step(w); lag.on(hit({ amount: 1 })); lag.on(hit({ amount: 2 })); lag.step();
  assert.deepEqual(got, [1, 2], 'hits of one step are visible at once');
  lag.frame(DT, 1); step(w); lag.on(hit({ amount: 3 })); lag.step(); lag.frame(DT, 1);
  assert.deepEqual(got, [1, 2]);
  for (let i = 0; i < 20; i++) { step(w); lag.on(hit({ amount: 4 + i })); lag.step(); lag.frame(DT, 1); }
  assert.deepEqual(got, Array.from({ length: 23 }, (_, i) => i + 1));
});

test('30 and 144 frames per second: the picture ends matching the world', () => {
  for (const fps of [30, 144]) {
    const w = world(), lag = makeLag(w, () => lag.stop(0.07));
    let rest = 0;
    for (let i = 0; i < fps * 2; i++) {
      rest += 1 / fps;
      while (rest >= DT) { rest -= DT; step(w); if (w.tick % 40 === 7) lag.on(hit()); lag.step(); }
      const { k } = lag.frame(1 / fps, rest / DT), x = seen(lag.shown.actors[0], k);
      assert.ok(x <= w.time + 1e-9 && x >= w.time - 0.2, `${fps}: ${x} and ${w.time}`);
    }
    assert.equal(lag.behind, 0);
  }
});

test('“less motion” and shake off: camera stands, hit stop remains', () => {
  for (const moves of [true, false]) {
    const w = world(); let shook = 0;
    const feel = makeFeel(w, { shake: () => shook++, moves: () => moves, play: () => {} });
    step(w); feel.on(hit({ heavy: true })); feel.step();
    assert.equal(Math.hypot(feel.push.x, feel.push.z) > 0, moves);
    assert.equal(shook > 0, moves);
    assert.equal(feel.frame(DT, 1).dt, 0);
  }
});

test('a 60 ms flash runs during hit stop too, “fewer flashes” dims it', () => {
  const r = new Recoil('small'), soft = new Recoil('small'), o = { calm: false, lessFlashes: false }, blow = { heavy: false, crit: false, secondary: false };
  r.hit(1, 0, blow); soft.hit(1, 0, blow);
  r.step(0, 0.016, o); soft.step(0, 0.016, { calm: false, lessFlashes: true });
  assert.ok(r.flash > 0.9 && soft.flash < 0.35);
  r.step(0, FLASH, o); assert.equal(r.flash, 0);
});

test('stagger by weight: light ones farther, and each returns', () => {
  const far = (weight: 'small' | 'normal' | 'heavy'): number => {
    const r = new Recoil(weight); let best = 0;
    r.hit(1, 0, { heavy: false, crit: false, secondary: false });
    for (let i = 0; i < 40; i++) { r.step(DT, DT, { calm: false, lessFlashes: false }); best = Math.max(best, r.x); }
    assert.equal(r.x, 0); return best;
  };
  assert.ok(far('small') > far('normal') && far('normal') > far('heavy') && far('heavy') > 0);
});

test('a finished one flies with the hit, falls and raises dust once', () => {
  const r = new Recoil('small'); let dust = 0;
  r.hit(0, 1, { heavy: true, crit: false, secondary: false }); r.kill();
  for (let i = 0; i < 60; i++) { r.step(DT, DT, { calm: false, lessFlashes: false }); if (r.landed) { dust++; assert.ok(i * DT < FLY + 2 * DT); } }
  assert.ok(r.z > 1 && Math.abs(r.x) < 1e-9 && r.y < 1e-9);
  assert.equal(dust, 1);
});
