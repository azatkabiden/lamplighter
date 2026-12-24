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

test('за сундуком нет кармана, куда герой протиснется, а враги не дойдут', () => {
  // Сундук в нише куска tongue: между ним и стеной щель, которую сетка путей не видит.
  const pieces = structuredClone(bank.pieces), spoilt: Bank = { ...bank, pieces }, chests = Object.values(pieces).filter((p) => p.id.endsWith('.tongue')).flatMap((p) => p.layouts.slice(1).flatMap((l) => l.spots.filter((s) => s.kind === 'chest')));
  for (const s of chests) s.x = 22;
  // Других развилок нет: ниша попадает в каждую карту.
  for (const p of Object.values(pieces)) if (p.role === 'fork' && !p.id.endsWith('.tongue')) delete pieces[p.id];
  let spot: Vec | null = null;
  for (let seed = 1; seed <= 12; seed++) {
    const spec = run('1-3', seed), m = build(spec, spoilt), room = m.pieces.findIndex((p) => p.piece.endsWith('.tongue') && p.layout === 0);
    assert.deepEqual(inspect(m, spec), [], `зерно ${seed}`);
    const chest = m.spots.find((s) => s.kind === 'chest' && s.tags.includes(`room=${room}`));
    if (!chest) continue;
    // Тот же сундук на плохом месте: проверка готовой карты это видит.
    spot = toMap(m.pieces[room], 22, 12.5);
    Object.assign(chest, spot);
    assert.match(inspect(m, spec).join('\n'), /карман у .*врагам не дойти/);
  }
  assert.ok(spot);
});

