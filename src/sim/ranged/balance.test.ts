import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { test } from 'node:test';
import { cos, sin } from '../../core/math.ts';
import { data } from '../../data/index.ts';
import { fly } from './flight.ts';
import { dry, dummy, held, of, range, run, shot, UNIT } from './stand.test.ts';

const SWORD = 40;
type Bot = 'model' | 'sword' | 'both';

/** 120 s at a target: ranged and melee damage shares of the sword, 40 per second. */
export function duel(id: string, bot: Bot, targets = 1): { ranged: number; melee: number } {
  const s = range(id), f = data.ranged[id], cost = f.mode === 'beam' ? f.time : 1, seen = { ranged: 0, melee: 0 };
  // Five in an arc: sword and bomb get all.
  for (let i = 0; i < targets; i++) { const a = (i - (targets - 1) / 2) * 0.45; dummy(s, cos(a) * 1.9, sin(a) * 1.9).move.speed = 0; }
  const list = s.w.actors.filter((a) => a.team === 'foe').map((a) => ({ a, x: a.x, z: a.z }));
  for (let n = 0; n < 7200; n++) {
    for (const { a, x, z } of list) s.place(a, x, z);
    // model: has charge, shoots, else strikes. both: holds attack and keeps pressing shot.
    const fire = bot === 'model' && s.w.hero.ammo >= cost - 1e-6;
    const i = bot === 'both' ? { held: held('melee', 'ranged'), pressed: ['ranged' as const] } : { held: held(bot === 'sword' ? 'melee' : fire ? 'ranged' : 'melee') };
    for (const e of of(run(s, 1, { aimX: 1.9, ...i }), 'hit')) if (e.kind === 'ranged') seen.ranged += e.amount; else if (e.kind === 'melee') seen.melee += e.amount;
  }
  const k = 1 / (120 * SWORD * UNIT);
  return { ranged: seen.ranged * k, melee: seen.melee * k };
}

test('ranged damage share over 120 s together with the sword 0.60–0.75', () => {
  const sword = duel('bow', 'sword').melee;
  assert.ok(Math.abs(sword - 1) < 0.02, `sword ${sword.toFixed(3)}`);
  const out: string[] = [], bad: string[] = [];
  for (const id of Object.keys(data.ranged)) {
    const one = duel(id, 'model'), both = duel(id, 'both');
    out.push(`${id}: ${one.ranged.toFixed(3)} (with hits ${(one.ranged + one.melee).toFixed(3)}), both buttons ${both.ranged.toFixed(3)} (${(both.ranged + both.melee).toFixed(3)})`);
    if (one.ranged < 0.6 || one.ranged > 0.75) bad.push(id);
  }
  console.log(out.join('\n'));
  assert.deepEqual(bad, [], out.join('\n'));
});

test('200 projectiles: no more than 0.1 ms per step', () => {
  const s = range('bow');
  for (let i = 0; i < 40; i++) dummy(s, cos(i) * (4 + (i % 7)), sin(i) * (4 + (i % 7)));
  for (let i = 0; i < 8; i++) s.map.walls.push({ x: cos(i) * 13, z: sin(i) * 11, x2: cos(i) * 13 + 1, z2: sin(i) * 11 + 1, r: 0.5, low: false });
  run(s, 2);
  const times: number[] = [];
  for (let round = 0; round < 240; round++) {
    s.w.shots.length = 0;
    for (let i = 0; i < 200; i++) shot(s, { x: cos(i * 1.7) * 9, z: sin(i * 1.7) * 9, face: i * 0.7, speed: 9 + (i % 20), maxDist: 1e6, pierce: 1e6, bounce: 1e6, team: i % 2 ? 'hero' : 'foe', blow: dry({ base: 0 }), data: { clean: 1e6, radius: 0.01 } });
    s.events.length = 0;
    const from = performance.now();
    for (let n = 0; n < 20; n++) fly(s, 1 / 60);
    times.push((performance.now() - from) / 20);
    assert.equal(s.w.shots.filter((o) => !o.dead).length, 200);
  }
  times.sort((a, b) => a - b);
  // Machine neighbors only skew upward: take a quarter of the fast rounds.
  const ms = times[60];
  console.log(`200 projectiles: ${ms.toFixed(4)} ms per step, median ${times[120].toFixed(4)}`);
  assert.ok(ms <= 0.1, `${ms}`);
});
