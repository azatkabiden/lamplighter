import { hypot } from '../../src/core/math.ts';
import type { Sim } from '../../src/core/api.ts';
import type { GameEvent } from '../../src/core/events.ts';
import { FOREVER } from '../../src/core/types.ts';
import type { Id } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { CHARGE, foeHealth } from '../../src/data/formulas.ts';
import { AMMO, COMBAT, FLASH, FOES, HERO } from '../../src/data/rules.ts';
import { makeBlows } from './blows.ts';
import { makeHeals } from './heals.ts';
import type { Fault } from './ledger.ts';
import { makeMotion } from './motion.ts';
import { BEAM } from '../../src/sim/worlds/pass/mirrors.ts';

/** Правила боя по данным. Всё сверяется после каждого шага и мир не трогает. Здесь ресурсы, сроки и счёт живого, удары, лечение и движение рядом. */
const CAP = COMBAT.caps, ROLL = HERO.dodge, EPS = 1e-6, STEP = 1 / 60;
/** Столько секунд павший враг ещё в счёте своих облаков и луж. */
const REMAINS = 10;
/** Зон, снарядов и таймеров на каждое живое тело и сверх того: по замерам чистых прогонов с запасом вдвое. */
const CROWD = { each: 2, more: 16, /** Залп босса: дюжина перьев Совы, и каждое ещё и след на земле. Гаснут сами за пару секунд. */ boss: 14 };
/** Огненный след одного элитного: огонь живёт 4 с, на бегу их копится чуть больше двадцати. След переживает хозяина, поэтому общий предел на двоих. */
const TRAIL = 50;
/** Зона дольше стольких секунд бывает только та, что стоит на карте. */
const LONG = 30;
/** Черты на время: сколько держатся. */
const A = data.artifacts, BUFFS: Record<string, number> = {
  'artifact.owl-feather': A['owl-feather'].numbers.time, 'artifact.mirror': A.mirror.numbers.time, 'artifact.drum': A.drum.numbers.time,
  'potion.mint-ice': data.potions['mint-ice'].numbers.immune, 'potion.boiler': data.potions.boiler.numbers.speedTime,
};

