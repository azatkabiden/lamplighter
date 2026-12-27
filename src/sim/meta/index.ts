import type { Module, Sim } from '../../core/api.ts';
import type { EventMap } from '../../core/events.ts';
import type { Id } from '../../core/types.ts';
import { achievementReward } from '../../data/formulas.ts';
import { data } from '../../data/index.ts';
import { TRIALS } from '../../data/rules.ts';
import type { AchievementDef } from '../../data/types.ts';

interface State {
  /** Hits in a row without taking damage. */
  streak: number;
  /** Whom the last flash touched and when it was. */
  flashAt: number; lit: Id[];
  /** A guardian or boss fight is on. */
  fight: { id: Id; hurt: boolean; drank: boolean } | null;
  /** When each elite was first wounded. */
  elites: Record<Id, number>;
  /** Ranged weapon was fired on the level. */
  shot: boolean;
}
interface Part { /** Free decorations for starred achievements. */ free: number; /** Who was petted. */ cats: string[]; /** Earned, reward not yet given. */ due: string[] }
declare module '../../core/types.ts' {
  interface ModuleState { meta: State }
  interface ProfileParts { meta?: Part }
}
declare module '../../core/api.ts' {
  interface MetaApi {
    /** Record counter: grows to v, never goes down. */
    best(id: string, v: number): void;
  }
}

/** A delayed flash (wave, beams) is still one flash. */
const ONE_FLASH = 1.5;
const QUICK = 5;
/** Charms aren't checked every tick: commands have no events of their own. */
const LOOK = 30;

const blank = (): State => ({ streak: 0, flashAt: -ONE_FLASH, lit: [], fight: null, elites: {}, shot: false });
const mine = (s: Sim): State => (s.w.mod.meta ??= blank());
const part = (s: Sim): Part => (s.w.profile.parts.meta ??= { free: 0, cats: [], due: [] });

const goals = new Map<string, AchievementDef[]>();
for (const a of Object.values(data.achievements)) goals.set(a.counter, [...(goals.get(a.counter) ?? []), a]);

// ───────────── Achievements

const missing = (s: Sim): number => Object.keys(data.decor).filter((id) => !s.w.profile.decor.includes(id)).length;

/** The reward comes on a world tick, not mid-command: a command's price stays its price. */
function pay(s: Sim, a: AchievementDef): void {
  const gifts = part(s);
  s.emit('achievement', { id: a.id });
  let sum = achievementReward(s.hero.power());
  // Not enough decorations for all gifts: embers instead of the surplus.
  if (a.star) { if (missing(s) > gifts.free) gifts.free++; else sum += TRIALS.decorInstead; }
  s.loot.embers(sum, 'achievement');
  // An achievement reward isn't run loot: not at stake in the Abyss.
  s.w.run.embers -= sum;
}
function set(s: Sim, id: string, v: number): void {
  const p = s.w.profile;
  if (p.counters[id] === v) return;
  p.counters[id] = v;
  for (const a of goals.get(id) ?? []) if (v >= a.goal && !p.achievements.includes(a.id)) { p.achievements.push(a.id); part(s).due.push(a.id); }
}
const count = (s: Sim, id: string, add: number): void => set(s, id, (s.w.profile.counters[id] ?? 0) + add);
const best = (s: Sim, id: string, v: number): void => { if (v > (s.w.profile.counters[id] ?? 0)) set(s, id, v); };

// ───────────── Collection: counted from progress itself

function beacons(s: Sim): void {
  const { dusk, night, dark } = s.w.profile.beacons;
  best(s, 'beacons', dusk);
  best(s, 'beacons.night', night);
  best(s, 'beacons.dark', dark);
  for (const w of Object.keys(data.worlds)) best(s, `beacons.${w}`, Object.values(data.levels).filter((l) => l.world === w && l.number < dusk).length);
}
/** The book remembers legendaries by name, others by family. Starter items didn't get in, but the hero has them. */
function things(s: Sim): void {
  const p = s.w.profile, legends = p.seenItems.map((id) => data.legends[id]).filter((l) => !!l), of = (slot: string): number => new Set(legends.filter((l) => l.slot === slot).map((l) => l.family)).size;
  best(s, 'legends', legends.length);
  best(s, 'legends.melee', of('melee'));
  best(s, 'legends.ranged', of('ranged'));
  best(s, 'kits', Object.keys(data.armor).filter((id) => p.seenItems.includes(id) || legends.some((l) => l.family === id) || [p.bag, p.chest].some((list) => list.some((it) => it.family === id))).length);
}
function meet(s: Sim, def: string): void {
  const seen = s.w.profile.seenFoes;
  if (def in seen || !(def in data.foes || def in data.guards || def in data.bosses)) return;
  seen[def] = 0;
  best(s, 'foes', Object.keys(seen).filter((id) => id in data.foes).length);
}
const opened = (s: Sim): boolean => [s.w.profile.bag, s.w.profile.chest].some((list) => list.some((it) => !it.temporary && it.charms.length > 0 && it.charms.every((c) => c.level === 3)));

// ───────────── Fight

/** Gas, cart, chasm, spores, foe windup and deflected projectile: not a hero hit, even if credited. */
const others = (e: EventMap['kill']): boolean => e.kind === 'hazard' || (e.tag in data.attacks && e.source !== e.target);

