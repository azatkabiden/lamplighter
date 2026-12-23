import type { Sim } from '../../src/core/api.ts';
import type { EventMap, GameEvent } from '../../src/core/events.ts';
import type { PerkBehaviour } from '../../src/core/hooks.ts';
import { hypot } from '../../src/core/math.ts';
import type { Actor, Id } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { foeDamage, foeHealth, growth, RARITY } from '../../src/data/formulas.ts';
import { AMMO, COMBAT, FLASH, FOES, HERO } from '../../src/data/rules.ts';
import { makeGrid } from '../../src/sim/nav/grid.ts';
import type { Grid } from '../../src/sim/nav/grid.ts';
import type { Fault } from './ledger.ts';

/** Правила боя по данным. Всё ниже сверяется после каждого шага и мир не трогает. */

const CAP = COMBAT.caps, ROLL = HERO.dodge, EPS = 1e-6;
/** Выстрелов подряд без траты запаса; ударов подряд, из которых ни один не сошёлся с формулой: по врагам и по герою. */
const FREE_SHOTS = 25, WRONG = { hero: 40, foe: 25 };
/** Сколько враг может стоять рядом с героем не двигаясь, страж и босс дольше, с. */
const FROZEN = { foe: 10, boss: 20 }, NEAR = 5;
/** Больше стольких зон, снарядов, таймеров и находок сразу не бывает: врагов на поле не больше 40. */
const CROWD = 600;
/** Спад по толпе: шестому и дальше меньше. */
const SPREAD = [1, 2, 3, 4, 5, 6].map((n) => Math.max(COMBAT.area.min, 1 - COMBAT.area.falloff * (n - 1)));
const N = { x: 0, z: 0 };

type Hit = EventMap['hit'];
const wears = (a: Actor, id: string): boolean => a.perks.some((p) => p.id === id);

