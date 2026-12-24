import type { Sim } from '../../src/core/api.ts';
import type { GameEvent } from '../../src/core/events.ts';
import { hypot } from '../../src/core/math.ts';
import type { Actor, Id } from '../../src/core/types.ts';
import { within } from '../../src/data/worlds/place.ts';
import { checkNumbers } from '../../src/app/save/world.ts';
import { fingerprint, loadSim } from '../../src/sim/sim.ts';
import type { Deed, Watch } from './game.ts';
import { differ, makeLedger } from './ledger.ts';
import type { Fault } from './ledger.ts';
import { makeRooms } from './rooms.ts';
import { makeRules } from './rules.ts';
import { options } from './scene.ts';
import type { Plan } from './scene.ts';
import type { Turn } from './words.ts';

/**
 * Что ловит сторож: NaN; за картой и сквозь стены; стоит; вечный бой; не дошёл за предел времени; вещи; угольки; опыт; награда;
 * принята запретная команда; здоровье; перезарядки; запас; урон, состояния и защита от них; скорость и замах; попытки; ход уровня; враг замер; погасшее копится;
 * выход с возвратом изменил игру; загруженная копия разошлась; ошибка в коде; шаг завис; запись разошлась с игрой.
 */
export type Kind = 'nan' | 'outside' | 'stuck' | 'endless' | 'late' | 'items' | 'embers' | 'xp' | 'reward' | 'rules' | 'heal' | 'cooldown' | 'ammo' | 'damage' | 'speed' | 'tries' | 'room' | 'idle' | 'leak' | 'resume' | 'save' | 'crash' | 'hang' | 'record';
export interface Found { kind: Kind; step: number; what: string; stack: string }

/** Пределы, с: стоит на месте; бой без единого события, которое его двигает. Хулигану на месте стоять можно дольше. */
const STUCK = 60, IDLER = 150, ENDLESS = 300, LONG = 120;
/** Полная проверка чисел раз в столько шагов; сколько шагов копия мира идёт рядом. */
const DEEP = 300, BESIDE = 90;
/** Сдвинуло дело: стоять при этом не стыдно. */
const MOVES = new Set(['pickup', 'prop', 'wave', 'travel', 'beacon', 'equipped', 'revive', 'heroDown', 'embers']);
const TURNS = new Set(['kill', 'heroDown', 'phase', 'bossEnd', 'travel', 'beacon', 'runOver']);
/** Эти враги героя не видят: в бою не участвуют. */
const AWAY = new Set(['idle', 'sleep', 'home']);

const big = (a: Actor): boolean => a.rank === 'guard' || a.rank === 'boss';

/** Те, с кем идёт бой: видят героя или рядом с ним. Ближние первыми. */
function foesOf(s: Sim): string {
  const me = s.hero.actor(), far = (a: Actor): number => hypot(a.x - me.x, a.z - me.z);
  const list = s.w.actors.filter((a) => a.team === 'foe' && !a.dead && (!AWAY.has(a.ai.state) || far(a) < 6)).sort((a, b) => far(a) - far(b));
  return list.slice(0, 5).map((a) => `${a.def}#${a.id} ${a.ai.state} ${Math.ceil(a.hp)}/${Math.ceil(a.maxHp)} в ${far(a).toFixed(1)} м${a.wardUntil > s.w.time ? ', неуязвим' : ''}`).join('; ') || 'рядом никого, бой держит сам герой';
}

