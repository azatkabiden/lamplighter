import type { Sim } from '../../src/core/api.ts';
import type { GameEvent } from '../../src/core/events.ts';
import { hypot } from '../../src/core/math.ts';
import { within } from '../../src/data/worlds/place.ts';
import { checkNumbers } from '../../src/app/save/world.ts';
import { fingerprint } from '../../src/sim/sim.ts';
import { loadSim } from '../../src/sim/sim.ts';
import { options } from './scene.ts';
import type { Plan } from './scene.ts';
import type { Turn } from './words.ts';

/** Что ловит сторож. */
export type Kind = 'nan' | 'outside' | 'stuck' | 'endless' | 'items' | 'embers' | 'crash' | 'save';
export interface Found { kind: Kind; step: number; what: string; stack: string }

/** Пределы, с: стоит на месте; бой без единого события, которое его двигает. Хулигану на месте стоять можно дольше. */
const STUCK = 60, IDLER = 150, ENDLESS = 300;
/** Полная проверка чисел раз в столько шагов; сколько шагов копия мира идёт рядом. */
const DEEP = 300, BESIDE = 90;
/** Сдвинуло дело: стоять при этом не стыдно. */
const MOVES = new Set(['pickup', 'prop', 'wave', 'travel', 'beacon', 'equipped', 'revive', 'heroDown', 'embers']);
const TURNS = new Set(['kill', 'heroDown', 'phase', 'bossEnd', 'travel', 'beacon', 'runOver']);