export function makeRules() {
  const blows = makeBlows(), heals = makeHeals(), motion = makeMotion();
  let world: Sim | null = null, tries = 0, tick = 0, down = 0, flash = 0, sand = 0;
  let dodge = { charges: 0, refillAt: 0, wait: 0, dash: false }, ammo = { left: 0, max: 0, flying: 0, refillAt: 0, owed: 0, wait: 0 };
  /** До какого времени заняты зелье, вспышка и артефакты. */
  const ready = new Map<string, number>();
  /** Когда погибли недавние враги: их облака и лужи ещё лежат. */
  let fallen: number[] = [];

  /** Летящие диски вернутся: они тоже запас. */
  const flying = (s: Sim): number => s.w.shots.reduce((v, o) => v + (!o.dead && o.owner === s.w.hero.id && o.data.part ? o.data.part * s.w.hero.ammoMax : 0), 0);

  function enter(s: Sim, same = false): void {
    const h = s.w.hero;
    world = s; tries = s.w.run.tries; tick = s.w.tick; down = 0; flash = h.flash; sand = 0;
    if (!same) fallen = [];
    dodge = { charges: h.dodge.charges, refillAt: h.dodge.refillAt, wait: 0, dash: s.hero.actor().drive?.mode === 'dash' };
    ammo = { left: h.ammo, max: h.ammoMax, flying: flying(s), refillAt: h.ammoRefillAt, owed: 0, wait: 0 };
    ready.clear();
    for (const [key, c] of Object.entries(s.w.cooldowns)) ready.set(key, c.ready);
    blows.enter(s, same); heals.enter(s, same); motion.enter(s);
  }

  /** Команда между шагами: вещи сменились, а запас, заряд и доля здоровья прибавиться не могли. */
  function command(s: Sim): Fault {
    if (s !== world) return null;
    const h = s.w.hero, was = ammo, more = h.ammo > was.left + EPS && was.max > 0 && h.ammo / Math.max(1, h.ammoMax) > was.left / was.max + EPS, what = heals.command(s);
    ammo = { ...was, left: h.ammo, max: h.ammoMax, flying: flying(s), refillAt: h.ammoRefillAt, owed: 0 };
    motion.command();
    if (more) return { kind: 'ammo', what: `команда прибавила запас: было ${was.left.toFixed(1)} из ${was.max}, стало ${h.ammo.toFixed(1)} из ${h.ammoMax}` };
    if (h.flash > flash + EPS) return { kind: 'cooldown', what: `команда зарядила вспышку: ${flash.toFixed(1)} и ${h.flash.toFixed(1)}` };
    flash = h.flash;
    for (const id of s.w.profile.artifactSlots) { const c = s.w.cooldowns[`artifact:${id}`]; if (c) ready.set(`artifact:${id}`, Math.max(c.ready, ready.get(`artifact:${id}`) ?? 0)); }
    return what ? { kind: 'heal', what } : null;
  }

  /** Перезарядки: ровно по данным и прибавкам, раньше срока не сработало и само не ускорилось. */
  function cooldowns(s: Sim, events: readonly GameEvent[]): string {
    const { w } = s, now = w.time, m = s.hero.actor().mods, rest = events.some((e) => e.type === 'rest');
    const span = (key: string, base: number, used: boolean, hook: 'artifact' | 'potion' | null): string => {
      const c = w.cooldowns[key], prev = ready.get(key) ?? 0, len = c ? c.ready - c.from : 0;
      if (c) ready.set(key, c.ready);
      if (used && prev > now + EPS) return `${key} сработало за ${(prev - now).toFixed(1)} с до готовности`;
      // Черта может ускорить ещё, но не дальше общего потолка.
      const bent = hook && s.hero.actor().perks.some((p) => s.reg.perks[p.id]?.[hook]), low = bent ? Math.min(base, (data.artifacts[key.slice(9)]?.cooldown ?? base) * (1 - CAP.cooldown)) : base;
      // «Голод»: второго зелья до привала нет. «Созвездие лиса»: третий артефакт готов сразу.
      if (used && ((hook === 'potion' && w.run.conditions.includes('hunger') && c?.ready === FOREVER) || (hook === 'artifact' && len === 0 && events.some((e) => e.type === 'cue' && e.id === 'legend.fox-stars')))) return '';
      if (used && (len < low - 1e-4 || len > base + 1e-4)) return `${key} перезаряжается ${len.toFixed(2)} с, по данным ${base.toFixed(2)}`;
      if (!used && c && prev > now + EPS && c.ready < prev - EPS) return `${key} ускорилось само на ${(prev - c.ready).toFixed(1)} с`;
      return '';
    };
    const drank = events.find((e) => e.type === 'potion'), lit = events.some((e) => e.type === 'flash');
    let bad = '';
    // Привал возвращает зелье сразу: шаг, где пили и отдыхали вместе, не судим.
    if (rest) ready.delete('potion'); else bad = span('potion', data.potions[drank?.type === 'potion' ? drank.id : w.profile.potion].numbers.cooldown - m.potionFlat, !!drank, 'potion');
    bad ||= span('flash', FLASH.every, lit, null);
    const used = new Set(events.flatMap((e) => (e.type === 'artifact' ? [e.id] : [])));
    for (const id of new Set([...used, ...w.profile.artifactSlots])) if (id) bad ||= span(`artifact:${id}`, data.artifacts[id].cooldown * Math.max(1 - CAP.cooldown, 1 - m.artifactRate), used.has(id), 'artifact');
    return bad || charge(s, events, lit);
  }

  /** Заряд вспышки: за убитых и за раненых стражей и боссов, вспышка его тратит. */
  function charge(s: Sim, events: readonly GameEvent[], lit: boolean): string {
    const h = s.w.hero, m = s.hero.actor().mods, top = FLASH.cost * (1 + m.flashFlat), was = flash;
    let gain = 0, big = false;
    for (const e of events) {
      if (e.type === 'kill' && (e.rank === 'plain' || e.rank === 'elite')) gain += (e.rank === 'elite' ? CHARGE.elite : CHARGE[e.weight]) * e.charge;
      // урок 1-1 дарит полный заряд
      if (e.type === 'cue' && e.id === 'lesson.flash') gain += top;
      // Снесённого одним ударом стража в мире уже нет, и сколько он дал, не сосчитать: сверху держит только предел шкалы.
      if (e.type === 'kill' && (e.rank === 'guard' || e.rank === 'boss')) { big = true; gain = Infinity; }
      if (e.type !== 'hit' || e.target === h.id) continue;
      const a = s.actor(e.target), body = (a?.body && s.actor(a.body)) || a;
      if (!body || body.rank === 'guard' || body.rank === 'boss') { big = true; gain += body ? (FLASH.bigCharge * (e.amount + e.absorbed)) / body.maxHp / FLASH.bigShare : top; }
    }
    gain *= 1 + m.flashGain;
    flash = h.flash;
    if (!(flash >= 0) || flash > top + EPS) return `заряд вспышки ${flash}, предел ${top}`;
    if (lit && was < FLASH.cost - EPS) return `вспышка сработала с зарядом ${was.toFixed(1)}`;
    const want = Math.min(top, was + gain) - (lit ? FLASH.cost : 0);
    if (flash > Math.max(0, was - (lit ? FLASH.cost : 0)) + gain + 1e-4) return `заряд вспышки ${flash.toFixed(1)}, а положено ${want.toFixed(1)}`;
    // Уход с арены отнимает набранное в бою с боссом.
    if (!big && !s.boss.active() && flash < want - 1e-4) return `заряд вспышки ${flash.toFixed(1)}, а положено ${want.toFixed(1)}`;
    return '';
  }

  /** Перекаты: тратятся по одному и возвращаются по одному ровно в срок. */
  function rolls(s: Sim, events: readonly GameEvent[]): string {
    const { charges, refillAt } = s.w.hero.dodge, me = s.hero.actor(), now = s.w.time, most = ROLL.charges + me.mods.dodgeFlat, was = dodge, time = ROLL.refill / (1 + me.mods.dodgeRate);
    const rolled = events.some((e) => e.type === 'dodge' && e.actor === me.id), back = was.refillAt > 0 && now >= was.refillAt - EPS ? 1 : 0, free = me.perks.some((p) => p.id === 'artifact.owl-feather') || events.some((e) => e.type === 'artifact' && e.id === 'owl-feather');
    // Упёрся в стену, не сдвинувшись, или вода вернула к началу: перекат не в счёт. «Нора» в том же шаге уносит дальше, и где он кончился, не видно.
    const d = me.drive, dash = d?.mode === 'dash', burrow = was.dash && events.some((e) => e.type === 'cue' && e.id === 'artifact.burrow.out'), missed = burrow || (dash && d.t >= d.time && hypot(me.x - d.x0, me.z - d.z0) < 0.3) ? 1 : 0;
    dodge = { charges, refillAt, wait: charges < most && !refillAt ? was.wait + 1 : 0, dash };
    if (charges < 0 || charges > most + EPS) return `перекатов ${charges}, предел ${most}`;
    if (!free && charges > was.charges - (rolled ? 1 : 0) + back + missed) return `перекатов было ${was.charges}, стало ${charges}, вернулось ${back}, потрачено ${rolled ? 1 : 0}`;
    if (refillAt > 0 && refillAt < now - 0.05) return `перекат не вернулся в срок: ждали в ${refillAt.toFixed(1)}, сейчас ${now.toFixed(1)}`;
    if (refillAt > 0 && refillAt !== was.refillAt && Math.abs(refillAt - now - time) > 1e-4) return `перекат вернётся через ${(refillAt - now).toFixed(2)} с, по данным ${time.toFixed(2)}`;
    if (dodge.wait > 3) return `перекатов ${charges} из ${most}, а возврат не идёт`;
    return '';
  }

  /** Запас: каждый выстрел его тратит, удары вблизи, пойманный диск и время возвращают ровно по таблице. */
  function supply(s: Sim, events: readonly GameEvent[]): string {
    const h = s.w.hero, me = s.hero.actor(), family = s.hero.weapon('ranged')?.family ?? '', now = s.w.time, gun = data.ranged[family], was = ammo, air = flying(s);
    ammo = { ...was, left: h.ammo, max: h.ammoMax, flying: air, refillAt: h.ammoRefillAt };
    if (!(h.ammo >= 0) || h.ammo > h.ammoMax + EPS) return `в запасе ${h.ammo} из ${h.ammoMax}`;
    if (!gun || events.some((e) => e.type === 'equipped') || me.perks.some((p) => s.reg.perks[p.id]?.ammoGain || s.reg.perks[p.id]?.ammoSpend)) { ammo.owed = 0; return ''; }
    const due = was.refillAt > 0 && now >= was.refillAt - 2 * EPS ? 1 : 0, swings = events.filter((e) => e.type === 'touch' && e.actor === h.id && e.targets > 0).length, back = Math.max(0, was.flying - air), hunt = events.filter((e) => e.type === 'cue' && e.id === 'legend.good-hunt').length * data.legends['good-hunt'].numbers.ammo, gain = due + hunt + swings * gun.ammoPerSwing + (gun.mode === 'disc' ? 0 : back);
    const tale = `в запасе было ${was.left.toFixed(2)}, стало ${h.ammo.toFixed(2)}, положено за время и удары ${gain.toFixed(2)}`;
    // Диск не тратится, а улетает: запас вместе с летящими не растёт.
    if (h.ammo + (gun.mode === 'disc' ? air - was.flying : 0) > was.left + gain + 1e-4 && h.ammo > was.left + EPS) return tale;
    if (gun.mode === 'disc' && h.ammo + air > was.left + was.flying + gain + 1e-4) return `диск улетел даром: ${tale}`;
    if (gun.mode !== 'disc') {
      const shot = events.some((e) => { const o = e.type === 'shot' && e.owner === h.id && e.def === family ? s.w.shots.find((it) => it.id === e.shot) : null; return o === undefined || (!!o && !o.blow.secondary && !o.chain && o.data.second !== 1); });
      const cost = shot ? (gun.mode === 'beam' ? gun.time : 1 / gun.burst) : 0;
      // Очередь платит вся сразу за первый болт.
      // Возврат сверх полного запаса пропал или покрыл выстрел этого же шага: порядок не виден, поэтому верим цене, но не больше излишка.
      const least = Math.min(h.ammoMax, was.left + gain) - h.ammo, most = was.left + gain - h.ammo, owes = Math.max(-1, was.owed + cost - Math.max(least, Math.min(most, cost)));
      const free = owes > (gun.mode === 'beam' ? 3 * gun.time : 1.2);
      // Об одном долге говорим один раз.
      ammo.owed = free ? 0 : owes;
      if (free) return `выстрелы даром: не заплачено ${owes.toFixed(1)}, ${tale}`;
      ammo.wait = h.ammo < h.ammoMax - EPS && !h.ammoRefillAt ? was.wait + 1 : 0;
    } else ammo.wait = 0;
    if (h.ammoRefillAt > 0 && h.ammoRefillAt < now - 0.05) return `заряд не вернулся в срок: ждали в ${h.ammoRefillAt.toFixed(1)}, сейчас ${now.toFixed(1)}`;
    if (h.ammoRefillAt > 0 && h.ammoRefillAt !== was.refillAt && Math.abs(h.ammoRefillAt - now - AMMO.refill) > 2 * STEP) return `заряд вернётся через ${(h.ammoRefillAt - now).toFixed(1)} с, по данным ${AMMO.refill}`;
    if (ammo.wait > 3) return `в запасе ${h.ammo.toFixed(1)} из ${h.ammoMax}, а возврат не идёт`;
    return '';
  }

  /** Здоровье врагов растёт с Силой ровно по формуле. */
  function born(s: Sim, events: readonly GameEvent[]): string {
    for (const e of events) {
      const a = e.type === 'spawn' ? s.actor(e.actor) : null, row = a && data.foes[a.def];
      if (!a || !row || a.master || a.team !== 'foe' || (a.rank !== 'plain' && a.rank !== 'elite')) continue;
      const want = (a.rank === 'plain' ? row.hp : FOES.elite.health[a.weight]) * foeHealth(a.power);
      // Двойник рождается с долей здоровья, условия Бездны делают мелких слабее.
      if (a.maxHp > want * (1 + EPS) || (a.maxHp < want * 0.99 && a.rank === 'plain' && !s.w.run.conditions.length)) return `у ${a.def} силы ${a.power} здоровья ${a.maxHp.toFixed(1)}, по формуле ${want.toFixed(1)}`;
    }
    return '';
  }

  /** Попытки тратятся по одной, и герой возвращается. */
  function lives(s: Sim, events: readonly GameEvent[]): string {
    const { run } = s.w, was = tries, fell = events.find((e) => e.type === 'heroDown');
    tries = run.tries;
    if (fell?.type === 'heroDown' && (fell.triesLeft !== was - 1 || run.tries !== was - 1)) return `попыток было ${was}, после гибели ${run.tries}`;
    if (!fell && run.tries > was) return `попыток стало больше: ${was} и ${run.tries}`;
    down = s.hero.actor().hp > 0 || run.over ? 0 : down + 1;
    return down > (HERO.reviveDelay + 1) * 60 ? `герой лежит ${HERO.reviveDelay + 1} с и не встаёт` : '';
  }

  /** Погасшее уходит в конце шага, отжившее не остаётся, и всего не больше обычного. */
  function leaks(s: Sim, events: readonly GameEvent[]): string {
    const { w } = s, now = w.time;
    for (const [name, list] of [['врагов', w.actors], ['снарядов', w.shots], ['зон', w.zones], ['предметов', w.props], ['стен', w.walls], ['находок', w.drops], ['таймеров', w.timers]] as const) {
      const dead = (list as readonly { dead: boolean }[]).filter((o) => o.dead).length;
      if (dead) return `погасших ${name} осталось ${dead}`;
    }
    const old = w.timers.find((t) => t.at < now - 1) ?? w.zones.find((z) => z.until < now - 1);
    if (old) return `${old.def} отжил и не убран`;
    // Поле, что ходит за врагом (Вьюга, Фонарник), гаснет вместе с ним, от удара в этом шаге на шаг позже: это не утечка.
    const held = (id: Id): boolean => id !== w.hero.id && (s.actor(id)?.dead === false || events.some((e) => e.type === 'kill' && e.target === id));
    // «Каменное слово» держится до первого шага, «Волчья тень» до выстрела: срока у них нет по правилу.
    const long = w.zones.filter((z) => z.until > now + LONG && !held(z.follow) && !['legend.stone-word', 'legend.wolf-shadow'].includes(z.def)), own = s.map.spots.filter((p) => p.kind === 'zone').length;
    // Луч 4-3 лежит, пока стоит дверь куска: по отрезку от телескопа и от каждого зеркала. Лишний отрезок уже утечка.
    const beams = w.zones.filter((z) => z.def === BEAM).length, optics = w.props.filter((p) => !p.dead && (p.def === 'pass.mirror' || p.def === 'pass.telescope')).length;
    if (beams > optics) return `лучей ${beams}, а зеркал и телескопов ${optics}`;
    if (long.length > own) return `зон без срока ${long.length}, на карте их ${own}: ${long.at(-1)!.def}`;
    fallen = [...fallen.filter((at) => at > now - REMAINS), ...events.filter((e) => e.type === 'kill').map(() => now)];
    const fire = w.zones.filter((z) => z.def === 'elite.fire').length, n = w.zones.length - long.length - fire - beams + w.shots.length + w.timers.length, most = CROWD.more + CROWD.each * (w.actors.length + fallen.length) + (w.actors.some((a) => a.rank === 'boss') ? CROWD.boss : 0);
    if (fire > TRAIL) return `огненный след из ${fire} огней: обычно не больше ${TRAIL}`;
    if (n > most) return `зон ${w.zones.length}, снарядов ${w.shots.length}, таймеров ${w.timers.length} на ${w.actors.length} живых и ${fallen.length} павших: обычно не больше ${most}`;
    for (const p of s.hero.actor().perks) if (BUFFS[p.id] && p.data.until > now + BUFFS[p.id] + STEP) return `${p.id} ещё ${(p.data.until - now).toFixed(1)} с, по данным ${BUFFS[p.id]}`;
    // Перевернули снова, пока шли («Созвездие лиса»): срок с начала.
    sand = w.env.foeTempo < 1 ? (events.some((e) => e.type === 'artifact' && e.id === 'hourglass') ? 1 : sand + 1) : 0;
    return sand > (A.hourglass.numbers.time + 0.1) * 60 ? `песочные часы идут ${(sand / 60).toFixed(1)} с, по данным ${A.hourglass.numbers.time}` : '';
  }

  return {
    /** Мир сменился или вернулся из файла: прежние числа не в счёт. */
    enter,
    command,
    after(s: Sim, events: readonly GameEvent[]): Fault {
      if (s !== world || s.w.tick !== tick + 1) { enter(s); return null; }
      tick = s.w.tick;
      const checks: [NonNullable<Fault>['kind'], string][] = [
        ['cooldown', cooldowns(s, events) || rolls(s, events)], ['ammo', supply(s, events)], ['heal', heals.check(s, events)], ['damage', blows.check(s, events) || born(s, events)],
        ['outside', motion.walls(s, events)], ['speed', motion.speed(s, events) || motion.beats(s, events)], ['tries', lives(s, events)], ['leak', leaks(s, events)], ['idle', motion.frozen(s)],
      ];
      const bad = checks.find(([, what]) => what);
      return bad ? { kind: bad[0], what: bad[1] } : null;
    },
  };
}
