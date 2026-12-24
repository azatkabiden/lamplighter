import type { Sim } from '../../core/api.ts';
import type { CommandMap } from '../../core/commands.ts';
import type { Item, Profile, Run } from '../../core/types.ts';
import { MAX_UPGRADES, scrapValue, transferCost, upgradeCost } from '../../data/formulas.ts';
import { atHome, find, inCamp, isPending, isRecut, isWorn, lists, parts } from './state.ts';

/** Секунд на отмену разбора. На паузе время мира стоит: разбор завершает scrapCommit от app. */
const UNDO = 10;

/** Угольки игроку. counted: идут в счёт вылазки. */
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

// ───────────── Разбор

/** Посреди вылазки под рукой только сумка. */
const reach = (s: Sim): Item[] => (atHome(s) ? lists(s.w.profile).flat() : s.w.profile.bag);
const canScrap = (s: Sim, it: Item): boolean => !it.locked && !it.temporary && !isWorn(s.w.profile, it) && !isPending(s.w.profile, it.uid) && !isRecut(s.w.profile, it.uid);
/** Замену пропавшей в Бездне разбирают даром. */
export const worth = (it: Item): number => (it.starter ? 0 : scrapValue(it));
export const junk = (s: Sim): Item[] => reach(s).filter((it) => it.rarity === 'common' && canScrap(s, it));

export function scrap(s: Sim, c: CommandMap['scrap']): void {
  const p = s.w.profile, items = reach(s).filter((it) => c.uids.includes(it.uid));
  if (!items.length || items.length !== c.uids.length || !items.every((it) => canScrap(s, it)) || !s.campaign.unlocked('service:scrap') || s.hero.inCombat()) return s.emit('denied', { what: 'scrap' });
  // Отменить можно только последний разбор.
  scrapCommit(s);
  parts(p).scrap = { uids: [...c.uids], until: s.w.time + UNDO };
}
export function scrapUndo(s: Sim): void {
  const mine = parts(s.w.profile);
  if (mine.scrap) mine.scrap = null; else s.emit('denied', { what: 'scrapUndo' });
}
/** Убрать ждущие разбора вещи. sum: угольков за все, counted: за находки этой вылазки. */
function melt(p: Profile, found: readonly string[]): { sum: number; counted: number } | null {
  const wait = p.parts.loot?.scrap;
  if (!wait) return null;
  const gone = lists(p).flat().filter((it) => wait.uids.includes(it.uid) && !isWorn(p, it) && !isRecut(p, it.uid));
  p.parts.loot!.scrap = null;
  if (!gone.length) return null;
  for (const list of lists(p)) list.splice(0, list.length, ...list.filter((it) => !gone.includes(it)));
  const sum = (items: Item[]): number => items.reduce((v, it) => v + worth(it), 0);
  // Разобранная находка остаётся добычей вылазки: иначе разбор спасал бы её от потери в Бездне.
  return { sum: sum(gone), counted: sum(gone.filter((it) => found.includes(it.uid))) };
}
export function scrapCommit(s: Sim): void {
  const got = melt(s.w.profile, s.w.run.found);
  if (got) earn(s, got.sum, 'scrap', got.counted);
}
/** То же для вылазки, мира которой уже нет: угольки идут в её счёт, а не в счёт нового места. */
export function scrapEnded(p: Profile, run: Run): void {
  const got = melt(p, run.found);
  if (got) { p.embers += got.sum; run.embers += got.counted; }
}
/** Надетая из ждущих разбора остаётся. */
export function keep(s: Sim, uid: string): void {
  const mine = parts(s.w.profile);
  if (mine.scrap?.uids.includes(uid)) mine.scrap.uids = mine.scrap.uids.filter((it) => it !== uid);
  if (mine.scrap?.uids.length === 0) mine.scrap = null;
}

// ───────────── Кузница Захара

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

/** Сила, счётчик и вложенное переходят к легендарной, отданная исчезает. */
export function transfer(s: Sim, c: CommandMap['transfer']): void {
  const p = s.w.profile, to = find(p, c.legend), from = find(p, c.from);
  if (!to || !from || to === from || !inCamp(s, 'service:transfer') || to.rarity !== 'legendary' || to.slot !== from.slot || from.power <= to.power || to.temporary || !canScrap(s, from) || isPending(p, to.uid)
    || !spend(s, transferCost(to.power, from.power), 'transfer')) return s.emit('denied', { what: 'transfer' });
  Object.assign(to, { power: from.power, upgrades: from.upgrades, invested: from.invested });
  for (const list of lists(p)) if (list.includes(from)) list.splice(list.indexOf(from), 1);
  s.hero.refresh();
  s.emit('cue', { id: 'loot.transfer', actor: 0, x: 0, z: 0, value: to.power });
}