export function makeRules() {
  let world: Sim | null = null, grid: Grid;
  let hp = 0, maxHp = 0, tries = 0, tick = 0, down = 0, flash = 0;
  let dodge = { charges: 0, refillAt: 0, wait: 0 }, ammo = { left: 0, shots: 0, wait: 0 };
  /** До какого времени заняты зелье, вспышка и артефакты. */
  const ready = new Map<string, number>();
  const heals: { tick: number; hit: number; all: number }[] = [];
  /** Сила и прибавки врагов: удар мог дойти уже после гибели. */
  const foes = new Map<Id, { power: number; damage: number }>();
  const still = new Map<Id, { x: number; z: number; face: number; hp: number; since: number; heroX: number; heroZ: number }>();
  const wrong = { hero: 0, foe: 0 };

  function enter(s: Sim): void {
    world = s;
    grid = makeGrid(s, s.map);
    const me = s.hero.actor(), h = s.w.hero;
    hp = me.hp; maxHp = me.maxHp; tries = s.w.run.tries; tick = s.w.tick; down = 0; flash = h.flash;
    dodge = { charges: h.dodge.charges, refillAt: h.dodge.refillAt, wait: 0 };
    ammo = { left: h.ammo, shots: 0, wait: 0 };
    ready.clear(); foes.clear(); still.clear(); heals.length = 0;
    for (const [key, c] of Object.entries(s.w.cooldowns)) ready.set(key, c.ready);
  }

  /** Перезарядки: срок по данным, раньше срока не сработало. */
  function cooldowns(s: Sim, events: readonly GameEvent[]): string {
    const { w } = s, now = w.time, least = 1 - CAP.cooldown;
    const span = (key: string, base: number, used: boolean, low = least): string => {
      const c = w.cooldowns[key], prev = ready.get(key) ?? 0, len = c ? c.ready - c.from : 0;
      if (used && prev > now + EPS) return `${key} сработало за ${(prev - now).toFixed(1)} с до готовности`;
      if (used && len < base * low - EPS) return `${key} перезаряжается ${len.toFixed(1)} с, по данным ${base}`;
      if (len > base + EPS) return `${key} перезаряжается ${len.toFixed(1)} с, по данным ${base}`;
      if (c) ready.set(key, c.ready);
      return '';
    };
    const drank = events.find((e) => e.type === 'potion'), lit = events.some((e) => e.type === 'flash');
    // Привал возвращает зелье сразу: шаг, где пили и отдыхали вместе, не судим.
    if (events.some((e) => e.type === 'rest')) { ready.delete('potion'); return ''; }
    const potion = data.potions[drank?.type === 'potion' ? drank.id : w.profile.potion];
    let bad = span('potion', drank ? potion.numbers.cooldown : Math.max(...Object.values(data.potions).map((p) => p.numbers.cooldown)), !!drank) || span('flash', FLASH.every, lit, 1);
    if (lit && flash < FLASH.cost - EPS) bad ||= `вспышка сработала с зарядом ${flash.toFixed(1)}`;
    for (const e of events) if (e.type === 'artifact') bad ||= span(`artifact:${e.id}`, data.artifacts[e.id].cooldown, true);
    for (const id of w.profile.artifactSlots) if (id) bad ||= span(`artifact:${id}`, data.artifacts[id].cooldown, false);
    flash = w.hero.flash;
    const top = FLASH.cost * (1 + s.hero.actor().mods.flashFlat);
    if (!(flash >= 0) || flash > top + EPS) bad ||= `заряд вспышки ${flash}, предел ${top}`;
    return bad;
  }

  /** Перекаты: тратятся по одному и возвращаются в срок. */
  function rolls(s: Sim, events: readonly GameEvent[]): string {
    const { charges, refillAt } = s.w.hero.dodge, me = s.hero.actor(), now = s.w.time, most = ROLL.charges + me.mods.dodgeFlat, was = dodge;
    const rolled = events.some((e) => e.type === 'dodge' && e.actor === me.id), back = was.refillAt > 0 && now >= was.refillAt - EPS ? 1 : 0;
    dodge = { charges, refillAt, wait: charges < most && !refillAt ? was.wait + 1 : 0 };
    if (charges < 0 || charges > most + EPS) return `перекатов ${charges}, предел ${most}`;
    if (rolled && !wears(me, 'artifact.owl-feather') && charges > was.charges - 1 + back) return `перекат не потратился: было ${was.charges}, стало ${charges}`;
    if (refillAt > 0 && refillAt < now - 0.05) return `перекат не вернулся в срок: ждали в ${refillAt.toFixed(1)}, сейчас ${now.toFixed(1)}`;
    if (refillAt - now > ROLL.refill + EPS) return `перекат вернётся через ${(refillAt - now).toFixed(1)} с, по данным ${ROLL.refill}`;
    if (dodge.wait > 3) return `перекатов ${charges} из ${most}, а возврат не идёт`;
    return '';
  }

  /** Запас: выстрелы его тратят, время возвращает. */
  function supply(s: Sim, events: readonly GameEvent[]): string {
    const h = s.w.hero, family = s.hero.weapon('ranged')?.family ?? '', now = s.w.time, gun = data.ranged[family];
    if (!(h.ammo >= 0) || h.ammo > h.ammoMax + EPS) return `в запасе ${h.ammo} из ${h.ammoMax}`;
    if (h.ammo < ammo.left - EPS || events.some((e) => e.type === 'equipped')) ammo.shots = 0;
    else for (const e of events) if (e.type === 'shot' && e.owner === h.id && e.def === family) ammo.shots++;
    ammo.left = h.ammo;
    // Летящие диски занимают место в запасе: у них возврат стоит, пока диск не вернулся.
    ammo.wait = gun && gun.mode !== 'disc' && h.ammo < h.ammoMax - EPS && !h.ammoRefillAt ? ammo.wait + 1 : 0;
    if (ammo.shots > FREE_SHOTS) return `${ammo.shots} выстрелов подряд, запас всё ${h.ammo.toFixed(1)} из ${h.ammoMax}`;
    if (h.ammoRefillAt > 0 && h.ammoRefillAt < now - 0.05) return `заряд не вернулся в срок: ждали в ${h.ammoRefillAt.toFixed(1)}, сейчас ${now.toFixed(1)}`;
    if (h.ammoRefillAt - now > AMMO.refill + EPS) return `заряд вернётся через ${(h.ammoRefillAt - now).toFixed(1)} с, по данным ${AMMO.refill}`;
    if (ammo.wait > 3) return `в запасе ${h.ammo.toFixed(1)} из ${h.ammoMax}, а возврат не идёт`;
    return '';
  }

  /** Здоровье героя меняют только удары и лечение, которые объявлены, и лечение не выше пределов. */
  function health(s: Sim, events: readonly GameEvent[]): string {
    const me = s.hero.actor(), was = hp, top = maxHp;
    for (const a of s.w.actors) if (a.hp > a.maxHp * (1 + EPS)) return `у ${a.def} здоровья ${a.hp.toFixed(1)} из ${a.maxHp.toFixed(1)}`;
    hp = me.hp; maxHp = me.maxHp;
    let gain = 0, hurt = 0, hitHeal = 0, all = 0;
    for (const e of events) {
      if (e.type === 'hit' && e.target === me.id) hurt += e.amount;
      if (e.type === 'heal' && e.target === me.id) { gain += e.amount; if (e.why === 'hit') hitHeal += e.amount; if (e.why !== 'potion' && e.why !== 'rest') all += e.amount; }
    }
    if (all > 0) heals.push({ tick: s.w.tick, hit: hitHeal / me.maxHp, all: all / me.maxHp });
    while (heals.length && heals[0].tick <= s.w.tick - 60) heals.shift();
    const sum = heals.reduce((v, h) => ({ hit: v.hit + h.hit, all: v.all + h.all }), { hit: 0, all: 0 });
    if (sum.all > CAP.heal * 1.001) return `за секунду вылечено ${(sum.all * 100).toFixed(1)}% здоровья, предел ${CAP.heal * 100}%`;
    if (sum.hit > CAP.hitHeal * 1.001) return `ударами за секунду вылечено ${(sum.hit * 100).toFixed(1)}%, предел ${CAP.hitHeal * 100}%`;
    if (top !== maxHp || events.some((e) => e.type === 'revive' || e.type === 'heroDown' || e.type === 'equipped' || (e.type === 'kill' && e.target === me.id))) return '';
    return Math.abs(hp - (was + gain - hurt)) > maxHp * 1e-5 ? `было ${was.toFixed(2)}, вылечено ${gain.toFixed(2)}, ранено ${hurt.toFixed(2)}, стало ${hp.toFixed(2)}` : '';
  }

  /** Прибавки «по условию»: семейство и чары. Сработать могла любая часть, поэтому здесь все суммы. */
  function bonuses(me: Actor, kind: Hit['kind']): number[] {
    let sums = [0];
    for (const p of me.perks) {
      const [group, id] = p.id.split('.'), charm = group === 'charm' ? data.charms[id] : null;
      const plus = charm ? (charm.slot === kind ? charm.levels.damage?.[p.level - 1] : 0) : group === 'family' && kind === 'melee' ? data.melee[id]?.numbers.bonus : 0;
      if (plus) sums = [...new Set([...sums, ...sums.map((v) => v + plus)])];
    }
    return sums;
  }

  /** Урон удара по формуле: база × рост × прибавки, во всех допустимых видах. null — такой удар здесь не посчитать. */
  function wanted(s: Sim, e: Hit, target: Actor): number[] | null {
    const armor = 1 - Math.max(-1, Math.min(CAP.taken, target.mods.taken));
    // Свет мог повесить сам удар или он погас сразу после: годится и с ним, и без него.
    const lit = [1, 1 + data.statuses.light.power], wide = (list: number[], kind: Hit['kind']): number[] => [...new Set(list)].filter((v) => v > 0).flatMap((v) => bonuses(s.hero.actor(), kind).flatMap((b) => lit.map((k) => v * armor * (1 + b) * k)));
    if (e.target === s.w.hero.id) {
      const row = data.attacks[e.tag], from = foes.get(e.source);
      return row?.damage && from && (e.kind === 'melee' || e.kind === 'ranged') ? [row.damage * foeDamage(from.power) * (1 + from.damage) * armor] : null;
    }
    const me = s.hero.actor(), melee = s.hero.weapon('melee'), ranged = s.hero.weapon('ranged');
    if (e.kind === 'melee' && melee && e.tag === melee.family) {
      const { hits, numbers } = data.melee[melee.family], k = growth(melee.power) * RARITY[melee.rarity] * (numbers.now ?? 1) * (1 + Math.min(CAP.damage, me.mods.damage + me.mods.meleeDamage + me.mods.areaDamage));
      return wide(hits.filter((_, i) => (i === hits.length - 1) === e.last).map((h) => h.damage * k), 'melee');
    }
    if (e.kind === 'ranged' && ranged && e.tag === ranged.family) {
      const f = data.ranged[ranged.family], k = growth(ranged.power) * RARITY[ranged.rarity] * (1 + Math.min(CAP.damage, me.mods.damage + me.mods.rangedDamage));
      return wide([f.damage * k, f.drawnDamage * k], 'ranged');
    }
    return null;
  }

  /** Удар вблизи, где все прибавки известны: он обязан сойтись с формулой сразу. */
  function simple(s: Sim, e: Hit, target: Actor): boolean {
    const from = s.actor(e.source), bends = (a: Actor, hooks: readonly (keyof PerkBehaviour)[]): boolean => a.perks.some((p) => !/^(charm|family)\./.test(p.id) && hooks.some((h) => s.reg.perks[p.id]?.[h]));
    return !!from && e.kind === 'melee' && !bends(from, ['dealing', 'swingStart', 'swingTouch']) && !bends(target, ['taking']);
  }

  /** Один удар могут менять чары и свойства, но за много ударов подряд часть обязана сойтись с формулой точно. */
  function damage(s: Sim, events: readonly GameEvent[]): string {
    for (const a of s.w.actors) if (a.team === 'foe') foes.set(a.id, { power: a.power, damage: a.mods.damage });
    for (const e of events) {
      if (e.type === 'spawn') {
        const a = s.actor(e.actor), row = data.foes[e.def];
        if (a && row && a.rank === 'plain' && !a.master && a.maxHp > row.hp * foeHealth(a.power) * (1 + EPS)) return `у ${a.def} силы ${a.power} здоровья ${a.maxHp.toFixed(1)}, по формуле ${(row.hp * foeHealth(a.power)).toFixed(1)}`;
        if (a && row && a.rank === 'elite' && !a.master && a.maxHp > FOES.elite.health[a.weight] * foeHealth(a.power) * (1 + EPS)) return `у элитного ${a.def} здоровья ${a.maxHp.toFixed(1)}, по формуле ${(FOES.elite.health[a.weight] * foeHealth(a.power)).toFixed(1)}`;
      }
      if (e.type !== 'hit' || e.secondary) continue;
      const target = s.actor(e.target), side = e.target === s.w.hero.id ? 'hero' : 'foe';
      // Добитый и остановленный порогом фазы теряет меньше, чем весил удар; щит спереди держит свою долю, у боссов своя броня.
      if (!target || target.rank === 'boss' || target.rank === 'guard' || events.some((b) => b.type === 'blocked' && b.target === e.target) || target.dead || target.hp <= Math.max(0, target.hpFloor) + EPS) continue;
      const want = wanted(s, e, target);
      if (!want) continue;
      const got = (e.amount + e.absorbed) / (e.crit ? Math.min(CAP.critMul, COMBAT.critMul + (side === 'foe' ? s.hero.actor().mods.critMul : 0)) : 1);
      if (want.some((v) => Math.abs(got / v - 1) < 0.005)) { wrong[side] = 0; continue; }
      const say = `${e.tag} по ${target.def} ${got.toFixed(2)}, по формуле ${want.map((v) => v.toFixed(2)).join(' или ')}`;
      if (simple(s, e, target) && !want.some((v) => SPREAD.some((k) => Math.abs(got / v / k - 1) < 0.005))) return say;
      if (++wrong[side] > WRONG[side]) return `${wrong[side]} ударов подряд не сходятся: ${say}`;
    }
    return '';
  }

  /** Удар врага сквозь стену: ни середины, ни боков героя из середины удара не видно. */
  function walls(s: Sim, events: readonly GameEvent[]): string {
    for (const e of events) {
      const row = e.type === 'hit' && e.target === s.w.hero.id && !e.secondary ? s.reg.attacks[e.tag] : null;
      if (e.type !== 'hit' || !row?.blow || !row.warn || row.touch || row.ground || row.atTarget) continue;
      const a = s.actor(e.source);
      if (!a || a.drive) continue;
      const dx = e.x - a.x, dz = e.z - a.z, d = hypot(dx, dz), k = d > 0 ? (0.8 * HERO.radius) / d : 0;
      if (![0, k, -k].some((n) => grid.ray(a.x, a.z, e.x - dz * n, e.z + dx * n, true, N) === 1)) return `${e.tag} из (${a.x.toFixed(1)}, ${a.z.toFixed(1)}) в (${e.x.toFixed(1)}, ${e.z.toFixed(1)}) сквозь стену`;
    }
    const me = s.hero.actor();
    if (me.layer !== 'ground' || me.platform || (me.x === me.px && me.z === me.pz)) return '';
    return grid.ray(me.px, me.pz, me.x, me.z, true, N) < 1 ? `герой прошёл сквозь стену из (${me.px.toFixed(1)}, ${me.pz.toFixed(1)}) в (${me.x.toFixed(1)}, ${me.z.toFixed(1)})` : '';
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

  /** Погасшее уходит в конце шага, отжившее не остаётся. */
  function leaks(s: Sim): string {
    const { w } = s;
    for (const [name, list] of [['врагов', w.actors], ['снарядов', w.shots], ['зон', w.zones], ['предметов', w.props], ['стен', w.walls], ['находок', w.drops], ['таймеров', w.timers]] as const) {
      const dead = (list as readonly { dead: boolean }[]).filter((o) => o.dead).length;
      if (dead) return `погасших ${name} осталось ${dead}`;
    }
    const old = w.timers.find((t) => t.at < w.time - 1) ?? w.zones.find((z) => z.until < w.time - 1);
    if (old) return `${old.def} отжил и не убран`;
    const n = w.zones.length + w.shots.length + w.timers.length + w.drops.length;
    return n > CROWD ? `зон ${w.zones.length}, снарядов ${w.shots.length}, таймеров ${w.timers.length}, находок ${w.drops.length}` : '';
  }

  /** Живой враг рядом с героем не стоит столбом. Раз в 10 шагов: точнее не нужно. */
  function frozen(s: Sim): string {
    const { w } = s, me = s.hero.actor(), now = w.time;
    if (w.tick % 10) return '';
    if (w.run.over || me.hp <= 0 || me.hidden) { still.clear(); return ''; }
    const alive = new Set<Id>();
    for (const a of w.actors) {
      const big = a.rank === 'guard' || a.rank === 'boss', known = big ? !!s.reg.bosses[a.def] : !!s.reg.mobs[a.def];
      if (a.team !== 'foe' || !known || a.layer !== 'ground' || a.tempo === 0 || a.action || a.drive || a.wardUntil > now || a.data.peace || hypot(a.x - me.x, a.z - me.z) > (big ? NEAR * 2 : NEAR) || grid.ray(a.x, a.z, me.x, me.z, true, N) < 1) continue;
      alive.add(a.id);
      const was = still.get(a.id);
      // Страж поворачивается, даже когда думать перестал.
      if (!was || hypot(a.x - was.x, a.z - was.z) > 0.05 || (!big && Math.abs(a.face - was.face) > 0.02)) { still.set(a.id, { x: a.x, z: a.z, face: a.face, hp: a.hp, since: now, heroX: me.x, heroZ: me.z }); continue; }
      if (now - was.since > (big ? FROZEN.boss : FROZEN.foe)) return `${a.def} стоит ${(now - was.since).toFixed(0)} с в ${hypot(a.x - me.x, a.z - me.z).toFixed(1)} м от героя, состояние ${a.ai.state}`;
    }
    for (const id of still.keys()) if (!alive.has(id)) still.delete(id);
    return '';
  }

  return {
    /** Мир сменился или вернулся из файла: прежние числа не в счёт. */
    enter,
    after(s: Sim, events: readonly GameEvent[]): Fault {
      if (s !== world || s.w.tick !== tick + 1) { enter(s); return null; }
      tick = s.w.tick;
      const checks: [NonNullable<Fault>['kind'], string][] = [
        ['cooldown', cooldowns(s, events) || rolls(s, events)], ['ammo', supply(s, events)], ['heal', health(s, events)], ['damage', damage(s, events)],
        ['outside', walls(s, events)], ['tries', lives(s, events)], ['leak', leaks(s)], ['idle', frozen(s)],
      ];
      const bad = checks.find(([, what]) => what);
      return bad ? { kind: bad[0], what: bad[1] } : null;
    },
  };
}
