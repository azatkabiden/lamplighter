import type { Sim } from '../../core/api.ts';
import type { Action, Actor, Id } from '../../core/types.ts';
import { data } from '../../data/index.ts';

/** Память врага: то, чего нет в Actor. Живёт в s.w.mod.ai.minds по id. */
export interface Mind {
  /** Право на атаку до этого времени и с какого времени ждёт его (−1: не ждёт). */
  turn: number; want: number; /** Старшинство в очереди: отстал и вернулся — место прежнее. */ since: number; seat: '' | 'melee' | 'ranged';
  /** В какую сторону кружит и на каком расстоянии. */
  side: number; ring: number; flipAt: number;
  /** Видит цель: проверяется раз в несколько шагов. */
  sees: boolean;
  /** Сколько раз подряд имел право на удар и не дошёл: видит цель, но между ними забор. */
  missed: number;
  /** Когда в последний раз был у цели или сам приблизился к ней, лучшее расстояние с тех пор и где стоял. */
  reachAt: number; best: number; fromX: number; fromZ: number;
  /** Когда начал последнюю атаку или погоню. */
  struckAt: number;
  /** Обходная точка, до какого времени идёт к ней, когда искать снова. Для рассыпания: где появится. */
  wayX: number; wayZ: number; wayUntil: number; wayNext: number; homeward: boolean;
  /** Последнее место цели и когда потерял её (0: не терял). */
  lastX: number; lastZ: number; lostAt: number;
  /** Когда подхватит тревогу соседа, 0 — не слышал. */
  alertAt: number;
  wanderAt: number;
  /** Раньше этого времени удар не собьёт замах. */
  steadyUntil: number;
}
/** Повтор атаки (условие «Эхо»). go: 0 ждёт, 1 идёт своим ходом поверх того, чем занят враг. */
export interface Echo { owner: Id; /** swing исходной атаки. */ of: Id; at: number; go: 0 | 1; act: Action }
declare module '../../core/types.ts' {
  interface ModuleState { ai: { minds: Record<string, Mind>; /** Кого спрятал куст. */ covered: Id[]; /** Шаг последнего долгого поиска места: не больше одного за шаг. */ searched: number; echoes: Echo[] } }
}

const blank = (): Mind => ({
  turn: 0, want: -1, since: 0, seat: '', side: 1, ring: 4, flipAt: 0, sees: false, missed: 0, reachAt: 0, best: 1e9, fromX: 0, fromZ: 0, struckAt: 0, wayX: 0, wayZ: 0, wayUntil: 0, wayNext: 0, homeward: false,
  lastX: 0, lastZ: 0, lostAt: 0, alertAt: 0, wanderAt: 0, steadyUntil: 0,
});
export function mindOf(s: Sim, me: Actor): Mind {
  return (s.w.mod.ai.minds[me.id] ??= blank());
}

/** Повадка вида из таблиц. Собирается один раз. */
export interface Kit {
  /** Удары с местом в очереди: их начинает сам каркас. */
  attacks: { id: string; seat: 'melee' | 'ranged'; reach: number }[];
  /** Самый дальний из ударов. */
  reach: number;
  near: number; far: number;
  known: boolean;
}
const kits = new WeakMap<Sim['reg'], Map<string, Kit>>();
export function kitOf(s: Sim, def: string): Kit {
  let all = kits.get(s.reg);
  if (!all) kits.set(s.reg, (all = new Map()));
  let kit = all.get(def);
  if (kit) return kit;
  const row = data.foes[def], far = row?.numbers.far ?? 0;
  kit = { attacks: [], reach: 0, near: far ? (row.numbers.near ?? 0) : 0, far, known: !!row || !!s.reg.mobs[def] };
  for (const id of row?.attacks ?? []) {
    const a = s.reg.attacks[id];
    if (!a || a.seat === 'free') continue;
    const w = a.warn, own = a.atTarget || !w ? 0 : w.kind === 'line' ? w.len : w.r;
    kit.attacks.push({ id, seat: a.seat, reach: row.numbers.reach ?? (a.seat === 'ranged' ? far || 10 : own || far || 2) });
  }
  for (const a of kit.attacks) kit.reach = Math.max(kit.reach, a.reach);
  all.set(def, kit);
  return kit;
}
/** Дальность, которую держит стрелок; 0 — ближний бой. Враг может сменить её себе в me.data. */
export const farOf = (s: Sim, me: Actor, kit: Kit): number => {
  const far = me.data.far ?? kit.far;
  return far ? Math.min(far, s.w.env.shootRange) : 0;
};
/** Ночь и Тьма: обходят сбоку, стрелки отступают. */
export const clever = (s: Sim): boolean => s.difficulty.rules() !== 'dusk';
