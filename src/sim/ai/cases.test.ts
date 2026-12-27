import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Content } from '../../core/api.ts';
import { blow } from '../../core/make.ts';
import { hypot } from '../../core/math.ts';
import type { Actor } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import type { FoeDef } from '../../data/types.ts';
import { emptyInput } from '../examples/fight.ts';
import { loadSim } from '../sim.ts';
import { LOST, trapped } from './lost.ts';
import { mindOf } from './mind.ts';
import type { Mind } from './mind.ts';
import { EYE, watched } from './view.ts';
import { CHEST, DISTANCE, FOV, PITCH, foe, of, probe, run, standIns, strike, until, visible, wall, winding, zones } from './probe.test.ts';
import type { Probe } from './probe.test.ts';

const near = (a: number, b: number, e = 0.03): boolean => Math.abs(a - b) <= e;
const mind = (p: Probe, a: Actor): Mind => p.s.w.mod.ai.minds[a.id];
const cue = (p: Probe, id: string): number => of(p, 'cue').filter((e) => e.id === id).length;
/** Arena without stones. */
const field = (...a: Parameters<typeof probe>): Probe => { const p = probe(...a); p.s.map.walls.length = 0; p.s.w.navVersion++; return p; };
/** Pen of low walls. */
const pen = (p: Probe, x: number, z: number, r: number): void => { for (const [a, b, c, d] of [[-r, -r, r, -r], [r, -r, r, r], [r, r, -r, r], [-r, r, -r, -r]]) wall(p, x + a, z + b, x + c, z + d, true); };

// ───────────── What the player sees

test('the camera eye in sim is the same as in src/view/camera', () => {
  const text = readFileSync(new URL('../../view/camera/index.ts', import.meta.url), 'utf8');
  for (const line of ['PITCH = Math.atan2(14.2 - 1.45, Math.hypot(2.6, 18.3));', 'FOV = 36.5;', 'CHEST = 0.9;', 'DISTANCE = Math.hypot(2.7 - 0.5, 14.2 - CHEST, 16 + 0.4);']) assert.ok(text.includes(`export const ${line}`), `camera changed: ${line} Fix probe.test.ts and view.ts`);
  assert.ok(near((PITCH * 180) / Math.PI, 34.6, 0.05) && FOV === 36.5);
  assert.ok(near(EYE.up, CHEST + DISTANCE * Math.sin(PITCH), 0.01) && near(EYE.back, DISTANCE * Math.cos(PITCH), 0.01), JSON.stringify(EYE));
});

test('in sight: a spot beside a wall is seen though hidden from the hero; right behind it not seen by the camera', () => {
  const p = field();
  wall(p, 4, -6, 4, 6);
  assert.ok(p.s.nav.ray(0, 0, 7, 0, false) < 1 && watched(p.s, 7, 0), 'a wall between hero and spot does not stop the player');
  wall(p, -8, -4, -2, -4);
  assert.ok(!watched(p.s, -5, -5) && !visible(p.s, -5, -5), 'right behind the wall');
  assert.ok(watched(p.s, -5, -9), 'farther out the camera ray is already above the wall');
  // Everything the player sees by real perspective the frame also counts visible.
  for (let x = -30; x <= 30; x++) for (let z = -30; z <= 20; z++) if (visible(p.s, x, z)) assert.ok(watched(p.s, x, z), `(${x}; ${z})`);
});

test('gathers off frame though there is a closer spot in frame', () => {
  const p = probe();
  pen(p, 6, 0, 3);
  const a = foe(p, 'rustle', 6, 0);
  assert.ok(until(p, () => cue(p, 'foe.gather') > 0, 25));
  assert.ok(!visible(p.s, a.x, a.z), `(${a.x}; ${a.z})`);
});

test('no strike for 30 s and in sight: first leaves the frame, scatters unseen', () => {
  const p = probe(), a = foe(p, 'rustle', 5, 0);
  a.restUntil = 1e9;
  let seen = true;
  assert.ok(until(p, () => { mind(p, a).missed = 1; if (a.ai.state === 'scatter') return true; seen = visible(p.s, a.x, a.z); return false; }, 45));
  assert.ok(p.s.w.time > LOST.watched && !seen, `${p.s.w.time}`);
});

