import type { HitFrom, Sim } from '../../core/api.ts';
import { clamp } from '../../core/math.ts';
import type { Actor, Blow, Hit, Mods, Shot } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { charmFactor, foeDamage, growth, RARITY } from '../../data/formulas.ts';
import { AMMO, COMBAT } from '../../data/rules.ts';
import { isBig } from './state.ts';

const CAP = COMBAT.caps, { area, percentCaps } = COMBAT;
/** How many recent shots to remember: enough for 5 s of the fastest shooting. */
const SHOTS = 32;

/** Stat caps used by other modules. Damage and crit are limited in the hit itself: hooks raise them too. */
export function capMods(m: Mods, potion: number): void {
  if (m.attackSpeed > CAP.attackSpeed) m.attackSpeed = CAP.attackSpeed;
  if (m.shotSpeed > CAP.attackSpeed) m.shotSpeed = CAP.attackSpeed;
  if (m.move > CAP.move) m.move = CAP.move;
  if (m.taken > CAP.taken) m.taken = CAP.taken;
  if (m.artifactRate > CAP.cooldown) m.artifactRate = CAP.cooldown;
  // "Faster by x" divides time: 1 / (1 + x), at least 0.6.
  if (m.dodgeRate > CAP.cooldown / (1 - CAP.cooldown)) m.dodgeRate = CAP.cooldown / (1 - CAP.cooldown);
  if (m.potionFlat > CAP.cooldown * potion) m.potionFlat = CAP.cooldown * potion;
}

/** Growth per BALANCE. own: the hero hit themselves: scales like foe damage. */
export function scaleOf(s: Sim, blow: Blow, source: Actor | null, own: boolean): number {
  if (blow.scale === 'raw' || blow.scale === 'percent') return 1;
  if (own) return foeDamage(s.w.run.power);
  if (blow.scale === 'foe') return foeDamage(source?.team === 'foe' ? source.power : s.w.run.power);
  if (blow.scale === 'hero') { const p = s.hero.power(); return growth(p) * charmFactor(p); }
  const item = s.hero.weapon(blow.scale);
  return item ? growth(item.power) * RARITY[item.rarity] : 1;
}

/** Sum of "damage" bonuses for this kind of hit. */
export function addOf(m: Mods, blow: Blow): number {
  const { kind } = blow;
  const own = kind === 'melee' ? m.meleeDamage : kind === 'ranged' ? m.rangedDamage : kind === 'flash' ? m.flashDamage : kind === 'artifact' ? m.artifactDamage : 0;
  return m.damage + own + (blow.area ? m.areaDamage : 0);
}
export function addCrit(h: Hit, m: Mods, hero: boolean): void {
  h.critChance = (hero ? COMBAT.critChance : 0) + m.critChance + h.blow.critBonus;
  h.critMul = COMBAT.critMul + m.critMul;
}

const spread = (index: number): number =>
  index < area.full ? 1 : Math.max(area.min, 1 - area.falloff * (index - area.full + 1));

function shotOf(s: Sim, id: number): Shot | null {
  if (id) for (const shot of s.w.shots) if (shot.id === id) return shot;
  return null;
}

/**
 * Share of a hit still allowed by the rule "one target takes at most 120% of a shot".
 * A full shot is base at mul = 1, or more if mul itself was higher. A shard passes the full base and its share in mul.
 * A projectile states another full damage (disc out and back: 2) itself in data.full.
 */
function shotShare(s: Sim, h: Hit, from: HitFrom, unit: number): number {
  if (!h.swing || from.team !== 'hero' || unit <= 0) return 1;
  const st = s.w.mod.combat, ranged = h.blow.kind === 'ranged';
  let rec = null;
  for (const it of st.shots) if (it.swing === h.swing) { rec = it; break; }
  if (!rec) {
    if (!ranged) return 1;
    rec = st.shots[st.shotNext] ??= { swing: 0, full: 0, ids: [], sums: [] };
    st.shotNext = (st.shotNext + 1) % SHOTS;
    rec.swing = h.swing;
    rec.full = rec.ids.length = rec.sums.length = 0;
  }
  const mul = from.mul ?? 1;
  if (ranged) rec.full = Math.max(rec.full, unit * Math.max(mul, shotOf(s, h.via)?.data.full ?? 1));
  let i = rec.ids.indexOf(h.target);
  if (i < 0) { i = rec.ids.length; rec.ids.push(h.target); rec.sums.push(0); }
  const want = unit * mul;
  if (want <= 0) return 1;
  const give = clamp(AMMO.maxShare * rec.full - rec.sums[i], 0, want);
  rec.sums[i] += give;
  return give / want;
}

/** Damage before shield. status: what fire and poison are computed from: without the target's Light and armor, those apply on every tick. */
export const out = { amount: 0, status: 0 };
export function measure(s: Sim, h: Hit, from: HitFrom, source: Actor | null, target: Actor, body: Actor, own: boolean, mulBefore: number): void {
  const blow = h.blow, hero = target.id === s.w.hero.id;
  const armor = 1 - clamp(target.mods.taken, -1, CAP.taken);
  let cut = armor;
  // Reduction from traits (multiplier in taking) and armor together is at most 60%. Not for foes: the Shieldbearer's shield blocks 80%.
  if (hero && mulBefore > 0) {
    const hook = h.mul / mulBefore;
    if (hook > 0 && hook * armor < 1 - CAP.taken) cut = (1 - CAP.taken) / hook;
  }
  if (blow.scale === 'percent') {
    const cap = percentCaps[isBig(body) ? 'big' : target.rank === 'elite' ? 'elite' : 'plain'], share = Math.max(0, blow.base * h.mul);
    out.status = body.maxHp * Math.min(cap, share);
    out.amount = body.maxHp * Math.min(cap, share * cut);
    return;
  }
  const unit = blow.base * (own ? scaleOf(s, blow, source, true) : from.grown || scaleOf(s, blow, source, false));
  h.cond = Math.min(CAP.cond, h.cond);
  let amount = unit * h.mul * (1 + h.cond) * shotShare(s, h, from, unit);
  if (blow.scale !== 'raw') {
    amount *= 1 + clamp(h.add, -0.9, CAP.damage);
    h.crit = h.critChance > 0 && s.rnd('combat') < Math.min(CAP.critChance, h.critChance);
    if (h.crit) amount *= Math.min(CAP.critMul, h.critMul);
  }
  if (blow.area) amount *= spread(h.index);
  out.status = Math.max(0, amount);
  out.amount = out.status * cut * (s.combat.has(target, 'light') ? 1 + data.statuses.light.power : 1);
}
