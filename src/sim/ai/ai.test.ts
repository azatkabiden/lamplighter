import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Content } from '../../core/api.ts';
import { blow, status } from '../../core/make.ts';
import { atan2, hypot, TAU, turn } from '../../core/math.ts';
import type { Actor } from '../../core/types.ts';
import { fingerprint, loadSim } from '../sim.ts';
import { emptyInput } from '../examples/fight.ts';
import { LOST } from './lost.ts';
import { inView } from './view.ts';
import { foe, of, probe, run, strike, until, visible, wall, winding, zones } from './probe.test.ts';
import type { Probe } from './probe.test.ts';

const dist = (p: Probe, a: Actor): number => hypot(a.x - p.me.x, a.z - p.me.z);
const near = (a: number, b: number, e = 0.03): boolean => Math.abs(a - b) <= e;

// ───────────── Sleep, noticing, home

test('wanders at its spot and notices the hero from 11 m, a sleeper from 5 m', () => {
  const p = probe(), a = foe(p, 'rustle', 14, 0, 'idle'), b = foe(p, 'rustle', -7, 0, 'sleep');
  let far = 0, moved = 0;
  run(p, 12, () => { far = Math.max(far, hypot(a.x - 14, a.z)); moved += hypot(a.vx, a.vz) / 60; });
  assert.ok(moved > 1 && far < 4, `walked ${moved}, strayed ${far}`);
  assert.equal(a.ai.state, 'idle');
  assert.equal(b.ai.state, 'sleep');
  assert.ok(hypot(b.x + 7, b.z) < 0.01, 'sleeper does not walk');
  p.s.place(a, 10, 0); p.s.place(b, -4.5, 0);
  run(p, 0.3);
  assert.deepEqual([a.ai.state, b.ai.state], ['notice', 'notice']);
  assert.equal(of(p, 'noticed').length, 2, 'exclamation and sound');
  run(p, 0.5);
  assert.deepEqual([a.ai.state, b.ai.state], ['chase', 'chase']);
});

test('does not notice through a wall, wakes from a hit', () => {
  const p = probe();
  wall(p, 3, -4, 3, 4);
  const a = foe(p, 'rustle', 6, 0, 'sleep');
  a.ai.state = 'idle'; a.ai.homeX = 6;
  p.s.place(a, 6, 0);
  run(p, 0.3);
  assert.equal(a.ai.state, 'idle');
  strike(p, a);
  run(p, 0.1);
  assert.equal(a.ai.state, 'notice');
});

test('the group rises unevenly after, another one sleeps', () => {
  const p = probe(), pack = [0, 1, 2].map((k) => { const a = p.s.ai.spawn('rustle', 10 + k, 6, { group: 5 }); a.ai.state = 'sleep'; return a; });
  const other = p.s.ai.spawn('rustle', 14, 7, { group: 6 });
  other.ai.state = 'sleep';
  strike(p, pack[0]);
  run(p, 1);
  assert.ok(pack.every((a) => a.ai.state === 'chase'));
  assert.equal(other.ai.state, 'sleep');
  const at = p.log.filter((l) => l.e.type === 'noticed').map((l) => l.t);
  assert.ok(new Set(at).size === 3 && at[2] - at[0] <= 0.55, String(at));
});

test('farther than 25 m from the hero returns home and heals', () => {
  const p = probe(), a = foe(p, 'shieldbearer', 12, 0);
  a.hp = 20;
  p.s.place(p.me, -14, 0);
  run(p, 0.2);
  assert.equal(a.ai.state, 'home');
  assert.ok(until(p, () => a.ai.state === 'idle', 12));
  assert.ok(a.hp === a.maxHp && hypot(a.x - 12, a.z) < 1);
});

test('lost the target: goes to the last spot, home after 4 s', () => {
  const p = probe(), a = foe(p, 'rustle', 6, 0);
  run(p, 0.2);
  p.me.hidden = true;
  run(p, 2.5);
  assert.ok(a.ai.state === 'chase' && !a.action && dist(p, a) < 2);
  run(p, 2);
  assert.equal(a.ai.state, 'home');
});

