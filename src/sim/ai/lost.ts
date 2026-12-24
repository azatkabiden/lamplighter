import type { Sim } from '../../core/api.ts';
import { cos, hypot, sin, TAU } from '../../core/math.ts';
import type { Actor, Vec } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';
import { within } from '../../data/worlds/place.ts';
import { mindOf, pieceOf, short } from './mind.ts';
import type { Kit, Mind } from './mind.ts';
import { watched } from './view.ts';

/** Не достал: через detour секунд ищет обход, через scatter рассыпается и появляется рядом. */
export const LOST = { detour: 6, scatter: 12, /** Столько гонится без единого удара, даже если герой пробегал рядом. */ tired: 20, /** На глазах у героя рассыпается, только если застрял или прошло столько без удара. */ watched: 30, /** Столько упирался без движения: по-настоящему застрял, а не ждёт в толпе. */ jam: 3, /** Столько мечется за забором, хотя дорога вроде есть. */ fence: 13, /** И столько из них подряд не видит цель: мелькнувшее дерево не забор. */ blind: 2, /** Сколько лежит угольками. */ gone: 0.6, /** Столько ждёт угольками, пока место не скроется с глаз. */ wait: 6, /** Столько уходит из кадра, прежде чем рассыпаться на виду. */ hide: 5, /** После стольких рассыпаний без удара появляется там, откуда ударить можно точно. */ rolls: 2 };

/** На самом деле застрял: упёрся и не идёт или дороги к цели нет. Путь дорог, поэтому дважды в секунду и только через забор. */
export function trapped(s: Sim, me: Actor, m: Mind, target: Vec): boolean {
  if (me.move.stuck >= LOST.jam || (m.blindAt > 0 && s.w.time - m.blindAt > LOST.blind && s.w.time - m.struckAt > LOST.fence)) return true;
  return (s.w.tick + me.id) % 30 === 0 && s.nav.ray(me.x, me.z, target.x, target.z, true) < 1 && s.nav.distance(me, target) > 40;
}

/** Долгий поиск места: не больше одного на шаг на всех. */
function maySearch(s: Sim): boolean {
  if (s.w.mod.ai.searched === s.w.tick) return false;
  s.w.mod.ai.searched = s.w.tick;
  return true;
}

/** Пройдёт ли тело по прямой: луч тонкий, а плечи задевают угол. */
function wide(s: Sim, r: number, from: Vec, to: Vec, far = FOREVER): boolean {
  const dx = to.x - from.x, dz = to.z - from.z, d = hypot(dx, dz);
  for (let k = 0.5; k < Math.min(d, far); k += 0.5) if (!s.nav.free(from.x + (dx * k) / d, from.z + (dz * k) / d, r - 0.1)) return false;
  return true;
}

/** Обходная точка: до неё дойти по прямой, а оттуда до цели ближе всего. */
export function detour(s: Sim, me: Actor, m: Mind, target: Vec): void {
  if (!maySearch(s)) return;
  const now = s.w.time;
  let best = FOREVER, wayX = 0, wayZ = 0;
  for (const d of [2.5, 5, 8]) for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, x = me.x + cos(a) * d, z = me.z + sin(a) * d;
    if (!s.nav.free(x, z, me.r) || !wide(s, me.r, me, { x, z })) continue;
    const straight = hypot(target.x - x, target.z - z), open = s.nav.ray(x, z, target.x, target.z, true) === 1;
    // Без прямого прохода считаем путь вдвое длиннее: точка всё равно может вывести из угла.
    // Случайная доля: если прошлая точка не помогла, следующая будет другой.
    const cost = (d + (open ? straight : 10 + straight * 2)) * (1 + s.rnd('ai'));
    if (cost < best) { best = cost; wayX = x; wayZ = z; }
  }
  m.way = { x: short(wayX), z: short(wayZ), until: best < FOREVER ? short(now + 3) : 0, next: short(now + 1.5), home: false };
}

/**
 * Где появиться рядом с целью: сначала там, где игрок не увидит, и в своём куске. Когда два раза подряд появился и не ударил,
 * места с прямым проходом до удара важнее: путь считается по телу героя, и тяжёлому за углом он обещает то, куда не пролезть.
 */
