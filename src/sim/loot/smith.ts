import type { Sim } from '../../core/api.ts';
import type { CommandMap } from '../../core/commands.ts';
import type { Item, Profile, Run } from '../../core/types.ts';
import { MAX_UPGRADES, scrapValue, transferCost, upgradeCost } from '../../data/formulas.ts';
import { atHome, find, inCamp, isPending, isRecut, isWorn, lists, parts } from './state.ts';

/** Seconds to undo salvage. World time stands on pause: scrapCommit from app finishes salvage. */
const UNDO = 10;

/** Embers to the player. counted: go into the run tally. */
export function earn(s: Sim, amount: number, why: string, counted = amount): void {
  const p = s.w.profile;
  p.embers += amount;
  s.w.run.embers += counted;
  s.emit('embers', { amount, total: p.embers, why });
}
export function spend(s: Sim, amount: number, why: string): boolean {
  if (s.w.profile.embers < amount) return false;
  if (amount > 0) earn(s, -amount, why, 0);
  return true;
}

// ───────────── Salvage

/** Mid-run only the bag is at hand. */
const reach = (s: Sim): Item[] => (atHome(s) ? lists(s.w.profile).flat() : s.w.profile.bag);
const canScrap = (s: Sim, it: Item): boolean => !it.locked && !it.temporary && !isWorn(s.w.profile, it) && !isPending(s.w.profile, it.uid) && !isRecut(s.w.profile, it.uid);
/** A replacement for one lost in the Abyss salvages for free. */
export const worth = (it: Item): number => (it.starter ? 0 : scrapValue(it));
export const junk = (s: Sim): Item[] => reach(s).filter((it) => it.rarity === 'common' && canScrap(s, it));

export function scrap(s: Sim, c: CommandMap['scrap']): void {
  const p = s.w.profile, items = reach(s).filter((it) => c.uids.includes(it.uid));
  if (!items.length || items.length !== c.uids.length || !items.every((it) => canScrap(s, it)) || !s.campaign.unlocked('service:scrap') || s.hero.inCombat()) return s.emit('denied', { what: 'scrap' });
  // Only the last salvage can be undone.
  scrapCommit(s);
  parts(p).scrap = { uids: [...c.uids], until: s.w.time + UNDO };
}
export function scrapUndo(s: Sim): void {
  const mine = parts(s.w.profile);
  if (mine.scrap) mine.scrap = null; else s.emit('denied', { what: 'scrapUndo' });
}
/** Remove items awaiting salvage. sum: embers for all, counted: for this run's finds. */
function melt(p: Profile, found: readonly string[]): { sum: number; counted: number } | null {
  const wait = p.parts.loot?.scrap;
  if (!wait) return null;
  const gone = lists(p).flat().filter((it) => wait.uids.includes(it.uid) && !isWorn(p, it) && !isRecut(p, it.uid));
  p.parts.loot!.scrap = null;
  if (!gone.length) return null;
  for (const list of lists(p)) list.splice(0, list.length, ...list.filter((it) => !gone.includes(it)));
  const sum = (items: Item[]): number => items.reduce((v, it) => v + worth(it), 0);
  // A salvaged find stays run loot: otherwise salvage would save it from loss in the Abyss.
  return { sum: sum(gone), counted: sum(gone.filter((it) => found.includes(it.uid))) };
}
export function scrapCommit(s: Sim): void {
  const got = melt(s.w.profile, s.w.run.found);
  if (got) earn(s, got.sum, 'scrap', got.counted);
}
/** Same for a run whose world is gone: embers go to its tally, not the new place's. */
export function scrapEnded(p: Profile, run: Run): void {
  const got = melt(p, run.found);
  if (got) { p.embers += got.sum; run.embers += got.counted; }
}
/** A worn one among those awaiting salvage stays. */
export function keep(s: Sim, uid: string): void {
  const mine = parts(s.w.profile);
  if (mine.scrap?.uids.includes(uid)) mine.scrap.uids = mine.scrap.uids.filter((it) => it !== uid);
  if (mine.scrap?.uids.length === 0) mine.scrap = null;
}

// ───────────── Zahar's forge

export function upgrade(s: Sim, c: CommandMap['upgrade']): void {
  const p = s.w.profile, mine = parts(p), item = find(p, c.uid);
  const cost = !item || mine.freeUpgrade ? 0 : upgradeCost(item.power, item.upgrades);
  if (!item || !inCamp(s, 'service:upgrade') || item.temporary || isPending(p, c.uid) || item.upgrades >= MAX_UPGRADES || !spend(s, cost, 'upgrade')) return s.emit('denied', { what: 'upgrade' });
  mine.freeUpgrade = false;
  item.power++;
  item.upgrades++;
  item.invested += cost;
  s.hero.refresh();
  s.emit('cue', { id: 'loot.upgrade', actor: 0, x: 0, z: 0, value: item.upgrades });
}

/** Power, counter and investments pass to the legendary, the one given up vanishes. */
export function transfer(s: Sim, c: CommandMap['transfer']): void {
  const p = s.w.profile, to = find(p, c.legend), from = find(p, c.from);
  if (!to || !from || to === from || !inCamp(s, 'service:transfer') || to.rarity !== 'legendary' || to.slot !== from.slot || from.power <= to.power || to.temporary || !canScrap(s, from) || isPending(p, to.uid)
    || !spend(s, transferCost(to.power, from.power), 'transfer')) return s.emit('denied', { what: 'transfer' });
  Object.assign(to, { power: from.power, upgrades: from.upgrades, invested: from.invested });
  for (const list of lists(p)) if (list.includes(from)) list.splice(list.indexOf(from), 1);
  s.hero.refresh();
  s.emit('cue', { id: 'loot.transfer', actor: 0, x: 0, z: 0, value: to.power });
}