// ───────────── Queue and circle

test('at most three melee and two ranged attack, waiting ones circle at 3–5 m and do not clump', () => {
  const p = probe();
  for (let i = 0; i < 16; i++) foe(p, 'rustle', 5 + (i % 4), i % 8 - 4);
  for (let i = 0; i < 5; i++) foe(p, 'spitter', -8, i * 2 - 4);
  run(p, 4);
  let most = 0, far = 0, n = 0, ring = 0, moved = 0, tight = 1e9;
  run(p, 15, () => {
    const all = p.s.w.actors.filter((a) => a.team === 'foe'), seat = (kind: string): number => all.filter((a) => a.action && p.s.reg.attacks[a.action.id].seat === kind).length;
    most = Math.max(most, seat('melee')); far = Math.max(far, seat('ranged'));
    for (const a of all) {
      for (const b of all) if (b.id > a.id && !a.drive && !b.drive) tight = Math.min(tight, hypot(a.x - b.x, a.z - b.z) / (a.r + b.r));
      const m = p.s.w.mod.ai.minds[a.id];
      if (a.def !== 'rustle' || a.action || m.turn > 0 || a.restUntil > p.s.w.time - 1) continue;
      n++;
      if (dist(p, a) > 2.6 && dist(p, a) < 5.6) ring++;
      if (hypot(a.vx, a.vz) > 0.5) moved++;
    }
  });
  assert.deepEqual([most, far], [3, 2]);
  assert.ok(n > 1000 && ring / n > 0.9, `in the ring ${ring / n}`);
  assert.ok(moved / n > 0.8, `moving ${moved / n}`);
  assert.ok(tight > 0.6, `closest ${tight}`);
});

test('a waiting one does not jitter: direction does not flip back and forth', () => {
  const p = probe();
  for (let i = 0; i < 12; i++) foe(p, 'rustle', 5 + (i % 3), i - 6);
  run(p, 3);
  const last = new Map<number, { x: number; z: number }>();
  let flips = 0, n = 0;
  run(p, 10, () => {
    for (const a of p.s.w.actors) {
      const v = last.get(a.id);
      last.set(a.id, { x: a.vx, z: a.vz });
      if (a.team !== 'foe' || !v || a.action || a.drive || hypot(a.vx, a.vz) < 1 || hypot(v.x, v.z) < 1) continue;
      n++;
      if (Math.abs(turn(atan2(v.z, v.x), atan2(a.vz, a.vx))) > TAU / 4) flips++;
    }
  });
  assert.ok(n > 2000 && flips / n < 0.005, `${flips} of ${n}`);
});

test('rest after a strike 0.8–1.6 s', () => {
  const p = probe(), a = foe(p, 'shieldbearer', 1.6, 0);
  let was = false, n = 0;
  run(p, 30, () => {
    if (was && !a.action) { const rest = a.restUntil - p.s.w.time; n++; assert.ok(rest > 0.75 && rest <= 1.6, String(rest)); }
    was = !!a.action;
  });
  assert.ok(n > 5);
});

test('does not strike from off screen, enters the frame', () => {
  const p = probe(), a = foe(p, 'spitter', 0, 7.5);
  assert.ok(!inView(p.s, a.x, a.z));
  run(p, 0.2);
  assert.equal(p.s.ai.attack(a, 'spitter.spit'), false);
  assert.ok(until(p, () => !!a.action, 8));
  assert.ok(inView(p.s, a.x, a.z));
});

test('shorter visibility: shooter comes closer', () => {
  const p = probe(), a = foe(p, 'spitter', 9, 0);
  p.s.w.env.shootRange = 5;
  assert.equal(p.s.ai.attack(a, 'spitter.spit'), false);
  assert.ok(until(p, () => !!a.action, 8));
  assert.ok(dist(p, a) <= 5);
});

