import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import type { Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import { cos, hypot, sin, TAU } from '../../core/math.ts';
import { chance, int, makeRng, pick, range } from '../../core/rng.ts';
import type { RngState } from '../../core/rng.ts';
import type { World5 } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { byId } from '../../data/units.ts';
import { tag } from '../../data/worlds/format.ts';
import { within } from '../../data/worlds/place.ts';
import { sampleOf } from '../../data/worlds/sample/index.ts';
import { emptyInput } from '../examples/fight.ts';
import { starter } from '../loot/index.ts';
import { createSim, newProfile } from '../sim.ts';
import { standIns, visible } from './probe.test.ts';

/** Fights on generator maps built from trial pieces. MAPS: how many fights, FIRST: starting from which, BRIEF: print each case. */
const MAPS = Number(process.env.MAPS ?? 30), FIRST = Number(process.env.FIRST ?? 0), THREADS = Math.min(3, Math.ceil(MAPS / 15)), SECONDS = Number(process.env.LONG ?? 60);
const LEVELS = ['1-1', '1-2', '2-1', '2-2', '3-1', '3-2', '4-1', '4-2', '5-1', '5-2'];
const MODES = ['stand', 'circle', 'run'] as const;
type Mode = (typeof MODES)[number];

// ───────────── Map and foes

/** Who must hit a standing target. A watched Mannequin stands still on its own, that's its habit. */
const fights = (def: string): boolean => def !== 'mannequin' && data.foes[def].attacks.some((id) => data.attacks[id].seat !== 'free');

function bot(mode: Mode, s: Sim, i: Input, rng: RngState, room: number, memo: { side: number; dir: number; until: number }): void {
  const me = s.hero.actor(), p = s.map.pieces[room], ok = (a: number, d: number): boolean => { const x = me.x + cos(a) * d, z = me.z + sin(a) * d; return within(p, x, z, 2) && s.nav.free(x, z, me.r); };
  i.moveX = i.moveZ = 0;
  i.pressed = [];
  if (mode === 'stand') return;
  if (mode === 'circle') {
    // Circles around the middle of the piece, turns around at a wall.
    const x = me.x - p.x, z = me.z - p.z, d = hypot(x, z) || 1, pull = Math.max(-1, Math.min(1, (6 - d) * 0.5));
    let dx = (-z / d) * memo.side + (x / d) * pull, dz = (x / d) * memo.side + (z / d) * pull;
    if (s.w.time > memo.until && !s.nav.free(me.x + dx * 0.8, me.z + dz * 0.8, me.r)) { memo.side = -memo.side; memo.until = s.w.time + 1; dx = -dx; dz = -dz; }
    i.moveX = dx; i.moveZ = dz;
    return;
  }
  // Flees: toward where foes are farther and it won't get stuck.
  if (s.w.time > memo.until) {
    memo.until = s.w.time + 0.25;
    let best = -1e9;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      if (!ok(a, 0.8)) continue;
      let score = (ok(a, 2) ? 2 : 0) + (ok(a, 4) ? 2 : 0) + cos(a - memo.dir) + range(rng, 0, 0.3), near = 8;
      for (const o of s.w.actors) if (o.team === 'foe') near = Math.min(near, hypot(o.x - me.x - cos(a) * 2.5, o.z - me.z - sin(a) * 2.5));
      score += near;
      if (score > best) { best = score; memo.dir = a; }
    }
  }
  i.moveX = cos(memo.dir); i.moveZ = sin(memo.dir);
}

// ───────────── Fight

interface Totals {
  fights: number; attacks: number; hits: number; scattered: number; /** In the player's view. */ seenScatter: number; seenGather: number;
  /** Longest time without a hit near a standing hero; how many times longer than 15 s. */ wait: number; late: number;
  /** Consecutive scatters without a hit for one foe. */ loop: number; loops: number;
  /** Went home while the hero is in the piece; left the piece more than three meters while the hero is inside. Those crowding a hero in a doorway don't count. */ home: number; out: number; bad: string[];
}
const zero = (): Totals => ({ fights: 0, attacks: 0, hits: 0, scattered: 0, seenScatter: 0, seenGather: 0, wait: 0, late: 0, loop: 0, loops: 0, home: 0, out: 0, bad: [] });
type Sums = Record<Mode, Totals>;
const sums = (): Sums => ({ stand: zero(), circle: zero(), run: zero() });

