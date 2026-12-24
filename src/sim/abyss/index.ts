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
/** Что спуск проносит с этажа на этаж: каждый этаж это новый мир. */
interface Next extends Pick<Run, 'kills' | 'secrets' | 'xp' | 'embers' | 'found'> {
  /** Зерно и первый этаж спуска, этаж, для которого это написано. */
  seed: number; from: number; floor: number;
  bonus: number; risks: number;
  seconds: number; levelFrom: number; news: string[];
  /** Доли здоровья и запаса, заряд вспышки, перезарядки от начала нового этажа. */
  hp: number; ammo: number; flash: number; cooldowns: World['cooldowns'];
}
interface State extends Weather {
  seed: number; from: number;
  /** Рисков подряд. */
  risks: number;
  /** Герой на привале и ещё не выбрал; привал этого этажа уже был. */
  rest: boolean; rested: boolean;
  /** Игру открыли снова на привале: показать его экран. */
  again: boolean;
  bonus: number; nextBonus: number;
  stake: Sum; lose: Sum;
  /** Что осталось внизу, когда спуск сорвался. */
  lost?: Sum;
  ahead: { floor: number; power: number; conditions: string[]; boss: string }[];
}
interface Part {
  /** Рекорд глубины по ближнему семейству и этажи, с которых можно начать. */
  records: Record<string, number>; starts: number[];
  next: Next | null;
}
declare module '../../core/types.ts' {
  interface ModuleState { abyss: State }
  interface ProfileParts { abyss?: Part }
}
declare module '../../core/api.ts' {
  interface AbyssApi {
    /** Гасильщик без сцены с фонарём: в Бездне он воспоминание на любой глубине. */
    memory(): boolean;
    /** Этот босс сейчас Тень Игната: Гасильщик 50-го этажа, имя и слова у него свои. */
    shadow(def: string): boolean;
  }
}

const part = (s: Sim): Part => (s.w.profile.parts.abyss ??= { records: {}, starts: [1], next: null });
const depth = (s: Sim): number => (s.w.run.kind === 'abyss' ? Number(s.w.run.level.split('-')[1]) || 0 : 0);
const riskier = (bonus: number): number => Math.min(ABYSS.riskMax, bonus + ABYSS.risk);
const blank = (seed: number, from: number): State => ({
  seed, from, risks: 0, rest: false, rested: false, again: false, bonus: 0, nextBonus: riskier(0), stake: { embers: 0, items: 0 }, lose: { embers: 0, items: 0 }, ahead: [], litAt: 0, sight: FOREVER, set: FOREVER,
});

/** Находки спуска, которые ещё у героя: разобранные уже стали угольками. */
const finds = (s: Sim, run: Run): string[] => run.found.filter((uid) => s.loot.find(uid));

// ───────────── Этаж

/** Начало этажа. Без написанного прошлым этажом это начало спуска. */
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
  // Начал сразу с глубины, где не бывал: рекорд пойдёт со следующего этажа, до которого дойдёт сам.
  const deepest = s.w.profile.counters['abyss.best'] ?? 0, own = floor > 1 && !next && floor > deepest ? 0 : floor, best = Math.max(own, deepest), family = s.hero.weapon('melee')?.family;
  mine.starts = startsFor(best);
  if (family && own) mine.records[family] = Math.max(own, mine.records[family] ?? 0);
  s.meta.best('abyss.best', own);
  // Маяков в Бездне нет, а на арене босса он стоит ровно там, где спуск.
  for (const p of s.w.props) if (p.def === 'beacon') { p.dead = true; s.w.navVersion++; }
  // На пробной арене спуска нет: ставим сами, иначе этаж без конца.
  if (!s.w.props.some((p) => p.def === 'descent')) { const at = s.nav.nearest(me.x + 9, me.z, 1.2); s.level.prop('descent', at.x, at.z, { r: 1.2 }); }
}

/** Этаж пройден: начатые бои кончены, босс побеждён, рядом никого. */
function passed(s: Sim): boolean {
  const { rooms } = s.w.mod.level, last = s.map.spots.find((p) => p.kind === 'boss'), room = last?.tags.find((t) => t.startsWith('room='));
  return !s.hero.inCombat() && !s.boss.active() && !rooms.some((r) => r.state === 'fight') && (!room || rooms[Number(room.slice(5))].state === 'clear');
}

