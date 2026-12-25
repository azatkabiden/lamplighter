import type { Sim } from '../../../core/api.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { short } from '../mind.ts';
import type { Kit, Mind } from '../mind.ts';

/**
 * Каким ударом бить. Числа удара в data.attacks[id].numbers: from и to — с какой до какой дистанции до центра цели он хорош,
 * rest — сколько секунд после своего начала отдыхает. Первый удар вида основной: он остаётся, когда остальные не подошли.
 * Из подошедших берётся тот, которым дольше не бил; дальше всех окон боец берёт самый дальний, к нему ближе идти. Третий раз подряд одним и тем же не бьёт, пока есть другой.
 * Запретить удар на время может сам вид: mobs[def].can.
 */
export function choose(s: Sim, me: Actor, m: Mind, kit: Kit, d: number): number {
  const list = kit.attacks, now = s.w.time, can = s.reg.mobs[me.def]?.can;
  if (list.length < 2) return 0;
  let best = 0, near = false, score = -Infinity;
  for (const [i, a] of list.entries()) {
    // Срок первого раза у соседей разный: стая не бьёт особым ударом хором.
    const at = (m.used[i] ??= short(now - a.rest * ((me.id * 0.618 + i * 0.37) % 1)));
    if (d < a.from || now - at < a.rest || (m.last === i && m.row > 1) || (can && !can(s, me, a.id))) continue;
    const inside = d <= a.reach, v = inside ? -at : a.reach;
    // Стрелок сам вплотную не подходит: удар не по дистанции ему ни к чему.
    if (!inside && (near || kit.far)) continue;
    if (inside === near && v <= score) continue;
    best = i; near = inside; score = v;
  }
  return best;
}

/** Удар начат: запомнить для выбора следующего. */
export function used(s: Sim, m: Mind, kit: Kit, id: string): void {
  const i = kit.attacks.findIndex((a) => a.id === id);
  if (i < 0 || kit.attacks.length < 2) return;
  m.row = m.last === i ? m.row + 1 : 1;
  m.last = i;
  m.used[i] = short(s.w.time);
}
