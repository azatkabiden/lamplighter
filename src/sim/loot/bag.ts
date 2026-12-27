import type { Sim } from '../../core/api.ts';
import type { CommandMap } from '../../core/commands.ts';
import { makeRng } from '../../core/rng.ts';
import type { Item, Profile, Slot } from '../../core/types.ts';
import { STORAGE } from '../../data/rules.ts';
import { addCharms, basic, bookId, makeItem, remember } from './roll.ts';
import { atHome, find, isPending, isWorn, lists, parts } from './state.ts';

/** A trial item takes no slot: otherwise issuing it would push out a find. */
export const room = (p: Profile, to: 'bag' | 'chest'): boolean => p[to].filter((it) => !it.temporary).length < STORAGE[to];

/** Find: into the bag, or the wagon if full. */
export function give(s: Sim, item: Item): void {
  const p = s.w.profile, mine = parts(p);
  if (find(p, item.uid)) return;
  (room(p, 'bag') ? p.bag : p.wagon).push(item);
  s.w.run.found.push(item.uid);
  remember({ recent: mine.recent, seen: p.seenItems }, item);
  if (item.rarity === 'legendary') { mine.legend = s.w.run.kind; mine.dry = 0; }
}
/** Purchase: goes into the book, doesn't count as a find. */
export function store(p: Profile, item: Item): void {
  (room(p, 'bag') ? p.bag : p.chest).push(item);
  if (!p.seenItems.includes(bookId(item))) p.seenItems.push(bookId(item));
}

export function take(s: Sim, c: CommandMap['take']): void {
  const p = s.w.profile, at = p[c.from].findIndex((it) => it.uid === c.uid), item = p[c.from][at];
  if (!item || c.from === c.to || !atHome(s) || isWorn(p, item) || item.temporary || isPending(p, c.uid) || !room(p, c.to)) return s.emit('denied', { what: 'take' });
  p[c.from].splice(at, 1);
  p[c.to].push(item);
}
export function lock(s: Sim, c: CommandMap['lock']): void {
  const item = find(s.w.profile, c.uid);
  if (!item || isPending(s.w.profile, c.uid)) return s.emit('denied', { what: 'lock' });
  item.locked = c.on;
}
export function seen(s: Sim, c: CommandMap['seen']): void {
  const item = find(s.w.profile, c.uid);
  if (item) item.fresh = false; else s.emit('denied', { what: 'seen' });
}

/** Remove items. In place of a worn one: the pre-trial one, else the strongest, else the starter. */
export function lose(s: Sim, uids: string[]): void {
  const p = s.w.profile, { lent } = parts(p);
  for (const list of lists(p)) list.splice(0, list.length, ...list.filter((it) => !uids.includes(it.uid)));
  for (const slot of ['melee', 'ranged', 'armor'] as const) {
    if (!uids.includes(p.worn[slot])) continue;
    const rest = lists(p).flat().filter((it) => it.slot === slot && !it.temporary);
    let item: Item | null = rest.find((it) => it.uid === lent[slot]) ?? rest.reduce<Item | null>((a, b) => (a && a.power >= b.power ? a : b), null);
    item ??= { ...basic(p, slot), starter: true };
    if (!p.bag.includes(item)) {
      for (const list of [p.chest, p.wagon]) { const at = list.indexOf(item); if (at >= 0) list.splice(at, 1); }
      p.bag.push(item);
    }
    p.worn[slot] = item.uid;
    s.emit('equipped', { slot, uid: item.uid });
  }
  s.hero.refresh();
}

export function lend(s: Sim, slot: Slot, family: string, power: number): Item {
  const p = s.w.profile, mine = parts(p), item = makeItem(p, slot, family, power);
  addCharms(makeRng(s.w.run.seed, `lend:${slot}`), item);
  item.temporary = true;
  item.fresh = false;
  const was = find(p, p.worn[slot]);
  if (was && !was.temporary) mine.lent[slot] = was.uid;
  p.bag.push(item);
  p.worn[slot] = item.uid;
  s.hero.refresh();
  s.emit('equipped', { slot, uid: item.uid });
  return item;
}
/** Trial over: issued items vanish, the previous is worn again. */
export function unlend(s: Sim): void {
  const p = s.w.profile, uids = p.bag.filter((it) => it.temporary).map((it) => it.uid);
  if (uids.length) lose(s, uids);
  parts(p).lent = {};
}
