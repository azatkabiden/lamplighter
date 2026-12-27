import type { Module, Sim } from '../../core/api.ts';
import { hashText } from '../../core/rng.ts';
import type { Prop, Run, World } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';
import { abyssPower, abyssStarts } from '../../data/formulas.ts';
import { data } from '../../data/index.ts';
import { ABYSS, STORAGE } from '../../data/rules.ts';
import { content, type Weather } from './conditions.ts';
import { bossAt, conditionsAt, floorSpec, lossOf, lostItems, restAfter, startsFor } from './rules.ts';

interface Sum { embers: number; items: number }
/** What the descent carries floor to floor: each floor is a new world. */
interface Next extends Pick<Run, 'kills' | 'secrets' | 'xp' | 'embers' | 'found'> {
  /** Descent seed and first floor, the floor this is written for. */
  seed: number; from: number; floor: number;
  bonus: number; risks: number;
  seconds: number; levelFrom: number; news: string[];
  /** Health and stock shares, flash charge, cooldowns from the start of the new floor. */
  hp: number; ammo: number; flash: number; cooldowns: World['cooldowns'];
}
interface State extends Weather {
  seed: number; from: number;
  /** Risks in a row. */
  risks: number;
  /** Hero at the campfire and has not chosen yet; this floor's campfire already happened. */
  rest: boolean; rested: boolean;
  /** Game reopened at a campfire: show its screen. */
  again: boolean;
  bonus: number; nextBonus: number;
  stake: Sum; lose: Sum;
  /** What stayed below when a descent failed. */
  lost?: Sum;
  ahead: { floor: number; power: number; conditions: string[]; boss: string }[];
}
interface Part {
  /** Depth record by melee family and floors you can start from. */
  records: Record<string, number>; starts: number[];
  next: Next | null;
}
declare module '../../core/types.ts' {
  interface ModuleState { abyss: State }
  interface ProfileParts { abyss?: Part }
}
declare module '../../core/api.ts' {
  interface AbyssApi {
    /** The Snuffer without the lantern scene: in the Abyss it is a memory at any depth. */
    memory(): boolean;
    /** This boss is now Ignat's Shadow: the floor 50 Snuffer, with own name and words. */
    shadow(def: string): boolean;
  }
}

const part = (s: Sim): Part => (s.w.profile.parts.abyss ??= { records: {}, starts: [1], next: null });
const depth = (s: Sim): number => (s.w.run.kind === 'abyss' ? Number(s.w.run.level.split('-')[1]) || 0 : 0);
const riskier = (bonus: number): number => Math.min(ABYSS.riskMax, bonus + ABYSS.risk);
const blank = (seed: number, from: number): State => ({
  seed, from, risks: 0, rest: false, rested: false, again: false, bonus: 0, nextBonus: riskier(0), stake: { embers: 0, items: 0 }, lose: { embers: 0, items: 0 }, ahead: [], litAt: 0, sight: FOREVER, set: FOREVER,
});

/** Descent finds still with the hero: salvaged ones already became embers. */
const finds = (s: Sim, run: Run): string[] => run.found.filter((uid) => s.loot.find(uid));

// ───────────── Floor

/** Floor start. Without what the previous floor wrote it is the descent start. */
function enter(s: Sim): void {
  const { run, hero: h, mod, cooldowns } = s.w, mine = part(s), floor = depth(s), me = s.hero.actor();
  const next = mine.next?.floor === floor && hashText(`${mine.next.seed}:${floor}`) === run.seed ? mine.next : null;
  mine.next = null;
  run.tries = 1;
  if (next) {
    mod.abyss = { ...blank(next.seed, next.from), bonus: next.bonus, nextBonus: riskier(next.bonus), risks: next.risks };
    const { kills, secrets, xp, embers, found } = next;
    Object.assign(run, { kills, secrets, xp, embers, found, startedAt: -next.seconds });
    mod.campaign.levelFrom = next.levelFrom;
    mod.campaign.news.unshift(...next.news);
    Object.assign(cooldowns, next.cooldowns);
    me.hp = me.maxHp * next.hp;
    h.ammo = h.ammoMax * next.ammo;
    h.flash = next.flash;
  }
  mod.loot.bonus = mod.abyss.bonus;
  // Started right at a depth never visited: the record counts from the next floor reached on one's own.
  const deepest = s.w.profile.counters['abyss.best'] ?? 0, own = floor > 1 && !next && floor > deepest ? 0 : floor, best = Math.max(own, deepest), family = s.hero.weapon('melee')?.family;
  mine.starts = startsFor(best);
  if (family && own) mine.records[family] = Math.max(own, mine.records[family] ?? 0);
  s.meta.best('abyss.best', own);
  // There are no beacons in the Abyss, and on a boss arena it stands exactly where the descent is.
  for (const p of s.w.props) if (p.def === 'beacon') { p.dead = true; s.w.navVersion++; }
  // The test arena has no descent: place it ourselves, otherwise the floor is endless.
  if (!s.w.props.some((p) => p.def === 'descent')) { const at = s.nav.nearest(me.x + 9, me.z, 1.2); s.level.prop('descent', at.x, at.z, { r: 1.2 }); }
}