// ───────────── Windup

test('windup: zone on the ground and event in advance, damage exactly at the end', () => {
  const p = probe(), a = winding(p, 'shieldbearer'), w = of(p, 'windup')[0], z = zones(p, a)[0], from = p.s.w.time;
  assert.ok(w.id === 'shieldbearer.push' && w.time === 0.7 && z.def === 'warn' && near(z.hitAt, from + 0.7));
  assert.equal(of(p, 'hit').length, 0);
  assert.ok(until(p, () => of(p, 'hit').length > 0));
  assert.ok(near(p.s.w.time - from, 0.7, 0.02), String(p.s.w.time - from));
  assert.equal(zones(p, a).length, 0);
});

test('any hit staggers a small one in the first 60% of windup, not later', () => {
  for (const [after, breaks] of [[0.1, true], [0.3, false]] as const) {
    const p = probe(), a = winding(p, 'rustle');
    run(p, after);
    strike(p, a, { base: 1 });
    assert.equal(!a.action, breaks);
    assert.equal(zones(p, a).length, breaks ? 0 : 1);
  }
});

test('a normal one is staggered by a hit with base 25+, at most once per 3 s', () => {
  const p = probe(), a = winding(p, 'shieldbearer'), back = { x: 5, z: 0 };
  a.hp = a.maxHp = 1e6;
  strike(p, a, { base: 24 }, back);
  assert.ok(a.action);
  strike(p, a, { base: 25 }, back);
  assert.ok(!a.action);
  const at = p.s.w.time;
  assert.ok(until(p, () => a.action?.phase === 'windup'));
  assert.ok(p.s.w.time - at < 3);
  strike(p, a, { base: 90 }, back);
  assert.ok(a.action, 'second time too soon');
  assert.ok(until(p, () => p.s.w.time - at > 3.05 && a.action?.phase === 'windup'));
  strike(p, a, { base: 25 }, back);
  assert.ok(!a.action, 'after 3 s staggers again');
});

test('heavy and elite are staggered only by stun and freeze, guard and boss not by freeze', () => {
  const cases: [Partial<Actor>, 'stun' | 'frozen' | '', boolean][] = [
    [{ weight: 'heavy' }, '', false], [{ rank: 'elite' }, '', false],
    [{ weight: 'heavy' }, 'stun', true], [{ weight: 'heavy' }, 'frozen', true], [{ rank: 'elite' }, 'stun', true], [{ rank: 'elite' }, 'frozen', true],
    [{ rank: 'guard' }, '', false], [{ rank: 'guard' }, 'frozen', false],
  ];
  for (const [o, id, breaks] of cases) {
    const p = probe(), a = winding(p, 'shieldbearer'), act = a.action;
    Object.assign(a, o, { hp: 1e6, maxHp: 1e6 });
    if (id) p.s.emit('status', { target: a.id, source: p.me.id, status: id, on: true } as never);
    else strike(p, a, { base: 200, heavy: true }, { x: 5, z: 0 });
    run(p, 1 / 60);
    assert.equal(a.action !== act, breaks, `${JSON.stringify(o)} ${id}`);
  }
});

test('a real stun breaks the windup and holds in place', () => {
  const p = probe(), a = winding(p, 'shieldbearer');
  p.s.combat.status(a, status({ id: 'stun', time: 1, scripted: true }), p.me.id, 0);
  run(p, 0.5);
  assert.ok(!a.action && a.tempo === 0 && zones(p, a).length === 0);
  assert.equal(of(p, 'hit').length, 0);
});

