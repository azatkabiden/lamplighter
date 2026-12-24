import type { Sim } from '../../core/api.ts';
import { cos, hypot, sin, TAU } from '../../core/math.ts';
import { int } from '../../core/rng.ts';
import type { GameMap, Id, Spot } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { DIFFICULTY, FOES } from '../../data/rules.ts';
import { tag } from '../../data/worlds/format.ts';
import { ROOM } from '../../data/worlds/norms.ts';
import { within } from '../../data/worlds/place.ts';
import { bar } from '../../data/worlds/survey.ts';
import { crowdOf, foeOf, isFirst, traitsOf } from './first.ts';
import { roomOf } from './furnish.ts';

/** asleep — враги ещё не стоят; ready — первый бой ждёт героя; fight; clear. */
export interface RoomState {
  state: 'asleep' | 'ready' | 'fight' | 'clear';
  wave: number;
  /** Когда выйдет следующий бой, 0 — идёт этот. */
  at: number;
  /** Места, на которые ещё не вышли враги. */
  queue: string[];
  gates: Id[]; doors: Id[];
  /** Страж или босс, первый id его боя и вода до боя: по ним бой начинают заново. */
  boss: Id; from: Id; water: number;
}
export const blankRoom = (): RoomState => ({ state: 'asleep', wave: 0, at: 0, queue: [], gates: [], doors: [], boss: 0, from: 0, water: 0 });

interface RoomPlan { waves: string[][]; gates: Spot[]; boss: Spot | null }
/** Собрано из карты и не меняется: в мир не кладём. */
const plans = new WeakMap<GameMap, RoomPlan[]>();
function planOf(map: GameMap): RoomPlan[] {
  let list = plans.get(map);
  if (list) return list;
  plans.set(map, list = map.pieces.map(() => ({ waves: [], gates: [], boss: null })));
  for (const p of map.spots) {
    const r = list[roomOf(p)];
    if (!r) continue;
    if (p.kind === 'foe') (r.waves[tag(p.tags, 'wave', 1) - 1] ??= []).push(p.id);
    else if (p.kind === 'gate') r.gates.push(p);
    else if (p.kind === 'boss') r.boss = p;
  }
  return list;
}
const byId = new WeakMap<GameMap, Map<string, Spot>>();
function spotOf(map: GameMap, id: string): Spot {
  let list = byId.get(map);
  if (!list) byId.set(map, list = new Map(map.spots.map((p) => [p.id, p])));
  return list.get(id)!;
}
/** Группа врагов куска для ai. */
export const groupOf = (room: number): number => 10 + room;

/** Выпустить врагов, пока живых меньше предела. Рядом с героем не появляться: берётся другое место того же боя. */
function release(s: Sim, room: number, r: RoomState): void {
  const me = s.hero.actor(), far = (p: Spot): boolean => hypot(p.x - me.x, p.z - me.z) >= ROOM.away;
  const first = isFirst(s), group = groupOf(room);
  while (r.queue.length && (first ? s.ai.alive(group) < crowdOf(room) : s.ai.alive() < FOES.alive)) {
    const p = spotOf(s.map, r.queue.shift()!), all = planOf(s.map)[room].waves.flat().map((id) => spotOf(s.map, id));
    const at = far(p) ? p : (all.filter(far)[s.w.nextId % Math.max(1, all.filter(far).length)] ?? p);
    const free = at === p ? p : s.nav.nearest(at.x, at.z, data.foes[p.tags[1]]?.r ?? 0.5);
    const [least, most] = DIFFICULTY[s.w.run.difficulty].traits;
    const roll = p.tags.includes('elite') ? s.elite.roll(int(s.w.rng.level, least, most), 'elite') : undefined;
    const a = s.ai.spawn(first ? foeOf(p.tags[1], room) : p.tags[1], free.x, free.z, { group, face: p.face, elite: first && roll ? traitsOf(roll) : roll });
    if (r.wave > 1 || (first && r.state === 'fight')) a.ai.state = 'chase';
  }
}

function startBoss(s: Sim, room: number, r: RoomState, p: Spot): void {
  r.from = s.w.nextId;
  r.water = s.w.env.water;
  const def = p.tags.find((t) => !t.includes('=')) ?? '';
  if (s.reg.bosses[def]) r.boss = s.boss.start(def, p.x, p.z).id;
  else {
    // Поведения ещё нет: вместо стража самый тяжёлый враг мира, чтобы вылазку можно было закончить.
    const foes = Object.values(data.foes).filter((f) => f.world === s.map.world || f.world === 'all').sort((a, b) => b.hp - a.hp);
    r.boss = s.ai.spawn(foes[0].id, p.x, p.z, { rank: 'guard', group: groupOf(room) }).id;
  }
}

/** Ворота закрываются, когда герой глубоко в куске, и стоят, пока внутри бой и живой герой. Героя унесло на привал или уровень пройден — открыты. */
function gates(s: Sim, room: number, r: RoomState, plan: RoomPlan, x: number, z: number): void {
  if (!plan.gates.length) return;
  const alive = s.hero.actor().hp > 0, shut = r.gates.length > 0, want = !s.w.run.done && r.state === 'fight' && alive && within(s.map.pieces[room], x, z);
  if (shut && !want) { for (const id of r.gates) s.level.dropWall(id); r.gates = []; }
  if (shut || !want || !within(s.map.pieces[room], x, z, ROOM.gate)) return;
  r.gates = plan.gates.map((g) => s.level.wall({ def: 'gate', ...bar(g, 0.4) }).id);
  // Кто остался снаружи, возвращается внутрь: иначе бой не кончится.
  for (const a of s.w.actors) {
    if (a.dead || a.ai.group !== groupOf(room) || within(s.map.pieces[room], a.x, a.z, 1)) continue;
    const home = spotOf(s.map, plan.waves.flat()[0] ?? plan.boss!.id), at = s.nav.nearest(home.x, home.z, a.r);
    s.place(a, at.x, at.z);
  }
}

