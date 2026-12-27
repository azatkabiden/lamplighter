import type { Sim } from '../../src/core/api.ts';
import type { EventMap, GameEvent } from '../../src/core/events.ts';
import type { PerkBehaviour } from '../../src/core/hooks.ts';
import { hypot } from '../../src/core/math.ts';
import type { Actor, Id } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { charmFactor, foeDamage, growth, RARITY } from '../../src/data/formulas.ts';
import { guardDamage } from '../../src/data/foes.ts';
import { COMBAT, FLASH, HERO } from '../../src/data/rules.ts';
import { statusRules } from './states.ts';

/**
 * How much each hit does, both ways and for all: from data and formulas, not sim. A hit has a ceiling and floor:
 * never more than all bonuses at once or less than all falloffs at once. Between them a hit must at least sometimes match exactly.
 */
const CAP = COMBAT.caps, ART = data.artifacts, EPS = 1e-6;
/** Hits of one kind in a row, none matching the formula exactly. */
const WRONG = 25;
/** Seconds to remember the previous weapon: a projectile and puddle hit with what launched them. */
const KEEP = 12;
/** Crit share of this many last hero hits: chance cap 40%, margin for luck. */
const CRITS = { of: 200, most: 0.62 };
/** Ticks of one tag on one target per second: four fireflies burn twice, plus margin. */
const TICKS = 13;
const FALL = [1, 2, 3, 4, 5, 6].map((n) => Math.max(COMBAT.area.min, 1 - COMBAT.area.falloff * (n - 1)));
/** What's not in data.attacks: the Snuffer's shadow in Darkness, hero shadow in the city, Toad's wave, puddle and gas. Damage of one hit or tick. */
const DRAFTS: Record<string, number> = { 'snuffer.echo': 8.4, 'city.echo': data.worlds.city.numbers.shadowDamage, 'toad.wave': 14, 'toad.puddle': 2, 'toad.gas': 14, gas: 14 };
const EVERY = 0.5;
/** The Snuffer: second and third swings of a combo are weaker than the first, shot weaker than swing, and the hero hits a spent and lit one harder. */
const SHARES: Record<string, number[]> = { 'snuffer.combo': [1, 0.5], 'snuffer.bolt': [0.7] }, OPEN: Record<string, number> = { snuffer: 1.7 };
/** Legendaries changing the hit itself: damage bonuses (any may have triggered) and how many times stronger or weaker. */
const L = data.legends, SHOT: Record<string, { add?: number[]; share?: number }> = {
  'wolf-shadow': { add: [L['wolf-shadow'].numbers.damage] }, fan: { add: [L.fan.numbers.damage], share: L.fan.numbers.share }, pumpkin: { share: L.pumpkin.numbers.share },
  debt: { share: L.debt.numbers.mul }, 'deep-breath': { share: 1 + L['deep-breath'].numbers.damage },
  'galka-boomerang': { add: [1, 2, 3].map((n) => n * L['galka-boomerang'].numbers.damage) },
};
/** Hit share on target number i (from zero): an area hit weakens from the sixth. */
const spread = (i: number): number => (i < COMBAT.area.full ? 1 : Math.max(COMBAT.area.min, 1 - COMBAT.area.falloff * (i - COMBAT.area.full + 1)));

type Hit = EventMap['hit'];
/** boosts — all damage bonuses the foe was seen with: leader and rage come and go. */
interface Body { def: string; rank: Actor['rank']; team: Actor['team']; power: number; boosts: Set<number>; hp: number; maxHp: number; floor: number; lit: boolean; taken: number; layer: Actor['layer']; ward: number; perks: string[] }
interface Bends { adds: number[]; shares: number[] }
/** What the hero hit with in these seconds. */
interface Gear { key: string; until: number; melee: { family: string; k: number } | null; ranged: { family: string; k: number } | null; k: number; mods: { damage: number; melee: number; ranged: number; area: number; flash: number; artifact: number }; conds: { melee: number[]; ranged: number[] }; bends: Record<'melee' | 'ranged', Bends> }
/** Hit before Light and armor share: allowed exact numbers and the weakest case. */
interface Want { list: number[]; low: number }

