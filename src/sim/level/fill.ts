import { atan2, hypot, PI } from '../../core/math.ts';
import { int } from '../../core/rng.ts';
import type { RngState } from '../../core/rng.ts';
import type { GameMap, Placed, Spot, Vec, Wall, World5 } from '../../core/types.ts';
import type { FoeDef, PieceDef } from '../../data/types.ts';
import { BUILD, SECRET_MIX } from '../../data/worlds/norms.ts';
import { edges, faceOnMap, groundOnMap, toMap, toPiece, wallOnMap } from '../../data/worlds/place.ts';
import { drowned, flood, indexOf, pointOf, snap, snapAll, visible, ways } from '../../data/worlds/raster.ts';
import type { Raster } from '../../data/worlds/raster.ts';
import { bar, BODY, deadEnds, DOOR, ferries, mouth, nooksOf, pieceRaster, REWARD_NEAR, REWARDS, SEAM, solidOf, survey, WIDE } from '../../data/worlds/survey.ts';
import { freshLayout, placed, shuffle } from './frame.ts';
import type { Node } from './frame.ts';
import { plan } from './foes.ts';
import type { Budget } from './foes.ts';

/** Что положить на собранный каркас. */
export interface Fill {
  version: number;
  world: World5;
  budget: Budget;
  /** Насколько места врагов стянуты к середине куска: 0 как расставлены, 1 все в середине. */
  close?: number;
  chests: [number, number];
  secrets: [number, number];
  /** Сколько сундуков с вещью: в остальных угольки. */
  items: number;
  notes: number;
  traps: number;
  /** Третий привал на спокойной дороге. */
  extraRest: boolean;
  /** Кто ждёт на арене и у края; '' — никто. */
  boss: string;
  end: '' | 'descent';
  /** Ближе этого от старта врагов куска нет, если уровню мало общей нормы. */
  quiet?: number;
}

type PieceSpot = PieceDef['layouts'][number]['spots'][number];
const spotsOf = (n: Node): PieceSpot[] => n.pose.piece.layouts[n.layout].spots;
/** Входы, у первого куска вместо них место старта. */
const doorsIn = (n: Node): number[] => (n.ins.length ? n.ins : n.outs);

/** Куда ведёт кусок: выходы, а в последнем страж или спуск. */
function goals(n: Node): Vec[] {
  const { piece } = n.pose, mouths = survey(piece, n.layout).mouths;
  if (n.outs.length) return n.outs.map((o) => mouths[o]);
  const end = spotsOf(n).find((p) => p.kind === (n.role === 'arena' ? 'boss' : 'descent'));
  return [end ?? mouths[mouths.findIndex((_, i) => !n.ins.includes(i))] ?? mouths[0]];
}

type Spots = readonly PieceSpot[];
/** Кусок с дорогами от каждого входа к каждому выходу. */
interface View { r: Raster; legs: { left: Int32Array; cells: number[]; length: number }[]; dead: Vec[] }
/** Куски не меняются, поэтому каждый вид считается один раз. */
function memo<T>(make: (n: Node, taken: Spots) => T): (n: Node, taken: Spots) => T {
  const known = new WeakMap<PieceDef, Map<string, T>>();
  return (n, taken) => {
    let map = known.get(n.pose.piece);
    if (!map) known.set(n.pose.piece, map = new Map());
    const key = [n.layout, n.role, ...n.ins, '', ...n.outs, '', ...taken.map((s) => spotsOf(n).indexOf(s)).sort((a, b) => a - b)].join();
    let it = map.get(key);
    if (it === undefined) map.set(key, it = make(n, taken));
    return it;
  };
}
const solid = (s: PieceSpot): boolean => s.kind === 'chest' || s.kind === 'rescue';

/** Куда дорога куска приходит с каждого входа: по длине на каждую пару. */
function legsOf(n: Node, r: Raster): View['legs'] {
  const { mouths } = survey(n.pose.piece, n.layout), froms = n.ins.length ? n.ins.map((i) => mouths[i]) : spotsOf(n).filter((p) => p.kind === 'start');
  return goals(n).flatMap((goal) => {
    const left = flood(r, WIDE, snapAll(r, goal.x, goal.z, WIDE, 2));
    return froms.flatMap((from) => {
      const at = snapAll(r, from.x, from.z, WIDE, 2, left), cells = ways(flood(r, WIDE, at), left, at);
      return cells.length ? [{ left, cells, length: Math.min(...at.map((k) => left[k])) / 10 }] : [];
    });
  });
}
/** taken — сундуки, которые в этом куске и правда стоят: дорога обходит их. */
const ground = (n: Node, taken: Spots, open: PieceDef['exits']): Raster => pieceRaster(n.pose.piece, n.layout, open, true, (p) => (taken.includes(p) ? 0.5 : solid(p) ? 0 : solidOf(p)));