function fight(n: number, all: Sums): void {
  if (process.env.ONLY && MODES[n % 3] !== process.env.ONLY) return;
  const rng = makeRng(n, 'maps'), mode = MODES[n % 3], out = all[mode], level = LEVELS[n % 10], difficulty = pick(rng, ['dusk', 'night', 'dark'] as const);
  const s = createSim({ kind: 'campaign', level, difficulty, power: 1, seed: n, conditions: [] }, starter(newProfile()), { extra: [standIns()] });
  const waves = new Map<number, number>();
  for (const p of s.map.spots) if (p.kind === 'foe') { const r = tag(p.tags, 'room', 0); waves.set(r, Math.max(waves.get(r) ?? 0, tag(p.tags, 'wave', 1))); }
  const room = pick(rng, [...waves.keys()]), piece = s.map.pieces[room], me = s.hero.actor(), wave = int(rng, 1, waves.get(room)!);
  const put = (): void => {
    for (let k = 0; k < 50; k++) {
      const x = piece.x + range(rng, -16, 16), z = piece.z + range(rng, -16, 16);
      if (within(piece, x, z, 2) && s.nav.free(x, z, me.r) && s.nav.distance({ x: piece.x, z: piece.z }, { x, z }) < 60) return s.place(me, x, z);
    }
    const at = s.nav.nearest(piece.x, piece.z, me.r);
    s.place(me, at.x, at.z);
  };
  const state = s.w.mod.level.rooms[room], i = emptyInput();
  put();
  for (let k = 0; k < 60 * 20 && !(state.wave === wave && state.state === 'fight' && !state.at); k++) {
    if (state.wave < wave) for (const a of s.w.actors) if (a.team === 'foe') s.combat.kill(a, 0, 'test');
    me.hp = me.maxHp;
    s.step(i);
  }
  const say = (text: string): void => { out.bad.push(`fight ${n} ${level} ${difficulty} ${mode}, wave ${wave}, ${s.w.time.toFixed(1)} s, hero (${me.x.toFixed(1)}; ${me.z.toFixed(1)}): ${text}`); };
  const memo = { side: chance(rng, 0.5) ? 1 : -1, dir: range(rng, 0, TAU), until: 0 };
  const seen = new Map<number, { bored: number; row: number; home: boolean; out: boolean }>();
  for (let k = 0; k < SECONDS * 60; k++) {
    bot(mode, s, i, rng, room, memo);
    me.hp = me.maxHp;
    s.step(i);
    const inside = within(piece, me.x, me.z);
    for (const a of s.w.actors) {
      if (a.team !== 'foe') continue;
      let w = seen.get(a.id);
      if (!w) seen.set(a.id, (w = { bored: 0, row: 0, home: false, out: false }));
      if (a.action || a.ai.state !== 'chase' || hypot(a.x - me.x, a.z - me.z) > 8 || hypot(me.vx, me.vz) > 0.1 || !fights(a.def)) w.bored = 0;
      else w.bored += 1 / 60;
      out.wait = Math.max(out.wait, w.bored);
      if (w.bored > 15 && w.bored <= 15 + 1 / 60) { out.late++; say(`${a.def} ${a.id} waits nearby 15 s at (${a.x.toFixed(1)}; ${a.z.toFixed(1)})`); }
      if (inside && a.ai.group === 10 + room && a.ai.state === 'home' && !w.home) { w.home = true; out.home++; say(`${a.def} ${a.id} went home: (${a.x.toFixed(1)}; ${a.z.toFixed(1)})`); }
      if (inside && a.ai.group === 10 + room && !within(piece, a.x, a.z, -3) && hypot(a.x - me.x, a.z - me.z) > 8 && !w.out) { w.out = true; out.out++; say(`${a.def} ${a.id} left the piece: (${a.x.toFixed(1)}; ${a.z.toFixed(1)}), ${a.ai.state}`); }
    }
    for (const e of s.events) {
      if (e.type === 'windup') { out.attacks++; seen.get(e.actor)!.row = 0; } else if (e.type === 'hit' && e.target === me.id) { out.hits++; if (process.env.WHO) say(`strike ${e.tag}`); }
      else if (e.type === 'cue' && e.id === 'foe.scatter') {
        const w = seen.get(e.actor)!, a = s.actor(e.actor)!;
        out.scattered++; w.row++;
        out.loop = Math.max(out.loop, w.row);
        if (w.row === 4) { out.loops++; say(`${a.def} ${a.id} scatters in a loop: (${e.x.toFixed(1)}; ${e.z.toFixed(1)})`); }
        if (visible(s, e.x, e.z)) { out.seenScatter++; say(`${a.def} ${a.id} scattered in sight: (${e.x.toFixed(1)}; ${e.z.toFixed(1)})`); }
      } else if (e.type === 'cue' && e.id === 'foe.gather' && visible(s, e.x, e.z)) { out.seenGather++; say(`${s.actor(e.actor)!.def} ${e.actor} gathered in sight: (${e.x.toFixed(1)}; ${e.z.toFixed(1)})`); }
    }
  }
  out.fights++;
}

