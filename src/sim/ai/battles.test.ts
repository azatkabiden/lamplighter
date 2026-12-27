import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import type { Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import { cos, hypot, sin, TAU } from '../../core/math.ts';
import { chance, int, makeRng, pick, range } from '../../core/rng.ts';
import type { RngState } from '../../core/rng.ts';
import { emptyInput, quiet } from '../examples/fight.ts';
import { visible } from './probe.test.ts';

/** Honesty check: whether a foe is visible in frame by the camera's real perspective, not by VIEW. Hero in the center, 16:10 screen. */
const D = Math.PI / 180, PITCH = 34.6 * D, HALF = Math.tan((36.5 / 2) * D), DIST = 21.2, SHIFT = 1.5;

/** dx, dz from the hero. The cursor moves the camera 1.5 m to the most awkward side, a 1.2 m body is visible at least to the waist. */
function onScreen(dx: number, dz: number, aspect = 1.6): boolean {
  for (const [sx, sz] of [[0, 0], [SHIFT, 0], [-SHIFT, 0], [0, SHIFT], [0, -SHIFT]]) {
    const x = dx - sx, z = dz - sz, y = 0.6;
    const depth = DIST - z * Math.cos(PITCH) - y * Math.sin(PITCH), up = y * Math.cos(PITCH) - z * Math.sin(PITCH);
    if (depth <= 0 || Math.abs(up / depth) > HALF || Math.abs(x / depth) > HALF * aspect) return false;
  }
  return true;
}

/** FIRST: which seed to start from. */
const FIGHTS = Number(process.env.FIGHTS ?? 1000), FIRST = Number(process.env.FIRST ?? 0), THREADS = 3, SECONDS = 40;
const KINDS = ['rustle', 'rustle', 'rustle', 'spitter', 'shieldbearer', 'candlesnuff'];

interface Totals { fights: number; foes: number; attacks: number; hits: number; interrupted: number; scattered: number; /** Scattered in sight, of them closer than 8 m; reassembled in sight. */ seen: number; close: number; gathered: number; home: number; wait: number; still: number; idle: number; bad: string[] }
const zero = (): Totals => ({ fights: 0, foes: 0, attacks: 0, hits: 0, interrupted: 0, scattered: 0, seen: 0, close: 0, gathered: 0, home: 0, wait: 0, still: 0, idle: 0, bad: [] });

/** Target bot: wanders, stands, runs along walls, sometimes hits and rolls. In every fourth fight stands like a post. */
function makeBot(rng: RngState, still: boolean): (s: Sim, i: Input) => void {
  let until = 0, dir = 0, go = 0, hit = false;
  return (s, i) => {
    const me = s.hero.actor();
    if (s.w.time >= until) {
      until = s.w.time + range(rng, 0.5, 3);
      dir = range(rng, 0, TAU);
      go = still || chance(rng, 0.35) ? 0 : 1;
      hit = !still && chance(rng, 0.3);
    }
    i.moveX = cos(dir) * go; i.moveZ = sin(dir) * go;
    i.aimX = me.x + cos(dir) * 3; i.aimZ = me.z + sin(dir) * 3;
    i.held.melee = hit;
    i.pressed = !still && chance(rng, 0.005) ? ['dodge'] : [];
  };
}

function fight(seed: number, out: Totals): void {
  const rng = makeRng(seed, 'battle'), s = quiet({}, { seed, difficulty: pick(rng, ['dusk', 'night', 'dark']) });
  const say = (text: string): void => { if (out.bad.length < 20) out.bad.push(`fight ${seed}, ${s.w.time.toFixed(2)} s: ${text}`); };
  // Walls with gaps, a bush and low fences.
  for (let n = int(rng, 0, 4); n > 0; n--) {
    const x = range(rng, -14, 14), z = range(rng, -11, 11), a = range(rng, 0, TAU), len = range(rng, 2, 9);
    if (hypot(x, z) > 3) s.map.walls.push({ x, z, x2: x + cos(a) * len, z2: z + sin(a) * len, r: 0.5, low: chance(rng, 0.3) });
  }
  s.w.navVersion++;
  const me = s.hero.actor(), at = s.nav.nearest(0, 0, 0.5);
  s.place(me, at.x, at.z);
  for (let n = int(rng, 6, 14); n > 0; n--) {
    const p = s.nav.nearest(range(rng, -18, 18), range(rng, -13, 13), 0.8);
    s.ai.spawn(pick(rng, KINDS), p.x, p.z, { group: int(rng, 0, 2), elite: chance(rng, 0.05) ? [] : undefined });
    out.foes++;
  }
  const bot = makeBot(rng, seed % 4 === 0), i = emptyInput();
  interface Watch { warned: number; time: number; /** How long a hero standing nearby waits for a hit. */ bored: number; attacked: number; queued: number; x: number; z: number; moved: number; since: number }
  const seen = new Map<number, Watch>();
  for (let n = 0; n < SECONDS * 60; n++) {
    bot(s, i);
    me.hp = me.maxHp;
    s.step(i);
    const now = s.w.time, busy = { melee: 0, ranged: 0, free: 0 };
    for (const a of s.w.actors) {
      if (a.team !== 'foe') continue;
      let w = seen.get(a.id);
      if (!w) seen.set(a.id, (w = { warned: -1, time: 0, bored: 0, attacked: now, queued: 0, x: a.x, z: a.z, moved: now, since: now }));
      if (a.action) busy[s.reg.attacks[a.action.id].seat]++;
      if (a.ai.state !== 'chase' || a.ai.since !== w.since) { w.since = a.ai.since; w.bored = 0; w.attacked = now; }
      if (a.action || a.ai.state !== 'chase' || a.tempo === 0 || hypot(a.x - w.x, a.z - w.z) > 0.4) { w.x = a.x; w.z = a.z; w.moved = now; }
      const d = hypot(me.x - a.x, me.z - a.z);
      if (d > 8) w.bored = 0;
      else if (a.def !== 'candlesnuff' && hypot(me.vx, me.vz) < 0.1) w.bored += 1 / 60;
      out.idle = Math.max(out.idle, w.bored);
      out.still = Math.max(out.still, now - w.moved);
      const m = s.w.mod.ai.minds[a.id];
      // Stands continuously in the queue without a right to strike.
      w.queued = m && m.want >= 0 && m.turn === 0 ? w.queued + 1 / 60 : 0;
      out.wait = Math.max(out.wait, w.queued);
      if (w.bored > 15) { say(`${a.def} ${a.id} does not hit a hero standing next to it for 15 s`); w.bored = 0; }
      if (now - w.attacked > 30 && a.def !== 'candlesnuff') { say(`${a.def} ${a.id} does not strike for 30 s`); w.attacked = now; }
      if (now - w.moved > 6) { say(`${a.def} ${a.id} stands 6 s (${a.move.mode} ${a.move.stop.toFixed(1)}, stuck ${a.move.stuck.toFixed(1)}, sees ${s.w.mod.ai.minds[a.id]?.sees}) at (${a.x.toFixed(1)}; ${a.z.toFixed(1)}), hero (${me.x.toFixed(1)}; ${me.z.toFixed(1)})`); w.moved = now; }
      if (w.queued > 10) { say(`${a.def} ${a.id} waits in queue 10 s`); w.queued = 0; }
    }
    if (busy.melee > 3 || busy.ranged > 2) say(`attacking ${busy.melee} and ${busy.ranged}`);
    for (const e of s.events) {
      if (e.type === 'windup') {
        const w = seen.get(e.actor)!;
        out.attacks++;
        Object.assign(w, { warned: now, time: e.time, bored: 0, attacked: now });
        if (!onScreen(e.x - me.x, e.z - me.z)) say(`${e.def} started an attack off screen: (${(e.x - me.x).toFixed(1)}; ${(e.z - me.z).toFixed(1)})`);
        if (e.time < 0.35 - 1e-9) say(`${e.id}: windup ${e.time}`);
        const act = s.actor(e.actor)?.action;
        if (act && !s.w.zones.some((z) => z.swing === act.swing && z.hitAt > now)) say(`${e.id}: no zone on the ground`);
      } else if (e.type === 'touch' && e.actor !== me.id) {
        const w = seen.get(e.actor)!;
        if (w.warned < 0 || now - w.warned < w.time - 1.5 / 60) say(`${e.id}: hit after ${(now - w.warned).toFixed(2)} s instead of ${w.time}`);
      } else if (e.type === 'hit' && e.target === me.id) {
        out.hits++;
        if (!(seen.get(e.source)?.warned ?? -1)) say(`damage ${e.tag} without windup`);
      } else if (e.type === 'interrupted') out.interrupted++;
      else if (e.type === 'cue' && (e.id === 'foe.scatter' || e.id === 'foe.gather')) {
        const away = e.id === 'foe.scatter';
        if (away) out.scattered++;
        if (!visible(s, e.x, e.z)) continue;
        if (!away) { out.gathered++; continue; }
        out.seen++;
        if (hypot(e.x - me.x, e.z - me.z) < 8) out.close++;
      }
    }
    if (n % 60 === 0) for (const a of s.w.actors) if (a.ai.state === 'home') out.home++;
  }
  out.fights++;
}

if (!isMainThread && workerData?.battles) {
  const out = zero();
  for (let seed = workerData.from; seed < workerData.to; seed++) fight(seed, out);
  parentPort!.postMessage(out);
} else {
  test('1000 random fights with a target bot', { timeout: 600000 }, async () => {
    const parts = await Promise.all(Array.from({ length: THREADS }, (_, k) => new Promise<Totals>((done, fail) => {
      const w = new Worker(new URL(import.meta.url), { workerData: { battles: true, from: FIRST + Math.floor((k * FIGHTS) / THREADS) + 1, to: FIRST + Math.floor(((k + 1) * FIGHTS) / THREADS) + 1 } });
      w.on('message', done).on('error', fail);
    })));
    const all = zero();
    for (const p of parts) for (const k of Object.keys(all) as (keyof Totals)[]) {
      if (k === 'bad') all.bad.push(...p.bad);
      else if (k === 'wait' || k === 'still' || k === 'idle') all[k] = Math.max(all[k], p[k]);
      else all[k] += p[k];
    }
    console.log(JSON.stringify({ ...all, bad: all.bad.length }));
    assert.deepEqual(all.bad, []);
    assert.equal(all.fights, FIGHTS);
    // Scattering in sight is allowed only if truly stuck.
    assert.ok(all.seen <= 0.15 * all.scattered && all.close <= 0.015 * FIGHTS && all.gathered <= 0.01 * FIGHTS, `in sight ${all.seen} of ${all.scattered}, closer than 8 m ${all.close}, gathered ${all.gathered}`);
    assert.ok(all.attacks > FIGHTS * 20 && all.hits > FIGHTS, 'foes strike and hit');
  });
}
