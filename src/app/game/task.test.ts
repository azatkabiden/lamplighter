// Level task on all 15 real levels: shows what is closed, what opens it and how much is left; done, and the marker leads to the beacon.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Prop } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { emptyInput } from '../../sim/examples/fight.ts';
import { starter } from '../../sim/loot/index.ts';
import { createSim, newProfile } from '../../sim/sim.ts';
import { taskOf, wordsOf } from '../../ui/hud/task.ts';
import type { Task } from '../../ui/hud/task.ts';

function level(id: string, seed = 7) {
  const s = createSim({ kind: 'campaign', level: id, difficulty: 'dusk', power: 1, seed, conditions: [] }, starter(newProfile())), me = s.hero.actor();
  me.safeUntil = 1e9;
  const step = (n = 1): void => { for (let i = 0; i < n; i++) s.step(emptyInput()); };
  step(2);
  for (const a of s.w.actors) if (a.team === 'foe') a.dead = true;
  const of = (def: string): Prop[] => s.w.props.filter((p) => p.def.startsWith(def));
  return { s, me, step, of, now: (): Task => taskOf(s)!, line: (): string => wordsOf(taskOf(s)!).join(' '), use: (p: Prop): void => s.reg.props[p.def].use!(s, p, me) };
}
/** Task on entry and the item the marker leads to. */
const FIRST: Record<string, [id: string, def: string]> = {
  '1-1': ['cart', 'forest.lift'], '1-2': ['cocoon', 'forest.cocoon'], '1-3': ['fires', 'watchfire'], '2-1': ['raft', 'swamp.raft'], '2-2': ['bells', 'swamp.bell'], '2-3': ['swarm', 'swamp.fireflies'],
  '3-1': ['cage', 'mines.cage'], '3-2': ['song', 'mines.singer'], '3-3': ['points', 'mines.switch'], '4-1': ['gondola', 'pass.gondola'], '4-2': ['slope', 'pass.refuge'], '4-3': ['mirrors', 'pass.mirror'],
  '5-1': ['light', 'city.tram-light'], '5-2': ['clock', ''], '5-3': ['tower', 'city.portal.forest'],
};

test('every level has its task, the mark is at the right object, past an optional one: to the beacon', () => {
  assert.deepEqual(Object.keys(FIRST), Object.keys(data.levels));
  for (const [id, [task, def]] of Object.entries(FIRST)) for (const seed of [7, 1400, 1401]) {
    const { s, me, now } = level(id, seed), t = now(), where = `${id}, seed ${seed}`;
    // Boat and a resident's cage on the same level: lead to the nearer, so the task may be second.
    if (t.id !== task) assert.ok(['boat', 'lift', 'cabin'].includes(t.id), `${where}: ${t.id}`);
    assert.ok(!t.done && !t.near, where);
    if (def) {
      const all = [...s.w.props, ...s.w.platforms, ...s.map.spots.filter((p) => p.tags.includes(def))].filter((p) => !('def' in p) || p.def.startsWith(def) || t.id !== task);
      assert.ok(all.some((p) => p.x === t.at!.x && p.z === t.at!.z), `${where}: mark misses`);
    } else assert.equal(t.at, null);
    const room = s.map.pieces.findIndex((p) => p.role === 'special'), it = s.map.pieces[room];
    me.x = it.x; me.z = it.z;
    assert.ok(now().near, `${where}: line at the spot`);
    s.w.mod.level.seen.push(room + 1);
    assert.equal(now().at === null, !['1-3', '3-1'].includes(id), `${where}: walked past`);
  }
});

test('1-3: count at the briars, mark leads to the nearest dark fire, the fourth opens the clearing', () => {
  const { s, me, of, now, line, use } = level('1-3'), wall = s.w.walls.find((w) => w.def === 'forest.thorns')!;
  me.x = (wall.x + wall.x2) / 2 + 2; me.z = (wall.z + wall.z2) / 2;
  assert.ok(now().near);
  assert.match(line(), /^Fires: 0 of 4 Briars block the clearing/);
  for (let n = 1; n <= 4; n++) {
    const { at } = now(), dark = of('watchfire').filter((p) => p.state === 'idle'), d = (p: { x: number; z: number }): number => Math.hypot(p.x - me.x, p.z - me.z);
    assert.equal(d(at!), Math.min(...dark.map(d)));
    use(dark.find((p) => p.x === at!.x && p.z === at!.z)!);
    assert.match(line(), new RegExp(`^Fires: ${n} of 4`));
  }
  assert.deepEqual([now().done, now().at, now().near], [true, null, false]);
  assert.ok(!s.w.walls.some((w) => w.def === 'forest.thorns' && !w.dead));
});