const view = memo((n, taken): View => {
  const r = ground(n, taken, []), legs = legsOf(n, r), all = new Set(legs.flatMap((l) => l.cells));
  return { r, legs, dead: all.size ? deadEnds(r, [...all]) : [] };
});

/**
 * Длины дорог так, как их намерит проверка готовой карты: занятые выходы открыты.
 * С закрытыми выходами сундук у самого выхода уводит конец дороги по другую сторону от себя, и длина расходится на метр.
 */
export const lengths = memo((n, taken): number[] => legsOf(n, ground(n, taken, n.pose.piece.exits.filter((_, i) => n.ins.includes(i) || n.outs.includes(i)))).map((l) => l.length));

/** Сундук в самом устье выхода оставляет по бокам меньше 3 м: тяжёлый враг не пройдёт. Дорога кусков этого не видит, она кончается в 2 м от края. */
export const gated = memo((n, taken): boolean => {
  const open = n.pose.piece.exits.filter((_, i) => n.ins.includes(i) || n.outs.includes(i)), r = ground(n, taken, open);
  return open.every((e) => {
    const from = mouth(e), edge = mouth(e, 0.25), k = snap(r, from.x, from.z, WIDE, 1.5);
    return k >= 0 && flood(r, WIDE, [k])[indexOf(r, edge.x, edge.z)] >= 0;
  });
});

/** Остаётся ли за сундуками карман. */
const hollow = memo((n, taken): boolean => nooksOf(n.pose.piece, n.layout, taken).length > 0);

interface Prize { node: number; spot: PieceSpot; kind: string; must: boolean }
/** Награды куска; must — та, что оправдывает тупик; plain — записок нет, на их местах сундуки. */
function prizes(n: Node, node: number, plain: boolean): Prize[] {
  const list = spotsOf(n).filter((s) => REWARDS.includes(s.kind)).map((spot): Prize => ({ node, spot, kind: plain && spot.kind === 'note' ? 'chest' : spot.kind, must: spot.kind === 'rescue' && n.role === 'special' }));
  for (const e of view(n, list.map((p) => p.spot).filter(solid)).dead) {
    const near = list.filter((p) => hypot(p.spot.x - e.x, p.spot.z - e.z) <= REWARD_NEAR);
    if (near.length && !near.some((p) => p.must)) near[0].must = true;
  }
  return list;
}

/** Выбрать count наград вида: сначала обязательные, потом по одной на кусок. */
function choose(rng: RngState, list: Prize[], kind: string[], count: number): Prize[] | null {
  const pool = list.filter((p) => kind.includes(p.kind)), out = pool.filter((p) => p.must);
  if (out.length > count || pool.length < count) return null;
  const rest = shuffle(rng, pool.filter((p) => !p.must));
  while (out.length < count) {
    const crowd = (p: Prize): number => out.filter((o) => o.node === p.node).length;
    const next = rest.reduce((a, b) => (crowd(b) < crowd(a) ? b : a));
    rest.splice(rest.indexOf(next), 1);
    out.push(next);
  }
  return out;
}

/** Насколько спокойная дорога длиннее опасной при сундуках, которые и правда стоят. Без развилки всегда хватает. */
function detour(nodes: Node[], taken: (i: number) => Spots): number {
  const legs = (role: string): number[][] => nodes.flatMap((n, i) => (n.role === role ? [lengths(n, taken(i))] : [])), [fork] = legs('fork'), [special] = legs('special');
  if (!fork) return BUILD.detour;
  const [danger, calm] = ['danger', 'calm'].map((role, i) => legs(role).reduce((sum, [l]) => sum + l + SEAM, fork[i] + special[i]));
  return calm - danger;
}

const kindOf = (s: PieceSpot): string => s.tags?.find((t) => !t.includes('=')) ?? '';
/** Тайник в нише: открывается так, как задумано в куске. Остальным способ выбирает генератор. */
const fixed = (nodes: Node[], p: Prize): boolean => spotsOf(nodes[p.node]).some((s) => s.kind === 'door');
const distinct = (kinds: string[]): boolean => new Set(kinds).size === kinds.length;