test('failed to leave frame: time given once, then scatters in sight', () => {
  const p = field(), a = foe(p, 'rustle', 5, 0);
  a.restUntil = 1e9; a.speed = 0;
  const starts = new Set<number>();
  assert.ok(until(p, () => { if (a.ai.state === 'scatter') return true; const m = mind(p, a); m.missed = 1; if (m.hideAt) starts.add(m.hideAt); return false; }, 60), 'scattered');
  assert.equal(starts.size, 1);
  assert.ok(near(p.s.w.time - [...starts][0], LOST.hide, 0.05), `${p.s.w.time - [...starts][0]}`);
});

test('left frame and the hero followed: keeps chasing instead of scattering before them on the old timer', () => {
  const p = field(), a = foe(p, 'rustle', 5, 0);
  a.restUntil = 1e9;
  assert.ok(until(p, () => { const m = mind(p, a); m.missed = 1; return !!m.hideAt && hypot(m.way!.x - a.x, m.way!.z - a.z) < 1; }, 45));
  p.s.place(p.me, a.x + 5, a.z);
  // Not counted stuck: sees the hero and struck not long ago.
  run(p, LOST.hide + 1, () => { const m = mind(p, a); m.missed = 1; m.struckAt = p.s.w.time - LOST.scatter - 1; });
  assert.equal(cue(p, 'foe.scatter'), 0);
  assert.equal(mind(p, a).hideAt, 0);
});

test('nowhere to hide: a free chaser does not scatter before the hero, a stuck one does', () => {
  const p = field(), a = foe(p, 'rustle', 0, -8);
  a.restUntil = 1e9;
  // The hero is always 8 m closer to the camera: to the frame edge is farther than the foe searches for cover.
  const long = (stuck: number): void => { p.s.place(a, 0, -8); p.s.place(p.me, 0, 0); a.move.stuck = stuck; const m = mind(p, a); if (m) { m.missed = 1; m.struckAt = p.s.w.time - LOST.watched - 1; } };
  run(p, 15, () => long(0));
  assert.equal(cue(p, 'foe.scatter'), 0);
  assert.equal(mind(p, a).hideAt, 0);
  assert.ok(until(p, () => { if (a.ai.state === 'chase') long(LOST.jam + 1); return cue(p, 'foe.scatter') > 0; }, 2));
});

test('a tree glimpsed between is not a fence: saw the hero, count restarts', () => {
  const p = field(), a = foe(p, 'rustle', 5, 0), m = mind(p, a) ?? mindOf(p.s, a);
  p.s.w.time = 100;
  m.struckAt = 100 - LOST.fence - 1;
  m.blindAt = 100 - LOST.blind / 2;
  assert.ok(!trapped(p.s, a, m, p.me));
  m.blindAt = 100 - LOST.blind - 0.1;
  assert.ok(trapped(p.s, a, m, p.me));
});

test('no spot but in sight: waits as embers the whole time, then gathers', () => {
  const p = field();
  // Unreachable from outside the pen, all visible inside.
  pen(p, 0, 0, 9);
  const a = foe(p, 'rustle', 6, 0);
  run(p, 0.1);
  a.ai.state = 'scatter'; a.ai.since = p.s.w.time;
  mind(p, a).way = { x: 7, z: 0, until: 0, next: 0, home: false };
  const from = p.s.w.time;
  assert.ok(until(p, () => cue(p, 'foe.gather') > 0, 10));
  assert.ok(near(p.s.w.time - from, LOST.gone + LOST.wait, 0.05), `${p.s.w.time - from}`);
});

test('walking home in sight: does not scatter while it can walk', () => {
  for (const hidden of [false, true]) {
    const p = probe(), a = foe(p, 'shieldbearer', hidden ? 24 : 8, 0, 'home');
    a.ai.homeX = a.x; a.ai.homeZ = -6; a.speed = 0.3;
    // Hero is invisible: otherwise the foe returns to the fight.
    let at = 0;
    run(p, 20, () => { p.me.hidden = true; if (!at && a.ai.state === 'scatter') at = p.s.w.time; });
    if (hidden) assert.ok(near(at, LOST.scatter, 0.2), `off frame: ${at}`); else assert.equal(at, 0);
  }
});

test('pacing behind a fence: scatters no sooner than 13 s without a hit', () => {
  const p = probe();
  wall(p, 3, -9, 3, 9, true);
  const a = foe(p, 'rustle', 5, 0);
  a.speed = 0.4;
  let left = 0;
  run(p, 20, () => { if (!left && (mind(p, a)?.hideAt || a.ai.state === 'scatter')) left = p.s.w.time; });
  assert.ok(left >= LOST.fence - 0.05 && left < LOST.fence + 1.5, `${left}`);
});

