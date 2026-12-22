import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hypot } from '../../core/math.ts';
import { hashText } from '../../core/rng.ts';
import type { GameMap, RunSpec } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { HERO } from '../../data/rules.ts';
import { byId } from '../../data/units.ts';
import { sampleOf } from '../../data/worlds/sample/index.ts';
import type { Bank } from './build.ts';
import { build, floorWorld, GENERATOR, pools } from './build.ts';
import { inspect } from './inspect.ts';

/** Пробные куски под видом всех миров. */
const WORLDS = ['forest', 'swamp', 'mines', 'pass', 'city'] as const;
const bank: Bank = { ...data, pieces: byId(WORLDS.flatMap(sampleOf)) };
const run = (level: string, seed: number, o: Partial<RunSpec> = {}): RunSpec => ({ kind: level.startsWith('floor') ? 'abyss' : 'campaign', level, difficulty: 'dusk', power: 1, seed, conditions: [], ...o });
const count = (m: GameMap, kind: string, mark = ''): number => m.spots.filter((s) => s.kind === kind && (!mark || s.tags.includes(mark))).length;
const roles = (m: GameMap): string[] => m.pieces.map((p) => p.role);

test('карты всех уровней и сложностей проходят проверку', () => {
  Object.keys(data.levels).forEach((level, i) => {
    for (const difficulty of ['dusk', 'night', 'dark'] as const) { const spec = run(level, 700 + i, { difficulty }); assert.deepEqual(inspect(build(spec, bank), spec), [], `${level} ${difficulty}`); }
  });
});

test('проверка замечает испорченную карту', () => {
  const spec = run('1-1', 3), spoil = (change: (m: GameMap) => void): string => { const m = structuredClone(build(spec, bank)); change(m); return inspect(m, spec).join('\n'); };
  const boss = (m: GameMap) => m.spots.find((s) => s.kind === 'boss')!;
  assert.match(spoil((m) => { const b = boss(m); m.walls.push({ x: b.x, z: b.z, x2: b.x, z2: b.z, r: 5, low: false }); }), /boss-1: тяжёлый враг не дойдёт/);
  assert.match(spoil((m) => { m.spots = m.spots.filter((s) => s.kind !== 'lamp'); }), /не видно фонаря/);
  assert.match(spoil((m) => { m.spots = m.spots.filter((s) => s.kind !== 'chest'); }), /сундуков: 1, а нужно 5–7/);
  // Дом 12 × 9 м на месте стража.
  assert.match(spoil((m) => { const b = boss(m); m.spots.push({ ...b, id: 'block-9', kind: 'block', tags: ['room=0', 'house', 'w=12', 'd=9'] }); }), /boss-1: тяжёлый враг не дойдёт/);
  assert.match(spoil((m) => { const foe = m.spots.find((s) => s.kind === 'foe' && s.tags.includes('wave=1'))!, door = m.spots.find((s) => s.kind === 'exit' && s.tags[0] === foe.tags[0] && s.tags.includes('in'))!; foe.x = door.x; foe.z = door.z; }), /из первого боя у самой двери/);
  assert.match(spoil((m) => { m.pieces[1].x = m.pieces[0].x; m.pieces[1].z = m.pieces[0].z; }), /перекрываются/);
});

test('одинаковое зерно даёт одинаковую карту, другое другую', () => {
  const text = (seed: number): string => JSON.stringify(build(run('2-2', seed), bank));
  assert.equal(text(5), text(5));
  assert.equal(new Set([1, 2, 3, 4, 5, 6].map(text)).size, 6);
});

