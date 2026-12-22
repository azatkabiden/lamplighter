import type { Sim } from '../../../core/api.ts';
import { status } from '../../../core/make.ts';
import { cos, hypot, sin, TAU } from '../../../core/math.ts';
import type { Actor, Prop } from '../../../core/types.ts';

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