/** Attack with its own zones: one hits with the strike, the second 1.5 s after. Records hooks. */
function rig(calls: string[]): Content {
  const zone = (after: number) => (s: Probe['s'], me: Actor, act: { swing: number; windup: number }): void => {
    const hitAt = s.w.time + act.windup + after;
    s.addZone({ def: 'own', owner: me.id, team: me.team, x: me.x, z: me.z, shape: { r: 3 }, blow: blow({ tag: 'own', base: 3 }), hitAt, until: hitAt + 5, swing: act.swing });
  };
  const note = (name: string) => (_s: unknown, me: Actor, _p: unknown, act: { id: string }) => { if (me.team === 'foe') calls.push(`${name} ${act.id}`); };
  return {
    attacks: {
      twin: {
        windup: 1, tail: 1, seat: 'melee',
        start(s, me, act) { calls.push('start'); zone(0)(s, me, act); zone(1.5)(s, me, act); },
        cancel() { calls.push('cancel'); }, touch() { calls.push('touch'); }, end() { calls.push('end'); },
      },
    },
    zones: { own: {} },
    perks: { spy: { swingStart: note('swingStart'), swingTouch: note('swingTouch'), swingDone: note('swingDone'), swingEnd: note('swingEnd') } },
  };
}

test('swing* hooks are called for a foe, cancel instead of touch and end on break and death', () => {
  const calls: string[] = [], p = probe({ extra: [rig(calls)] }), a = foe(p, 'rustle', 1.5, 0);
  p.s.addPerk(a, 'spy');
  assert.ok(p.s.ai.attack(a, 'twin'));
  run(p, 2.2);
  assert.deepEqual(calls.filter((c) => !c.includes('bite')).slice(0, 7), ['swingStart twin', 'start', 'swingTouch twin', 'touch', 'swingDone twin', 'end', 'swingEnd twin']);
  for (const kill of [false, true]) {
    const b = foe(p, 'rustle', 1.5, 2);
    p.s.ai.attack(b, 'twin', p.me);
    calls.length = 0;
    if (!b.action) { b.restUntil = 0; for (const o of p.s.w.actors) if (o !== b && o.action) p.s.ai.interrupt(o); calls.length = 0; assert.ok(p.s.ai.attack(b, 'twin', p.me)); }
    assert.equal(zones(p, b).length, 2);
    if (kill) p.s.combat.kill(b, p.me.id, 'test'); else p.s.ai.interrupt(b);
    run(p, 1 / 60);
    assert.ok(calls.includes('cancel') && !calls.includes('touch') && !calls.includes('end'), calls.join());
    assert.equal(zones(p, b).length, 0);
  }
});

test('Hourglass: zones follow the attack wherever it is taken', () => {
  // The hourglass holds off seconds. Windup 1 s, tail 1 s, late zone 1.5 s after the hit.
  for (const off of [0.6, 2.6, 6]) {
    const p = probe({ extra: [rig([])] }), a = foe(p, 'rustle', 1.5, 0), env = p.s.w.env;
    env.foeTempo = 0.5;
    run(p, 1 / 60);
    a.restUntil = 0;
    if (a.action) p.s.ai.interrupt(a);
    a.restUntil = 0;
    assert.ok(p.s.ai.attack(a, 'twin'));
    const act = a.action!, own = zones(p, a).filter((z) => z.swing === act.swing), late = own[1];
    let struck = 0, hit = 0, gone = 0;
    run(p, 7, () => {
      gone += 1 / 60;
      if (gone >= off) env.foeTempo = 1;
      if (!struck && act.phase === 'tail') { struck = gone; assert.equal(own[0].hitAt, 0, 'zone hit together with contact'); }
      if (a.action === act) assert.equal(late.tempo, a.tempo, `clock ${off}: ${act.phase}`);
      else assert.equal(late.tempo, 1, `clock ${off}: attack ended`);
      if (!hit && late.hitAt === 0) hit = gone;
    });
    // Attack time runs at half while the hourglass holds; after the attack ends the late zone lives in normal time.
    const clock = (need: number): number => (need / 0.5 <= off ? need / 0.5 : off + need - off * 0.5);
    assert.ok(near(struck, clock(1), 0.05), `strike ${struck}, expected ${clock(1)}`);
    assert.ok(near(hit, clock(2) + 0.5, 0.06), `zone ${hit}, expected ${clock(2) + 0.5}`);
  }
});

