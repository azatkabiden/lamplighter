import type { Sim } from '../../../core/api.ts';
import { shape, status } from '../../../core/make.ts';
import { atan2, cos, hypot, sin, TAU } from '../../../core/math.ts';
import type { Action, Actor, Blow, Prop, Vec } from '../../../core/types.ts';
import { sweep } from '../../../core/lane.ts';
import { TIME } from './fight.ts';

/** Поставить count предметов кольцом вокруг середины арены: стволы, колокола, жаровни. */
export function ring(s: Sim, me: Actor, def: string, count: number, r: number, o: Partial<Prop> = {}): Prop[] {
  return Array.from({ length: count }, (_, i) => {
    const a = ((i + 0.5) / count) * TAU;
    return s.level.prop(def, me.ai.homeX + cos(a) * r, me.ai.homeZ + sin(a) * r, { face: a, ...o });
  });
}
export const things = (s: Sim, def: string): Prop[] => s.w.props.filter((p) => p.def === def && !p.dead);

/** Рывок упёрся в предмет арены: босс сидит оглушённым stun секунд. Возвращает предмет, решать его судьбу боссу. */
export function crash(s: Sim, me: Actor, def: string, stun: number): Prop | null {
  if (!me.drive?.hitWall) return null;
  const p = things(s, def).find((it) => hypot(it.x - me.x, it.z - me.z) < it.r + me.r + 0.3);
  if (p) s.combat.status(me, status({ id: 'stun', time: stun, scripted: true }), me.id, 0);
  return p ?? null;
}

/** Начать связку: следующие атаки пойдут через 0,35 с, передышка будет после последней. ids[0] начинается сейчас. */
export function combo(s: Sim, me: Actor, ids: readonly string[]): boolean {
  const d = me.data;
  if (me.action || me.restUntil > s.w.time) return false;
  const at = d.comboAt ?? 0;
  if (!s.ai.attack(me, ids[at % ids.length])) return false;
  d.comboAt = (at + 1) % ids.length;
  d.link = ids.length - 1 - at;
  return true;
}

/** Держится в near метрах от цели: издалека идёт к ней, вплотную пятится вокруг. Столбом не стоит, и своим его тело не загораживает дорогу. */
export function prowl(s: Sim, me: Actor, t: Vec, near: number, speed: number, slow = speed): void {
  if (hypot(t.x - me.x, t.z - me.z) >= near) { Object.assign(me.move, { mode: 'to', x: t.x, z: t.z, stop: near - 0.5, speed }); return; }
  const from = atan2(me.z - t.z, me.x - t.x), spot = (side: number): Vec => ({ x: t.x + cos(from + side * 0.5) * near, z: t.z + sin(from + side * 0.5) * near });
  const side = me.data.aside || 1;
  let at = spot(side);
  // Там вода или стена: пятится в другую сторону, а из угла выходит к середине.
  if (!s.nav.free(at.x, at.z, me.r)) {
    at = spot(-side);
    if (s.nav.free(at.x, at.z, me.r)) me.data.aside = -side; else at = { x: me.ai.homeX, z: me.ai.homeZ };
  }
  Object.assign(me.move, { mode: 'to', x: at.x, z: at.z, stop: 0.3, speed: slow });
}

/** Предметы боя снова целы и на своих местах карты: метка tag у мест prop на арене. Нет таких мест (проба): кольцом в count штук. */
export function restock(s: Sim, me: Actor, def: string, o: { tag: string; arena: number; count: number; at: number; prop: Partial<Prop> }): void {
  const spots = s.map.spots.filter((p) => p.kind === 'prop' && p.tags.includes(o.tag) && hypot(p.x - me.ai.homeX, p.z - me.ai.homeZ) < o.arena / 2 + 1), whole = things(s, def);
  for (const p of spots) if (!whole.some((it) => hypot(it.x - p.x, it.z - p.z) < 1)) s.level.prop(def, p.x, p.z, { face: p.face, ...o.prop });
  if (spots.length) return;
  for (const p of whole) p.dead = true;
  ring(s, me, def, o.count, o.at, o.prop);
}

/** Начало боя: виду нужно знать, долгое вступление или короткое. Добрый сон прошлого раза убран. */
export function wake(s: Sim, me: Actor, again: boolean): void {
  me.data.wakeAt = s.w.time;
  me.data.wake = again ? TIME.again : TIME.boss;
  for (const p of things(s, `${me.def}.asleep`)) p.dead = true;
  s.emit('cue', { id: `${me.def}.wake`, actor: me.id, x: me.x, z: me.z, value: me.data.wake });
}
/** Смена вида длиннее обычных 1,5 с: всё это время босс неуязвим и занят собой. */
export function change(s: Sim, me: Actor, time: number): void {
  me.data.changeAt = s.w.time;
  me.wardUntil = me.restUntil = s.w.time + time;
}
/** Злость ушла: на том же месте остаётся добрый зверь. Зовут из died. */
export const settle = (s: Sim, me: Actor, r: number): Prop => s.level.prop(`${me.def}.asleep`, me.x, me.z, { face: me.face, solid: true, r });

/**
 * Рывок телом, каждый шаг хвоста: бьёт по своей нарисованной полосе.
 * Один раз за рывок отвечает, что остановило: 'wall' упёрся, 'pinned' зажал героя между собой и предметом (стоит, хотя стены не коснулся).
 */
export function ram(s: Sim, me: Actor, act: Action, blow: Blow): 'wall' | 'pinned' | null {
  if (!me.drive) return null;
  sweep(s, me, act, blow);
  const pinned = act.data.ran === 1 && hypot(me.x - act.data.fromX, me.z - act.data.fromZ) < 0.02;
  Object.assign(act.data, { ran: 1, fromX: me.x, fromZ: me.z });
  if (!(me.drive.hitWall || pinned) || act.data.stopped) return null;
  act.data.stopped = 1;
  return pinned ? 'pinned' : 'wall';
}
/** Предмет def, в который упёрся рывок. */
export const rammed = (s: Sim, me: Actor, def: string, how: 'wall' | 'pinned'): Prop | undefined => things(s, def).find((it) => hypot(it.x - me.x, it.z - me.z) < it.r + me.r + (how === 'pinned' ? 1.3 : 0.3));