function corner(s: Sim, me: Actor, m: Mind, kit: Kit, target: Vec): Vec | null {
  const spots: { x: number; z: number; d: number; rank: number }[] = [], piece = pieceOf(s, me), sure = m.rolls >= LOST.rolls;
  for (const d of [7, 9, 11, 13, 15, 18, 21]) for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * TAU, x = target.x + cos(a) * d, z = target.z + sin(a) * d;
    if (!s.nav.free(x, z, me.r + 0.1)) continue;
    let rank = (watched(s, x, z) ? 4 : 0) + (piece && !within(piece, x, z) ? 2 : 0);
    if (sure && !(s.nav.ray(x, z, target.x, target.z, true) === 1 && wide(s, me.r, { x, z }, target, d - kit.reach * 0.75))) rank += 8;
    // При прочих равных за поворотом: оттуда выходят, а не возникают в чистом поле.
    if (s.nav.ray(target.x, target.z, x, z, false) === 1) rank++;
    spots.push({ x, z, d, rank });
  }
  spots.sort((a, b) => a.rank - b.rank || a.d - b.d);
  const tries: number[] = Array(16).fill(0);
  for (const p of spots) {
    // Поиск пути дорогой: на каждый вид мест не больше восьми.
    if (tries[p.rank]++ >= 8) continue;
    if (s.nav.distance(p, target) < 40) return { x: p.x, z: p.z };
  }
  return null;
}

/** Уйти из кадра: ближайшее место, где игрок не увидит. Идти некуда: застрявший рассыпается сразу, а кто гонится свободно, гонится дальше и через hide секунд ищет снова. */
export function hide(s: Sim, me: Actor, m: Mind, kit: Kit, target: Vec, stuck: boolean): void {
  if ((!stuck && m.way && m.way.next > s.w.time) || !maySearch(s)) return;
  let tries = 0;
  for (const d of [2, 4, 6, 9, 12]) for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, x = me.x + cos(a) * d, z = me.z + sin(a) * d;
    if (!s.nav.free(x, z, me.r) || watched(s, x, z) || tries++ >= 8 || s.nav.distance(me, { x, z }) > d * 2) continue;
    m.hideAt = short(s.w.time);
    m.way = { x: short(x), z: short(z), until: short(s.w.time + LOST.hide), next: short(s.w.time + LOST.hide), home: false };
    return;
  }
  if (stuck) return scatter(s, me, m, kit, target, true);
  m.way = { x: short(me.x), z: short(me.z), until: 0, next: short(s.w.time + LOST.hide), home: false };
}

/** searched: место уже искали на этом шаге. */
export function scatter(s: Sim, me: Actor, m: Mind, kit: Kit, target: Vec, searched = false): void {
  if (!searched && !maySearch(s)) return;
  const at = corner(s, me, m, kit, target);
  // До цели не дойти ниоткуда (плот, запертая комната): домой.
  if (at) vanish(s, me, m, at);
  else goTo(s, me, 'home');
}

export function vanish(s: Sim, me: Actor, m: Mind, at: Vec): void {
  m.way = { x: short(at.x), z: short(at.z), until: 0, next: 0, home: me.ai.state === 'home' };
  m.want = -1; m.turn = 0; m.rolls++;
  s.emit('cue', { id: 'foe.scatter', actor: me.id, x: me.x, z: me.z, value: 0 });
  me.layer = 'under';
  me.move.mode = 'stay';
  goTo(s, me, 'scatter');
}

/** Лежит угольками, потом собирается на новом месте. */
export function gather(s: Sim, me: Actor, m: Mind, kit: Kit): void {
  me.move.mode = 'stay';
  if (s.w.time - me.ai.since < LOST.gone) return;
  // Собраться на глазах нельзя: раз в четверть секунды ищет другое место. Искать может один за шаг, остальные ждут.
  const hero = s.ai.target(me) ?? s.hero.actor();
  if (m.way && !m.way.home && s.w.time - me.ai.since < LOST.gone + LOST.wait && watched(s, m.way.x, m.way.z)) {
    if ((s.w.tick + me.id) % 15 !== 0 || !maySearch(s)) return;
    const next = corner(s, me, m, kit, hero);
    if (next) { m.way.x = short(next.x); m.way.z = short(next.z); }
    if (watched(s, m.way.x, m.way.z)) return;
  }
  const way = m.way ?? { x: me.x, z: me.z, home: false }, at = s.nav.free(way.x, way.z, me.r) ? way : s.nav.nearest(way.x, way.z, me.r);
  s.place(me, at.x, at.z);
  me.layer = 'ground';
  me.restUntil = Math.max(me.restUntil, s.w.time + 1);
  goTo(s, me, way.home ? 'home' : 'chase');
  s.emit('cue', { id: 'foe.gather', actor: me.id, x: me.x, z: me.z, value: 0 });
}

/** Сменить состояние. В покое память не нужна, а погоню и дорогу домой начинают с чистой. */
export function goTo(s: Sim, me: Actor, state: string): void {
  me.ai.state = state;
  me.ai.since = s.w.time;
  const old = s.w.mod.ai.minds[me.id];
  delete s.w.mod.ai.minds[me.id];
  if (state === 'idle') return;
  const m = mindOf(s, me);
  m.fromX = short(me.x); m.fromZ = short(me.z);
  if (!old) return;
  m.side = old.side; m.steadyUntil = old.steadyUntil; m.rolls = old.rolls;
  if (state === 'scatter') m.way = old.way;
}
