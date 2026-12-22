import { hypot, PI, round } from '../../core/math.ts';
import { int } from '../../core/rng.ts';
import type { RngState } from '../../core/rng.ts';
import type { GameMap, Placed, Spot, Vec, Wall, World5 } from '../../core/types.ts';
import type { FoeDef, PieceDef } from '../../data/types.ts';
import { BUILD } from '../../data/worlds/norms.ts';
import { edges, faceOnMap, groundOnMap, toMap, wallOnMap } from '../../data/worlds/place.ts';
import { indexOf, pointOf, snap, trace, visible } from '../../data/worlds/raster.ts';
import { bar, deadEnds, DOOR, REWARD_NEAR, REWARDS, survey, WIDE } from '../../data/worlds/survey.ts';
import { placed, shuffle } from './frame.ts';
import type { Node } from './frame.ts';
import { plan } from './foes.ts';
import type { Budget } from './foes.ts';

/** Что положить на собранный каркас. */
export interface Fill {
  version: number;
  world: World5;
  budget: Budget;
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

/** Клетки всех дорог куска: по ним считаются тупики. */
function roads(n: Node): number[] {
  const s = survey(n.pose.piece, n.layout), cells = new Set<number>();
  for (const a of doorsIn(n)) {
    for (const e of goals(n)) { const k = snap(s.shut, e.x, e.z, WIDE, 2, s.wide(a)); for (const c of trace(s.shut, s.wide(a), k)) cells.add(c); }
  }
  for (const p of spotsOf(n)) if (p.kind === 'start' && n.role === 'entry') {
    const k = snap(s.shut, p.x, p.z, WIDE, 2, s.wide(n.outs[0]));
    for (const c of trace(s.shut, s.wide(n.outs[0]), k)) cells.add(c);
  }
  return [...cells];
}

/** Тупики куска при его дорогах. Считаются один раз: куски не меняются. */
const known = new WeakMap<PieceDef, Map<string, Vec[]>>();
function dead(n: Node): Vec[] {
  let map = known.get(n.pose.piece);
  if (!map) known.set(n.pose.piece, map = new Map());
  const key = [n.layout, n.role === 'entry', n.role === 'arena', ...n.ins, '', ...n.outs].join();
  let list = map.get(key);
  if (!list) { const cells = roads(n); map.set(key, list = cells.length ? deadEnds(survey(n.pose.piece, n.layout).shut, cells) : []); }
  return list;
}

interface Prize { node: number; spot: PieceSpot; kind: string; must: boolean }
/** Награды куска; must — та, что оправдывает тупик; plain — записок нет, на их местах сундуки. */
function prizes(n: Node, node: number, plain: boolean): Prize[] {
  const list = spotsOf(n).filter((s) => REWARDS.includes(s.kind)).map((spot): Prize => ({ node, spot, kind: plain && spot.kind === 'note' ? 'chest' : spot.kind, must: spot.kind === 'rescue' && n.role === 'special' }));
  for (const e of dead(n)) {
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

/** Расстановки меняются, пока наград не хватит на норму. */
function treasure(rng: RngState, nodes: Node[], o: Fill): { chests: Prize[]; secrets: Prize[]; notes: Prize[] } {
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
    if (chests && secrets && notes && !lure) return { chests, secrets, notes };
    for (const it of nodes) it.layout = int(rng, 0, it.pose.piece.layouts.length - 1);
  }
  throw new Error(`Не хватает мест под награды: ${nodes.map((it) => it.pose.piece.id).join(', ')}`);
}

/** Фонари от входа к выходу: шаг 9 м, у стены, каждый виден от прошлого. */
function lamps(n: Node): Vec[] {
  const s = survey(n.pose.piece, n.layout), r = s.shut, out: Vec[] = [];
  for (const [i, from] of doorsIn(n).entries()) for (const [j, goal] of goals(n).entries()) {
    // Вторая дорога сквозь уникальное место доводит до первой, дальше она общая.
    if (i > 0 && j > 0) continue;
    // Первый кусок: дорога от места старта к выходу, считается задом наперёд.
    const end = n.ins.length ? goal : spotsOf(n).find((p) => p.kind === 'start');
    if (!end) continue;
    const path = trace(r, s.wide(from), snap(r, end.x, end.z, WIDE, 2, s.wide(from)));
    if (!n.ins.length) path.reverse();
    let seen = pointOf(r, path[0] ?? 0);
    for (let c = 6; c < path.length; c++) {
      const at = pointOf(r, path[c]);
      const last = c === path.length - 1, turn = !visible(r, seen, pointOf(r, path[Math.min(path.length - 1, c + 2)]));
      if (!last && !turn && hypot(at.x - seen.x, at.z - seen.z) < BUILD.lampStep) continue;
      if (last && hypot(at.x - seen.x, at.z - seen.z) < 2) break;
      let best = at, score = 1e9;
      for (let u = -5; u <= 5; u++) for (let v = -5; v <= 5; v++) {
        const p = { x: at.x + u * 0.5, z: at.z + v * 0.5 };
        if (p.x < 0.7 || p.z < 0.7 || p.x > n.pose.piece.w - 0.7 || p.z > n.pose.piece.d - 0.7) continue;
        const clear = r.clear[indexOf(r, p.x, p.z)], cost = Math.abs(clear - 0.7) + hypot(u, v) * 0.05;
        if (clear >= 0.5 && cost < score && visible(r, seen, p) && visible(r, at, p)) { best = p; score = cost; }
      }
      if (!out.some((o) => hypot(o.x - best.x, o.z - best.z) < 3)) out.push(best);
      seen = at;
    }
  }
  return out;
}

export function fill(rng: RngState, nodes: Node[], foes: readonly FoeDef[], o: Fill): GameMap {
  const { chests, secrets, notes } = treasure(rng, nodes, o);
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
  nodes.forEach((n, room) => {
    const p = n.pose.piece, at = pieces[room], list = spotsOf(n), used = [...n.ins, ...n.outs];
    const open = p.exits.filter((_, i) => used.includes(i));
    for (const w of [...p.walls, ...edges(p, open)]) walls.push(wallOnMap(at, w));
    p.exits.forEach((e, i) => {
      const face = { e: 0, s: PI / 2, w: PI, n: -PI / 2 }[e.side], out = n.outs.indexOf(i);
      add('exit', room, e.x, e.z, face, [used.includes(i) ? (out >= 0 ? 'out' : 'in') : 'closed', `w=${e.width}`, ...(out >= 0 ? [`to=${n.next[out]}`] : [])]);
      if (used.includes(i) && (traps.has(room) || n.role === 'arena')) add('gate', room, e.x, e.z, face, [`w=${e.width + 1}`]);
    });
    const secret = secrets.find((s) => s.node === room);
    for (const s of list) {
      if (['prop', 'zone', 'platform', 'path', 'decor', 'lamp', 'block', 'npc'].includes(s.kind)) copy(room, s);
      else if (s.kind === 'start' && n.role === 'entry') copy(room, s);
      else if ((s.kind === 'rest' && n.role === 'rest') || (s.kind === 'rest' && n.role === 'calm' && o.extraRest && rests++ === 0)) copy(room, s);
      else if ((s.kind === 'boss' || s.kind === 'beacon') && n.role === 'arena') copy(room, s, s.kind === 'boss' && o.boss ? [o.boss] : []);
      else if (['door', 'lever', 'deadlamp', 'track'].includes(s.kind)) {
        if (secret) copy(room, s, [secret.spot.tags!.find((t) => !t.includes('='))!]);
        else if (s.kind === 'door') { const w = bar(s, DOOR); walls.push(wallOnMap(at, { at: [w.x, w.z, w.x2, w.z2, DOOR * 2] })); }
      }
    }
    if (secret) copy(room, secret.spot);
    for (const c of chests) if (c.node === room) copy(room, c.spot, [items.has(c) ? 'item' : 'embers'], c.kind);
    for (const c of notes) if (c.node === room) copy(room, c.spot);
    for (const l of lamps(n)) add('lamp', room, l.x, l.z, 0, ['lit', `light=${BUILD.lampLight}`]);
    stand(rng, n, alive.filter((w) => w.room === room), foes, (x, z, tags) => add('foe', room, x, z, 0, tags));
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
function stand(rng: RngState, n: Node, waves: Wave[], foes: readonly FoeDef[], put: (x: number, z: number, tags: string[]) => void): void {
  if (!waves.length) return;
  const s = survey(n.pose.piece, n.layout), door = s.mouths[doorsIn(n)[0]], places = spotsOf(n).filter((p) => p.kind === 'foe');
  const hero = s.body(doorsIn(n)[0]);
  for (const w of waves) {
    const taken: Vec[] = [];
    const fit = places.filter((p) => w.wave > 1 || hypot(p.x - door.x, p.z - door.z) >= BUILD.foeFromDoor);
    const pool = fit.length >= 3 ? fit : [...places].sort((a, b) => hypot(b.x - door.x, b.z - door.z) - hypot(a.x - door.x, a.z - door.z)).slice(0, 4);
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
        const x = base.x + u, z = base.z + v;
        if (x < 0.8 || z < 0.8 || x > n.pose.piece.w - 0.8 || z > n.pose.piece.d - 0.8) continue;
        const k = indexOf(s.shut, x, z);
        if (s.shut.clear[k] < room || hero[k] < 0 || taken.some((t) => hypot(t.x - x, t.z - z) < room + 0.6)) continue;
        at = { x: round(x * 100) / 100, z: round(z * 100) / 100 };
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