/** Что поставить рядом с тайником: рычаг, фонарь или начало следов. null: свободного места нет. */
function beside(n: Node, taken: Spots, spot: PieceSpot, posts: readonly Vec[], kind: string): Vec[] | null {
  if (kind !== 'lever' && kind !== 'lamp' && kind !== 'tracks') return [];
  if (kind === 'tracks' && spotsOf(n).some((p) => p.kind === 'track')) return [];
  const { r, legs } = view(n, taken), busy = [...spotsOf(n).filter((p) => p.kind !== 'foe' && p.kind !== 'decor' && p.kind !== 'track'), ...posts];
  const far = kind === 'tracks' ? 6 : 4;
  let best: Vec[] | null = null, score = 3;
  r.clear.forEach((c, k) => {
    if (c < 1 || !(legs[0]?.left[k] >= 0)) return;
    const at = pointOf(r, k), off = Math.abs(hypot(at.x - spot.x, at.z - spot.z) - far);
    if (off >= score || busy.some((p) => hypot(p.x - at.x, p.z - at.z) < 2)) return;
    // Следы идут цепочкой по свободной земле к самому тайнику.
    const found = kind === 'tracks' ? [0, 0.35, 0.7].map((t) => ({ x: at.x + (spot.x - at.x) * t, z: at.z + (spot.z - at.z) * t })) : [at];
    if (found.some((p) => !(r.clear[indexOf(r, p.x, p.z)] >= 0.3))) return;
    best = found;
    score = off;
  });
  return best;
}

/** Способ открыть тайник без ниши: по весам мира, не тот, что у других тайников карты. */
function secretKind(rng: RngState, n: Node, used: Set<string>, place: (kind: string) => Vec[] | null): { kind: string; near: Vec[] } | null {
  const open = Object.entries(SECRET_MIX[n.pose.piece.world] ?? {}).filter(([k]) => !used.has(k));
  while (open.length) {
    let roll = int(rng, 1, open.reduce((sum, [, w]) => sum + w, 0));
    const i = open.findIndex(([, w]) => (roll -= w) <= 0), [[kind]] = open.splice(i, 1), near = place(kind);
    if (near) return { kind, near };
  }
  return null;
}

/** Расстановки меняются, пока наград не хватит на норму. */
function treasure(rng: RngState, nodes: Node[], o: Fill): { chests: Prize[]; secrets: Prize[]; notes: Prize[] } | null {
  for (let n = 0; n < 60; n++) {
    const all = nodes.flatMap((it, i) => prizes(it, i, o.notes === 0));
    // На опасной дороге сундук есть всегда.
    const bait = all.find((p) => p.kind === 'chest' && nodes[p.node].role === 'danger');
    if (bait) bait.must = true;
    const min = Math.max(o.chests[0], all.filter((p) => p.must && (p.kind === 'chest' || p.kind === 'rescue')).length);
    const chests = min > o.chests[1] ? null : choose(rng, all, ['chest', 'rescue'], int(rng, min, o.chests[1]));
    const can = all.filter((p) => p.kind === 'secret'), low = Math.max(o.secrets[0], can.filter((p) => p.must).length), top = Math.min(o.secrets[1], can.length);
    const secrets = low > top ? null : choose(rng, all, ['secret'], int(rng, low, top));
    const notes = choose(rng, all, ['note'], o.notes);
    const lure = nodes.some((it) => it.role === 'danger') && !bait;
    const spread = (i: number): Spots => (chests ?? []).filter((p) => p.node === i).map((p) => p.spot);
    // Две ниши с одним и тем же замком на карте не нужны.
    const calm = chests && secrets && notes && distinct(secrets.filter((p) => fixed(nodes, p)).map((p) => kindOf(p.spot))) && detour(nodes, spread) >= BUILD.detour && nodes.every((it, i) => {
      const own = [...chests, ...secrets, ...notes].filter((p) => p.node === i);
      const boxes = own.filter((p) => p.kind !== 'note' && p.kind !== 'secret').map((p) => p.spot), { legs, dead } = view(it, boxes);
      // Сундук не должен ни перегородить дорогу, ни оставить за собой щель, куда врагам не дойти.
      return legs.length === Math.max(1, it.ins.length) * goals(it).length && dead.every((e) => own.some((p) => hypot(p.spot.x - e.x, p.spot.z - e.z) <= REWARD_NEAR)) && !hollow(it, boxes) && gated(it, boxes);
    });
    if (calm && !lure) return { chests, secrets, notes };
    nodes.forEach((it, i) => { it.layout = freshLayout(rng, nodes.slice(0, i), it.pose.piece); });
  }
  return null;
}