test('echo: a free one repeats the whole attack, a busy one shows the same warning over its own action', () => {
  for (const busy of [false, true]) {
    const calls: string[] = [], p = probe({ extra: [rig(calls)] }), a = foe(p, 'rustle', 1.5, 0);
    assert.ok(p.s.ai.attack(a, 'twin'));
    const first = a.action!;
    p.s.ai.repeat(a, first, busy ? 0.3 : 2.1);
    run(p, busy ? 0.35 : 2.15);
    const again = p.s.w.zones.filter((z) => z.def === 'own' && z.swing !== first.swing && !z.dead);
    assert.equal(again.length, 2, 'zones visible again');
    assert.equal(calls.filter((c) => c === 'start').length, 2);
    assert.equal(of(p, 'windup').filter((e) => e.id === 'twin').length, 2, 'and audible');
    assert.equal(a.action === first, busy, 'busy one carries on');
    assert.ok(again[0].hitAt - p.s.w.time > 0.9, 'full windup');
    run(p, 1.1);
    assert.equal(calls.filter((c) => c === 'touch').length, 2);
    assert.equal(again[0].hitAt, 0);
  }
});

test('echo of a simple strike: busy one does not move, the ground zone hits', () => {
  const p = probe(), a = winding(p, 'shieldbearer');
  p.s.ai.repeat(a, a.action!, 0.2);
  run(p, 0.25);
  assert.equal(zones(p, a).length, 2);
  const { x, z } = a;
  run(p, 0.75);
  assert.equal(of(p, 'touch').filter((e) => e.actor === a.id).length, 2);
  assert.ok(near(a.x, x) && near(a.z, z));
});

test("echo fades with the owner's death and break", () => {
  for (const kill of [false, true]) {
    const p = probe(), a = winding(p, 'shieldbearer');
    p.s.ai.repeat(a, a.action!, 0.8);
    if (kill) p.s.combat.kill(a, p.me.id, 'test'); else { p.s.ai.interrupt(a); a.restUntil = 1e9; }
    run(p, 3);
    assert.equal(of(p, 'touch').length, 0);
    assert.equal(p.s.w.mod.ai.echoes.length, 0);
  }
});

test('resuming a run clears started windups and echoes', () => {
  const p = probe(), a = winding(p, 'shieldbearer');
  p.s.ai.repeat(a, a.action!, 0.5);
  const s = loadSim(p.s.save(), { resume: true }), b = s.actor(a.id);
  if (b) assert.ok(!b.action);
  assert.ok(s.w.mod.ai.echoes.length === 0 && !s.w.zones.some((z) => z.owner === a.id && z.hitAt > 0 && !z.dead));
});

// ───────────── Decoy, cover

test('decoy: foes in the circle hit it, a boss only if allowed, then the hero again', () => {
  const p = probe(), a = foe(p, 'rustle', 4, 0, 'sleep'), far = foe(p, 'rustle', 14, 8, 'sleep'), boss = foe(p, 'shieldbearer', 5, 3);
  boss.rank = 'boss';
  const bait = p.s.addActor('bait', 6, 0);
  Object.assign(bait, { team: 'hero', hp: 500, maxHp: 500 });
  p.s.ai.lure(bait, 6, 3);
  assert.deepEqual([a, far, boss].map((it) => p.s.ai.target(it)?.id), [bait.id, p.me.id, p.me.id]);
  p.s.ai.lure(bait, 6, 3, true);
  assert.equal(p.s.ai.target(boss)?.id, bait.id);
  boss.rank = 'plain';
  assert.ok(until(p, () => of(p, 'hit').some((e) => e.target === bait.id), 3));
  run(p, 3);
  assert.equal(p.s.ai.target(a)?.id, p.me.id);
});

