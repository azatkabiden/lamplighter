import type { Sim } from '../../core/api.ts';
import type { CommandMap } from '../../core/commands.ts';
import { hashText, pick } from '../../core/rng.ts';
import type { Charm, Item } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { charmCost, recutCost } from '../../data/formulas.ts';
import { partOf } from './state.ts';

const deny = (s: Sim, what: string): void => s.emit('denied', { what });
const spent = (item: Item): number => item.charms.reduce((sum, c) => sum + charmCost(c.level), 0);

/** Points are stored nowhere: whatever isn't invested is free. Item gone (salvage, trial, death in the Abyss), and its points are free again. */
export function points(s: Sim): number {
  const p = s.w.profile;
  let free = p.level - 1;
  for (const list of [p.bag, p.chest, p.wagon]) for (const it of list) free -= spent(it);
  return free;
}

/** "Swap": the item's ranks are rotated among chosen charms. Seed and floor decide the order, the item itself doesn't change. */
function levelsOf(s: Sim, item: Item, chosen: Charm[]): number[] {
  const levels = chosen.map((c) => c.level as number), { conditions, seed, level } = s.w.run;
  if (levels.length < 2 || !conditions.includes('swap')) return levels;
  const by = 1 + (hashText(`${seed}:${level}:${item.uid}`) % (levels.length - 1));
  return levels.map((_, i) => levels[(i + by) % levels.length]);
}

/** Item charms, family, set and legend: traits with prefixes. No behavior: the item works without the special. */
export function perksOf(s: Sim, item: Item): { id: string; level: number }[] {
  const ids = [{ id: `${item.slot === 'armor' ? 'kit' : 'family'}.${item.family}`, level: 1 }];
  if (item.legend) ids.push({ id: `legend.${item.legend}`, level: 1 });
  const chosen = item.charms.filter((c) => c.pick >= 0), levels = levelsOf(s, item, chosen);
  chosen.forEach((c, i) => { if (levels[i] > 0) ids.push({ id: `charm.${c.options[c.pick as 0 | 1]}`, level: levels[i] }); });
  return ids.filter((p) => s.reg.perks[p.id]);
}

// ───────────── Commands

/** Item by command. One awaiting salvage is left alone: its points are still invested, and recut embers would be lost. */
const itemOf = (s: Sim, uid: string): Item | null => (s.w.profile.parts.loot?.scrap?.uids.includes(uid) ? null : s.loot.find(uid));

/** You can pick a variant or change your mind while the charm has no points. Without points it doesn't work, so in combat too, except under "Swap". */
export function charmPick(s: Sim, c: CommandMap['charmPick']): void {
  const charm = itemOf(s, c.uid)?.charms[c.place];
  // Under "Swap" a chosen charm without points gets another's rank, so refused in combat.
  if (!charm || charm.level > 0 || !charm.options[c.option] || (s.hero.inCombat() && s.w.run.conditions.includes('swap'))) return deny(s, 'charmPick');
  charm.pick = c.option;
  if (!s.hero.inCombat()) s.hero.refresh();
}

export function charmLevel(s: Sim, c: CommandMap['charmLevel']): void {
  const charm = itemOf(s, c.uid)?.charms[c.place];
  if (!charm || charm.pick < 0 || ![0, 1, 2, 3].includes(c.level) || s.hero.inCombat() || charmCost(c.level) - charmCost(charm.level) > points(s)) return deny(s, 'charmLevel');
  charm.level = c.level;
  s.hero.refresh();
}

export function charmsReset(s: Sim, c: CommandMap['charmsReset']): void {
  const item = itemOf(s, c.uid);
  if (!item || s.hero.inCombat()) return deny(s, 'charmsReset');
  for (const charm of item.charms) charm.level = 0;
  s.hero.refresh();
}

/** Spark: embers right away, then pick via recutPick. New variants repeat nothing already on the item. */
export function recut(s: Sim, c: CommandMap['recut']): void {
  const item = itemOf(s, c.uid), part = partOf(s);
  if (part.recut && !s.loot.find(part.recut.uid)) part.recut = null;
  if (!item?.charms[c.place] || item.temporary || part.recut || s.w.run.kind !== 'camp' || !s.campaign.unlocked('service:recut')) return deny(s, 'recut');
  const taken = item.charms.flatMap((it) => it.options), rng = s.w.rng.shop;
  const pool = Object.values(data.charms).filter((it) => it.slot === item.slot && !taken.includes(it.id)).map((it) => it.id);
  if (pool.length < 2 || !s.loot.embers(-recutCost(item.power), 'recut')) return deny(s, 'recut');
  const first = pick(rng, pool), second = pick(rng, pool.filter((id) => id !== first));
  part.recut = { uid: item.uid, place: c.place, options: [first, second] };
}

/** 0 and 1: new charm with the same rank. 2: keep the old. */
export function recutPick(s: Sim, c: CommandMap['recutPick']): void {
  const part = partOf(s), offer = part.recut, charm = offer && s.loot.find(offer.uid)?.charms[offer.place];
  if (!offer || !charm || s.hero.inCombat()) return deny(s, 'recutPick');
  part.recut = null;
  if (c.option === 2) return;
  charm.options = offer.options;
  charm.pick = c.option;
  s.hero.refresh();
}
