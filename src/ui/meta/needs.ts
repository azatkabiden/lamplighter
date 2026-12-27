import type { Sim } from '../../core/api.ts';
import type { Difficulty, Item, Profile } from '../../core/types.ts';
import { abyssStarts } from '../../data/formulas.ts';

/**
 * What screens need from T88, T89 and T90. Names and fields are proposed here, sim modules implement them.
 * Section not there yet: the screen shows an empty state, doesn't invent numbers.
 *
 * Departure, T88 and T89: abyssStart and trialStart must set mod.campaign.away = true, like leave() in campaign, on the same tick.
 * The screen waits 400 ms: no away and no new place means refusal, and it says "The road didn't open".
 *
 * Tikhon's chest, T89: an opened but unchosen chest SURVIVES the day change and waits as long as needed: the find doesn't vanish silently.
 * Day change changes day and list, but chest: 'open', chestDay and choice (same uids) stay. trialPick puts the item itself, same uid,
 * into bag, chest or wagon. After choosing from yesterday's chest, chest counts for the new day: 'closed',
 * and if its three trials are passed, at once the next 'open'.
 */

/** profile.parts.abyss. The deepest the hero was is in counters['abyss.best']. */
export interface AbyssPart {
  /** Depth record for melee family. */
  records: Record<string, number>;
  /** Floors you can start from, ascending. */
  starts: number[];
}
/** mod.abyss: the descent in progress. */
export interface AbyssRun {
  /** Hero at a campfire, not chosen yet. */
  rest: boolean;
  /** Item and ember bonus now and after risk, shares. */
  bonus: number; nextBonus: number;
  /** Descent loot and how much is lost on death. */
  stake: { embers: number; items: number }; lose: { embers: number; items: number };
  /** Floors until the next campfire. boss: boss id or ''. */
  ahead: { floor: number; power: number; conditions: string[]; boss: string }[];
}
export interface Trial {
  level: string; difficulty: Difficulty; power: number; conditions: string[];
  /** Temporary item. */
  slot: 'melee' | 'ranged'; family: string;
  embers: number;
  /** Reward for this date already given. */
  done: boolean;
  /** Already started today: no finds or XP on the way, only the win reward. */
  tried?: boolean;
}
/** mod.trials, next to date and now. */
export interface TrialsDay {
  /** Date of these three runs: trialStart expects the same. Can be older than the clock. */
  day: string;
  list: Trial[];
  /** Seconds until new trials. */
  nextIn: number;
  /** early: date changed before 20 hours. back: clock went back, wait by game time. */
  clock: 'ok' | 'early' | 'back';
  /** Tikhon's chest: closed, awaiting choice, item taken. */
  chest: 'closed' | 'open' | 'taken';
  /** For which date the chest is open: yesterday's is older than day. */
  chestDay: string;
  choice: Item[];
}
/** profile.parts.meta. */
export interface MetaPart { /** Free decorations for starred achievements. */ free: number }

export const abyssPart = (p: Profile): AbyssPart => {
  const own = (p.parts as { abyss?: Partial<AbyssPart> }).abyss;
  return { records: own?.records ?? {}, starts: abyssStarts(own?.starts ?? [1], p.beacons) };
};
export const abyssRun = (s: Sim): AbyssRun | null => { const m = (s.w.mod as { abyss?: AbyssRun }).abyss; return m?.rest ? m : null; };
export const trialsDay = (s: Sim): TrialsDay | null => { const m = (s.w.mod as { trials?: Partial<TrialsDay> }).trials; return m?.list?.length ? m as TrialsDay : null; };
export const freeDecor = (p: Profile): number => (p.parts as { meta?: MetaPart }).meta?.free ?? 0;