test('bush hides, strike and flash reveal', () => {
  const p = probe(), a = foe(p, 'rustle', 5, 0, 'sleep');
  p.s.addZone({ def: 'bush', owner: 0, team: 'none', x: 5, z: 0, shape: { r: 1.5 }, cover: true, until: 1e9 });
  run(p, 0.1);
  assert.ok(a.hidden && a.revealUntil <= p.s.w.time);
  p.s.emit('flash', { actor: p.me.id, x: 0, z: 0, r: 7 } as never);
  run(p, 0.05);
  assert.ok(a.revealUntil > p.s.w.time + 3);
  p.s.place(a, 9, 0);
  run(p, 0.05);
  assert.ok(!a.hidden);
});

// ───────────── Out of reach

test('6 and 12 second rule: detour, then scatter and reappear near the hero', () => {
  const p = probe();
  for (const [x, z, x2, z2] of [[6, -3, 12, -3], [12, -3, 12, 3], [12, 3, 6, 3], [6, 3, 6, -3]]) wall(p, x, z, x2, z2, true);
  const a = foe(p, 'rustle', 9, 0);
  let way = 0;
  assert.ok(until(p, () => { const w = p.s.w.mod.ai.minds[a.id]?.way; if (w && w.until > 0 && !way) way = p.s.w.time; return a.ai.state === 'scatter'; }, 20), a.ai.state);
  assert.ok(p.s.w.time >= LOST.scatter - 0.1 && p.s.w.time < LOST.scatter + 3, `scattered at ${p.s.w.time}`);
  assert.ok(way >= LOST.detour - 0.1 && way < LOST.detour + 1.5, `detour at ${way}`);
  assert.equal(a.layer, 'under');
  assert.ok(until(p, () => a.ai.state === 'chase', 3));
  assert.ok(near(a.restUntil - p.s.w.time, 1), 'does not strike for a second');
  assert.ok(String(a.layer) === 'ground' && !(Math.abs(a.x - 9) < 3 && Math.abs(a.z) < 3), 'left the pen');
  assert.ok(until(p, () => of(p, 'hit').some((e) => e.source === a.id), 10), 'and reached');
});

test('guard does not scatter', () => {
  const p = probe();
  for (const [x, z, x2, z2] of [[6, -3, 12, -3], [12, -3, 12, 3], [12, 3, 6, 3], [6, 3, 6, -3]]) wall(p, x, z, x2, z2, true);
  const a = foe(p, 'shieldbearer', 9, 0);
  a.rank = 'guard';
  run(p, 25, () => assert.notEqual(a.ai.state, 'scatter'));
});

test('appears out of sight, even if the hero came to the chosen spot', () => {
  const p = probe();
  const a = foe(p, 'rustle', 6, 0);
  run(p, 0.1);
  a.ai.state = 'scatter'; a.ai.since = p.s.w.time;
  // Spot chosen long ago, now it is right in front of the hero.
  p.s.w.mod.ai.minds[a.id].way = { x: 5, z: 0, until: 0, next: 0, home: false };
  assert.ok(until(p, () => a.ai.state === 'chase', 3));
  assert.ok(!visible(p.s, a.x, a.z), `appeared at (${a.x}; ${a.z})`);
});

test('does not scatter in sight while it can walk; unseen scatters after 12 s', () => {
  for (const hidden of [false, true]) {
    const p = probe();
    // A wall on its side hides from the camera.
    if (hidden) wall(p, -14, -4.2, 14, -4.2);
    const a = foe(p, 'rustle', hidden ? 3 : 5, hidden ? -5.2 : 0);
    if (hidden) a.speed = 0;
    // Cannot strike: the frame sees there was a right but no hit.
    a.restUntil = 1e9;
    let at = 0;
    run(p, 25, () => { const m = p.s.w.mod.ai.minds[a.id]; m.missed = 1; if (!at && a.ai.state === 'scatter') at = p.s.w.time; });
    if (hidden) assert.ok(at >= LOST.scatter - 0.1 && at < LOST.scatter + 1, `behind a wall: ${at}`); else assert.equal(at, 0, 'in sight');
  }
});

