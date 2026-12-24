import { cos, hypot, sin } from '../../core/math.ts';
import type { GameMap, RunSpec, Spot, Vec } from '../../core/types.ts';
import { ABYSS, DIFFICULTY, FOES, LEVEL } from '../../data/rules.ts';
import { tag } from '../../data/worlds/format.ts';
import { BUILD } from '../../data/worlds/norms.ts';
import { drowned, flood, indexOf, nooks, pointOf, raster, slits, snap, snapAll, visible, ways } from '../../data/worlds/raster.ts';
import { bar, blockOf, BODY, deadEnds, DOOR, PATH, REWARD_NEAR, REWARDS, SEAM, ferries, solidOf, WIDE } from '../../data/worlds/survey.ts';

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

  const doors = of('door'), solid = map.spots.filter((s) => solidOf(s) > 0).map((s) => ({ x: s.x, z: s.z, x2: s.x, z2: s.z, r: solidOf(s), low: false }));
  const grounds = [...map.grounds, ...ferries(map.spots).flatMap((f) => f.floors)];
  const walls = [...map.walls, ...of('block').map(blockOf)], shut = raster(map.bounds, [...walls, ...doors.map((s) => bar(s, DOOR)), ...solid], grounds);
  const [start] = of('start'), goal = of('boss')[0] ?? of('descent')[0];
  if (!start || !goal) return [...out, 'нет входа или цели'];
  const at = (p: Vec, min: number, reach: number, dist?: Int32Array): number => snap(shut, p.x, p.z, min, reach, dist);
  const wide = flood(shut, WIDE, [at(start, WIDE, 1.5)]), hero = flood(shut, 0.45, [at(start, 0.45, 1)]);
  for (const s of of('exit')) if (!s.tags.includes('closed') && at(s, WIDE, 1, wide) < 0) bad(`${s.id}: тяжёлый враг не дойдёт`);
  for (const s of of('rest', 'boss', 'beacon', 'descent')) if (at(s, WIDE, 2, wide) < 0) bad(`${s.id}: тяжёлый враг не дойдёт`);
  for (const s of of('chest', 'note', 'rescue', 'lever', 'deadlamp')) if (at(s, 0.45, 1.6, hero) < 0) bad(`${s.id}: герой не дойдёт`);
  for (const s of of('foe')) if (hero[indexOf(shut, s.x, s.z)] < 0) bad(`${s.id} стоит в стене или отрезан`);
  if (of('secret').length) {
    const free = raster(map.bounds, [...walls, ...solid], grounds), go = flood(free, BODY, [snap(free, start.x, start.z, BODY, 1)]);
    for (const s of of('secret')) if (snap(free, s.x, s.z, BODY, 1, go) < 0) bad(`${s.id}: дверь открыта, а дороги нет`);
  }
  const bare = raster(map.bounds, [...walls, ...doors.map((s) => bar(s, DOOR))], grounds);
  for (const p of slits(bare, WIDE, 0.45, flood(bare, WIDE, [snap(bare, start.x, start.z, WIDE, 1.5)])).slice(0, 3)) bad(`щель уже 3 м у ${p.x},${p.z}`);

  // Где герой пройдёт, туда должны дойти и враги. Тайник и закрыт, и открыт.
  const holes = new Set<string>(), wet = drowned(shut, grounds);
  for (const list of doors.length ? [[...walls, ...doors.map((s) => bar(s, DOOR)), ...solid], [...walls, ...solid]] : [[...walls, ...solid]]) {
    const grid = raster(map.bounds, list, []);
    for (const p of nooks(grid, (k) => grid.clear[k] >= PATH && !wet[k], [indexOf(grid, start.x, start.z)], list, wet)) holes.add(`${p.x},${p.z}`);
  }
  for (const p of [...holes].slice(0, 3)) bad(`карман у ${p}: герой протиснется, а врагам не дойти`);

  // Дорога по кускам: от каждого входа к каждому выходу, обе ветки развилки. С неё виден фонарь впереди.
  const road = new Set<number>(), exits = of('exit'), room = (s: Spot): number => tag(s.tags, 'room', 0);
  const lamps = of('lamp');
  let dark = 0;
  /** Длина дороги сквозь кусок от входа к выходу. */
  const legs: { room: number; to: number; from: number; length: number }[] = [];
  /** Точка в 2,25 м от выхода внутрь куска. */
  const inside = (s: Spot): Vec => (s.kind === 'exit' ? { x: s.x - cos(s.face) * 2.25, z: s.z - sin(s.face) * 2.25 } : s);
  map.pieces.forEach((_, i) => {
    const mine = exits.filter((e) => room(e) === i), outs = mine.filter((e) => e.tags.includes('out')), froms = i ? mine.filter((e) => e.tags.includes('in')) : [start];
    for (const to of outs.length ? outs : [goal]) {
      const home = flood(shut, WIDE, snapAll(shut, inside(to).x, inside(to).z, WIDE, 2)), next = tag(to.tags, 'to', -1);
      const near = lamps.filter((l) => room(l) === i || room(l) === next).map((l) => ({ l, left: room(l) === next ? -1 : home[at(l, WIDE, 4, home)] ?? 1e9 }));
      for (const [n, from] of froms.entries()) {
        const p = inside(from), begin = snapAll(shut, p.x, p.z, WIDE, 2, home), cells = ways(flood(shut, WIDE, begin), home, begin);
        if (!cells.length) bad(`кусок ${i}: нет дороги`);
        legs.push({ room: i, to: next, from: n, length: Math.min(...begin.map((k) => home[k])) / 10 });
        cells.forEach((c, n) => {
          road.add(c);
          if (n % 4 || home[c] < (outs.length ? 40 : 100)) return;
          const p = pointOf(shut, c);
          if (!near.some(({ l, left }) => left < home[c] - 10 && hypot(l.x - p.x, l.z - p.z) < 18 && visible(shut, p, l))) dark++;
        });
      }
    }
  });
  if (!abyss) {
    const [short, long] = detour(map, legs);
    if (!(long - short > BUILD.detour - 0.05)) bad(`спокойная дорога ${long.toFixed(1)} м, опасная ${short.toFixed(1)} м: нужна длиннее на ${BUILD.detour} м`);
  }
  for (const e of deadEnds(shut, [...road])) if (!of(...REWARDS).some((s) => hypot(s.x - e.x, s.z - e.z) <= REWARD_NEAR)) bad(`тупик без награды у ${e.x},${e.z}`);
  for (const l of lamps) if (of('boss', 'chest', 'rest', 'beacon').some((p) => hypot(p.x - l.x, p.z - l.z) < 1.4)) bad(`${l.id} стоит на чужом месте`);
  for (const s of of('foe')) {
    const near = exits.filter((e) => e.tags.includes('in') && room(e) === room(s)).some((e) => hypot(inside(e).x - s.x, inside(e).z - s.z) < BUILD.foeDoorLeast);
    if (tag(s.tags, 'wave', 1) === 1 && near) bad(`${s.id} из первого боя у самой двери`);
  }
  if (dark) bad(`с ${dark} мест дороги не видно фонаря впереди`);
  return out;
}

/** Полная длина опасной и спокойной дороги: от входа развилки до выхода уникального места. */
function detour(map: GameMap, legs: { room: number; to: number; from: number; length: number }[]): [number, number] {
  const fork = map.pieces.findIndex((p) => p.role === 'fork'), end = map.pieces.findIndex((p) => p.role === 'special');
  const into = map.spots.filter((s) => s.kind === 'exit' && s.tags.includes('in') && s.tags.includes(`room=${end}`));
  const [short, long] = ['danger', 'calm'].map((role) => {
    let at = legs.find((l) => l.room === fork && map.pieces[l.to].role === role)!, sum = at.length;
    while (at.to !== end) { at = legs.find((l) => l.room === at.to)!; sum += at.length + SEAM; }
    // Вход уникального места, у которого стоит выход последнего куска дороги.
    const out = map.spots.find((s) => s.kind === 'exit' && s.tags.includes(`room=${at.room}`) && s.tags.includes(`to=${end}`))!;
    const door = into.findIndex((s) => hypot(s.x - out.x, s.z - out.z) < 1);
    return sum + SEAM + legs.find((l) => l.room === end && l.from === door)!.length;
  });
  return [short, long];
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