/** Смотрит на мир после каждого шага и ничего в нём не меняет. */
export function makeGuard(plan: Plan) {
  let s: Sim | null = null, embers = 0, items = new Set<string>(), x = 0, z = 0, since = 0, fight = 0, calm = 0, clock = 0;
  let beside: { s: Sim; from: Sim; left: number } | null = null;
  const lists = (s: Sim): string[] => { const p = s.w.profile; return [...p.bag, ...p.chest, ...p.wagon].map((it) => it.uid); };

  function check(now: Sim, events: readonly GameEvent[], turn: Turn, step: number): { kind: Kind; what: string } | null {
    const p = now.w.profile, me = now.hero.actor(), fresh = now !== s;
    clock += 1 / 60;
    for (const a of now.w.actors) if (!Number.isFinite(a.x + a.z + a.hp + a.vx + a.vz + a.face + a.kx + a.kz)) return { kind: 'nan', what: `${a.def}: x ${a.x}, z ${a.z}, hp ${a.hp}, v ${a.vx} ${a.vz}` };
    for (const list of [now.w.shots, now.w.zones]) for (const o of list) if (!Number.isFinite(o.x + o.z)) return { kind: 'nan', what: `${o.def}: x ${o.x}, z ${o.z}` };
    if (step % DEEP === 0) try { checkNumbers(now.w, ''); } catch (e) { return { kind: 'nan', what: (e as Error).message }; }

    // Угольки: сколько стало, столько и объявлено.
    const told = events.reduce((v, e) => v + (e.type === 'embers' ? e.amount : 0), 0);
    if (s && p.embers !== embers + told) return { kind: 'embers', what: `было ${embers}, объявлено ${told}, стало ${p.embers}` };
    if (!(p.embers >= 0) || !Number.isInteger(p.embers)) return { kind: 'embers', what: `угольков ${p.embers}` };
    embers = p.embers;

    const uids = lists(now), set = new Set(uids);
    if (set.size !== uids.length) return { kind: 'items', what: `вещь в двух местах: ${uids.find((u, i) => uids.indexOf(u) !== i)}` };
    for (const [slot, uid] of Object.entries(p.worn)) if (!p.bag.some((it) => it.uid === uid && it.slot === slot)) return { kind: 'items', what: `надетой вещи ${slot} ${uid} нет в сумке` };
    if (s && (set.size !== items.size || uids.some((u) => !items.has(u)))) {
      const bought = turn.ops.some((o) => o.op === 'command' && o.c.type === 'buy'), given = events.flatMap((e) => (e.type === 'pickup' && e.item ? [e.item.uid] : e.type === 'equipped' ? [e.uid] : []));
      for (const u of uids) if (!items.has(u) && !given.includes(u) && !bought) return { kind: 'items', what: `вещь ${u} появилась из ничего` };
      const melted = events.some((e) => (e.type === 'embers' && (e.why === 'scrap' || e.why === 'transfer')) || (e.type === 'cue' && e.id === 'loot.transfer'));
      for (const u of items) if (!set.has(u) && !melted) return { kind: 'items', what: `вещь ${u} пропала` };
    }
    items = set;

    const b = now.map.bounds;
    for (const a of now.w.actors) if (!a.dead && (a.x < b.x0 - 1 || a.x > b.x1 + 1 || a.z < b.z0 - 1 || a.z > b.z1 + 1)) return { kind: 'outside', what: `${a.def} в (${a.x}, ${a.z}), карта ${b.x0}…${b.x1} на ${b.z0}…${b.z1}` };
    if (now.map.pieces.length && !now.map.pieces.some((it) => within(it, me.x, me.z, -1))) return { kind: 'outside', what: `герой вне кусков карты: (${me.x}, ${me.z})` };

    if (fresh || hypot(me.x - x, me.z - z) > 2 || events.some((e) => MOVES.has(e.type) || (e.type === 'hit' && e.source === me.id && e.amount > 0))) { x = me.x; z = me.z; since = clock; }
    const limit = plan.bot === 'hooligan' ? IDLER : STUCK;
    if (clock - since > limit) return { kind: 'stuck', what: `${limit} с у (${me.x.toFixed(1)}, ${me.z.toFixed(1)}), ${now.w.run.level}` };
    if (now.hero.inCombat()) { fight += 1 / 60; calm = 0; } else if ((calm += 1 / 60) > 5) fight = 0;
    if (fresh || events.some((e) => TURNS.has(e.type))) fight = 0;
    if (fight > ENDLESS) return { kind: 'endless', what: `${ENDLESS} с боя без убитых и гибелей, живых врагов ${now.w.actors.filter((a) => a.team === 'foe' && !a.dead).map((a) => `${a.def} ${Math.ceil(a.hp)}/${Math.ceil(a.maxHp)} (${a.x.toFixed(1)}, ${a.z.toFixed(1)})`).slice(0, 4).join('; ')}` };

    if (beside && beside.from === now) {
      if (--beside.left <= 0) {
        const same = fingerprint(beside.s) === fingerprint(now), what = same ? '' : differ(beside.s, now);
        beside = null;
        if (!same) return { kind: 'save', what: `загруженная копия разошлась за ${BESIDE} шагов: ${what}` };
      }
    } else beside = null;
    s = now;
    return null;
  }

  return {
    /** Перед ходом: копия делает тот же ход. */
    before(now: Sim, turn: Turn, step: number): void {
      if (plan.twin && step % (plan.twin * 60) === plan.twin * 30) beside = { s: loadSim(now.save(), options()), from: now, left: BESIDE };
      if (!beside) return;
      if (beside.from !== now || turn.ops.some((o) => o.op === 'reload')) { beside = null; return; }
      for (const o of turn.ops) if (o.op === 'command') beside.s.command(o.c);
      beside.s.step(turn.input);
    },
    after(now: Sim, events: readonly GameEvent[], turn: Turn, step: number): Found | null {
      const f = check(now, events, turn, step);
      return f && { ...f, step, stack: '' };
    },
  };
}

/** Первое поле, где миры различаются. */
function differ(a: Sim, b: Sim): string {
  const go = (p: unknown, q: unknown, path: string): string => {
    if (p === q) return '';
    if (typeof p !== 'object' || typeof q !== 'object' || !p || !q) return `${path}: ${String(p)} и ${String(q)}`;
    for (const k of new Set([...Object.keys(p), ...Object.keys(q)])) { const d = go((p as Record<string, unknown>)[k], (q as Record<string, unknown>)[k], `${path}.${k}`); if (d) return d; }
    return '';
  };
  return go(JSON.parse(a.save()), JSON.parse(b.save()), '') || 'только порядок полей';
}