function part(from: number, to: number): Sums {
  const real = { ...data.pieces }, swap = (pieces: typeof data.pieces): void => { for (const id of Object.keys(data.pieces)) delete data.pieces[id]; Object.assign(data.pieces, pieces); };
  swap(byId((['forest', 'swamp', 'mines', 'pass', 'city'] as World5[]).flatMap(sampleOf)));
  const out = sums();
  for (let n = from; n < to; n++) fight(n, out);
  swap(real);
  return out;
}

if (!isMainThread && workerData?.maps) parentPort!.postMessage(part(workerData.from, workerData.to));
else {
  test('fights on generator maps: stands, circles, runs away', { timeout: 1200000 }, async () => {
    const parts = await Promise.all(Array.from({ length: THREADS }, (_, k) => new Promise<Sums>((done, fail) => {
      const w = new Worker(new URL(import.meta.url), { workerData: { maps: true, from: FIRST + Math.floor((k * MAPS) / THREADS) + 1, to: FIRST + Math.floor(((k + 1) * MAPS) / THREADS) + 1 } });
      w.on('message', done).on('error', fail);
    })));
    const all = sums();
    for (const p of parts) for (const mode of MODES) for (const k of Object.keys(all[mode]) as (keyof Totals)[]) {
      if (k === 'bad') all[mode].bad.push(...p[mode].bad);
      else if (k === 'wait' || k === 'loop') all[mode][k] = Math.max(all[mode][k], p[mode][k]);
      else all[mode][k] += p[mode][k];
    }
    for (const mode of MODES) {
      console.log(mode, JSON.stringify({ ...all[mode], bad: undefined }));
      if (process.env.BRIEF) for (const text of all[mode].bad) console.log(text);
    }
    const { stand, circle, run } = all, sum = (k: 'fights' | 'attacks' | 'scattered' | 'seenScatter' | 'seenGather' | 'home' | 'out'): number => stand[k] + circle[k] + run[k];
    const why = [...stand.bad, ...circle.bad, ...run.bad].slice(0, 12).join('\n');
    if (!process.env.ONLY) assert.equal(sum('fights'), MAPS);
    assert.ok(sum('attacks') > sum('fights') * 20, 'foes strike');
    // In view only stuck ones and those that haven't hit for long scatter, and only if they couldn't leave the frame. They reassemble off screen.
    assert.ok(sum('seenScatter') <= 2 + 0.1 * sum('scattered'), `scattered in sight ${sum('seenScatter')} of ${sum('scattered')}\n${why}`);
    assert.ok(sum('seenGather') <= 1 + 0.01 * sum('fights'), `gathered in sight ${sum('seenGather')}\n${why}`);
    // A standing hero waits for a hit from each foe at most 15 s. A crowd of 15+ in a corner occasionally misses it: one case per 300 fights.
    assert.ok(stand.late <= Math.floor(stand.fights / 300), `waited over 15 s: ${stand.late}, up to ${stand.wait}\n${why}`);
    // A fleeing hero is lost again and again; the others are sure to be reached by the third time.
    assert.equal(stand.loops + circle.loops, 0, `scattering in a loop\n${why}`);
    assert.equal(sum('home'), 0, `went home mid-fight\n${why}`);
    assert.ok(sum('out') <= 1 + 0.05 * sum('fights'), `left the piece ${sum('out')}\n${why}`);
  });
}
