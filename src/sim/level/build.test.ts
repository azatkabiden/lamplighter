import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hypot } from '../../core/math.ts';
import { hashText } from '../../core/rng.ts';
import type { Sim } from '../../core/api.ts';
import type { GameMap, RunSpec, Vec } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { HERO } from '../../data/rules.ts';
import { byId } from '../../data/units.ts';
import { BUILD } from '../../data/worlds/norms.ts';
import { toMap } from '../../data/worlds/place.ts';
import { sampleOf } from '../../data/worlds/sample/index.ts';
import { drowned, flood, raster, snapAll } from '../../data/worlds/raster.ts';
import { piece } from '../../data/worlds/format.ts';
import { edges } from '../../data/worlds/place.ts';
import { mouth, PATH, solidOf, WIDE } from '../../data/worlds/survey.ts';
import { makeGrid } from '../nav/grid.ts';
import { passable } from '../nav/search.ts';
import type { Bank } from './build.ts';
import { build, floorWorld, GENERATOR, pools } from './build.ts';
import { gated, lengths } from './fill.ts';
import type { Node } from './frame.ts';
import { inspect } from './inspect.ts';

/** Trial pieces posing as all worlds. */
const WORLDS = ['forest', 'swamp', 'mines', 'pass', 'city'] as const;
const bank: Bank = { ...data, pieces: byId(WORLDS.flatMap(sampleOf)) };
const run = (level: string, seed: number, o: Partial<RunSpec> = {}): RunSpec => ({ kind: level.startsWith('floor') ? 'abyss' : 'campaign', level, difficulty: 'dusk', power: 1, seed, conditions: [], ...o });
const count = (m: GameMap, kind: string, mark = ''): number => m.spots.filter((s) => s.kind === kind && (!mark || s.tags.includes(mark))).length;
const roles = (m: GameMap): string[] => m.pieces.map((p) => p.role);

test('maps of all levels and difficulties pass the check', () => {
  Object.keys(data.levels).forEach((level, i) => {
    for (const difficulty of ['dusk', 'night', 'dark'] as const) { const spec = run(level, 700 + i, { difficulty }); assert.deepEqual(inspect(build(spec, bank), spec), [], `${level} ${difficulty}`); }
  });
});