test('каркас: вход, бои, привал, развилка с двумя дорогами, место, элитный, привал, арена', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const m = build(run('1-2', seed), bank);
    assert.match(roles(m).join(' '), /^entry fight fight (fight )?rest fork danger calm (calm )?special elite rest arena$/);
    const fork = roles(m).indexOf('fork'), outs = m.spots.filter((s) => s.kind === 'exit' && s.tags.includes(`room=${fork}`) && s.tags.includes('out'));
    assert.equal(outs.length, 2);
    // На опасной дороге всегда сундук с вещью, на арене страж уровня.
    assert.ok(m.spots.some((s) => s.kind === 'chest' && s.tags.includes(`room=${fork + 1}`) && s.tags.includes('item')));
    assert.ok(m.spots.find((s) => s.kind === 'boss')!.tags.includes(data.levels['1-2'].guard));
  }
});

test('спокойная дорога длиннее опасной хотя бы на 8 м, первый бой не у входа', () => {
  for (let seed = 1; seed <= 60; seed++) for (const level of ['1-1', '3-2']) { const spec = run(level, seed); assert.deepEqual(inspect(build(spec, bank), spec), [], `${level} зерно ${seed}`); }
});

test('та же версия генератора даёт те же карты', () => {
  const prints = [['1-1', 1], ['1-2', 2], ['2-1', 3], ['3-3', 62], ['4-2', 5], ['5-3', 6], ['floor-7', 7], ['floor-20', 8]].map(([level, seed]) => hashText(JSON.stringify(build(run(level as string, seed as number), bank))));
  // Отпечатки разошлись: карты в сохранениях больше не те. Подними GENERATOR и впиши новые.
  assert.deepEqual([GENERATOR, ...prints], [3, 1513960781, 2631620611, 103455131, 3448490509, 2185515354, 3761327959, 4183200449, 351150570]);
});

test('соседние уровни делят не больше половины боевых кусков, место и арена свои', () => {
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

test('этажи Бездны: 3–5 кусков, треть врагов, спуск, каждый десятый с боссом', () => {
  for (let floor = 1; floor <= 20; floor++) {
    const spec = run(`floor-${floor}`, 40 + floor, { difficulty: 'night' }), m = build(spec, bank), end = m.spots.find((s) => s.kind === 'descent')!;
    assert.deepEqual(inspect(m, spec), [], `этаж ${floor}`);
    assert.equal(end.tags.includes('camp'), floor % 3 === 0);
    assert.equal(count(m, 'boss'), floor % 10 === 0 ? 1 : 0);
    assert.equal(m.world, floorWorld(floor).world);
  }
  assert.deepEqual([10, 20, 30, 40, 50].map((f) => floorWorld(f).world), WORLDS);
});

test('условия меняют врагов: толпа, кочевники, железо', () => {
  const sum = (level: string, conditions: string[], mark = ''): number => { let n = 0; for (let seed = 1; seed <= 8; seed++) n += count(build(run(level, seed, { conditions }), bank), 'foe', mark); return n; };
  const plain = sum('1-1', []), crowd = sum('1-1', ['crowd']);
  assert.ok(crowd - plain > 8 * 20 && crowd - plain < 8 * 36, `${plain} → ${crowd}`);
  assert.equal(sum('1-1', ['nomads'], 'elite'), sum('1-1', [], 'elite') * 2);
  const shields = sum('1-1', [], 'schitnik'), iron = sum('1-1', ['iron'], 'schitnik');
  assert.ok(iron > shields * 1.25, `щитников ${shields} → ${iron}`);
});

test('карта лагеря: от входа до любого жителя не дольше 6 с', () => {
  const m = build({ kind: 'camp', level: 'camp', difficulty: 'dusk', power: 1, seed: 1, conditions: [] }, bank), start = m.spots.find((s) => s.kind === 'start')!;
  assert.equal(m.world, 'camp');
  const people = m.spots.filter((s) => s.kind === 'npc');
  assert.ok(people.length >= 7);
  // Пятая часть пути на обход.
  for (const p of people) assert.ok((hypot(p.x - start.x, p.z - start.z) * 1.2) / HERO.run <= 6, p.tags.join());
});

test('без кусков мира строится пробная арена', () => {
  assert.equal(build(run('1-1', 1), { ...bank, pieces: {} }).pieces[0].role, 'test');
});