test('circles and changes side at a wall instead of pushing into it', () => {
  const p = probe();
  wall(p, 0, 2, 0, 7); wall(p, 0, -2, 0, -7);
  const a = foe(p, 'rustle', 4, 0), sides = new Set<number>();
  a.restUntil = 1e9;
  let stuck = 0, z0 = 9, z1 = -9;
  run(p, 20, () => {
    a.restUntil = 1e9;
    sides.add(p.s.w.mod.ai.minds[a.id].side);
    stuck = Math.max(stuck, a.move.stuck); z0 = Math.min(z0, a.z); z1 = Math.max(z1, a.z);
  });
  assert.equal(sides.size, 2);
  assert.ok(stuck < 1 && z0 < -1 && z1 > 1, `pushed ${stuck}, walked ${z0}…${z1}`);
});

// ───────────── Walls

test('a wall grown during windup blocks the strike; not a ground strike', () => {
  const quake: Content = { attacks: { quake: { windup: 0.5, tail: 0.3, seat: 'melee', warn: { r: 3 }, blow: blow({ tag: 'quake', base: 5 }), ground: true } } };
  for (const [id, low, struck] of [['shieldbearer.push', false, false], ['shieldbearer.push', true, false], ['quake', false, true]] as const) {
    const p = probe({ extra: [quake] }), a = foe(p, 'shieldbearer', 1.8, 0);
    a.face = Math.PI;
    assert.ok(p.s.ai.attack(a, id));
    run(p, 0.2);
    wall(p, 0.95, -4, 0.95, 4, low);
    assert.ok(until(p, () => a.action?.phase === 'tail'));
    run(p, 0.05);
    assert.equal(of(p, 'hit').some((e) => e.target === p.me.id), struck, `${id} ${low}`);
  }
});

test('a zone with its own hit does not pass through a wall: crack, cloud of a burst Sporeling, Blizzard field', () => {
  const hurt = (def: string, shut: boolean): boolean => {
    const p = probe({}, { difficulty: 'dusk' });
    p.s.map.walls.length = 0;
    p.s.w.navVersion++;
    // Wall slightly off the middle: the crack ray passes by, but it covers the hero.
    const crack = def === 'stonemason', a = foe(p, def, crack ? 5 : 2, 0);
    a.face = Math.PI;
    if (def === 'sporeling') p.s.combat.kill(a, p.me.id, 'x'); else assert.ok(p.s.ai.attack(a, def === 'blizzard' ? 'blizzard.field' : 'stonemason.slam'));
    if (crack) p.s.place(p.me, 0, 0.7);
    if (shut) wall(p, crack ? 2 : 1, crack ? 0.45 : -4, crack ? 2 : 1, 5);
    a.restUntil = 1e9;
    run(p, 1.6, () => { p.s.place(a, crack ? 5 : 2, 0); });
    return of(p, 'hit').some((e) => e.target === p.me.id && e.amount > 0);
  };
  for (const def of ['stonemason', 'sporeling', 'blizzard']) assert.deepEqual([hurt(def, false), hurt(def, true)], [true, false], def);
});

test('a shooter off frame that cannot get there goes to the hero, does not stand', () => {
  const p = probe();
  // Spot at the frame edge in a gap between pillars: the ray passes, the body does not.
  wall(p, -4, 5.5, -0.7, 5.5); wall(p, 0.7, 5.5, 4, 5.5);
  const a = foe(p, 'spitter', 0, 7.2);
  let still = 0, most = 0, x = a.x, z = a.z;
  run(p, 8, () => { if (a.action || a.restUntil > p.s.w.time || hypot(a.x - x, a.z - z) > 0.15) { still = 0; x = a.x; z = a.z; } else most = Math.max(most, still += 1 / 60); });
  assert.ok(most < 2.5 && of(p, 'shot').length > 0, `stood ${most}, spot ${a.x} ${a.z}`);
});

