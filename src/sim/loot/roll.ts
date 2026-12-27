import { round } from '../../core/math.ts';
import { int, pick, weighted } from '../../core/rng.ts';
import type { RngState } from '../../core/rng.ts';
import type { Difficulty, Item, Profile, Rank, Rarity, Slot } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { LOOT, START } from '../../data/rules.ts';
import { capOf, parts } from './state.ts';

const SLOTS = ['melee', 'ranged', 'armor'] as const, RARITIES = ['common', 'rare', 'legendary'] as const, ORDER = ['dusk', 'night', 'dark'];

export const blank = (slot: Slot, family: string, power: number, rarity: Rarity, legend: string): Item => ({ uid: '', slot, family, legend, rarity, power, charms: [], upgrades: 0, invested: 0, locked: false, fresh: true, temporary: false });
export const makeItem = (profile: Profile, slot: Slot, family: string, power: number, rarity: Rarity = 'common', legend = ''): Item => named(profile, blank(slot, family, power, rarity, legend));

/** Give a planned item an id. */
export function named(p: Profile, item: Item): Item {
  if (!item.uid) item.uid = `i${p.nextUid++}`;
  return item;
}

/** First items' charms are always the same: the player learns on them. */
const FIRST: Record<Slot, [string, string]> = { melee: ['sharp', 'coal'], ranged: ['aim', 'fuel'], armor: ['tough', 'light-step'] };
/** Power 1 item with one charm. */
export function basic(profile: Profile, slot: Slot): Item {
  const item = makeItem(profile, slot, START.gear[slot], START.power);
  item.charms.push({ options: [...FIRST[slot]], pick: -1, level: 0 });
  item.fresh = false; // own, not a find
  return item;
}
/** Starter kit of a new game. */
export function starter(profile: Profile): Profile {
  for (const slot of SLOTS) {
    const item = basic(profile, slot);
    profile.bag.push(item);
    profile.worn[slot] = item.uid;
  }
  return profile;
}

/** Two variants per slot, all different on the item. */
export function addCharms(rng: RngState, item: Item): Item {
  const pool = Object.values(data.charms).filter((c) => c.slot === item.slot).map((c) => c.id);
  const draw = (): string => pool.splice(int(rng, 0, pool.length - 1), 1)[0];
  for (let i = 0; i < LOOT.charms[item.rarity]; i++) item.charms.push({ options: [draw(), draw()], pick: -1, level: 0 });
  return item;
}

/** Find memory: recent families and legendaries from the book. */
export interface Memory { recent: string[]; seen: string[] }
export const memoryOf = (p: Profile): Memory => ({ recent: [...parts(p).recent], seen: [...p.seenItems] });
export const bookId = (it: Item): string => it.legend || it.family;
export function remember(m: Memory, it: Item): void {
  m.recent.push(it.family);
  if (m.recent.length > LOOT.recent) m.recent.shift();
  if (!m.seen.includes(bookId(it))) m.seen.push(bookId(it));
}

export interface Wish { power: number; rank: Rank; from: Difficulty; rarity?: Rarity; slot?: Slot; /** Power spread instead of the usual for rank. */ spread?: readonly number[]; /** Cap below the common one. */ limit?: number }
/** Item without an id. */
export function roll(rng: RngState, p: Profile, m: Memory, o: Wish): Item {
  const slot = o.slot ?? pick(rng, SLOTS), rarity = o.rarity ?? RARITIES[weighted(rng, RARITIES.map((r) => LOOT.chance[o.rank][r]))];
  const rare = (family: string): number => (m.recent.includes(family) ? LOOT.recentWeight : 1);
  let family: string, legend = '';
  if (rarity === 'legendary') {
    const list = Object.values(data.legends).filter((l) => l.slot === slot && ORDER.indexOf(l.difficulty) <= ORDER.indexOf(o.from));
    ({ family, id: legend } = list[weighted(rng, list.map((l) => rare(l.family) * (m.seen.includes(l.id) ? 1 : LOOT.newLegendWeight)))]);
  } else {
    const list = Object.keys(data[slot]);
    family = list[weighted(rng, list.map(rare))];
  }
  const [lo, hi] = o.spread ?? LOOT.power[o.rank], cap = Math.min(capOf(p), o.limit ?? Infinity);
  return addCharms(rng, blank(slot, family, Math.max(1, Math.min(cap, round(Math.min(o.power, cap) + int(rng, lo, hi)))), rarity, legend));
}