/** Foe hit damage by data, without growth. guard: guardian heavy and own hit 22, others 12. null: watchdog doesn't know it. */
function baseOf(tag: string, from: Body): number | null {
  const row = data.attacks[tag];
  if (row) return data.guards[from.def] ? guardDamage(row, from.def) : row.damage;
  if (tag === 'elite.throw') return data.elites.thrower.numbers.damage;
  if (tag === 'elite.fire-trail') return data.elites['fire-trail'].numbers.damage * EVERY;
  if (tag === 'elite.icy') return 0;
  // The lump only flies; the hit is a circular strike and a puddle: poison and fire split equally, per-second number from attack data.
  if (tag === 'rotling.glob') return 0;
  if (tag === 'rotling.pool' || tag === 'rotling.fire') return data.attacks['rotling.puddle'].numbers.puddle * EVERY;
  return DRAFTS[tag] ?? null;
}
/** Hero flash and artifact damage, without growth. Lightning jumps weaken one after another. */
function magicOf(tag: string): number[] | null {
  if (tag === 'flash') return [data.lenses.plain.damage];
  if (tag === 'lens.glare' || tag === 'artifact.bell' || tag === 'artifact.hook' || tag === 'kit.chain') return [0];
  if (tag.startsWith('lens.')) return [data.lenses[tag.slice(5)]?.damage ?? 0];
  if (tag === 'artifact.thunder-jar') { const n = ART['thunder-jar'].numbers; return Array.from({ length: n.targets }, (_, i) => n.damage * (1 - n.falloff) ** i); }
  if (tag === 'artifact.fireflies' || tag === 'artifact.tar') return [ART[tag.slice(9)].numbers.damage * EVERY];
  return null;
}