function hit(s: Sim, e: EventMap['hit']): void {
  const m = mine(s), hero = s.w.hero.id;
  if (e.amount + e.absorbed <= 0) return;
  if (e.target === hero) { m.streak = 0; if (m.fight) m.fight.hurt = true; return; }
  if (e.source !== hero) return;
  if (!e.secondary && (e.kind === 'melee' || e.kind === 'ranged')) best(s, 'streak.best', ++m.streak);
  if (e.kind === 'flash') {
    if (s.w.time - m.flashAt > ONE_FLASH) { m.flashAt = s.w.time; m.lit = []; }
    if (!m.lit.includes(e.target)) { m.lit.push(e.target); best(s, 'flash.best', m.lit.length); }
  }
  if (!(e.target in m.elites) && s.actor(e.target)?.rank === 'elite') m.elites[e.target] = s.w.time;
}

function kill(s: Sim, e: EventMap['kill']): void {
  const m = mine(s), p = s.w.profile, own = e.source === s.w.hero.id, since = m.elites[e.target] ?? s.w.time;
  delete m.elites[e.target];
  // Run results count all the hero scattered, rewards only those worth a reward.
  if (own) s.w.run.kills++;
  if (own || e.reward > 0) { meet(s, e.def); if (e.def in p.seenFoes) p.seenFoes[e.def]++; }
  // Summons and the first half of a twin give no reward or achievement.
  if (e.reward <= 0) return;
  if (own) count(s, 'kills', 1);
  if (others(e)) count(s, 'kills.hazard', 1);
  if (own && e.rank === 'elite' && s.w.time - since <= QUICK) count(s, 'elite.quick', 1);
  if (m.fight?.id !== e.target) return;
  const { hurt, drank } = m.fight, boss = e.rank === 'boss';
  m.fight = null;
  if (!hurt) count(s, boss ? 'boss.clean' : 'guard.clean', 1);
  if (boss && !drank) count(s, 'boss.dry', 1);
}

/**
 * Counters, achievements, book and decorations. Achievements look only at events and progress, so a new world, foe
 * or item counts by itself. Petting a cat: cue 'camp.cat.<name>'.
 */
export const meta: Module<'meta'> = {
  name: 'meta',
  api: (s) => ({ count: (id, add) => count(s, id, add), best: (id, v) => best(s, id, v) }),
  start(s) { s.w.mod.meta = blank(); },
  steps: {
    settle(s) {
      const due = s.w.profile.parts.meta?.due;
      // World just opened: a toast behind the fade won't be seen. A trial repeat has no loot, the reward waits.
      if (due?.length && s.w.time >= 1 && !s.w.mod.loot.barren) for (const id of due.splice(0)) pay(s, data.achievements[id]);
      if (s.w.tick % LOOK === 0 && !s.w.profile.counters['charms.full'] && opened(s)) set(s, 'charms.full', 1);
    },
  },
  on: {
    hit, kill,
    noticed(s, e) { const a = s.actor(e.actor); if (a) meet(s, a.def); },
    dodgedThrough(s, e) { if (e.actor === s.w.hero.id) count(s, 'dodges', 1); },
    potion(s) { const { fight } = mine(s); if (fight) fight.drank = true; },
    shot(s, e) {
      if (e.owner !== s.w.hero.id) return;
      const blow = s.w.shots.find((o) => o.id === e.shot)?.blow;
      if (blow?.kind === 'ranged' && (blow.tag === 'bomb' || blow.tag in data.ranged)) mine(s).shot = true;
    },
    bossStart(s, e) {
      const m = mine(s);
      meet(s, e.def);
      // Left wounded and came back: same fight.
      if (!e.again || !m.fight) m.fight = { id: e.actor, hurt: e.again, drank: e.again }; else m.fight.id = e.actor;
    },
    beacon(s) { beacons(s); if (!mine(s).shot) count(s, 'runs.melee', 1); },
    secret(s) { count(s, 'secrets', 1); },
    pickup(s, e) {
      const p = s.w.profile;
      if (e.item) things(s);
      if (e.kind === 'artifact') best(s, 'artifacts', p.artifacts.length);
      if (e.kind === 'note') best(s, 'notes', p.notes.length);
      if (e.kind === 'lens') best(s, 'lenses', p.lenses.length);
    },
    // A purchase doesn't count as a find, but the armor set is complete.
    embers(s, e) { if (e.why === 'shop') things(s); },
    unlock(s, e) { if (e.id.startsWith('lens:')) best(s, 'lenses', s.w.profile.lenses.length); },
    cue(s, e) {
      if (e.id === 'loot.upgrade') best(s, 'upgrade.best', e.value);
      else if (e.id === 'map.open') best(s, 'pieces', s.w.profile.seenPieces.filter((id) => id in data.pieces).length);
      else if (e.id.startsWith('camp.cat.')) {
        const { cats } = part(s), id = e.id.slice(9);
        if (!cats.includes(id)) { cats.push(id); best(s, 'cats', cats.length); }
      }
    },
  },
  commands: {
    decor(s, c) {
      const p = s.w.profile, def = data.decor[c.id], gifts = part(s);
      if (!def?.price || p.decor.includes(c.id) || s.w.run.kind !== 'camp' || (gifts.free <= 0 && !s.loot.embers(-def.price, 'decor'))) return s.emit('denied', { what: 'decor' });
      if (gifts.free > 0) gifts.free--;
      p.decor.push(c.id);
      s.emit('unlock', { id: `decor:${c.id}` });
    },
  },
};