/** Floor passed: started fights are over, boss defeated, nobody nearby. */
function passed(s: Sim): boolean {
  const { rooms } = s.w.mod.level, last = s.map.spots.find((p) => p.kind === 'boss'), room = last?.tags.find((t) => t.startsWith('room='));
  return !s.hero.inCombat() && !s.boss.active() && !rooms.some((r) => r.state === 'fight') && (!room || rooms[Number(room.slice(5))].state === 'clear');
}

function down(s: Sim): void {
  const { run, hero: h, mod, time } = s.w, m = mod.abyss, me = s.hero.actor(), floor = depth(s) + 1;
  if (mod.campaign.away) return;
  // Deferred salvage before the count: otherwise its embers would miss what is at stake.
  s.loot.settleScrap();
  part(s).next = {
    seed: m.seed, from: m.from, floor, bonus: m.bonus, risks: m.risks,
    kills: run.kills, secrets: run.secrets, xp: run.xp, embers: run.embers, found: [...run.found],
    seconds: time - run.startedAt, levelFrom: mod.campaign.levelFrom, news: [...mod.campaign.news],
    hp: me.hp / me.maxHp, ammo: h.ammoMax ? h.ammo / h.ammoMax : 1, flash: h.flash,
    cooldowns: Object.fromEntries(Object.entries(s.w.cooldowns).filter(([, c]) => c.ready > time).map(([key, c]) => [key, { from: c.from - time, ready: c.ready >= FOREVER ? c.ready : c.ready - time }])),
  };
  leave(s, floorSpec(m.seed, floor));
}
function leave(s: Sim, spec: ReturnType<typeof floorSpec>): void {
  s.w.mod.campaign.away = true;
  s.emit('travel', { spec });
}

// ───────────── Campfire

/** What is at stake. Recomputed while the hero is by the fire: an item may get salvaged. */
function weigh(s: Sim): void {
  const m = s.w.mod.abyss;
  m.stake.embers = s.w.run.embers;
  m.stake.items = finds(s, s.w.run).length;
  Object.assign(m.lose, lossOf(m.stake));
}

function camp(s: Sim, p: Prop): void {
  const m = s.w.mod.abyss, floor = depth(s);
  if (!m.rested) {
    m.rest = m.rested = true;
    // The loot is already yours: whatever happens by the fire, this is "take".
    s.w.run.done = true;
    s.hero.rest(p);
    m.ahead = Array.from({ length: ABYSS.restEvery }, (_, i) => floor + 1 + i).map((f) => ({ floor: f, power: abyssPower(f), conditions: conditionsAt(m.seed, f), boss: bossAt(f) }));
  }
  weigh(s);
  s.emit('cue', { id: 'abyss.rest', actor: 0, x: p.x, z: p.z, value: floor });
}

/** Death and leaving between campfires. Experience stays. */
function lose(s: Sim, run: Run): Sum {
  const gone = lostItems(run.seed, finds(s, run)), embers = Math.min(s.w.profile.embers, lossOf({ embers: run.embers, items: 0 }).embers);
  if (gone.length) s.loot.lose(gone);
  if (embers) s.loot.embers(-embers, 'abyss');
  run.embers -= embers;
  return (s.w.mod.abyss.lost = { embers, items: gone.length });
}

/**
 * The Abyss and run conditions (conditions apply in trials too).
 * The descent lives in mod.abyss, between floors in profile.parts.abyss.next. Run tally (run.embers, run.found, time) covers the whole descent.
 * E at the descent: next floor, and after every third a campfire and cue abyss.rest. Closed the campfire screen — the same E shows it again.
 */
