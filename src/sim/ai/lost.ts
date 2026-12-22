import type { Sim } from '../../core/api.ts';
import { cos, hypot, sin, TAU } from '../../core/math.ts';
import type { Actor, Vec } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';
import { mindOf } from './mind.ts';
import type { Mind } from './mind.ts';
import { inView } from './view.ts';

/** Не достал: через detour секунд ищет обход, через scatter рассыпается и появляется рядом. */
export const LOST = { detour: 6, scatter: 12, /** Столько гонится без единого удара, даже если герой пробегал рядом. */ tired: 20, /** Сколько лежит угольками. */ gone: 0.6 };

/** Долгий поиск места: не больше одного на шаг на всех. */
function maySearch(s: Sim): boolean {
  if (s.w.mod.ai.searched === s.w.tick) return false;
  s.w.mod.ai.searched = s.w.tick;
  return true;
}

/** Пройдёт ли тело по прямой: луч тонкий, а плечи задевают угол. */
function wide(s: Sim, me: Actor, x: number, z: number, d: number): boolean {
  for (let k = 0.5; k < d; k += 0.5) if (!s.nav.free(me.x + ((x - me.x) * k) / d, me.z + ((z - me.z) * k) / d, me.r - 0.1)) return false;
  return true;
}

/** Обходная точка: до неё дойти по прямой, а оттуда до цели ближе всего. */
export function detour(s: Sim, me: Actor, m: Mind, target: Vec): void {
  if (!maySearch(s)) return;
  m.wayNext = s.w.time + 1.5;
  let best = FOREVER;
  for (const d of [2.5, 5, 8]) for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, x = me.x + cos(a) * d, z = me.z + sin(a) * d;
    if (!s.nav.free(x, z, me.r) || !wide(s, me, x, z, d)) continue;
    const straight = hypot(target.x - x, target.z - z), open = s.nav.ray(x, z, target.x, target.z, true) === 1;
    // Без прямого прохода считаем путь вдвое длиннее: точка всё равно может вывести из угла.
    // Случайная доля: если прошлая точка не помогла, следующая будет другой.
    const cost = (d + (open ? straight : 10 + straight * 2)) * (1 + s.rnd('ai'));
    if (cost < best) { best = cost; m.wayX = x; m.wayZ = z; }
  }
  if (best < FOREVER) m.wayUntil = s.w.time + 3;
}

/** Место за поворотом: рядом с целью, но не на глазах. Нет поворота: за краем экрана, иначе просто поодаль. */
function corner(s: Sim, me: Actor, target: Vec): Vec | null {
  const spots: { x: number; z: number; d: number; rank: number }[] = [];
  for (const d of [7, 9, 11, 13]) for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * TAU, x = target.x + cos(a) * d, z = target.z + sin(a) * d;
    if (!s.nav.free(x, z, me.r + 0.1)) continue;
    spots.push({ x, z, d, rank: s.nav.ray(target.x, target.z, x, z, false) < 1 ? 0 : inView(s, x, z) ? 2 : 1 });
  }
  spots.sort((a, b) => a.rank - b.rank || a.d - b.d);
  const tries = [0, 0, 0];
  for (const p of spots) {
    // Поиск пути дорогой: на каждый вид мест не больше восьми.
    if (tries[p.rank]++ >= 8) continue;
    if (s.nav.distance(p, target) < 40) return { x: p.x, z: p.z };
  }
  return null;
}

export function scatter(s: Sim, me: Actor, m: Mind, target: Vec): void {
  if (!maySearch(s)) return;
  const at = corner(s, me, target);
  // До цели не дойти ниоткуда (плот, запертая комната): домой.
  if (at) vanish(s, me, m, at);
  else goTo(s, me, 'home');
}

export function vanish(s: Sim, me: Actor, m: Mind, at: Vec): void {
  m.wayX = at.x; m.wayZ = at.z; m.wayUntil = 0;
  m.want = -1; m.turn = 0;
  s.emit('cue', { id: 'foe.scatter', actor: me.id, x: me.x, z: me.z, value: 0 });
  me.layer = 'under';
  me.move.mode = 'stay';
  m.homeward = me.ai.state === 'home';
  goTo(s, me, 'scatter');
}

/** Лежит угольками, потом собирается на новом месте. */
export function gather(s: Sim, me: Actor, m: Mind): void {
  me.move.mode = 'stay';
  if (s.w.time - me.ai.since < LOST.gone) return;
  const at = s.nav.free(m.wayX, m.wayZ, me.r) ? { x: m.wayX, z: m.wayZ } : s.nav.nearest(m.wayX, m.wayZ, me.r);
  s.place(me, at.x, at.z);
  me.layer = 'ground';
  me.restUntil = Math.max(me.restUntil, s.w.time + 1);
  goTo(s, me, m.homeward ? 'home' : 'chase');
  s.emit('cue', { id: 'foe.gather', actor: me.id, x: me.x, z: me.z, value: 0 });
}

export function goTo(s: Sim, me: Actor, state: string): void {
  const m = mindOf(s, me);
  me.ai.state = state;
  me.ai.since = s.w.time;
  m.reachAt = m.struckAt = s.w.time; m.best = 1e9; m.fromX = me.x; m.fromZ = me.z; m.lostAt = 0; m.missed = 0; m.since = 0; m.wayNext = 0; m.want = -1; m.turn = 0; m.alertAt = 0;
  if (state !== 'scatter') m.wayUntil = 0;
}
