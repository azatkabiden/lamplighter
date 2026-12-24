import type { Module, Sim } from '../../core/api.ts';
import type { EventMap } from '../../core/events.ts';
import type { Id } from '../../core/types.ts';
import { achievementReward } from '../../data/formulas.ts';
import { data } from '../../data/index.ts';
import { TRIALS } from '../../data/rules.ts';
import type { AchievementDef } from '../../data/types.ts';

interface State {
  /** Ударов подряд без полученного урона. */
  streak: number;
  /** Кого задела последняя вспышка и когда она была. */
  flashAt: number; lit: Id[];
  /** Идёт бой со стражем или боссом. */
  fight: { id: Id; hurt: boolean; drank: boolean } | null;
  /** Когда каждого элитного ранили впервые. */
  elites: Record<Id, number>;
  /** На уровне стреляли из дальнего оружия. */
  shot: boolean;
}
interface Part { /** Бесплатных украшений за достижения со звездой. */ free: number; /** Кого гладили. */ cats: string[]; /** Получены, а награды ещё нет. */ due: string[] }
declare module '../../core/types.ts' {
  interface ModuleState { meta: State }
  interface ProfileParts { meta?: Part }
}
declare module '../../core/api.ts' {
  interface MetaApi {
    /** Счётчик-рекорд: растёт до v, вниз не идёт. */
    best(id: string, v: number): void;
  }
}

/** Вспышка с задержкой (волна, лучи) это всё ещё одна вспышка. */
const ONE_FLASH = 1.5;
const QUICK = 5;
/** Чары смотрим не каждый шаг: своих событий у команд нет. */
const LOOK = 30;

const blank = (): State => ({ streak: 0, flashAt: -ONE_FLASH, lit: [], fight: null, elites: {}, shot: false });
const mine = (s: Sim): State => (s.w.mod.meta ??= blank());
const part = (s: Sim): Part => (s.w.profile.parts.meta ??= { free: 0, cats: [], due: [] });

const goals = new Map<string, AchievementDef[]>();
for (const a of Object.values(data.achievements)) goals.set(a.counter, [...(goals.get(a.counter) ?? []), a]);

// ───────────── Достижения

const missing = (s: Sim): number => Object.keys(data.decor).filter((id) => !s.w.profile.decor.includes(id)).length;

/** Награда приходит шагом мира, а не посреди команды: цена команды остаётся её ценой. */
function pay(s: Sim, a: AchievementDef): void {
  const gifts = part(s);
  s.emit('achievement', { id: a.id });
  let sum = achievementReward(s.hero.power());
  // Украшений на все подарки не хватит: вместо лишнего угольки.
  if (a.star) { if (missing(s) > gifts.free) gifts.free++; else sum += TRIALS.decorInstead; }
  s.loot.embers(sum, 'achievement');
  // Награда за достижение не добыча вылазки: в Бездне она на кону не стоит.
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

// ───────────── Коллекция: счёт по самому прогрессу

function beacons(s: Sim): void {
  const { dusk, night, dark } = s.w.profile.beacons;
  best(s, 'beacons', dusk);
  best(s, 'beacons.night', night);
  best(s, 'beacons.dark', dark);
  for (const w of Object.keys(data.worlds)) best(s, `beacons.${w}`, Object.values(data.levels).filter((l) => l.world === w && l.number < dusk).length);
}
/** Книга помнит легендарную по имени, остальное по семейству. Стартовое в неё не попадало, но оно у героя. */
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

// ───────────── Бой

/** Газ, вагонетка, пропасть, споры, чужой замах и отбитый снаряд: удар не героя, даже если счёт его. */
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
  // Итоги вылазки считают всех, кого рассыпал герой, награды только стоящих награды.
  if (own) s.w.run.kills++;
  if (own || e.reward > 0) { meet(s, e.def); if (e.def in p.seenFoes) p.seenFoes[e.def]++; }
  // Призванный и первая половина двойника награды не дают и достижения тоже.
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
 * Счётчики, достижения, книга и украшения. Достижения смотрят только на события и на прогресс, поэтому новый мир, враг
 * или вещь засчитываются сами. Погладить кота: cue 'camp.cat.<имя>'.
 */
export const meta: Module<'meta'> = {
  name: 'meta',
  api: (s) => ({ count: (id, add) => count(s, id, add), best: (id, v) => best(s, id, v) }),
  start(s) { s.w.mod.meta = blank(); },
  steps: {
    settle(s) {
      const due = s.w.profile.parts.meta?.due;
      // Мир только что открылся: плашку за затемнением не увидят. В повторе испытания добычи нет, награда подождёт.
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
      // Вышел раненым и вошёл снова: бой тот же.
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
    // Покупка находкой не считается, но комплект брони собран.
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
