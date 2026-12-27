import type { Sim } from '../../core/api.ts';
import type { Action, Actor, GameMap, Id } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { within } from '../../data/worlds/place.ts';

/**
 * A foe's combat memory: what Actor lacks and can't be derived from the world. Lives in s.w.mod.ai.minds by id.
 * Sleeping and wandering foes have none, so saving a big level stays short. Anything decided by id isn't stored.
 */
export interface Mind {
  /** Holds the right to attack until this time, and since when it has been waiting (−1: not waiting). */
  turn: number; want: number; /** Queue seniority: fell behind and came back, keeps its place. */ since: number; seat: '' | 'melee' | 'ranged';
  /** Which way it circles and when it may switch. */
  side: number; flipAt: number;
  /** Sees the target: checked once every few ticks. */
  sees: boolean;
  /** Since when it hasn't seen the target, 0: sees it. */
  blindAt: number;
  /** Times in a row it had the right to strike and didn't get there: crowd or fence. */
  missed: number;
  /** Which attack it chose: index in Kit.attacks, −1: not chosen yet. */
  pick: number;
  /** When each Kit.attacks attack began, the last one's index and repeat count: the next is chosen by these. Empty if there's only one attack. */
  used: number[]; last: number; row: number;
  /** When it was last at the target or got closer to it, best distance since, and where it stood. */
  reachAt: number; best: number; fromX: number; fromZ: number;
  /** When the last attack or chase started. */
  struckAt: number;
  /** Detour point: how long it heads there (until) and when to search again (next). For scatter: where it reappears. */
  way: { x: number; z: number; until: number; next: number; home: boolean } | null;
  /** Time to scatter but the foe is in view: leaving the frame since this time, 0: not leaving. */
  hideAt: number;
  /** Consecutive scatters without a single hit. */
  rolls: number;
  /** Where and when it lost the target. */
  lost: { at: number; x: number; z: number } | null;
  /** When it picks up a neighbor's alarm, 0: hasn't heard. */
  alertAt: number;
  /** Before this time a hit won't break the windup. */
  steadyUntil: number;
  /** Seconds spent shuffling at stillX, stillZ near the target, and how long it looks for a way around. */
  still: number; stillX: number; stillZ: number; asideUntil: number;
}
type Placed = GameMap['pieces'][number];
/** Attack repeat (the "Echo" condition). go: 0 waits, 1 runs on its own on top of whatever the foe is doing. */
export interface Echo { owner: Id; /** swing of the original attack. */ of: Id; at: number; go: 0 | 1; act: Action }
declare module '../../core/types.ts' {
  interface ModuleState { ai: { minds: Record<string, Mind>; /** Who the bush hid. */ covered: Id[]; /** Tick of the last long spot search: at most one per tick. */ searched: number; echoes: Echo[] } }
}

/** To thousandths: the number is three times shorter in the save. */
export const short = (v: number): number => Math.floor(v * 1000 + 0.5) / 1000;

export function mindOf(s: Sim, me: Actor): Mind {
  const m = (s.w.mod.ai.minds[me.id] ??= {
    turn: 0, want: -1, since: 0, seat: '', side: me.id % 2 ? 1 : -1, flipAt: 0, sees: false, blindAt: 0, missed: 0, pick: -1, used: [], last: -1, row: 0,
    reachAt: short(s.w.time), best: 1e9, fromX: 0, fromZ: 0, struckAt: short(s.w.time), way: null, hideAt: 0, rolls: 0, lost: null, alertAt: 0, steadyUntil: 0, still: 0, stillX: 0, stillZ: 0, asideUntil: 0,
  });
  // Saves of the previous version lack these fields.
  if (!m.used) { m.used = []; m.last = -1; m.row = 0; }
  return m;
}
/** Distance it waits at: just hit, up to 5 m, then closer and closer, down to 3.4 m. So the hungry stand ahead of the fed. */
export const ringOf = (s: Sim, me: Actor, m: Mind): number => 4.6 + 0.4 * ((me.id * 0.618) % 1) - 1.2 * Math.min(1, (s.w.time - m.struckAt) / 6);

/** Kind's behavior from the tables. Built once. */
export interface Kit {
  /** Attacks with a queue slot: the framework starts them itself. */
  attacks: { id: string; seat: 'melee' | 'ranged'; reach: number; from: number; rest: number }[];
  /** Longest-range attack. */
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
    // The second combo attack is started by the first one's end; it isn't chosen on its own.
    if (!a || a.seat === 'free' || data.attacks[id]?.numbers.follow) continue;
    const w = a.warn, { from = 0, to, rest = 0 } = data.attacks[id]?.numbers ?? {}, own = a.atTarget || !w ? 0 : w.kind === 'line' ? w.len : w.r;
    kit.attacks.push({ id, seat: a.seat, from, rest, reach: to ?? row.numbers.reach ?? (a.seat === 'ranged' ? far || 10 : own || far || 2) });
  }
  for (const a of kit.attacks) kit.reach = Math.max(kit.reach, a.reach);
  all.set(def, kit);
  return kit;
}
/** Range a shooter keeps; 0: melee. A foe can override it in me.data. */
export const farOf = (s: Sim, me: Actor, kit: Kit): number => {
  const far = me.data.far ?? kit.far;
  return far ? Math.min(far, s.w.env.shootRange) : 0;
};
/** Map piece this foe belongs to: the level gives the group id 10 + piece. None in the arena or for summons. */
export const pieceOf = (s: Sim, me: Actor): Placed | undefined => s.map.pieces[me.ai.group - 10];
/** A fight is on in its piece and the hero is inside: no going home from here. */
export function besieged(s: Sim, me: Actor): boolean {
  const piece = pieceOf(s, me), hero = s.hero.actor();
  return !!piece && s.w.mod.level.rooms[me.ai.group - 10]?.state === 'fight' && within(piece, hero.x, hero.z);
}
/** Night and Darkness: they flank, shooters retreat. */
export const clever = (s: Sim): boolean => s.difficulty.rules() !== 'dusk';