test('hero on an island: no way there, goes home instead of reappearing in circles', () => {
  const p = probe();
  pen(p, 0, 0, 3);
  const a = foe(p, 'rustle', 7, 0);
  assert.ok(until(p, () => a.ai.state === 'home', 25));
  assert.equal(cue(p, 'foe.scatter'), 0);
});

test('a heavy one cannot fit a gap: third time appears where it reaches, and hits', () => {
  const p = field({ extra: [standIns()] });
  // Hero's room with a 1.4 m passage on the right: the hero fits, a 1.5 m wide Stonemason does not. More spots outside, but there are some inside.
  for (const [x, z, x2, z2] of [[-12, -5, 5, -5], [-12, 5, 5, 5], [-12, -5, -12, 5], [5, -5, 5, -1.1], [5, 1.1, 5, 5]]) wall(p, x, z, x2, z2);
  const a = foe(p, 'stonemason', 9, 3);
  run(p, 90);
  assert.ok(of(p, 'windup').some((e) => e.actor === a.id), 'struck');
  assert.ok(cue(p, 'foe.scatter') <= 3, `scatterings ${cue(p, 'foe.scatter')}`);
});

test('support near the hero does not count as lagging', () => {
  const p = field();
  foe(p, 'candlesnuff', 5, 0);
  let n = 0;
  // The hero keeps stepping away: support catches up, it never strikes itself.
  run(p, 60, () => { if (n++ % 360 === 0) p.s.place(p.me, n % 720 < 360 ? -9 : 9, 0); });
  assert.equal(cue(p, 'foe.scatter'), 0);
});

// ───────────── Queue

test('a hungry one speeds up but does not catch a running hero; a swift one keeps its speed', () => {
  for (const def of ['rustle', 'shieldbearer', 'flitter']) {
    const p = probe({ extra: [standIns()] }), a = foe(p, def, -4, 0), i = emptyInput();
    p.s.place(p.me, -9, 0); p.s.place(a, -17.5, 0);
    run(p, 0.1);
    mind(p, a).struckAt = p.s.w.time - 10;
    let top = 0;
    const gap = p.me.x - a.x;
    i.moveX = 1;
    for (let n = 0; n < 240; n++) { p.me.hp = p.me.maxHp; mind(p, a).turn = p.s.w.time + 1; mind(p, a).seat = 'melee'; p.s.step(i); if (n > 20 && n < 60) top = Math.max(top, hypot(a.vx, a.vz)); }
    const speed = data.foes[def].speed, want = Math.max(speed, Math.min(speed * 1.3, 4.9));
    assert.ok(near(top, want, 0.05), `${def}: ${top} instead of ${want}`);
    if (def !== 'flitter') assert.ok(p.me.x - a.x > gap, `${def} fell behind`);
  }
});

test('a staggered one does not strike for half a second', () => {
  const p = probe(), a = winding(p, 'rustle');
  a.hp = a.maxHp = 1e6;
  strike(p, a);
  const at = p.s.w.time;
  assert.ok(!a.action && until(p, () => !!a.action, 5));
  assert.ok(p.s.w.time - at >= 0.5 - 1 / 60, `${p.s.w.time - at}`);
});

test('failed to arrive four times in a row: to the end of the queue, before that place kept', () => {
  const p = probe();
  wall(p, 2.6, -14, 2.6, 14, true);
  const a = foe(p, 'rustle', 4, 0);
  run(p, 0.2);
  const m = mind(p, a);
  m.since = m.struckAt = 0.01;
  for (let n = 1; n <= 4; n++) {
    m.turn = p.s.w.time - 0.001; m.seat = 'melee'; m.want = 0.01;
    p.s.step(emptyInput());
    assert.equal(m.missed, n);
    assert.ok(n < 4 ? m.since === 0.01 : near(m.since, p.s.w.time, 0.05), `${n}: ${m.since}`);
  }
});

test('a combo keeps its slot: second strike at once though others wait, at most three attack', () => {
  const p = probe({ extra: [standIns()] }), all = [0, 1, 2, 3, 4, 5, 6].map((k) => foe(p, 'icepick', 4 * Math.cos(k), 4 * Math.sin(k)));
  let top = 0;
  run(p, 25, () => { top = Math.max(top, all.filter((a) => a.action).length); });
  for (const a of all) {
    const mine = p.log.filter((l) => l.e.type === 'windup' && l.e.actor === a.id).map((l) => ({ t: l.t, id: (l.e as { id: string }).id }));
    mine.forEach((it, i) => { if (it.id === 'icepick.lunge' && i < mine.length - 1) assert.ok(mine[i + 1].id === 'icepick.second' && mine[i + 1].t - it.t < 0.6, `${a.id}: after ${it.t}`); });
    assert.ok(mine.length > 2);
  }
  assert.equal(top, 3);
});