/** Фонари куска: с любого места дороги виден следующий, ближе к выходу. */
const lamps = memo((n, taken): Vec[] => {
  const { r, legs } = view(n, taken), out: Vec[] = [];
  // У стены фонарь не мешает бою. Посреди поляны он встаёт, только когда от стен дорогу не осветить.
  const posts: Vec[] = [], open: Vec[] = [];
  // Места стража, сундуков и привала не занимать.
  const busy = spotsOf(n).filter((p) => p.kind !== 'foe' && p.kind !== 'decor' && p.kind !== 'track');
  // Под переправой провал, хотя дорога для проверки по нему идёт: фонарь там не ставить.
  const { piece } = n.pose, pit = ferries(spotsOf(n)).length ? drowned(r, piece.grounds.map((g) => groundOnMap({ x: piece.w / 2, z: piece.d / 2, w: piece.w, d: piece.d, quarter: 0, mirror: false }, g))) : null;
  r.clear.forEach((c, k) => {
    const at = pointOf(r, k);
    if (c >= 0.5 && !pit?.[k] && !busy.some((p) => hypot(p.x - at.x, p.z - at.z) < (p.kind === 'boss' ? 4 : 1.5))) (c < 1.1 ? posts : open).push(at);
  });
  // У стража и спуска фонарь уже не нужен: сама цель видна.
  const last = n.outs.length ? 20 : 90;
  for (const { left, cells } of legs) {
    const way = cells.filter((k) => left[k] >= last).map((k) => ({ at: pointOf(r, k), left: left[k] })).sort((a, b) => b.left - a.left);
    const known = new Map<Vec, number>();
    const ahead = (p: Vec): number => {
      let to = known.get(p);
      if (to === undefined) known.set(p, to = snapAll(r, p.x, p.z, WIDE, 4, left).reduce((m, k) => Math.max(m < 1e9 ? m : 0, left[k]), 1e9));
      return to;
    };
    const covers = (p: Vec, to: number, w: { at: Vec; left: number }): boolean => to < w.left - 12 && hypot(p.x - w.at.x, p.z - w.at.z) < 17 && visible(r, w.at, p, 0.36);
    // Сначала по редким клеткам, потом добираются пропущенные.
    for (const step of [Math.floor(1 + way.length / 100), 1]) {
      let blind = way.filter((_, i) => i % step === 0);
      for (const o of out) { const to = ahead(o); blind = blind.filter((w) => !covers(o, to, w)); }
      while (blind.length) {
        const [first] = blind;
        let best: Vec | null = null, score = 0, rest = blind;
        for (const [places, apart] of [[posts, 2], [open, 2], [posts, 0.6]] as const) if (!best) for (const at of places) {
          const far = hypot(at.x - first.at.x, at.z - first.at.z);
          if (far > BUILD.lampStep || out.some((o) => hypot(o.x - at.x, o.z - at.z) < apart)) continue;
          const to = ahead(at);
          if (!covers(at, to, first)) continue;
          const dark = blind.filter((w) => !covers(at, to, w)), gain = blind.length - dark.length - to * 0.02 + 50;
          if (gain > score) { best = at; score = gain; rest = dark; }
        }
        if (best) { out.push(best); blind = rest; } else blind = blind.slice(1);
      }
    }
  }
  return out;
});