function down(s: Sim): void {
  const { run, hero: h, mod, time } = s.w, m = mod.abyss, me = s.hero.actor(), floor = depth(s) + 1;
  if (mod.campaign.away) return;
  // Отложенный разбор до счёта: иначе угольки за находки легли бы мимо того, что на кону.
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

// ───────────── Привал

/** Что на кону. Пересчитывается, пока герой у костра: вещь могли разобрать. */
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
    // Добыча уже своя: что бы ни случилось у костра, это «забрать».
    s.w.run.done = true;
    s.hero.rest(p);
    m.ahead = Array.from({ length: ABYSS.restEvery }, (_, i) => floor + 1 + i).map((f) => ({ floor: f, power: abyssPower(f), conditions: conditionsAt(m.seed, f), boss: bossAt(f) }));
  }
  weigh(s);
  s.emit('cue', { id: 'abyss.rest', actor: 0, x: p.x, z: p.z, value: floor });
}

/** Гибель и уход между привалами. Опыт остаётся. */
function lose(s: Sim, run: Run): Sum {
  const gone = lostItems(run.seed, finds(s, run)), embers = Math.min(s.w.profile.embers, lossOf({ embers: run.embers, items: 0 }).embers);
  if (gone.length) s.loot.lose(gone);
  if (embers) s.loot.embers(-embers, 'abyss');
  run.embers -= embers;
  return (s.w.mod.abyss.lost = { embers, items: gone.length });
}

/**
 * Бездна и условия вылазки (условия действуют и в испытаниях).
 * Спуск живёт в mod.abyss, между этажами в profile.parts.abyss.next. Счёт вылазки (run.embers, run.found, время) идёт за весь спуск.
 * E у спуска: следующий этаж, а после каждого третьего привал и cue abyss.rest. Закрыл экран привала — та же E покажет его снова.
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
  // Запись могла быть сделана до появления раздела.
  resume(s) { const m = (s.w.mod.abyss ??= blank(s.w.run.seed, depth(s))); m.again = m.rest; },
  steps: {
    mods(s) { for (const id of s.w.run.conditions) s.reg.conditions[id]?.mods?.(s); },
    world(s, dt) {
      for (const id of s.w.run.conditions) s.reg.conditions[id]?.step?.(s, dt);
      if (!depth(s)) return;
      const m = s.w.mod.abyss, door = m.again ? s.w.props.find((p) => p.def === 'descent') : null;
      if (door) { m.again = false; camp(s, door); } else if (m.rest) weigh(s);
      // Просьба взять фонарь держит Гасильщику последнюю каплю здоровья, а здесь просить некому.
      const b = s.boss.active();
      if (b?.def === 'snuffer' && b.hpFloor > 0 && s.boss.phase(b) >= s.reg.bosses.snuffer.phases.length) b.hpFloor = 0;
    },
  },
  on: {
    spawn(s, e) {
      const a = s.actor(e.actor);
      if (a?.team === 'foe') for (const id of s.w.run.conditions) { const foe = s.reg.conditions[id]?.foe; if (foe) s.addPerk(a, foe); }
    },
    // Долгая ночь: любое попадание по врагу возвращает свет.
    hit(s, e) { if (e.source === s.w.hero.id && e.target !== e.source && e.amount + e.absorbed > 0) s.w.mod.abyss.litAt = s.w.time; },
    // Голод: второго зелья до привала нет, привал снимает эту перезарядку сам.
    potion(s) { if (s.w.run.conditions.includes('hunger')) s.w.cooldowns.potion.ready = FOREVER; },
    runOver(s, e) {
      const { run, mod } = s.w, m = mod.abyss;
      if (!depth(s)) return;
      // campaign считает вылазку, только если сам её завершил.
      if (m.rested) s.meta.count('runs', 1);
      m.rest = false;
      part(s).next = null;
      if (e.result === 'win') return;
      const { embers } = lose(s, run);
      // Итоги уже сняты: в них то, что осталось у героя.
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
        // Первый этаж носит зерно всего спуска: по нему он себя и узнаёт.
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