test("two strikes of different length: uses both, approaching to the short one's range", () => {
  const row: FoeDef = { ...data.foes.shieldbearer, id: 'both', attacks: ['both.long', 'both.short'], numbers: {} };
  const hit = (len: number) => ({ windup: 0.4, tail: 0.3, seat: 'melee' as const, warn: { kind: 'line' as const, len, w: 1 }, blow: blow({ tag: 'both', base: 5 }) });
  data.foes.both = row;
  try {
    const p = probe({ extra: [{ mobs: { both: {} }, attacks: { 'both.long': hit(5), 'both.short': hit(1.8) } }] });
    foe(p, 'both', 6, 0);
    const from: Record<string, number[]> = { 'both.long': [], 'both.short': [] };
    run(p, 60, () => { for (const e of p.s.events) if (e.type === 'windup') from[e.id].push(hypot(e.x - p.me.x, e.z - p.me.z)); });
    assert.ok(from['both.long'].length > 5 && from['both.short'].length > 5, JSON.stringify([from['both.long'].length, from['both.short'].length]));
    assert.ok(from['both.short'].every((d) => d <= 1.8 + p.me.r));
    assert.equal(of(p, 'hit').length, from['both.long'].length + from['both.short'].length, 'every strike on a standing target hit');
  } finally { delete data.foes.both; }
});

test('someone cannot get through: fed ones step away from the hero', () => {
  for (const missed of [0, 2]) {
    const p = probe(), a = foe(p, 'shieldbearer', 4, 0), b = foe(p, 'shieldbearer', 8, 0);
    let far = 0;
    run(p, 3, () => {
      Object.assign(mind(p, a), { struckAt: p.s.w.time - 1, missed: 0 });
      // The second stands still and waits: only the first one's action is seen.
      Object.assign(mind(p, b), { struckAt: p.s.w.time - 5, missed, seat: 'melee' });
      a.restUntil = b.restUntil = p.s.w.time + 1;
      p.s.place(b, 8, 0);
      far = Math.max(far, hypot(a.x, a.z));
    });
    assert.ok(missed ? far > 6.5 : far < 5.8, `${missed}: ${far}`);
  }
});

test('someone cannot get through: a recent attacker gets no right to strike', () => {
  for (const jammed of [false, true]) {
    const p = field();
    run(p, 10);
    const a = foe(p, 'shieldbearer', 4, 0), b = foe(p, 'shieldbearer', 8, 0);
    let turn = false;
    a.restUntil = p.s.w.time + 0.1;
    // While resting does not queue: by the first request the layout is ready.
    run(p, 1, () => {
      mind(p, a).struckAt = p.s.w.time - 3;
      mind(p, b).struckAt = p.s.w.time - (jammed ? 7 : 1);
      b.restUntil = p.s.w.time + 1;
      turn ||= mind(p, a).turn > 0 || !!a.action;
    });
    assert.equal(turn, !jammed);
  }
});

test('has the right to strike but stands off frame: enters and strikes instead of blocking the slot', () => {
  const p = probe({ extra: [standIns()] }), a = foe(p, 'antlerback', 0, 6.7);
  run(p, 0.1);
  Object.assign(mind(p, a), { turn: p.s.w.time + 3, seat: 'melee', want: 0.01 });
  assert.ok(until(p, () => !!a.action, 4), `(${a.x}; ${a.z})`);
});

// ───────────── Hit and echo

test('strike at a point by the hero: a wall between foe and zone is no obstacle', () => {
  const lob: Content = { attacks: { lob: { windup: 0.5, tail: 0.3, seat: 'melee', warn: { r: 2 }, atTarget: true, blow: blow({ tag: 'lob', base: 5 }) } } };
  const p = probe({ extra: [lob] }), a = foe(p, 'shieldbearer', 6, 0);
  assert.ok(p.s.ai.attack(a, 'lob'));
  run(p, 0.2);
  wall(p, 3, -4, 3, 4);
  run(p, 0.6);
  assert.ok(of(p, 'hit').some((e) => e.target === p.me.id));
});