/** null — на этом каркасе награды и дороги не укладываются в нормы, нужен другой. */
export function fill(rng: RngState, nodes: Node[], foes: readonly FoeDef[], o: Fill): GameMap | null {
  const prize = treasure(rng, nodes, o);
  if (!prize) return null;
  const { chests, secrets, notes } = prize;
  const pieces: Placed[] = nodes.map(placed), walls: Wall[] = [], spots: Spot[] = [];
  const count: Record<string, number> = {};
  const add = (kind: string, room: number, x: number, z: number, face: number, tags: string[] = []): Spot => {
    count[kind] = (count[kind] ?? 0) + 1;
    const p = toMap(pieces[room], x, z), s = { id: `${kind}-${count[kind]}`, kind, x: p.x, z: p.z, face: faceOnMap(pieces[room], face), tags: [`room=${room}`, ...tags] };
    spots.push(s);
    return s;
  };
  const copy = (room: number, s: PieceSpot, tags: string[] = [], kind = s.kind): Spot => add(kind, room, s.x, s.z, s.face ?? 0, [...(s.tags ?? []), ...tags]);

  const items = new Set(shuffle(rng, chests.filter((c) => nodes[c.node].role !== 'danger')).slice(0, Math.max(0, o.items - 1)));
  // Сундук на опасной дороге всегда с вещью.
  for (const c of chests) if (nodes[c.node].role === 'danger') items.add(c);
  const alive = plan(rng, nodes.map((n) => n.role), foes, o.budget);
  const fights = nodes.map((n, i) => i).filter((i) => ['danger', 'elite', 'fight'].includes(nodes[i].role) && i > 1);
  const arena = nodes.some((n) => n.role === 'arena') ? 1 : 0;
  const traps = new Set(shuffle(rng, fights).slice(0, Math.max(0, o.traps - arena)));

  let rests = 0;
  const used = new Set(secrets.filter((s) => fixed(nodes, s)).map((s) => kindOf(s.spot)));
  nodes.forEach((n, room) => {
    const p = n.pose.piece, at = pieces[room], list = spotsOf(n), taken = [...n.ins, ...n.outs];
    const open = p.exits.filter((_, i) => taken.includes(i));
    for (const w of [...p.walls, ...edges(p, open)]) walls.push(wallOnMap(at, w));
    p.exits.forEach((e, i) => {
      const face = { e: 0, s: PI / 2, w: PI, n: -PI / 2 }[e.side], out = n.outs.indexOf(i);
      add('exit', room, e.x, e.z, face, [taken.includes(i) ? (out >= 0 ? 'out' : 'in') : 'closed', `w=${e.width}`, ...(out >= 0 ? [`to=${n.next[out]}`] : [])]);
      if (taken.includes(i) && (traps.has(room) || n.role === 'arena')) add('gate', room, e.x, e.z, face, [`w=${e.width + 1}`]);
    });
    const secret = secrets.find((s) => s.node === room);
    const solids = chests.filter((c) => c.node === room).map((c) => c.spot), posts = lamps(n, solids);
    const chosen = secret && !fixed(nodes, secret) ? secretKind(rng, n, used, (kind) => beside(n, solids, secret.spot, posts, kind)) : null;
    const how = secret ? chosen ?? { kind: kindOf(secret.spot), near: [] } : null;
    if (how) used.add(how.kind);
    for (const s of list) {
      if (['prop', 'zone', 'platform', 'path', 'decor', 'lamp', 'block', 'npc'].includes(s.kind)) copy(room, s);
      else if (s.kind === 'start' && n.role === 'entry') copy(room, s);
      else if ((s.kind === 'rest' && n.role === 'rest') || (s.kind === 'rest' && n.role === 'calm' && o.extraRest && rests++ === 0)) copy(room, s);
      else if ((s.kind === 'boss' || s.kind === 'beacon') && n.role === 'arena') copy(room, s, s.kind === 'boss' && o.boss ? [o.boss] : []);
      else if (['door', 'lever', 'deadlamp', 'track'].includes(s.kind)) {
        if (how && (s.kind !== 'track' || how.kind === 'tracks')) copy(room, s, [how.kind]);
        else if (s.kind === 'door') { const w = bar(s, DOOR); walls.push(wallOnMap(at, { at: [w.x, w.z, w.x2, w.z2, DOOR * 2] })); }
      }
    }
    if (secret && how) add('secret', room, secret.spot.x, secret.spot.z, secret.spot.face ?? 0, [...(secret.spot.tags ?? []).filter((t) => t.includes('=')), how.kind]);
    for (const q of how?.near ?? []) {
      const face = atan2(secret!.spot.z - q.z, secret!.spot.x - q.x);
      add(how!.kind === 'lever' ? 'lever' : how!.kind === 'lamp' ? 'deadlamp' : 'track', room, q.x, q.z, face, [how!.kind]);
    }
    for (const c of chests) if (c.node === room) copy(room, c.spot, [items.has(c) ? 'item' : 'embers'], c.kind);
    for (const c of notes) if (c.node === room) copy(room, c.spot);
    for (const l of posts) add('lamp', room, l.x, l.z, 0, ['lit', `light=${BUILD.lampLight}`]);
    const begin = spots.find((s) => s.kind === 'start');
    stand(rng, n, solids, alive.filter((w) => w.room === room), foes, o.close ?? 0, begin && { ...toPiece(at, begin.x, begin.z), far: o.quiet ?? BUILD.foeFromStart }, (x, z, tags) => add('foe', room, x, z, 0, tags));
    if (o.end && room === nodes.length - 1) {
      const [e] = n.role === 'arena' ? list.filter((it) => it.kind === 'beacon') : goals(n);
      add(o.end, room, e.x, e.z, 0);
    }
  });
  const half = (p: Placed): [number, number] => (p.quarter % 2 ? [p.d / 2, p.w / 2] : [p.w / 2, p.d / 2]);
  const bounds = {
    x0: Math.min(...pieces.map((p) => p.x - half(p)[0])), z0: Math.min(...pieces.map((p) => p.z - half(p)[1])),
    x1: Math.max(...pieces.map((p) => p.x + half(p)[0])), z1: Math.max(...pieces.map((p) => p.z + half(p)[1])),
  };
  return { version: o.version, world: o.world, bounds, walls, grounds: nodes.flatMap((n, i) => n.pose.piece.grounds.map((g) => groundOnMap(pieces[i], g))), spots, pieces };
}