const ROLL = 'mid-roll';
export function makeBlows() {
  const bodies = new Map<Id, Body>(), wrong = new Map<string, number>(), ticks = new Map<string, number[]>(), crits: boolean[] = [], states = statusRules();
  /** When the source reached with this hit: how many targets it passed in the last seconds. */
  const struck = new Map<string, number[]>();
  let gear: Gear[] = [], safe = { until: 0, why: '', x: 0, z: 0 };
  /** Invulnerable until this time: phase change. */
  const phase = new Map<Id, number>();

  /** "Conditional" bonuses: family and charms. Any part may have triggered, so all sums are here. */
  function conds(me: Actor, kind: 'melee' | 'ranged'): number[] {
    let sums = [0];
    for (const p of me.perks) {
      const [group, id] = p.id.split('.'), charm = group === 'charm' ? data.charms[id] : null;
      const plus = charm ? (charm.slot === kind ? charm.levels.damage?.[p.level - 1] : 0) : group === 'family' && kind === 'melee' ? data.melee[id]?.numbers.bonus : 0;
      // Woodcutter remembers the target: any number of notches up to the limit.
      if (p.id === 'legend.woodcutter' && kind === 'melee') { const { damage, max } = L.woodcutter.numbers; sums = sums.flatMap((v) => Array.from({ length: Math.round(max / damage) + 1 }, (_, n) => v + n * damage)); }
      if (plus) sums = [...new Set([...sums, ...sums.map((v) => v + plus)])];
    }
    return [...new Set(sums.map((v) => Math.min(CAP.cond, v)))];
  }
  /** How many times legendaries could change a hit: bonus sums and shares. */
  function bends(me: Actor, kind: 'melee' | 'ranged'): Bends {
    let adds = [0];
    const shares = [1];
    for (const p of me.perks) {
      const id = p.id.slice(7), it = p.id.startsWith('legend.') ? SHOT[id] : undefined;
      if (!it || (data.melee[L[id].family] ? kind !== 'melee' : kind !== 'ranged')) continue;
      if (it.add) adds = adds.flatMap((v) => [v, ...it.add!.map((x) => v + x)]);
      if (it.share) shares.push(it.share);
    }
    return { adds, shares };
  }
  function wield(s: Sim): void {
    const me = s.hero.actor(), m = me.mods, now = s.w.time, melee = s.hero.weapon('melee'), ranged = s.hero.weapon('ranged'), p = s.hero.power();
    const mods = { damage: m.damage, melee: m.meleeDamage, ranged: m.rangedDamage, area: m.areaDamage, flash: m.flashDamage, artifact: m.artifactDamage };
    const key = `${melee?.uid} ${melee?.power} ${ranged?.uid} ${ranged?.power} ${p} ${Object.values(mods).join()} ${me.perks.filter((it) => it.from).map((it) => it.id + it.level).join()}`;
    if (gear[0]?.key !== key) gear.unshift({
      key, until: 0, k: growth(p) * charmFactor(p), mods, conds: { melee: conds(me, 'melee'), ranged: conds(me, 'ranged') }, bends: { melee: bends(me, 'melee'), ranged: bends(me, 'ranged') },
      melee: melee && { family: melee.family, k: growth(melee.power) * RARITY[melee.rarity] }, ranged: ranged && { family: ranged.family, k: growth(ranged.power) * RARITY[ranged.rarity] },
    });
    gear[0].until = now + KEEP;
    gear = gear.filter((g) => g.until > now);
  }

  const plus = (v: number): number => 1 + Math.max(-0.9, Math.min(CAP.damage, v));
  /** Hero hit: with anything held in the last seconds. */
  function mine(s: Sim, e: Hit, run: number): Want | null {
    const list: number[] = [];
    let low = Infinity;
    const add = (base: number, k: number, more: number, sums: number[], least: number): void => { for (const c of sums) list.push(base * k * plus(more) * (1 + c)); low = Math.min(low, base * k * plus(more) * least); };
    // "Conditional" charms look at what is held at the moment of hit: swap the bow and a flying disc hits with the new one's charms.
    const extra = { melee: [...new Set(gear.flatMap((g) => g.conds.melee))], ranged: [...new Set(gear.flatMap((g) => g.conds.ranged))] };
    for (const g of gear) {
      const { mods: m } = g, magic = magicOf(e.tag);
      if (magic) {
        const zone = e.kind === 'zone', wide = e.kind === 'flash' || e.tag === 'artifact.tar', boost = zone ? 1 + m.artifact : 1;
        for (const base of magic) add(base * boost, g.k, m.damage + (wide ? m.area : 0) + (e.kind === 'flash' ? m.flash : e.kind === 'artifact' ? m.artifact : 0), [0], wide ? COMBAT.area.min : 1);
      } else if (e.kind === 'melee' && g.melee?.family === e.tag) {
        const { hits, numbers } = data.melee[e.tag];
        for (const [i, h] of hits.entries()) if ((i === hits.length - 1) === e.last) for (const share of g.bends.melee.shares) add(h.damage * (numbers.now ?? 1) * share, g.melee.k, m.damage + m.melee + m.area, extra.melee, COMBAT.area.min);
      } else if (e.kind === 'ranged' && g.ranged && (g.ranged.family === e.tag || (e.tag === 'bomb' && data.ranged[g.ranged.family].mode === 'lob'))) {
        // Pierce, ricochet and beam neighbors get a share, and past 120% of a shot one target gets nothing.
        const f = data.ranged[g.ranged.family];
        for (const base of [f.damage, f.drawnDamage]) if (base) for (const share of f.mode === 'lob' ? g.bends.ranged.shares.flatMap((v) => [v, v * f.numbers.edge]) : g.bends.ranged.shares) for (const more of g.bends.ranged.adds) add(base * share, g.ranged.k, m.damage + m.ranged + (f.mode === 'lob' ? m.area : 0) + more, extra.ranged, 0);
      } else if (data.attacks[e.tag] || DRAFTS[e.tag] || e.tag.startsWith('elite.')) {
        // Reflected foe projectile: foe growth, hero bonuses.
        const base = baseOf(e.tag, { def: '' } as Body);
        if (base) add(base, foeDamage(run), m.damage + m.ranged + m.area, extra.ranged, 0);
      }
    }
    return list.length ? { list, low } : null;
  }
  /** Foe hit. A leader bonus comes and goes, and a projectile remembers the one it left with. */
  function theirs(e: Hit, from: Body, run: number, before: number, dead: boolean): Want | null {
    // Mirror returned the hero's shot, but no harder than its limit.
    const back = data.ranged[e.tag] || e.tag === 'bomb';
    const dark = from.perks?.includes('lampthief.gloom') ? 1 + data.foes.lampthief.numbers.damage : 1;
    // Grows with its weapon's growth and hits with the returner's bonuses.
    if (back) return { list: [foeDamage(from.power), foeDamage(run), ...gear.flatMap((g) => [g.ranged?.k ?? 1, (g.ranged?.k ?? 1) * plus(g.mods.damage + g.mods.ranged)])].flatMap((k) => [...from.boosts].map((v) => dark * data.elites.mirror.numbers.damage * (1 + v) * k)), low: 0 };
    const base = baseOf(e.tag, from);
    if (base === null) return null;
    // Lampthief darkness boosts hits of those who've been in it: the bonus multiplies separately.
    const gloom = from.perks?.includes('lampthief.gloom') ? [1, 1 + data.foes.lampthief.numbers.damage] : [1];
    // Died the same tick a Leader stepped near: the cloud already has its bonus, which wasn't seen on the living.
    const lead = dead && [...bodies.values()].some((b) => b.perks.includes('elite.leader')) ? data.elites.leader.numbers.damage : 0, sums = [...new Set([...from.boosts].flatMap((v) => [v, v + lead]))];
    const full = gloom.flatMap((g) => (SHARES[e.tag] ?? [1]).flatMap((n) => sums.map((v) => base * n * foeDamage(from.power) * (1 + v) * g))), k = spread(before);
    const list = k < 1 ? [...full, ...full.map((v) => v * k)] : full;
    return { list, low: Math.min(...list) };
  }

  /** Worn armor with power and charms: health depends on them. */
  const wearing = ({ w: { profile: p } }: Sim): string => { const it = p.bag.find((x) => x.uid === p.worn.armor); return `${p.worn.armor} ${it?.power} ${it?.charms.map((c) => `${c.pick}:${c.level}`).join()}`; };
  /** Same as of the end of the previous tick. */
  let armor: string | undefined;

  /** Ready numbers: share of damage just dealt by foes, and health share. */
  function ready(s: Sim, e: Hit, to: Body, events: readonly GameEvent[]): number | null {
    // Armor or its charm was changed by a command between ticks, tick events are silent: the share is already of new health.
    const dressed = e.target === s.w.hero.id && wearing(s) !== armor, whole = dressed ? Math.max(to.maxHp, s.hero.actor().maxHp) : to.maxHp;
    if (e.tag === 'fall') return (e.target === s.w.hero.id ? HERO.fallDamage : to.rank === 'plain' ? COMBAT.fall.normal : COMBAT.fall.elite) * whole;
    if (e.tag === 'toad.mouth') return 0.06 * whole;
    if (e.tag === 'cart') {
      const n = data.worlds.mines.numbers;
      return (e.target === s.w.hero.id ? n.cartHero : to.rank === 'guard' || to.rank === 'boss' ? n.cartBig : to.rank === 'elite' ? n.cartElite : n.cartFoe) * whole;
    }
    const share = e.tag === 'charm.thorns' ? Math.max(...data.charms.thorns.levels.share) : e.tag === 'artifact.mirror' ? ART.mirror.numbers.melee / (1 - ART.mirror.numbers.melee) : 0;
    return share ? share * events.reduce((v, h) => v + (h.type === 'hit' && h.target === s.w.hero.id && h.kind === 'melee' ? h.amount + h.absorbed : 0), 0) : null;
  }

  /** Close hit with all bonuses known: it must match the formula at once. */
  function simple(s: Sim, e: Hit, target: Actor): boolean {
    const from = s.actor(e.source), bends = (a: Actor, hooks: readonly (keyof PerkBehaviour)[]): boolean => a.perks.some((p) => !/^(charm|family)\.|^boss\.guard$/.test(p.id) && hooks.some((h) => s.reg.perks[p.id]?.[h]));
    return !!from && e.kind === 'melee' && !e.secondary && !bends(from, ['dealing', 'swingStart', 'swingHold', 'swingTouch']) && !bends(target, ['taking']);
  }

  function one(s: Sim, e: Hit, to: Body, events: readonly GameEvent[], before: number): string {
    const hero = e.target === s.w.hero.id, target = s.actor(e.target), got = e.amount + e.absorbed, run = s.w.run.power;
    // Armor: the target's status could change, but not charms. Shared cap with traits.
    const taken = target?.mods.taken ?? to.taken, armor = 1 - Math.max(-1, Math.min(CAP.taken, taken)), wears = (id: string): boolean => to.perks.includes(id) || !!target?.perks.some((p) => p.id === id);
    const lit = to.lit || !!target?.statuses.some((st) => st.id === 'light') || events.some((x) => x.type === 'status' && x.target === e.target && x.status === 'light') ? 1 + data.statuses.light.power : 1;
    // Phase threshold, death and another's hit in the same tick cut the number from below.
    const cut = !target || target.dead || target.hp <= Math.max(0, target.hpFloor) + EPS || to.hp - events.reduce((v, x) => v + (x.type === 'hit' && x.target === e.target ? x.amount : 0), 0) <= Math.max(0, to.floor) + to.maxHp * 1e-6, bent = !hero && !!target?.perks.some((p) => s.reg.perks[p.id]?.taking), say = `${e.tag} on ${to.def}`;
    if (e.kind === 'status') return states.tick(s, e, got / armor, lit * (hero ? 1 : (OPEN[to.def] ?? 1)), armor, events);
    // A fire trail outlived its elite: its health and power can't be asked anymore.
    if (e.tag === 'elite.fire-trail' && !s.actor(e.source)) return '';

    const fixed = ready(s, e, to, events);
    if (fixed !== null) { const most = fixed * lit * (hero ? 1 : (OPEN[to.def] ?? 1)); return got > most * 1.01 + EPS ? `${say} ${got.toFixed(2)}, by the rules no more than ${most.toFixed(2)}` : ''; }
    const from = bodies.get(e.source), own = hero && e.source === e.target;
    const want = e.source === s.w.hero.id && !own ? mine(s, e, run) : theirs(e, from && !own ? from : { def: '', power: run, boosts: new Set([0]) } as Body, run, before, !s.actor(e.source));
    if (!want) return '';
    const crit = e.crit ? Math.min(CAP.critMul, COMBAT.critMul + (e.source === s.w.hero.id ? s.hero.actor().mods.critMul : 0)) : 1, clean = got / crit / armor, top = Math.max(...want.list) * (hero ? 1 : (OPEN[to.def] ?? 1));
    // Target traits cut the hit: Shieldbearer shield, Snuffer darkness, miner's robe, mirror.
    const cuts: number[] = [];
    if (hero) {
      if (gear.some((g) => g.melee?.family === 'axe')) cuts.push(1 - data.melee.axe.numbers.steady);
      if (wears('kit.miner')) cuts.push(1 - data.armor.miner.numbers.areaTaken);
      if (wears('artifact.mirror')) cuts.push(1 - ART.mirror.numbers.melee);
      // City window light and two legendaries weaken foe hits.
      if (wears('city.shadow')) cuts.push(1 - data.worlds.city.numbers.windowWeaken);
      for (const id of ['easter-smoke', 'last-lamp']) if (target?.perks.some((p) => p.id.endsWith(id))) cuts.push(1 - data.legends[id].numbers.weaken);
    }
    else if (bent) cuts.push(0.2);
    // Any part may have triggered: "Last Lamp" is silent, and the robe cuts.
    const some = cuts.reduce((list, k) => [...list, ...list.map((v) => v * k)], [1]), least = Math.min(...some);
    const mean = `${got.toFixed(2)}, by the formula ${want.list.slice(0, 4).map((v) => (v * crit * armor).toFixed(2)).join(' or ')}`;
    if (clean > top * lit * 1.005 + EPS) return `${say} ${mean}`;
    // Hero and foe may differ in tick order: the floor is checked only for a whole hit.
    if (!cut && !e.secondary && clean < want.low * least * 0.995 - EPS) return `${say} weaker than possible: ${mean}`;
    if (cut || e.secondary || !top || events.some((b) => b.type === 'blocked' && b.target === e.target)) return '';

    const near = (v: number): boolean => Math.abs(clean / v - 1) < 0.005, exact = want.list.some((v) => near(v) || (lit > 1 && near(v * lit)) || (hero && some.some((k) => near(v * k))));
    const key = `${e.tag} ${e.source === s.w.hero.id ? `on ${to.rank}` : `from ${from?.def ?? '?'}`}`;
    if (exact) { wrong.set(key, 0); return ''; }
    if (simple(s, e, target!) && !want.list.some((v) => FALL.some((k) => near(v * k) || (lit > 1 && near(v * k * lit))))) return `${say} ${mean}`;
    if (bent) return '';
    const n = (wrong.get(key) ?? 0) + 1;
    wrong.set(key, n);
    return n > WRONG ? `${n} hits in a row don't add up: ${say} ${mean}` : '';
  }

  /** Hero's post-hit grace, roll and return hold off direct hits. */
  function shielded(s: Sim, events: readonly GameEvent[]): string {
    const me = s.w.hero.id, now = s.w.time, hero = s.actor(me);
    // Roll at a wall didn't happen: the hero got the charge back and gave up protection with it.
    const missed = (x: number, z: number): boolean => !!hero && !hero.data.roll && Math.hypot(hero.x - x, hero.z - z) < 0.3;
    if (safe.why === ROLL && missed(safe.x, safe.z)) safe = { until: 0, why: '', x: 0, z: 0 };
    for (const e of events) {
      if (e.type === 'revive') safe = { until: now + 1.9, why: 'after return', x: 0, z: 0 };
      if (e.type === 'dodge' && e.actor === me && hero && now + HERO.dodge.safe > safe.until && !missed(hero.px, hero.pz)) safe = { until: now + HERO.dodge.safe, why: ROLL, x: hero.px, z: hero.pz };
      if (e.type === 'phase') phase.set(e.actor, now + 1.5);
      if (e.type !== 'hit' || e.amount + e.absorbed <= 0 || e.tag === 'fall') continue;
      if ((phase.get(e.target) ?? 0) > now + 0.02) return `${e.tag} wounds ${e.targetDef} during phase-change invulnerability`;
      if (e.target !== me || (e.kind === 'status' || e.kind === 'zone')) continue;
      if (now < safe.until - 0.02) return `${e.tag} wounds the hero ${safe.why}, not allowed for another ${(safe.until - now).toFixed(2)} s`;
      if (now + HERO.safeAfterHit > safe.until) safe = { until: now + HERO.safeAfterHit, why: 'right after a hit', x: 0, z: 0 };
    }
    return '';
  }

  /** A flash must reach every foe in the circle: wound or hit invulnerability. */
  function flashed(s: Sim, events: readonly GameEvent[]): string {
    for (const e of events) {
      if (e.type !== 'flash') continue;
      const tag = e.lens === 'plain' ? 'flash' : `lens.${e.lens}`;
      for (const a of s.w.actors) {
        const was = bodies.get(a.id);
        if (!was || a.team !== 'foe' || was.layer === 'under' || a.layer === 'under' || was.hp <= 0 || a.bornAt >= s.w.time || hypot(a.x - e.x, a.z - e.z) > FLASH.radius - 1) continue;
        if (!events.some((h) => (h.type === 'hit' && h.target === a.id && (h.tag === tag || h.tag === 'lens.glare')) || (h.type === 'blocked' && h.target === a.id))) return `flash ${e.lens} did not reach ${a.def} at ${hypot(a.x - e.x, a.z - e.z).toFixed(1)} m`;
      }
    }
    return '';
  }

  /** fresh: only new faces, old ones are remembered as before the tick. */
  function look(s: Sim, fresh = false): void {
    const seen = new Set<Id>();
    if (!fresh) armor = wearing(s);
    for (const a of s.w.actors) {
      seen.add(a.id);
      if (fresh && bodies.has(a.id)) { bodies.get(a.id)!.boosts.add(a.mods.damage); continue; }
      const b = bodies.get(a.id);
      const now = { def: a.def, rank: a.rank, team: a.team, power: a.power, boosts: (b?.boosts ?? new Set<number>()).add(a.mods.damage), hp: a.hp, maxHp: a.maxHp, floor: a.hpFloor, lit: a.statuses.some((st) => st.id === 'light'), taken: a.mods.taken, layer: a.layer, ward: a.wardUntil, perks: a.perks.map((p) => p.id) };
      if (b) Object.assign(b, now); else bodies.set(a.id, now);
    }
    // The dead still hit with projectiles and puddles, so they're remembered; little room for the hundreds gathered in a run.
    if (bodies.size > 900) for (const id of bodies.keys()) if (!seen.has(id)) bodies.delete(id);
    if (!fresh) states.look(s);
  }

  return {
    /** same: the same world after exit and return. Flying projectiles remember the old weapon, so do we. */
    enter(s: Sim, same = false): void { bodies.clear(); wrong.clear(); ticks.clear(); phase.clear(); struck.clear(); if (!same) gear = []; safe = { until: 0, why: '', x: 0, z: 0 }; wield(s); look(s); },
    check(s: Sim, events: readonly GameEvent[]): string {
      wield(s);
      // Those born this tick could also have been hit.
      look(s, true);
      let bad = shielded(s, events) || flashed(s, events);
      for (const e of events) {
        if (bad) break;
        if (e.type !== 'hit') continue;
        const to = bodies.get(e.target);
        if (!to) continue;
        const blow = `${e.source} ${e.tag}`, seen = (struck.get(blow) ?? []).filter((t) => t > s.w.time - 2);
        bad = one(s, e, to, events, seen.length);
        seen.push(s.w.time);
        struck.set(blow, seen);
        if (e.kind === 'zone') {
          const key = `${e.tag} ${e.target}`, at = (ticks.get(key) ?? []).filter((t) => t > s.w.time - 1);
          at.push(s.w.time);
          ticks.set(key, at);
          if (at.length > TICKS) bad ||= `${e.tag} on ${to.def}: ${at.length} ticks per second`;
        }
        if (e.source === s.w.hero.id && !e.secondary && (e.kind === 'melee' || e.kind === 'ranged')) {
          crits.push(e.crit);
          if (crits.length > CRITS.of) crits.shift();
          const n = crits.filter(Boolean).length;
          if (crits.length === CRITS.of && n > CRITS.of * CRITS.most) bad ||= `${n} crits from ${CRITS.of} hits, chance cap ${CAP.critChance * 100}%`;
        }
      }
      bad ||= states.check(s, events);
      look(s);
      return bad;
    },
  };
}
/** Whether the watchdog knows how much such a hit does. What it doesn't, the summary names. */
export const knows = (tag: string): boolean => !!data.melee[tag] || !!data.ranged[tag] || tag === 'bomb' || !!data.attacks[tag] || tag in DRAFTS || !!magicOf(tag) || /^(status|elite)\./.test(tag) || ['fall', 'toad.mouth', 'charm.thorns', 'artifact.mirror', 'cart', 'rotling.glob', 'rotling.pool', 'rotling.fire'].includes(tag);
