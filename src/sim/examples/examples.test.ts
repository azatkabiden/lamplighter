import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import { blow } from '../../core/make.ts';
import { hypot } from '../../core/math.ts';
import type { Slot } from '../../core/types.ts';
import { makeItem } from '../loot/index.ts';
import { loadSim } from '../sim.ts';
import { emptyInput, quiet } from './fight.ts';
import { transport } from './transport.ts';

const wait = (s: Sim, seconds: number, i: Partial<Input> = {}): string[] => {
  const seen: string[] = [];
  for (let n = 0; n < Math.round(seconds * 60); n++) {
    s.step({ ...emptyInput(), ...i, pressed: n === 0 ? (i.pressed ?? []) : [] });
    for (const e of s.events) seen.push(e.type);
  }
  return seen;
};
function wear(s: Sim, slot: Slot, family: string, legend: string): void {
  const item = makeItem(s.w.profile, slot, family, 1, 'legendary', legend);
  s.w.profile.bag.push(item);
  s.command({ type: 'equip', uid: item.uid });
}
const lethalBlow = blow({ tag: 'test', scale: 'raw', base: 1e6 });
const foe = { source: 0, team: 'foe' as const, x: 3, z: 0 };
const mine = (s: Sim) => ({ source: s.w.hero.id, team: 'hero' as const, x: 0, z: 0 });

test('Raft carries the hero over the pool for 60 s, no getting off', () => {
  const s = quiet({ extra: [transport] });
  s.map.grounds.push({ kind: 'deep', x: 0, z: 0, hw: 20, hd: 15, face: 0, level: 0 });
  s.map.walls.length = 0;
  const raft = s.level.platform({ def: 'raft', path: [{ x: -14, z: 0 }, { x: 14, z: 0 }], speed: 28 / 60, moving: true, closed: true });
  const me = s.hero.actor();
  s.place(me, -14, 0);
  me.safeUntil = 1e9;
  const seen = wait(s, 59, { moveZ: 1 });
  assert.ok(!seen.includes('fall'));
  assert.ok(s.ai.alive(100) > 0);
  assert.ok(raft.moving);
  assert.ok(Math.abs(me.x - raft.x) < 2.1 && Math.abs(me.z) <= 2.01);
  wait(s, 1.1);
  assert.ok(!raft.moving && !raft.closed);
  assert.ok(wait(s, 1, { moveZ: 1 }).includes('fall'), 'without a rail falls into water');
  assert.equal(s.nav.ground(me.x, me.z), 'floor', 'and returns to the raft');
});

test('Cage: three stops, goes on after a win, saved en route', () => {
  let s = quiet({ extra: [transport] }, { level: 'lift' });
  s.map.walls.length = 0;
  s.level.platform({ def: 'lift', path: [0, 4, 8, 12].map((x) => ({ x, z: 0 })), speed: 4, moving: true, closed: true });
  s.hero.actor().safeUntil = 1e9;
  for (let stop = 1; stop <= 3; stop++) {
    wait(s, 1.2);
    const lift = s.w.platforms[0];
    assert.equal(lift.at, stop);
    assert.equal(s.ai.alive(100 + stop), 3);
    wait(s, 1);
    assert.ok(!lift.moving, 'waits for the fight to end');
    for (const a of [...s.w.actors]) if (a.team === 'foe') s.combat.kill(a, s.w.hero.id, 'test');
    if (stop === 1) { const map = s.map; s = loadSim(rebuilt(s.save()), { extra: [transport] }); assert.ok(map); s.map.walls.length = 0; }
  }
});

/** The test removed walls from the map by hand, so it substitutes the real map's fingerprint for the map check. */
function rebuilt(text: string): string {
  const real = JSON.parse(quiet({}, { level: 'lift' }).save()).map;
  return JSON.stringify({ ...JSON.parse(text), map: real });
}