type Wave = ReturnType<typeof plan>[number];
/** Поставить бои куска: каждый двумя-четырьмя кучками, стрелки на местах far, первый бой не у двери. */
function stand(rng: RngState, n: Node, solids: Spots, waves: Wave[], foes: readonly FoeDef[], close: number, begin: (Vec & { far: number }) | undefined, put: (x: number, z: number, tags: string[]) => void): void {
  if (!waves.length) return;
  const { r } = view(n, solids), doors = doorsIn(n).map((i) => survey(n.pose.piece, n.layout).mouths[i]), { w: wide, d: deep } = n.pose.piece;
  // Стрелки остаются на своих местах.
  const places = spotsOf(n).filter((p) => p.kind === 'foe').map((p) => (p.tags?.includes('far') ? p : { ...p, x: p.x + (wide / 2 - p.x) * close, z: p.z + (deep / 2 - p.z) * close }));
  const early = (p: Vec): boolean => !!begin && hypot(p.x - begin.x, p.z - begin.z) < begin.far;
  const hero = flood(r, BODY, snapAll(r, doors[0].x, doors[0].z, BODY, 1.5)), fromDoor = (p: Vec): number => Math.min(...doors.map((d) => hypot(p.x - d.x, p.z - d.z)));
  for (const w of waves) {
    const taken: Vec[] = [];
    const fit = places.filter((p) => !early(p) && (w.wave > 1 || fromDoor(p) >= BUILD.foeFromDoor));
    const pool = fit.length >= 3 ? fit : [...places].sort((a, b) => fromDoor(b) - fromDoor(a)).slice(0, 4);
    const near = shuffle(rng, pool.filter((p) => !p.tags?.includes('far'))), far = shuffle(rng, pool.filter((p) => p.tags?.includes('far')));
    const heaps = near.slice(0, int(rng, 2, 4)), back = far.length ? far : near;
    w.foes.forEach((f, i) => {
      const def = foes.find((d) => d.id === f.id)!, shooter = (def.numbers.far ?? 0) > 5;
      const list = shooter || !heaps.length ? back : heaps, base = list[i % list.length], room = def.r * (f.elite ? 1.25 : 1) + 0.2;
      // Ближайшая к месту свободная клетка, с разбросом: иначе кучка встаёт ровной сеткой.
      let at: Vec | null = null;
      const skip = int(rng, 0, 2);
      for (const [n0, [u, v]] of NEAR.entries()) {
        if (n0 && n0 <= skip * 3) continue;
        const k = indexOf(r, base.x + u, base.z + v), { x, z } = pointOf(r, k);
        if (x < 0.8 || z < 0.8 || x > n.pose.piece.w - 0.8 || z > n.pose.piece.d - 0.8) continue;
        if (early({ x, z }) || (w.wave === 1 && fromDoor({ x, z }) < BUILD.foeDoorLeast)) continue;
        if (r.clear[k] < room || hero[k] < 0 || taken.some((t) => hypot(t.x - x, t.z - z) < room + 0.6)) continue;
        at = { x, z };
        break;
      }
      at ??= { x: base.x, z: base.z };
      taken.push(at);
      put(at.x, at.z, [f.id, `wave=${w.wave}`, ...(f.elite ? ['elite'] : [])]);
    });
  }
}
/** Сдвиги по полметра в круге 10 м, ближние первыми. */
const NEAR = Array.from({ length: 41 * 41 }, (_, i): [number, number] => [((i % 41) - 20) / 2, (Math.floor(i / 41) - 20) / 2])
  .sort((a, b) => a[0] * a[0] + a[1] * a[1] - b[0] * b[0] - b[1] * b[1] || a[0] - b[0] || a[1] - b[1]);
