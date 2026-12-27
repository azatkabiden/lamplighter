import type { Sim } from '../../../core/api.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { short } from '../mind.ts';
import type { Kit, Mind } from '../mind.ts';

/**
 * Which strike to use. Strike numbers in data.attacks[id].numbers: from and to — distance range to target center where it is good,
 * rest — seconds it rests after its start. The kind's first strike is the main one: it stays when others do not fit.
 * Of those that fit, the one unused longest is taken; beyond all windows a fighter takes the longest reaching one, less to walk. Does not use the same one a third time while there is another.
 * The kind itself may forbid a strike for a time: mobs[def].can.
 */
export function choose(s: Sim, me: Actor, m: Mind, kit: Kit, d: number): number {
  const list = kit.attacks, now = s.w.time, can = s.reg.mobs[me.def]?.can;
  if (list.length < 2) return 0;
  let best = 0, near = false, score = -Infinity;
  for (const [i, a] of list.entries()) {
    // Neighbors have different first-time delays: a pack does not use the special strike in chorus.
    const at = (m.used[i] ??= short(now - a.rest * ((me.id * 0.618 + i * 0.37) % 1)));
    if (d < a.from || now - at < a.rest || (m.last === i && m.row > 1) || (can && !can(s, me, a.id))) continue;
    const inside = d <= a.reach, v = inside ? -at : a.reach;
    // A shooter does not come close itself: a strike out of its distance is useless to it.
    if (!inside && (near || kit.far)) continue;
    if (inside === near && v <= score) continue;
    best = i; near = inside; score = v;
  }
  return best;
}

/** Strike started: remember it for choosing the next. */
export function used(s: Sim, m: Mind, kit: Kit, id: string): void {
  const i = kit.attacks.findIndex((a) => a.id === id);
  if (i < 0 || kit.attacks.length < 2) return;
  m.row = m.last === i ? m.row + 1 : 1;
  m.last = i;
  m.used[i] = short(s.w.time);
}