// ───────────── Difficulty

test('Darkness: windup 20% shorter, but not below 0.35 s', () => {
  for (const [def, dusk, dark] of [['shieldbearer', 0.7, 0.56], ['tadpole', 0.35, 0.35], ['spitter', 0.6, 0.48]] as const) {
    assert.ok(near(winding(probe({}, { difficulty: 'dusk' }), def).action!.windup, dusk, 1e-6));
    assert.ok(near(winding(probe({}, { difficulty: 'dark' }), def).action!.windup, dark, 1e-6));
  }
});

test('Night: flanks, shooter retreats faster', () => {
  const side = (difficulty: 'dusk' | 'night'): number => {
    const p = probe({}, { difficulty }), a = foe(p, 'rustle', 8, 0);
    p.me.face = 0;
    assert.ok(until(p, () => !!a.action));
    return Math.abs(atan2(a.z - p.me.z, a.x - p.me.x));
  };
  assert.ok(side('night') > side('dusk') + 0.3, `${side('night')} and ${side('dusk')}`);
  const back = (difficulty: 'dusk' | 'night'): number => {
    const p = probe({}, { difficulty }), a = foe(p, 'spitter', 3, 0);
    a.restUntil = 1e9;
    run(p, 1);
    return dist(p, a);
  };
  assert.ok(back('night') > back('dusk') + 0.4, `${back('night')} and ${back('dusk')}`);
});

// ───────────── Saving

test('save mid windup, echo and scatter: the fight goes exactly the same', () => {
  const p = probe({}, { difficulty: 'dark', seed: 9 });
  const kinds = ['rustle', 'spitter', 'shieldbearer', 'candlesnuff'];
  for (let i = 0; i < 14; i++) foe(p, kinds[i % 4], (i % 7) * 2 - 6, i < 7 ? 6 : -7, i % 5 ? 'chase' : 'sleep');
  let b = loadSim(p.s.save()), mid = 0, echo = 0;
  for (let n = 1; n <= 1800; n++) {
    for (const s of [p.s, b]) {
      const me = s.hero.actor();
      me.hp = me.maxHp;
      if (n % 97 === 0) { const a = s.w.actors.find((it) => it.action?.phase === 'windup'); if (a) s.ai.repeat(a, a.action!, 0.4); }
      s.step({ ...emptyInput(), moveX: n % 240 < 60 ? 1 : n % 240 < 120 ? -1 : 0 });
    }
    if (n % 31 !== 0) continue;
    if (p.s.w.actors.some((a) => a.action?.phase === 'windup')) mid++;
    if (p.s.w.mod.ai.echoes.length) echo++;
    assert.equal(fingerprint(b), fingerprint(p.s), `tick ${n}`);
    b = loadSim(b.save());
    assert.equal(b.save(), p.s.save(), `tick ${n}: load`);
  }
  assert.ok(mid > 10 && echo > 1, `windups ${mid}, echoes ${echo}`);
});

test('foe memory in save: none for sleepers, up to 380 bytes per foe in combat', () => {
  const p = probe();
  for (let i = 0; i < 60; i++) foe(p, 'rustle', (i % 10) * 0.8 + 11, Math.floor(i / 10) * 0.8 - 14, 'sleep');
  run(p, 1);
  assert.equal(Object.keys(p.s.w.mod.ai.minds).length, 0);
  for (let i = 0; i < 20; i++) foe(p, 'rustle', (i % 5) - 8, Math.floor(i / 5) + 3);
  run(p, 5);
  const { minds } = p.s.w.mod.ai, n = Object.keys(minds).length;
  assert.ok(n >= 20 && JSON.stringify(minds).length / n < 380, `${JSON.stringify(minds).length / n}`);
});