function open(s: Sim, room: number): void {
  const { seen } = s.w.mod.level, id = s.map.pieces[room].piece;
  if (seen.includes(room)) return;
  seen.push(room);
  if (s.w.run.kind !== 'camp' && data.pieces[id] && !s.w.profile.seenPieces.includes(id)) s.w.profile.seenPieces.push(id);
  s.emit('cue', { id: 'map.open', actor: 0, x: s.map.pieces[room].x, z: s.map.pieces[room].z, value: room });
}

export function stepRooms(s: Sim): void {
  // done: маяк зажжён, новых врагов нет, начатые бои кончаются на том, что вышло.
  const me = s.hero.actor(), list = planOf(s.map), now = s.w.time, done = s.w.run.done;
  s.map.pieces.forEach((p, room) => {
    const r = s.w.mod.level.rooms[room], plan = list[room];
    if (within(p, me.x, me.z)) open(s, room);
    if (r.state === 'clear' || (!plan.waves.length && !plan.boss)) return;
    const near = within(p, me.x, me.z, -ROOM.wake);
    if (plan.boss) {
      if (r.state !== 'fight' && me.hp > 0 && plan.boss.tags.some((t) => !t.includes('=')) && within(p, me.x, me.z, ROOM.gate + 1)) {
        r.state = 'fight';
        startBoss(s, room, r, plan.boss);
        s.emit('wave', { room: `${room}`, wave: 1, state: 'start' });
      } else if (r.state === 'fight' && !s.actor(r.boss) && !s.boss.active()) {
        r.state = 'clear';
        s.emit('wave', { room: `${room}`, wave: 1, state: 'clear' });
      }
      gates(s, room, r, plan, me.x, me.z);
      return;
    }
    if (done) {
      r.queue.length = 0;
      if (r.state === 'ready') r.state = 'clear';
      if (r.state !== 'fight') return;
    }
    if (r.state === 'asleep' && near) { r.state = 'ready'; r.wave = 1; r.queue = [...plan.waves[0]]; }
    if (near) release(s, room, r);
    const beaten = r.queue.length === 0 && r.state !== 'asleep' && s.ai.alive(groupOf(room)) === 0;
    if (r.state === 'ready' && (beaten || within(p, me.x, me.z, ROOM.enter))) {
      r.state = 'fight';
      s.emit('wave', { room: `${room}`, wave: 1, state: 'start' });
    }
    if (r.state === 'fight' && beaten) {
      if (!r.at) {
        s.emit('wave', { room: `${room}`, wave: r.wave, state: 'clear' });
        if (r.wave >= plan.waves.length) r.state = 'clear'; else r.at = now + ROOM.pause;
      } else if (done) r.state = 'clear';
      else if (now >= r.at && near) {
        r.at = 0;
        r.queue = [...plan.waves[r.wave++]];
        s.emit('wave', { room: `${room}`, wave: r.wave, state: 'start' });
        release(s, room, r);
      }
    }
    gates(s, room, r, plan, me.x, me.z);
  });
}

/** Вылазку продолжили посреди боя со стражем или боссом: бой начинается сначала. Героя ставит на привал hero. */
export function resetBoss(s: Sim): void {
  // Уровень уже пройден: страж погиб в кадр сохранения, начинать заново нечего.
  if (s.w.run.done) return;
  s.w.mod.level.rooms.forEach((r, room) => {
    if (!r.boss || r.state !== 'fight') return;
    const late = (o: { id: Id; dead: boolean }): void => { if (o.id >= r.from) o.dead = true; };
    for (const a of s.w.actors) if (a.id !== s.w.hero.id) late(a);
    for (const l of [s.w.props, s.w.zones, s.w.shots, s.w.platforms, s.w.timers]) l.forEach(late);
    for (const w of s.w.walls) if (w.id >= r.from && !w.dead) s.level.dropWall(w.id);
    if (s.w.env.water !== r.water || s.w.env.waterTarget !== r.water) { s.w.env.water = s.w.env.waterTarget = r.water; s.w.navVersion++; }
    s.w.mod.level.rooms[room] = { ...blankRoom(), doors: r.doors };
  });
}

/** Пробная арена: шесть врагов, потом новая волна. */
export function arenaWaves(s: Sim): void {
  if (s.w.run.kind !== 'campaign' || s.w.run.done || s.w.run.over || s.boss.active() || s.ai.alive(1) > 0) return;
  const n = ++s.w.mod.level.wave;
  for (let i = 0; i < 6; i++) {
    const a = s.rnd('level') * TAU, at = s.nav.nearest(cos(a) * 14, sin(a) * 11, 0.6);
    s.ai.spawn(i % 3 === 2 ? 'plevun' : 'shoroh', at.x, at.z, { group: 1, elite: n % 4 === 0 && i === 0 ? s.elite.roll(1, 'elite') : undefined }).ai.state = 'chase';
  }
  s.emit('wave', { room: 'arena', wave: n, state: 'start' });
}
