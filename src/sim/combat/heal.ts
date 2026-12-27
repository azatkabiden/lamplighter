import type { Sim } from '../../core/api.ts';
import type { HealCtx } from '../../core/hooks.ts';
import type { Actor } from '../../core/types.ts';
import { COMBAT } from '../../data/rules.ts';

const CAP = COMBAT.caps;
const FREE = { potion: true, rest: true, hit: false, spark: false, zone: false, regen: false, other: false };

const sum = (list: number[]): number => { let n = 0; for (const v of list) n += v; return n; };

/** How much more can be healed this second, as health fraction. The window slides by ticks: the cap is never exceeded in any second. */
function room(s: Sim, hit: boolean): number {
  const st = s.w.mod.combat, now = s.w.tick;
  if (now - st.healTick > 60) st.healTick = now - 60;
  while (st.healTick < now) { st.healTick++; st.healHit[st.healTick % 60] = st.healAll[st.healTick % 60] = 0; }
  const all = CAP.heal - sum(st.healAll);
  return Math.max(0, hit ? Math.min(all, CAP.hitHeal - sum(st.healHit)) : all);
}

function give(s: Sim, a: Actor, amount: number, why: HealCtx['why']): number {
  if (amount <= 0) return 0;
  const before = a.hp;
  // Exactly to the cap: rounding in addition would leave 99.999…
  const top = Math.min(a.maxHp, a.hpCap);
  a.hp = before + amount >= top ? Math.max(before, top) : before + amount;
  const got = a.hp - before;
  if (got > 0) s.emit('heal', { target: a.id, amount: got, why });
  return got;
}

/** Caps apply to the hero: foes heal by their own rules. */
export function healActor(s: Sim, a: Actor, want: number, why: HealCtx['why']): number {
  if (a.hp <= 0 || a.dead || want <= 0) return 0;
  const missing = Math.min(a.maxHp, a.hpCap) - a.hp;
  if (missing <= 0) return 0;
  if (a.id !== s.w.hero.id || FREE[why]) return give(s, a, want, why);
  const st = s.w.mod.combat, allowed = room(s, why === 'hit') * a.maxHp;
  const got = give(s, a, Math.min(want, allowed), why), share = got / a.maxHp;
  st.healAll[s.w.tick % 60] += share;
  if (why === 'hit') st.healHit[s.w.tick % 60] += share;
  // The spark heals 6% and the cap is 5% per second: the rest arrives a bit later, the find isn't lost.
  if (why === 'spark') st.healLater += (Math.min(want, missing) - got) / a.maxHp;
  return got;
}

export function stepHeal(s: Sim): void {
  const st = s.w.mod.combat;
  if (st.healLater <= 0) return;
  const a = s.hero.actor(), top = Math.min(a.maxHp, a.hpCap);
  const share = st.healLater;
  st.healLater = 0;
  if (a.hp <= 0 || a.hp >= top || share < 1e-9) return;
  healActor(s, a, share * a.maxHp, 'spark');
}
