import { hypot } from '../../core/math.ts';
import type { GameMap, RunSpec, Spot, Vec } from '../../core/types.ts';
import { ABYSS, DIFFICULTY, LEVEL, FOES } from '../../data/rules.ts';
import { tag } from '../../data/worlds/format.ts';
import { BUILD } from '../../data/worlds/norms.ts';
import { flood, indexOf, pointOf, raster, slits, snap, trace, visible } from '../../data/worlds/raster.ts';
import { bar, BODY, deadEnds, DOOR, REWARD_NEAR, REWARDS, WIDE } from '../../data/worlds/survey.ts';

/** Независимая проверка готовой карты: не верит генератору и меряет всё заново. Пустой список — карта годна. */
export function inspect(map: GameMap, spec: RunSpec): string[] {
  const out: string[] = [], bad = (text: string): void => void out.push(text), of = (...kinds: string[]): Spot[] => map.spots.filter((s) => kinds.includes(s.kind));
  const span = (name: string, v: number, [from, to]: readonly number[]): void => { if (v < from || v > to) bad(`${name}: ${v}, а нужно ${from}–${to}`); };
  const abyss = spec.kind === 'abyss';
  span('кусков', map.pieces.length, abyss ? ABYSS.pieces : LEVEL.pieces);
  span('сундуков', of('chest', 'rescue').length, abyss ? BUILD.floorChests : LEVEL.chests);
  span('секретов', of('secret').length, abyss ? [0, 1] : LEVEL.secrets);
  if (!abyss) { span('привалов', of('rest').length, LEVEL.rests); span('записок', of('note').length, [BUILD.notes, BUILD.notes]); }
  span('ловушек', new Set(of('gate').map((g) => tag(g.tags, 'room', 0))).size, [0, BUILD.traps]);
  foes(map, spec, bad, span);

  map.pieces.forEach((a, i) => map.pieces.forEach((b, j) => {
    const w = (p: typeof a): number => (p.quarter % 2 ? p.d : p.w), d = (p: typeof a): number => (p.quarter % 2 ? p.w : p.d);
    if (j > i && Math.abs(a.x - b.x) < (w(a) + w(b)) / 2 && Math.abs(a.z - b.z) < (d(a) + d(b)) / 2) bad(`куски ${i} и ${j} перекрываются`);
  }));

  const doors = of('door'), solid = of('chest', 'rescue').map((s) => ({ x: s.x, z: s.z, x2: s.x, z2: s.z, r: 0.5, low: false }));
  const shut = raster(map.bounds, [...map.walls, ...doors.map((s) => bar(s, DOOR)), ...solid], map.grounds);
  const [start] = of('start'), goal = of('boss')[0] ?? of('descent')[0];
  if (!start || !goal) return [...out, 'нет входа или цели'];
  const at = (p: Vec, min: number, reach: number, dist?: Int32Array): number => snap(shut, p.x, p.z, min, reach, dist);
  const wide = flood(shut, WIDE, [at(start, WIDE, 1.5)]), hero = flood(shut, 0.45, [at(start, 0.45, 1)]);
  for (const s of of('exit')) if (!s.tags.includes('closed') && at(s, WIDE, 1, wide) < 0) bad(`${s.id}: тяжёлый враг не дойдёт`);
  for (const s of of('rest', 'boss', 'beacon', 'descent')) if (at(s, WIDE, 2, wide) < 0) bad(`${s.id}: тяжёлый враг не дойдёт`);
  for (const s of of('chest', 'note', 'rescue', 'lever', 'deadlamp')) if (at(s, 0.45, 1.6, hero) < 0) bad(`${s.id}: герой не дойдёт`);
  for (const s of of('foe')) if (hero[indexOf(shut, s.x, s.z)] < 0) bad(`${s.id} стоит в стене или отрезан`);
  if (of('secret').length) {
    const free = raster(map.bounds, [...map.walls, ...solid], map.grounds), go = flood(free, BODY, [snap(free, start.x, start.z, BODY, 1)]);
    for (const s of of('secret')) if (snap(free, s.x, s.z, BODY, 1, go) < 0) bad(`${s.id}: дверь открыта, а дороги нет`);
  }
  const bare = raster(map.bounds, [...map.walls, ...doors.map((s) => bar(s, DOOR))], map.grounds);
  for (const p of slits(bare, WIDE, 0.45, flood(bare, WIDE, [snap(bare, start.x, start.z, WIDE, 1.5)])).slice(0, 3)) bad(`щель уже 3 м у ${p.x},${p.z}`);

  // Дорога: к каждому выходу «дальше» и к цели, обе ветки развилки.
  const road = new Set<number>();
  for (const s of [...of('exit').filter((e) => e.tags.includes('out')), goal]) for (const k of trace(shut, wide, at(s, WIDE, 2, wide))) road.add(k);
  const home = flood(shut, WIDE, [at(goal, WIDE, 2)]);
  for (const s of of('exit').filter((e) => e.tags.includes('out'))) for (const k of trace(shut, home, at(s, WIDE, 2, home))) road.add(k);
  for (const e of deadEnds(shut, [...road])) if (!of(...REWARDS).some((s) => hypot(s.x - e.x, s.z - e.z) <= REWARD_NEAR)) bad(`тупик без награды у ${e.x},${e.z}`);

  const lamps = of('lamp').map((l) => ({ x: l.x, z: l.z, left: home[at(l, WIDE, 4, home)] ?? 0 }));
  let dark = 0, n = 0;
  for (const k of road) {
    if (n++ % 8 || home[k] < 100) continue;
    const p = pointOf(shut, k);
    if (!lamps.some((l) => l.left < home[k] - 10 && hypot(l.x - p.x, l.z - p.z) < 18 && visible(shut, p, l))) dark++;
  }
  if (dark) bad(`с ${dark} мест дороги не видно фонаря впереди`);
  return out;
}

function foes(map: GameMap, spec: RunSpec, bad: (text: string) => void, span: (name: string, v: number, range: readonly number[]) => void): void {
  const waves = new Map<string, Spot[]>(), list = map.spots.filter((s) => s.kind === 'foe');
  for (const s of list) { const key = `${tag(s.tags, 'room', 0)}.${tag(s.tags, 'wave', 1)}`; waves.set(key, [...(waves.get(key) ?? []), s]); }
  const rooms = new Map<string, number>();
  for (const [key, w] of waves) {
    rooms.set(key.split('.')[0], (rooms.get(key.split('.')[0]) ?? 0) + 1);
    span(`врагов в бою ${key}`, w.length, LEVEL.fight);
    const kinds = new Set(w.map((s) => s.tags[1]));
    if (kinds.size > FOES.kinds) bad(`в бою ${key} видов ${kinds.size}`);
    w.forEach((a, i) => w.forEach((b, j) => { if (j > i && hypot(a.x - b.x, a.z - b.z) < 0.7) bad(`${a.id} и ${b.id} друг в друге`); }));
  }
  for (const [room, n] of rooms) span(`боёв в куске ${room}`, n, LEVEL.waves);
  if (spec.conditions.length) return;
  const elites = list.filter((s) => s.tags.includes('elite')).length, part = spec.kind === 'abyss' ? ABYSS.share : 1;
  span('элитных', elites, spec.kind === 'abyss' ? [ABYSS.elites, ABYSS.elites] : DIFFICULTY[spec.difficulty].elites);
  const all = (LEVEL.foes.small + LEVEL.foes.normal + LEVEL.foes.heavy) * part;
  span('врагов', list.length - elites, [all * 0.92, all * 1.08]);
}
