import type { Sim } from '../../core/api.ts';
import type { Difficulty, Item, Profile, Rank, Rarity, Run, Slot } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { abyssLoot } from '../../data/formulas.ts';
import { ARTIFACT_GIFTS, LOOT } from '../../data/rules.ts';

/** Run loot decided by seed. Chests and elites take in order: whoever comes first gets the first item. */
export interface Plan {
  /** Chest items tagged item. Planned items' uid is empty: the drop assigns the id, an unpassed level doesn't change progress. */
  chests: Item[];
  /** Items of each next elite, sometimes empty. */
  elites: Item[][];
  /** Guardian or boss. */
  final: Item[];
  /** Artifact of each next chest or ''; artifact: from the guardian. */
  boxes: string[];
  artifact: string;
  /** The first chest item is the 1-1 hammer. */
  hammer: boolean;
}
/** Goods with price set at restock: can't re-gear for a discount. */
export interface Stock { power: number; items: ({ item: Item; price: number } | null)[]; artifact: { id: string; price: number } | null; refresh: number; refreshed: boolean }
export interface LootState {
  plan: Plan | null;
  /** Fractional embers from foes: accumulate to a whole. */
  change: number;
  /** Item and ember bonus for Abyss risk. abyss sets it in start, before the first tick. */
  bonus: number;
  /** Run without finds or XP: repeat trial entry. trials sets it in start. */
  barren: boolean;
  /** Doesn't count as finished: today's trial already passed. trials sets it in start. */
  idle?: boolean;
  /** navVersion at which lying things were checked for water. */
  nav: number;
}
export interface LootParts {
  /** Families of recent finds. */
  recent: string[];
  /** Finished runs in a row without a legendary; kind of run where the last was found, '' = none in the current. */
  dry: number; legend: Run['kind'] | '';
  /** Last run already counted. In progress, not the world: it can be finished from camp too. */
  done: boolean;
  hammer: boolean; freeUpgrade: boolean;
  shop: Stock | null;
  /** Awaiting undo. Items stay in place, so charm points are still taken. */
  scrap: { uids: string[]; until: number } | null;
  /** What was worn before the trial issue. */
  lent: Partial<Record<Slot, string>>;
}
declare module '../../core/types.ts' {
  interface ModuleState { loot: LootState }
  interface ProfileParts { loot?: LootParts }
}
declare module '../../core/api.ts' {
  interface LootApi {
    /** Next item from the run plan (plain and run P), else a new one. rarity and slot: rewards. */
    rollItem(power: number, rank: Rank, rarity?: Rarity, slot?: Slot): Item;
    /** What "salvage all common" takes. */
    junk(): Item[];
    /** Finish pending salvage now. */
    settleScrap(): void;
    /** Issue and equip an item for the trial. */
    lend(slot: Slot, family: string, power: number): Item;
    /** Take items (Abyss loss). The strongest replaces a worn one. */
    lose(uids: string[]): void;
  }
}

export const freshState = (): LootState => ({ plan: null, change: 0, bonus: 0, barren: false, nav: -1 });
/** Records made before the section appeared get it on the fly. */
export const state = (s: Sim): LootState => (s.w.mod.loot ??= freshState());
export const parts = (p: Profile): LootParts =>
  (p.parts.loot ??= { recent: [], dry: 0, legend: '', done: false, hammer: false, freeUpgrade: true, shop: null, scrap: null, lent: {} });

export const lists = (p: Profile): Item[][] => [p.bag, p.chest, p.wagon];
export function find(p: Profile, uid: string): Item | null {
  for (const list of lists(p)) for (const it of list) if (it.uid === uid) return it;
  return null;
}
/** Worn now or taken off only for the trial. */
export const isWorn = (p: Profile, it: Item): boolean => p.worn[it.slot] === it.uid || parts(p).lent[it.slot] === it.uid;
/** Recut paid, charm not chosen yet. */
export const isRecut = (p: Profile, uid: string): boolean => p.parts.enchants?.recut?.uid === uid;
/** Item awaits salvage. */
export const isPending = (p: Profile, uid: string): boolean => !!parts(p).scrap?.uids.includes(uid);
/** Camp or results: chest and wagon at hand. */
export const atHome = (s: Sim): boolean => s.w.run.kind === 'camp' || s.w.run.over !== '';
export const inCamp = (s: Sim, service: string): boolean => s.w.run.kind === 'camp' && s.campaign.unlocked(service);

export const capOf = (p: Profile): number => LOOT.cap[p.beacons.night >= 15 ? 2 : p.beacons.dusk >= 15 ? 1 : 0];
/** Power cap of this run's finds: the Abyss has its own, or deep descent would outrun the campaign. */
export const limitOf = (s: Sim, kind = s.w.run.kind): number => (kind === 'abyss' ? abyssLoot(s.w.profile.beacons) : Infinity);
/** From which difficulty to take legendaries. */
export const lootFrom = (s: Sim): Difficulty => (s.w.run.kind !== 'abyss' ? s.w.run.difficulty : s.campaign.unlocked('difficulty:dark') ? 'dark' : 'night');
/** Unfound artifacts. A level-promised one won't drop before it. */
export const missing = (p: Profile): string[] => Object.keys(data.artifacts).filter((id) => {
  const gift = Object.keys(ARTIFACT_GIFTS).find((level) => ARTIFACT_GIFTS[level] === id);
  return !p.artifacts.includes(id) && (!gift || p.beacons.dusk > data.levels[gift].number);
});