test('сетка карманов совпадает с сеткой путей nav', () => {
  for (const [level, seed] of [['1-3', 1], ['2-1', 2], ['floor-7', 3]] as const) {
    const m = build(run(level, seed), bank), solids = m.spots.filter((s) => solidOf(s) > 0).map((s) => ({ x: s.x, z: s.z, x2: s.x, z2: s.z, r: solidOf(s), low: false })), walls = [...m.walls, ...solids];
    const real = makeGrid({ w: { walls: [], props: [], platforms: [], env: { water: 0 } } } as unknown as Sim, { ...m, walls }), own = raster(m.bounds, walls, []), wet = drowned(own, m.grounds);
    assert.deepEqual([own.w, own.d], [real.cols, real.rows]);
    // Самый край карты nav закрывает сам.
    for (let k = 0; k < real.count; k++) if (k % own.w && (k + 1) % own.w && k >= own.w && k < real.count - own.w) assert.equal(own.clear[k] >= PATH && !wet[k], passable(real, k, HERO.radius, false), `${level}, клетка ${k}`);
  }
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

test('поляна с той же расстановкой на карте одна, и кусок не идёт сам за собой', () => {
  for (const level of ['1-1', '2-3', '3-2', 'floor-3', 'floor-10']) for (let seed = 1; seed <= 30; seed++) {
    const m = build(run(level, seed), bank), keys = m.pieces.map((p) => `${p.piece} ${p.layout}`);
    assert.equal(new Set(keys).size, keys.length, `${level} зерно ${seed}: ${keys.join(', ')}`);
    for (const e of m.spots.filter((s) => s.kind === 'exit')) {
      const to = e.tags.find((t) => t.startsWith('to='));
      if (to) assert.notEqual(m.pieces[Number(to.slice(3))].piece, m.pieces[Number(e.tags[0].slice(5))].piece, `${level} зерно ${seed}`);
    }
  }
});

test('закреплённый вход открывает уровень, и больше его на карте нет', () => {
  const entry = 'forest.sample.pond', pinned: Bank = { ...bank, levels: { ...bank.levels, '1-2': { ...bank.levels['1-2'], entry } } };
  for (let seed = 1; seed <= 20; seed++) {
    const ids = build(run('1-2', seed), pinned).pieces.map((p) => p.piece);
    assert.equal(ids[0], entry);
    assert.equal(ids.lastIndexOf(entry), 0);
  }
});

test('секреты разные: ни один вид не берёт больше четверти, на одной карте виды не повторяются', () => {
  const total: Record<string, number> = {};
  for (const world of WORLDS) {
    const levels = Object.values(data.levels).filter((l) => l.world === world);
    for (let seed = 1; seed <= 50; seed++) {
      const level = levels[seed % levels.length].id, kinds = build(run(level, seed), data).spots.filter((s) => s.kind === 'secret').map((s) => s.tags.find((t) => !t.includes('='))!);
      assert.equal(new Set(kinds).size, kinds.length, `${level}, зерно ${seed}: ${kinds.join(' ')}`);
      for (const k of kinds) total[k] = (total[k] ?? 0) + 1;
    }
  }
  const sum = Object.values(total).reduce((a, n) => a + n, 0);
  assert.equal(Object.keys(total).length, 6);
  for (const [kind, n] of Object.entries(total)) assert.ok(n / sum <= 0.25, `${kind}: ${Math.round((100 * n) / sum)}%`);
});

test('у старта врагов нет: ближе 9 м нигде, в 1-1 до конца уроков ближе 16 м', () => {
  for (const level of Object.values(data.levels)) for (let seed = 1; seed <= 30; seed++) {
    const map = build(run(level.id, seed), data), start = map.spots.find((s) => s.kind === 'start')!, least = level.numbers.quiet ?? BUILD.foeFromStart;
    const [near] = map.spots.filter((s) => s.kind === 'foe').map((s) => hypot(s.x - start.x, s.z - start.z)).sort((a, b) => a - b);
    assert.ok(near >= least, `${level.id}, зерно ${seed}: враг в ${near.toFixed(1)} м`);
  }
});

test('та же версия генератора даёт те же карты', () => {
  const prints = [['1-1', 1], ['1-2', 2], ['2-1', 3], ['3-3', 62], ['4-2', 5], ['5-3', 6], ['floor-7', 7], ['floor-20', 8]].map(([level, seed]) => hashText(JSON.stringify(build(run(level as string, seed as number), bank))));
  // Отпечатки разошлись: карты в сохранениях больше не те. Подними GENERATOR и впиши новые.
  assert.deepEqual([GENERATOR, ...prints], [10, 3574608043, 3792707428, 728532298, 1435516098, 2081713801, 1601483837, 428679129, 3707799326]);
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

test('5-2: Теней больше, чем в прочих местах города, а врагов столько же', () => {
  const sum = (level: string, mark = ''): number => { let n = 0; for (let seed = 1; seed <= 8; seed++) n += count(build(run(level, seed), data), 'foe', mark); return n; };
  assert.ok(sum('5-2', 'ten') > sum('5-1', 'ten') * 1.3);
  assert.ok(Math.abs(sum('5-2') / sum('5-1') - 1) < 0.05);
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

test('сундук у самого выхода: генератор меряет дорогу так же, как проверка готовой карты', () => {
  const def = piece('forest', { id: 'forest.gate', role: 'fork', size: [40, 24], exits: 'w2 e2', map: Array<string>(12).fill(''), layouts: [['chest 37,11']] });
  const chest = def.layouts[0].spots[0], box = { x0: 0, z0: 0, x1: def.w, z1: def.d }, solid = { x: chest.x, z: chest.z, x2: chest.x, z2: chest.z, r: solidOf(chest), low: false };
  /** Как в inspect: выходы, через которые идёт путь, открыты. */
  const measure = (open: typeof def.exits): number => {
    const r = raster(box, [...edges(def, open).map((w) => ({ x: w.at[0], z: w.at[1], x2: w.at[2], z2: w.at[3], r: w.at[4] / 2, low: false })), solid], []);
    const [from, to] = def.exits.map((e) => mouth(e)), home = flood(r, WIDE, snapAll(r, to.x, to.z, WIDE, 2));
    return Math.min(...snapAll(r, from.x, from.z, WIDE, 2, home).map((k) => home[k])) / 10;
  };
  const node = { role: 'fork', pose: { piece: def }, layout: 0, ins: [0], outs: [1] } as unknown as Node;
  assert.ok(measure(def.exits) - measure([]) > 0.3, 'сундук должен уводить конец дороги за себя');
  assert.deepEqual(lengths(node, [chest]), [measure(def.exits)]);
});

// В Бездне на месте записки встаёт сундук: в устье он оставляет по бокам меньше 3 м.
test('сундук в устье выхода генератор не берёт', () => {
  const def = piece('forest', { id: 'forest.mouth', role: 'fight', size: [32, 24], exits: 'w2 e2', map: Array<string>(12).fill(''), layouts: [['chest 2,12', 'chest 16,12']] });
  const [near, middle] = def.layouts[0].spots, node = { role: 'fight', pose: { piece: def }, layout: 0, ins: [0], outs: [1] } as unknown as Node;
  assert.equal(gated(node, [middle]), true);
  assert.equal(gated(node, [near]), false);
});