test('hero half behind a corner: hit lands; fully hidden: no', () => {
  for (const [edge, struck] of [[0.05, true], [0.8, false]] as const) {
    const p = probe(), a = foe(p, 'shieldbearer', 1.8, 0);
    a.face = Math.PI;
    assert.ok(p.s.ai.attack(a, 'shieldbearer.push'));
    run(p, 0.2);
    // A wall of radius 0.1 ends at the hero's very middle or slightly beyond.
    p.s.map.walls.push({ x: 0.9, z: -4, x2: 0.9, z2: edge - 0.1, r: 0.1, low: false });
    p.s.w.navVersion++;
    assert.ok(p.s.nav.ray(a.x, a.z, 0, 0, true) < 1, 'middle is blocked');
    assert.ok(until(p, () => a.action?.phase === 'tail'));
    assert.equal(of(p, 'hit').some((e) => e.target === p.me.id), struck, `${edge}`);
  }
});

test('resuming a run also puts out an echo already going', () => {
  let stopped = 0;
  const slow: Content = { attacks: { slow: { windup: 2, tail: 0.3, seat: 'melee', warn: { r: 3 }, blow: blow({ tag: 'slow', base: 5 }), cancel() { stopped++; } } } };
  const p = probe({ extra: [slow] }), a = foe(p, 'shieldbearer', 1.8, 0);
  assert.ok(p.s.ai.attack(a, 'slow'));
  p.s.ai.repeat(a, a.action!, 0.1);
  run(p, 0.4);
  assert.equal(p.s.w.mod.ai.echoes[0].go, 1);
  assert.equal(zones(p, a).length, 2);
  const s = loadSim(p.s.save(), { resume: true, extra: [slow] });
  assert.equal(stopped, 2, 'both windups broken');
  assert.ok(!s.w.mod.ai.echoes.length && !s.w.zones.some((z) => z.owner === a.id && z.hitAt > 0 && !z.dead));
});

test('a shooter cornered by the hero goes sideways instead of standing', () => {
  for (const half of [0.5, 0.7, 0.9]) {
    const p = field(), end = 4;
    for (const side of [1, -1]) wall(p, end, 0, end - 12 * Math.cos(half), side * 12 * Math.sin(half));
    const a = foe(p, 'candlesnuff', 2.2, 0.1);
    a.hp = a.maxHp = 1e9;
    let still = 0, most = 0, x = a.x, z = a.z;
    run(p, 10, () => { still = !a.action && hypot(a.x - x, a.z - z) < 0.002 ? still + 1 : 0; most = Math.max(most, still); x = a.x; z = a.z; });
    assert.ok(most < 60, `angle ${half}: stood ${most / 60} s`);
  }
});

test('passage taken by a standing neighbor, wall to the side: foe goes around diagonally, does not stand', () => {
  const p = field(), end = 3.4;
  for (const side of [1, -1]) wall(p, end, 0, end - 6 * Math.cos(1.1), side * 6 * Math.sin(1.1));
  const a = foe(p, 'rustle', 2.6, 0), plug = foe(p, 'shieldbearer', 1.5, 0);
  for (const it of [a, plug, p.me]) it.hp = it.maxHp = 1e9;
  plug.speed = 0;
  let x = a.x, z = a.z, since = 0, longest = 0;
  run(p, 10, () => {
    plug.action = null;
    if (a.action || hypot(a.x - x, a.z - z) > 0.05) { x = a.x; z = a.z; since = 0; } else longest = Math.max(longest, ++since / 60);
  });
  assert.ok(longest < 2.5, `stood ${longest.toFixed(1)} s`);
});

test('three attack and a fourth with the right is near: waits for a slot on the move', () => {
  const p = probe(), busy = [foe(p, 'rustle', -1.2, 0.8), foe(p, 'rustle', -1.2, -0.8), foe(p, 'rustle', -1.6, 0)];
  assert.ok(until(p, () => busy.every((a) => { if (a.action) a.action.t = 0; return a.action; })));
  const me = foe(p, 'shieldbearer', 1.8, 0);
  let x = me.x, z = me.z, since = 0, longest = 0;
  run(p, 9, () => {
    for (const a of busy) if (a.action) a.action.t = 0;
    if (hypot(me.x - x, me.z - z) > 0.05) { x = me.x; z = me.z; since = 0; } else longest = Math.max(longest, ++since / 60);
  });
  assert.equal(me.action, null);
  assert.ok(longest < 1, `stood ${longest.toFixed(1)} s`);
});
