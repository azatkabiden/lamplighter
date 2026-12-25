import type { Sim } from '../../core/api.ts';
import type { Action, Actor, GameMap, Id } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { within } from '../../data/worlds/place.ts';

/**
 * Память врага в бою: то, чего нет в Actor и что нельзя вывести из мира. Живёт в s.w.mod.ai.minds по id.
 * У спящих и бродячих её нет, поэтому сохранение большого уровня остаётся коротким. Всё, что решается по id, не хранится.
 */
export interface Mind {
  /** Право на атаку до этого времени и с какого времени ждёт его (−1: не ждёт). */
  turn: number; want: number; /** Старшинство в очереди: отстал и вернулся — место прежнее. */ since: number; seat: '' | 'melee' | 'ranged';
  /** В какую сторону кружит и когда можно сменить её. */
  side: number; flipAt: number;
  /** Видит цель: проверяется раз в несколько шагов. */
  sees: boolean;
  /** С какого времени не видит цель, 0 — видит. */
  blindAt: number;
  /** Сколько раз подряд имел право на удар и не дошёл: толпа или забор. */
  missed: number;
  /** Каким ударом собрался бить: номер в Kit.attacks, −1 — ещё не выбрал. */
  pick: number;
  /** Когда начал каждый из ударов Kit.attacks, номер последнего и сколько раз подряд: по ним выбирает следующий. У кого удар один, пусто. */
  used: number[]; last: number; row: number;
  /** Когда в последний раз был у цели или сам приблизился к ней, лучшее расстояние с тех пор и где стоял. */
  reachAt: number; best: number; fromX: number; fromZ: number;
  /** Когда начал последнюю атаку или погоню. */
  struckAt: number;
  /** Обходная точка: до какого времени идёт к ней (until) и когда искать снова (next). Для рассыпания: где появится. */
  way: { x: number; z: number; until: number; next: number; home: boolean } | null;
  /** Когда пора рассыпаться, но враг на виду: с этого времени уходит из кадра, 0 — не уходит. */
  hideAt: number;
  /** Рассыпаний подряд без единого удара. */
  rolls: number;
  /** Где и когда потерял цель. */
  lost: { at: number; x: number; z: number } | null;
  /** Когда подхватит тревогу соседа, 0 — не слышал. */
  alertAt: number;
  /** Раньше этого времени удар не собьёт замах. */
  steadyUntil: number;
  /** Сколько секунд рядом с целью топчется у точки stillX, stillZ и до какого времени ищет проход сбоку. */
  still: number; stillX: number; stillZ: number; asideUntil: number;
}
type Placed = GameMap['pieces'][number];
/** Повтор атаки (условие «Эхо»). go: 0 ждёт, 1 идёт своим ходом поверх того, чем занят враг. */
export interface Echo { owner: Id; /** swing исходной атаки. */ of: Id; at: number; go: 0 | 1; act: Action }
declare module '../../core/types.ts' {
  interface ModuleState { ai: { minds: Record<string, Mind>; /** Кого спрятал куст. */ covered: Id[]; /** Шаг последнего долгого поиска места: не больше одного за шаг. */ searched: number; echoes: Echo[] } }
}

/** До тысячных: в сохранении число в три раза короче. */
export const short = (v: number): number => Math.floor(v * 1000 + 0.5) / 1000;

export function mindOf(s: Sim, me: Actor): Mind {
  const m = (s.w.mod.ai.minds[me.id] ??= {
    turn: 0, want: -1, since: 0, seat: '', side: me.id % 2 ? 1 : -1, flipAt: 0, sees: false, blindAt: 0, missed: 0, pick: -1, used: [], last: -1, row: 0,
    reachAt: short(s.w.time), best: 1e9, fromX: 0, fromZ: 0, struckAt: short(s.w.time), way: null, hideAt: 0, rolls: 0, lost: null, alertAt: 0, steadyUntil: 0, still: 0, stillX: 0, stillZ: 0, asideUntil: 0,
  });
  // Сохранение прежней версии этих полей не знает.
  if (!m.used) { m.used = []; m.last = -1; m.row = 0; }
  return m;
}
/** На каком расстоянии ждёт: только что бил — до 5 м, дальше всё ближе, до 3,4 м. Так голодные стоят впереди сытых. */
export const ringOf = (s: Sim, me: Actor, m: Mind): number => 4.6 + 0.4 * ((me.id * 0.618) % 1) - 1.2 * Math.min(1, (s.w.time - m.struckAt) / 6);

/** Повадка вида из таблиц. Собирается один раз. */
export interface Kit {
  /** Удары с местом в очереди: их начинает сам каркас. */
  attacks: { id: string; seat: 'melee' | 'ranged'; reach: number; from: number; rest: number }[];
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
    // Второй удар связки начинает end первого, сам по себе он не выбирается.
    if (!a || a.seat === 'free' || data.attacks[id]?.numbers.follow) continue;
    const w = a.warn, { from = 0, to, rest = 0 } = data.attacks[id]?.numbers ?? {}, own = a.atTarget || !w ? 0 : w.kind === 'line' ? w.len : w.r;
    kit.attacks.push({ id, seat: a.seat, from, rest, reach: to ?? row.numbers.reach ?? (a.seat === 'ranged' ? far || 10 : own || far || 2) });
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
/** Кусок карты, чей это враг: уровень даёт группе номер 10 + кусок. На арене и у призванных его нет. */
export const pieceOf = (s: Sim, me: Actor): Placed | undefined => s.map.pieces[me.ai.group - 10];
/** Идёт бой в его куске, и герой внутри: отсюда домой не уходят. */
export function besieged(s: Sim, me: Actor): boolean {
  const piece = pieceOf(s, me), hero = s.hero.actor();
  return !!piece && s.w.mod.level.rooms[me.ai.group - 10]?.state === 'fight' && within(piece, hero.x, hero.z);
}
/** Ночь и Тьма: обходят сбоку, стрелки отступают. */
export const clever = (s: Sim): boolean => s.difficulty.rules() !== 'dusk';