/** Смотрит на мир после каждого действия и ничего в нём не меняет. */
export function makeGuard(plan: Plan) {
  const ledger = makeLedger(), rules = makeRules(), rooms = makeRooms();
  let s: Sim | null = null, x = 0, z = 0, since = 0, fight = 0, calm = 0, clock = 0, early: Fault = null;
  /** Долгие бои с одним врагом, ранен он или нет: не ошибка, а сведение для баланса. */
  const duels = new Map<Id, { def: string; time: number; low: number }>(), long: { def: string; seconds: number }[] = [];
  let beside: { s: Sim; from: Sim; left: number } | null = null, held: { hp: number; flash: number; ammo: number; big: boolean; foes: Map<Id, number> } | null = null;

  const watch: Watch = {
    before(what, now): void {
      if (early) return;
      ledger.before(what, now);
      if (what === 'reload') held = { hp: now.hero.actor().hp, flash: now.w.hero.flash, ammo: now.w.hero.ammo, big: now.w.actors.some(big), foes: new Map(now.w.actors.map((a) => [a.id, a.hp])) };
    },
    after(d: Deed): void {
      if (early) return;
      early = ledger.after(d) ?? (d.what === 'reload' ? returned(d.s) : null);
      if (d.what === 'command') early ??= rules.command(d.s);
      if (d.what === 'step') early ??= rules.after(d.s, d.events) ?? rooms.after(d.s, d.events);
      if (d.what === 'reload' || d.what === 'travel') { const same = d.what === 'reload'; rules.enter(d.s, same); rooms.enter(same); }
    },
  };

  /** После выхода с возвратом всё как было. Бой с боссом начинается заново, и набранное в нём отнимают: стать меньше можно, больше нельзя. */
  function returned(now: Sim): Fault {
    const me = now.hero.actor(), h = now.w.hero;
    for (const [name, was, is] of [['здоровье', held!.hp, me.hp], ['вспышка', held!.flash, h.flash], ['запас', held!.ammo, h.ammo]] as const) if (is > was + 1e-6 || (!held!.big && is < was - 1e-6)) return { kind: 'resume', what: `${name} до выхода ${was.toFixed(1)}, после возврата ${is.toFixed(1)}` };
    for (const a of now.w.actors) { const was = held!.foes.get(a.id); if (was !== undefined && a.id !== me.id && !big(a) && a.hp !== was) return { kind: 'resume', what: `у ${a.def} до выхода ${was.toFixed(1)} здоровья, после возврата ${a.hp.toFixed(1)}` }; }
    return null;
  }

  /** Кого-то из бойцов ранили сильнее прежнего: бой движется. */
  function duel(now: Sim, fresh: boolean): boolean {
    let moved = false;
    if (fresh) duels.clear();
    const alive = new Set<Id>();
    for (const a of now.w.actors) {
      if (a.team !== 'foe' || a.dead || a.hp >= a.maxHp) continue;
      alive.add(a.id);
      const d = duels.get(a.id);
      if (!d) { duels.set(a.id, { def: a.def, time: 0, low: a.hp }); moved = true; } else if (a.hp < d.low - a.maxHp * 0.001) { d.low = a.hp; moved = true; }
      if (d && !AWAY.has(a.ai.state) && now.hero.inCombat()) d.time += 1 / 60;
    }
    for (const [id, d] of duels) if (!alive.has(id)) { duels.delete(id); if (d.time > LONG) long.push({ def: d.def, seconds: Math.round(d.time) }); }
    return moved;
  }

  function check(now: Sim, events: readonly GameEvent[], step: number): Fault {
    const me = now.hero.actor(), fresh = now !== s;
    clock += 1 / 60;
    for (const a of now.w.actors) if (!Number.isFinite(a.x + a.z + a.hp + a.vx + a.vz + a.face + a.kx + a.kz)) return { kind: 'nan', what: `${a.def}: x ${a.x}, z ${a.z}, hp ${a.hp}, v ${a.vx} ${a.vz}` };
    for (const list of [now.w.shots, now.w.zones]) for (const o of list) if (!Number.isFinite(o.x + o.z)) return { kind: 'nan', what: `${o.def}: x ${o.x}, z ${o.z}` };
    if (!Number.isFinite(now.w.hero.flash + now.w.hero.ammo)) return { kind: 'nan', what: `вспышка ${now.w.hero.flash}, запас ${now.w.hero.ammo}` };
    if (step % DEEP === 0) try { checkNumbers(now.w, ''); } catch (e) { return { kind: 'nan', what: (e as Error).message }; }

    const b = now.map.bounds;
    for (const a of now.w.actors) if (!a.dead && (a.x < b.x0 - 1 || a.x > b.x1 + 1 || a.z < b.z0 - 1 || a.z > b.z1 + 1)) return { kind: 'outside', what: `${a.def} в (${a.x}, ${a.z}), карта ${b.x0}…${b.x1} на ${b.z0}…${b.z1}` };
    if (now.map.pieces.length && !now.map.pieces.some((it) => within(it, me.x, me.z, -1))) return { kind: 'outside', what: `герой вне кусков карты: (${me.x}, ${me.z})` };
    if (early) return early;

    if (fresh || hypot(me.x - x, me.z - z) > 2 || events.some((e) => MOVES.has(e.type) || (e.type === 'hit' && e.source === me.id && e.amount > 0))) { x = me.x; z = me.z; since = clock; }
    const limit = plan.bot === 'hooligan' ? IDLER : STUCK;
    if (clock - since > limit) return { kind: 'stuck', what: `${limit} с у (${me.x.toFixed(1)}, ${me.z.toFixed(1)}), ${now.w.run.level}` };
    if (now.hero.inCombat()) { fight += 1 / 60; calm = 0; } else if ((calm += 1 / 60) > 5) fight = 0;
    if (duel(now, fresh) || fresh || events.some((e) => TURNS.has(e.type))) fight = 0;
    if (fight > ENDLESS) return { kind: 'endless', what: `${ENDLESS} с боя без убитых, раненых и гибелей: ${foesOf(now)}` };

    if (beside && beside.from === now) {
      if (--beside.left <= 0) {
        const same = fingerprint(beside.s) === fingerprint(now), what = same ? '' : differ(JSON.parse(beside.s.save()), JSON.parse(now.save())) || 'только порядок полей';
        beside = null;
        if (!same) return { kind: 'save', what: `загруженная копия разошлась за ${BESIDE} шагов: ${what}` };
      }
    } else beside = null;
    s = now;
    return null;
  }

  return {
    watch,
    /** Находку записали и играют дальше: сверки по действиям продолжаются. */
    forgive(): void { early = null; },
    /** Перед ходом: копия делает тот же ход. */
    before(now: Sim, turn: Turn, step: number): void {
      if (plan.twin && step % (plan.twin * 60) === plan.twin * 30) beside = { s: loadSim(now.save(), options()), from: now, left: BESIDE };
      if (!beside) return;
      if (beside.from !== now || turn.ops.some((o) => o.op === 'reload')) { beside = null; return; }
      for (const o of turn.ops) if (o.op === 'command') beside.s.command(o.c);
      beside.s.step(turn.input);
    },
    after(now: Sim, events: readonly GameEvent[], step: number): Found | null {
      const f = check(now, events, step);
      return f && { ...f, step, stack: '' };
    },
    /** Бои с одним врагом дольше двух минут. */
    get long(): readonly { def: string; seconds: number }[] { return [...long, ...[...duels.values()].filter((d) => d.time > LONG).map((d) => ({ def: d.def, seconds: Math.round(d.time) }))]; },
    /** Мир упал: что успели заметить до этого, важнее. */
    get early(): Fault { return early; },
  };
}