test('marshes and mines: bells, swarm, stops, notes, switch and minecart', () => {
  const b = level('2-2');
  for (const [n, p] of b.of('swamp.bell').entries()) { b.use(p); assert.match(b.line(), new RegExp(`^Bells: ${n + 1} of 3`)); }
  assert.ok(b.now().done);
  const f = level('2-3'), [swarm] = f.of('swamp.fireflies');
  swarm.data.rest = 99; assert.ok(f.now().done);
  const c = level('3-1'), cage = c.s.w.platforms.find((p) => p.def === 'mines.cage')!;
  cage.data.fought = 2; cage.data.stop = 2; assert.match(c.line(), /^Stops: 1 of 3/);
  cage.data.stop = 0; assert.match(c.line(), /^Stops: 2 of 3/);
  cage.data.done = 1; assert.equal(c.now().id, 'lift', "next is Spark's cage");
  const v = level('3-2'), [song] = Object.values(v.s.w.mod.mines!.songs);
  for (let n = 1; n <= 4; n++) { v.step(45); v.use(v.of(`mines.singer.${song.melody[n - 1]}`)[0]); assert.match(v.line(), new RegExp(`^Notes: ${n} of 4`)); }
  assert.ok(v.now().done);
  const w = level('3-3'), [cave] = w.of('mines.cavein');
  w.use(w.of('mines.switch')[0]);
  assert.equal(w.now().id, 'wagon');
  const [signal] = w.of('mines.signal').filter((p) => p.x === w.now().at!.x && p.z === w.now().at!.z);
  w.use(signal);
  w.me.x = signal.x; w.me.z = signal.z;
  w.step(60 * 6);
  assert.deepEqual([cave.state, w.now().done], ['open', true], 'this signal sends the minecart right into the rubble');
});

test('pass and city: seconds count, mirrors to the door, tram light, frames', () => {
  for (const [id, def, word] of [['2-1', 'swamp.raft', 'Raft'], ['4-1', 'pass.gondola', 'Cable car'], ['5-1', 'city.tram', 'Tram']]) {
    const x = level(id), p = x.s.w.platforms.find((q) => q.def === def)!;
    if (id === '5-1') { x.use(x.of('city.tram-light')[0]); assert.equal(x.now().id, 'tram'); }
    x.me.x = p.x; x.me.z = p.z; x.me.platform = p.id;
    x.step(60 * 3);
    assert.match(x.line(), new RegExp(`^${word}: \\d\\d\u00a0s left`), id);
    p.data.done = 1;
    assert.notEqual(x.now().id === { '2-1': 'raft', '4-1': 'gondola', '5-1': 'tram' }[id] && !x.now().done, true, id);
  }
  const a = level('4-2'), slope = a.of('pass.avalanche').find((p) => !p.data.lead)!;
  a.me.x = slope.data.x + Math.cos(slope.face) * 5; a.me.z = slope.data.z + Math.sin(slope.face) * 5;
  a.step(90);
  assert.match(a.line(), /^Avalanche: 3\d\u00a0s left/);
  slope.data.done = 1; assert.equal(a.line(), ' The mountain is quiet');
  const m = level('4-3'), seen = new Set<number>();
  for (let i = 0; i < 40 && !m.now().done; i++) {
    seen.add(m.now().have);
    const { at } = m.now(), p = m.of('pass.mirror').find((q) => q.x === at!.x && q.z === at!.z);
    if (p) m.use(p);
    m.step(p ? 25 : 60 * 4);
  }
  assert.ok(m.now().done && seen.has(0) && seen.size >= 3, `the mark itself guides the beam to the door: ${[...seen]}`);
  const t = level('5-3');
  for (let n = 1; n <= 4; n++) {
    const p = t.of('city.portal').find((q) => q.x === t.now().at!.x && q.z === t.now().at!.z)!;
    t.me.x = p.x; t.me.z = p.z + 0.5; t.step(60 * 2);
    for (const e of t.s.w.actors) if (e.team === 'foe') e.dead = true;
    t.step(30);
    assert.match(t.line(), new RegExp(`^Frames: ${n} of 4`));
  }
  assert.ok(t.now().done);
});

test('villager already saved: no cart or cocoon in the task', () => {
  const profile = starter(newProfile());
  profile.unlocked.push('person:zahar');
  const s = createSim({ kind: 'campaign', level: '1-1', difficulty: 'dusk', power: 1, seed: 7, conditions: [] }, profile);
  s.step(emptyInput());
  assert.ok(!s.w.props.some((p) => p.def === 'forest.lift') === (taskOf(s) === null));
});