export const abyss: Module<'abyss'> = {
  name: 'abyss',
  api: (s) => ({
    depth: () => depth(s),
    memory: () => depth(s) > 0,
    shadow: (def) => def === 'snuffer' && depth(s) === ABYSS.shadowFloor,
    ended(run, how) { if (how !== 'win') lose(s, run); part(s).next = null; },
  }),
  start(s) {
    const { run, mod } = s.w, floor = depth(s);
    mod.abyss = blank(run.seed, floor);
    if (floor) enter(s); else if (run.kind !== 'abyss') part(s).next = null;
    for (const id of run.conditions) {
      const c = s.reg.conditions[id];
      if (c?.hero) s.addPerk(s.hero.actor(), c.hero);
      c?.start?.(s);
    }
  },
  // The save may predate the section.
  resume(s) { const m = (s.w.mod.abyss ??= blank(s.w.run.seed, depth(s))); m.again = m.rest; },
  steps: {
    mods(s) { for (const id of s.w.run.conditions) s.reg.conditions[id]?.mods?.(s); },
    world(s, dt) {
      for (const id of s.w.run.conditions) s.reg.conditions[id]?.step?.(s, dt);
      if (!depth(s)) return;
      const m = s.w.mod.abyss, door = m.again ? s.w.props.find((p) => p.def === 'descent') : null;
      if (door) { m.again = false; camp(s, door); } else if (m.rest) weigh(s);
      // The request to take the lantern keeps the Snuffer's last drop of health, and there is nobody to ask here.
      const b = s.boss.active();
      if (b?.def === 'snuffer' && b.hpFloor > 0 && s.boss.phase(b) >= s.reg.bosses.snuffer.phases.length) b.hpFloor = 0;
    },
  },
  on: {
    spawn(s, e) {
      const a = s.actor(e.actor);
      if (a?.team === 'foe') for (const id of s.w.run.conditions) { const foe = s.reg.conditions[id]?.foe; if (foe) s.addPerk(a, foe); }
    },
    // Long Night: any hit on a foe brings the light back.
    hit(s, e) { if (e.source === s.w.hero.id && e.target !== e.source && e.amount + e.absorbed > 0) s.w.mod.abyss.litAt = s.w.time; },
    // Hunger: no second potion before a campfire, the campfire clears this cooldown itself.
    potion(s) { if (s.w.run.conditions.includes('hunger')) s.w.cooldowns.potion.ready = FOREVER; },
    runOver(s, e) {
      const { run, mod } = s.w, m = mod.abyss;
      if (!depth(s)) return;
      // campaign counts a run only if it ended it itself.
      if (m.rested) s.meta.count('runs', 1);
      m.rest = false;
      part(s).next = null;
      if (e.result === 'win') return;
      const { embers } = lose(s, run);
      // Results are already taken: they hold what the hero kept.
      if (mod.campaign.summary) mod.campaign.summary.embers -= embers;
    },
  },
  commands: {
    abyssStart(s, c) {
      const { run, profile: p } = s.w, scrap = p.parts.loot?.scrap?.uids ?? [];
      if (run.kind !== 'camp' || !s.campaign.unlocked('service:abyss') || !abyssStarts(part(s).starts, p.beacons).includes(c.floor)) s.emit('denied', { what: 'abyssStart' });
      else if (p.wagon.filter((it) => !scrap.includes(it.uid)).length > STORAGE.wagon) s.emit('denied', { what: 'wagon' });
      else if (!s.w.mod.campaign.away) {
        const seed = Math.floor(s.rnd('level') * 4294967296);
        // The first floor carries the whole descent's seed: it recognizes itself by it.
        leave(s, { ...floorSpec(seed, c.floor), seed });
      }
    },
    abyssChoice(s, c) {
      const m = s.w.mod.abyss;
      if (!m.rest || s.w.run.over || s.hero.actor().hp <= 0) return s.emit('denied', { what: 'abyssChoice' });
      m.rest = false;
      if (!c.risk) return s.campaign.over('win');
      m.bonus = m.nextBonus;
      m.nextBonus = riskier(m.bonus);
      s.meta.best('abyss.risk', ++m.risks);
      down(s);
    },
  },
  content: {
    ...content,
    props: {
      descent: {
        usable: (s) => depth(s) > 0 && !s.w.mod.campaign.away,
        use(s, p) {
          const m = s.w.mod.abyss;
          if (m.rest) camp(s, p);
          else if (!passed(s)) s.emit('denied', { what: 'descent' });
          else if (!m.rested && restAfter(m.from, depth(s))) camp(s, p);
          else down(s);
        },
      },
    },
  },
};