test('the check notices a broken map', () => {
  const spec = run('1-1', 3), spoil = (change: (m: GameMap) => void): string => { const m = structuredClone(build(spec, bank)); change(m); return inspect(m, spec).join('\n'); };
  const boss = (m: GameMap) => m.spots.find((s) => s.kind === 'boss')!;
  assert.match(spoil((m) => { const b = boss(m); m.walls.push({ x: b.x, z: b.z, x2: b.x, z2: b.z, r: 5, low: false }); }), /boss-1: a heavy foe won't reach it/);
  assert.match(spoil((m) => { m.spots = m.spots.filter((s) => s.kind !== 'lamp'); }), /no lantern is visible/);
  assert.match(spoil((m) => { m.spots = m.spots.filter((s) => s.kind !== 'chest'); }), /chests: 1, but 5–7 needed/);
  // A 12 × 9 m house at the guardian spot.
  assert.match(spoil((m) => { const b = boss(m); m.spots.push({ ...b, id: 'block-9', kind: 'block', tags: ['room=0', 'house', 'w=12', 'd=9'] }); }), /boss-1: a heavy foe won't reach it/);
  assert.match(spoil((m) => { const foe = m.spots.find((s) => s.kind === 'foe' && s.tags.includes('wave=1'))!, door = m.spots.find((s) => s.kind === 'exit' && s.tags[0] === foe.tags[0] && s.tags.includes('in'))!; foe.x = door.x; foe.z = door.z; }), /from the first fight is right by the door/);
  assert.match(spoil((m) => { m.pieces[1].x = m.pieces[0].x; m.pieces[1].z = m.pieces[0].z; }), /overlap/);
});

test('no pocket behind a chest where the hero squeezes in and foes cannot reach', () => {
  // Chest in a tongue piece niche: between it and the wall is a gap the path grid doesn't see.
  const pieces = structuredClone(bank.pieces), spoilt: Bank = { ...bank, pieces }, chests = Object.values(pieces).filter((p) => p.id.endsWith('.tongue')).flatMap((p) => p.layouts.slice(1).flatMap((l) => l.spots.filter((s) => s.kind === 'chest')));
  for (const s of chests) s.x = 22;
  // No other forks: the niche gets into every map.
  for (const p of Object.values(pieces)) if (p.role === 'fork' && !p.id.endsWith('.tongue')) delete pieces[p.id];
  let spot: Vec | null = null;
  for (let seed = 1; seed <= 12; seed++) {
    const spec = run('1-3', seed), m = build(spec, spoilt), room = m.pieces.findIndex((p) => p.piece.endsWith('.tongue') && p.layout === 0);
    assert.deepEqual(inspect(m, spec), [], `seed ${seed}`);
    const chest = m.spots.find((s) => s.kind === 'chest' && s.tags.includes(`room=${room}`));
    if (!chest) continue;
    // The same chest in a bad spot: the finished-map check sees it.
    spot = toMap(m.pieces[room], 22, 12.5);
    Object.assign(chest, spot);
    assert.match(inspect(m, spec).join('\n'), /pocket at .*foes can't reach/);
  }
  assert.ok(spot);
});

test('pocket grid matches nav path grid', () => {
  for (const [level, seed] of [['1-3', 1], ['2-1', 2], ['floor-7', 3]] as const) {
    const m = build(run(level, seed), bank), solids = m.spots.filter((s) => solidOf(s) > 0).map((s) => ({ x: s.x, z: s.z, x2: s.x, z2: s.z, r: solidOf(s), low: false })), walls = [...m.walls, ...solids];
    const real = makeGrid({ w: { walls: [], props: [], platforms: [], env: { water: 0 } } } as unknown as Sim, { ...m, walls }), own = raster(m.bounds, walls, []), wet = drowned(own, m.grounds);
    assert.deepEqual([own.w, own.d], [real.cols, real.rows]);
    // nav closes the very map edge itself.
    for (let k = 0; k < real.count; k++) if (k % own.w && (k + 1) % own.w && k >= own.w && k < real.count - own.w) assert.equal(own.clear[k] >= PATH && !wet[k], passable(real, k, HERO.radius, false), `${level}, cell ${k}`);
  }
});

test('the same seed gives the same map, another a different one', () => {
  const text = (seed: number): string => JSON.stringify(build(run('2-2', seed), bank));
  assert.equal(text(5), text(5));
  assert.equal(new Set([1, 2, 3, 4, 5, 6].map(text)).size, 6);
});

test('frame: entry, fights, campfire, fork with two roads, spot, elite, campfire, arena', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const m = build(run('1-2', seed), bank);
    assert.match(roles(m).join(' '), /^entry fight fight (fight )?rest fork danger calm (calm )?special elite rest arena$/);
    const fork = roles(m).indexOf('fork'), outs = m.spots.filter((s) => s.kind === 'exit' && s.tags.includes(`room=${fork}`) && s.tags.includes('out'));
    assert.equal(outs.length, 2);
    // The dangerous road always has a chest with an item, the arena has the level guardian.
    assert.ok(m.spots.some((s) => s.kind === 'chest' && s.tags.includes(`room=${fork + 1}`) && s.tags.includes('item')));
    assert.ok(m.spots.find((s) => s.kind === 'boss')!.tags.includes(data.levels['1-2'].guard));
  }
});

test('the quiet road is at least 8 m longer than the dangerous one, first fight not at the entry', () => {
  for (let seed = 1; seed <= 60; seed++) for (const level of ['1-1', '3-2']) { const spec = run(level, seed); assert.deepEqual(inspect(build(spec, bank), spec), [], `${level} seed ${seed}`); }
});

test('one clearing with the same layout per map, and a piece does not follow itself', () => {
  for (const level of ['1-1', '2-3', '3-2', 'floor-3', 'floor-10']) for (let seed = 1; seed <= 30; seed++) {
    const m = build(run(level, seed), bank), keys = m.pieces.map((p) => `${p.piece} ${p.layout}`);
    assert.equal(new Set(keys).size, keys.length, `${level} seed ${seed}: ${keys.join(', ')}`);
    for (const e of m.spots.filter((s) => s.kind === 'exit')) {
      const to = e.tags.find((t) => t.startsWith('to='));
      if (to) assert.notEqual(m.pieces[Number(to.slice(3))].piece, m.pieces[Number(e.tags[0].slice(5))].piece, `${level} seed ${seed}`);
    }
  }
});

test('a fixed entry opens the level and is not on the map again', () => {
  const entry = 'forest.sample.pond', pinned: Bank = { ...bank, levels: { ...bank.levels, '1-2': { ...bank.levels['1-2'], entry } } };
  for (let seed = 1; seed <= 20; seed++) {
    const ids = build(run('1-2', seed), pinned).pieces.map((p) => p.piece);
    assert.equal(ids[0], entry);
    assert.equal(ids.lastIndexOf(entry), 0);
  }
});

test('secrets differ: no kind takes more than a quarter, kinds do not repeat on one map', () => {
  const total: Record<string, number> = {};
  for (const world of WORLDS) {
    const levels = Object.values(data.levels).filter((l) => l.world === world);
    for (let seed = 1; seed <= 50; seed++) {
      const level = levels[seed % levels.length].id, kinds = build(run(level, seed), data).spots.filter((s) => s.kind === 'secret').map((s) => s.tags.find((t) => !t.includes('='))!);
      assert.equal(new Set(kinds).size, kinds.length, `${level}, seed ${seed}: ${kinds.join(' ')}`);
      for (const k of kinds) total[k] = (total[k] ?? 0) + 1;
    }
  }
  const sum = Object.values(total).reduce((a, n) => a + n, 0);
  assert.equal(Object.keys(total).length, 6);
  for (const [kind, n] of Object.entries(total)) assert.ok(n / sum <= 0.25, `${kind}: ${Math.round((100 * n) / sum)}%`);
});

test('no foes at the start: none within 9 m, in 1-1 none within 16 m until lessons end', () => {
  for (const level of Object.values(data.levels)) for (let seed = 1; seed <= 30; seed++) {
    const map = build(run(level.id, seed), data), start = map.spots.find((s) => s.kind === 'start')!, least = level.numbers.quiet ?? BUILD.foeFromStart;
    const [near] = map.spots.filter((s) => s.kind === 'foe').map((s) => hypot(s.x - start.x, s.z - start.z)).sort((a, b) => a - b);
    assert.ok(near >= least, `${level.id}, seed ${seed}: foe at ${near.toFixed(1)} m`);
  }
});

test('the same generator version gives the same maps', () => {
  const prints = [['1-1', 1], ['1-2', 2], ['2-1', 3], ['3-3', 62], ['4-2', 5], ['5-3', 6], ['floor-7', 7], ['floor-20', 8]].map(([level, seed]) => hashText(JSON.stringify(build(run(level as string, seed as number), bank))));
  // Fingerprints diverged: maps in saves are no longer the same. Bump GENERATOR and write in the new ones.
  assert.deepEqual([GENERATOR, ...prints], [11, 1657736036, 3036902640, 295208711, 1653828465, 1246925118, 2118653101, 1807542207, 1911359328]);
});

test('neighbor levels share at most half the combat pieces, spot and arena are own', () => {
  for (const world of ['1', '2', '3', '4', '5']) for (const [a, b] of [[1, 2], [2, 3]]) {
    const next = new Set(pools(bank, `${world}-${b}`).fight.map((p) => p.id));
    for (let seed = 1; seed <= 4; seed++) {
      const own = build(run(`${world}-${a}`, seed), bank).pieces.filter((p) => bank.pieces[p.piece].role === 'fight');
      assert.ok(own.filter((p) => next.has(p.piece)).length * 2 <= own.length);
      assert.equal(new Set(own.map((p) => p.piece)).size, own.length);
    }
  }
  const places = ['1-1', '1-2', '1-3'].map((l) => pools(bank, l).special.map((p) => p.id).join());
  assert.equal(new Set(places).size, 3);
  assert.notEqual(pools(bank, '1-1').arena[0], pools(bank, '1-3').arena[0]);
});

test('Abyss floors: 3–5 pieces, a third of foes, descent, every tenth with a boss', () => {
  for (let floor = 1; floor <= 20; floor++) {
    const spec = run(`floor-${floor}`, 40 + floor, { difficulty: 'night' }), m = build(spec, bank), end = m.spots.find((s) => s.kind === 'descent')!;
    assert.deepEqual(inspect(m, spec), [], `floor ${floor}`);
    assert.equal(end.tags.includes('camp'), floor % 3 === 0);
    assert.equal(count(m, 'boss'), floor % 10 === 0 ? 1 : 0);
    assert.equal(m.world, floorWorld(floor).world);
  }
  assert.deepEqual([10, 20, 30, 40, 50].map((f) => floorWorld(f).world), WORLDS);
});

test('conditions change foes: crowd, nomads, iron', () => {
  const sum = (level: string, conditions: string[], mark = ''): number => { let n = 0; for (let seed = 1; seed <= 8; seed++) n += count(build(run(level, seed, { conditions }), bank), 'foe', mark); return n; };
  const plain = sum('1-1', []), crowd = sum('1-1', ['crowd']);
  assert.ok(crowd - plain > 8 * 20 && crowd - plain < 8 * 36, `${plain} → ${crowd}`);
  assert.equal(sum('1-1', ['nomads'], 'elite'), sum('1-1', [], 'elite') * 2);
  const shields = sum('1-1', [], 'shieldbearer'), iron = sum('1-1', ['iron'], 'shieldbearer');
  assert.ok(iron > shields * 1.25, `shieldbearers ${shields} → ${iron}`);
});

test('5-2: more Shades than elsewhere in the city, the same number of foes', () => {
  const sum = (level: string, mark = ''): number => { let n = 0; for (let seed = 1; seed <= 8; seed++) n += count(build(run(level, seed), data), 'foe', mark); return n; };
  assert.ok(sum('5-2', 'shade') > sum('5-1', 'shade') * 1.3);
  assert.ok(Math.abs(sum('5-2') / sum('5-1') - 1) < 0.05);
});

test('camp map: no more than 6 s from the entry to any villager', () => {
  const m = build({ kind: 'camp', level: 'camp', difficulty: 'dusk', power: 1, seed: 1, conditions: [] }, bank), start = m.spots.find((s) => s.kind === 'start')!;
  assert.equal(m.world, 'camp');
  const people = m.spots.filter((s) => s.kind === 'npc');
  assert.ok(people.length >= 7);
  // A fifth of the path on the detour.
  for (const p of people) assert.ok((hypot(p.x - start.x, p.z - start.z) * 1.2) / HERO.run <= 6, p.tags.join());
});

test('without world pieces a trial arena is built', () => {
  assert.equal(build(run('1-1', 1), { ...bank, pieces: {} }).pieces[0].role, 'test');
});

test('chest right at an exit: the generator measures the road like the finished map check', () => {
  const def = piece('forest', { id: 'forest.gate', role: 'fork', size: [40, 24], exits: 'w2 e2', map: Array<string>(12).fill(''), layouts: [['chest 37,11']] });
  const chest = def.layouts[0].spots[0], box = { x0: 0, z0: 0, x1: def.w, z1: def.d }, solid = { x: chest.x, z: chest.z, x2: chest.x, z2: chest.z, r: solidOf(chest), low: false };
  /** As in inspect: exits the path goes through are open. */
  const measure = (open: typeof def.exits): number => {
    const r = raster(box, [...edges(def, open).map((w) => ({ x: w.at[0], z: w.at[1], x2: w.at[2], z2: w.at[3], r: w.at[4] / 2, low: false })), solid], []);
    const [from, to] = def.exits.map((e) => mouth(e)), home = flood(r, WIDE, snapAll(r, to.x, to.z, WIDE, 2));
    return Math.min(...snapAll(r, from.x, from.z, WIDE, 2, home).map((k) => home[k])) / 10;
  };
  const node = { role: 'fork', pose: { piece: def }, layout: 0, ins: [0], outs: [1] } as unknown as Node;
  assert.ok(measure(def.exits) - measure([]) > 0.3, 'the chest must move the road end past itself');
  assert.deepEqual(lengths(node, [chest]), [measure(def.exits)]);
});

// In the Abyss a chest stands at the note spot: at the mouth it leaves less than 3 m on the sides.
test('the generator does not take a chest in an exit mouth', () => {
  const def = piece('forest', { id: 'forest.mouth', role: 'fight', size: [32, 24], exits: 'w2 e2', map: Array<string>(12).fill(''), layouts: [['chest 2,12', 'chest 16,12']] });
  const [near, middle] = def.layouts[0].spots, node = { role: 'fight', pose: { piece: def }, layout: 0, ins: [0], outs: [1] } as unknown as Node;
  assert.equal(gated(node, [middle]), true);
  assert.equal(gated(node, [near]), false);
});
