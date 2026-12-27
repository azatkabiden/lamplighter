import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import type { CommandOf } from '../../core/commands.ts';
import type { Item, Profile } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { charmCost, MAX_UPGRADES, recutCost, transferCost, upgradeCost } from '../../data/formulas.ts';
import { HERO, SHOP, STORAGE } from '../../data/rules.ts';
import { count, WORDS } from '../kit/format.ts';

/**
 * Why not, in words. '' means allowed. sim decides anyway: this is only the explanation, why.test.ts checks it against commands.
 */
export type Why = string;

export const waits = (p: Profile, uid: string): boolean => !!p.parts.loot?.scrap?.uids.includes(uid);
/** Taken off only for the trial: will return. */
export const lent = (p: Profile, it: Item): boolean => p.parts.loot?.lent[it.slot] === it.uid;
export const worn = (p: Profile, it: Item): boolean => p.worn[it.slot] === it.uid;
export const recutting = (p: Profile, uid: string): boolean => p.parts.enchants?.recut?.uid === uid;
export const atHome = (s: Sim): boolean => s.w.run.kind === 'camp' || s.w.run.over !== '';
export const everything = (p: Profile): Item[] => [...p.bag, ...p.chest, ...p.wagon];
export const room = (p: Profile, at: 'bag' | 'chest'): number => STORAGE[at] - p[at].filter((it) => !it.temporary).length;

const COMBAT = t('Finish the fight first'), PENDING = t('Awaiting salvage, undo first'), LOAN = t('On loan for the trial'), GIVEN = t('The trial lends you a weapon');
const short = (s: Sim, cost: number): Why => (s.w.profile.embers < cost ? t`You're ${count(cost - s.w.profile.embers, WORDS.ember)} short` : '');
const service = (s: Sim, id: string, who: string): Why => (s.w.run.kind !== 'camp' ? t('Only at camp') : s.campaign.unlocked(id) ? '' : t`${who} can't do that yet`);

/** Slot taken by a trial-issued item: can't change until it ends. */
export const given = (p: Profile, it: Item): boolean => p.bag.some((o) => o.temporary && o.slot === it.slot && o !== it);

export function whyEquip(s: Sim, it: Item): Why {
  const p = s.w.profile;
  if (!p.bag.includes(it)) return t('Put it in the bag first');
  if (worn(p, it)) return t('Already equipped');
  if (given(p, it)) return GIVEN;
  return it.slot === 'armor' && s.hero.inCombat() ? t("Can't change armor in combat") : '';
}
/** Salvage or give for transfer. */
function whyPart(p: Profile, it: Item): Why {
  if (it.temporary) return LOAN;
  if (worn(p, it)) return t("In use, swap first");
  if (lent(p, it)) return t('Returns after the trial');
  if (it.locked) return t('Locked');
  if (waits(p, it.uid)) return t('Already awaiting salvage');
  return recutting(p, it.uid) ? t('Spark awaits your charm choice') : '';
}
export function whyScrap(s: Sim, it: Item): Why {
  if (!s.campaign.unlocked('service:scrap')) return t('Zahar will teach you to salvage');
  if (s.hero.inCombat()) return COMBAT;
  if (!atHome(s) && !s.w.profile.bag.includes(it)) return t('Only at camp');
  return whyPart(s.w.profile, it);
}
export function whyTake(s: Sim, it: Item, to: 'bag' | 'chest'): Why {
  const p = s.w.profile;
  if (!atHome(s)) return t('The chest is back at camp');
  if (it.temporary) return LOAN;
  if (worn(p, it)) return t("In use, swap first");
  if (lent(p, it)) return t('Returns after the trial');
  if (waits(p, it.uid)) return PENDING;
  return room(p, to) > 0 ? '' : to === 'bag' ? t('Bag is full') : t('Chest is full');
}
export const whyLock = (s: Sim, it: Item): Why => (waits(s.w.profile, it.uid) ? PENDING : '');

// ─── Zahar
export const priceUpgrade = (s: Sim, it: Item): number => (s.w.profile.parts.loot?.freeUpgrade ?? true ? 0 : upgradeCost(it.power, it.upgrades));
export function whyUpgrade(s: Sim, it: Item): Why {
  return service(s, 'service:upgrade', t('Zahar')) || (it.temporary ? LOAN : waits(s.w.profile, it.uid) ? PENDING : it.upgrades >= MAX_UPGRADES ? t('As good as it gets') : short(s, priceUpgrade(s, it)));
}
export function whyTransfer(s: Sim, to: Item, from: Item): Why {
  const p = s.w.profile, no = service(s, 'service:transfer', t('Zahar'));
  if (no) return no;
  if (to.temporary) return LOAN;
  if (waits(p, to.uid)) return PENDING;
  if (to.rarity !== 'legendary' || to.slot !== from.slot || to === from) return t("These items don't match");
  if (from.power <= to.power) return t('You need a stronger item');
  return whyPart(p, from) || short(s, transferCost(to.power, from.power));
}

// ─── Charms
export function whyPick(s: Sim, it: Item, place: number): Why {
  if (waits(s.w.profile, it.uid)) return PENDING;
  if (it.charms[place].level > 0) return t('Refund the points first, or go see Spark');
  return s.hero.inCombat() && s.w.run.conditions.includes('swap') ? COMBAT : '';
}
export function whyLevel(s: Sim, it: Item, place: number, level: number): Why {
  const c = it.charms[place], need = charmCost(level) - charmCost(c.level) - s.enchants.points();
  if (waits(s.w.profile, it.uid)) return PENDING;
  if (s.hero.inCombat()) return COMBAT;
  if (c.pick < 0) return t('Choose a charm first');
  return need > 0 ? t`You're ${count(need, WORDS.point)} short` : '';
}
export const whyReset = (s: Sim, it: Item): Why => (waits(s.w.profile, it.uid) ? PENDING : s.hero.inCombat() ? COMBAT : it.charms.some((c) => c.level > 0) ? '' : t('No points here'));
export const priceRecut = (it: Item): number => recutCost(it.power);
export function whyRecut(s: Sim, it: Item): Why {
  const p = s.w.profile, offer = p.parts.enchants?.recut, no = service(s, 'service:recut', t('Spark'));
  if (no) return no;
  if (offer && everything(p).some((o) => o.uid === offer.uid)) return t('Finish the last one first');
  if (it.temporary) return LOAN;
  if (waits(p, it.uid)) return PENDING;
  return it.charms.length ? short(s, priceRecut(it)) : t('It has no charms');
}

// ─── Galka, Mint, artifacts
export function whyBuy(s: Sim, index: number): Why {
  const p = s.w.profile, shop = p.parts.loot?.shop, no = service(s, 'service:shop', t('Galka'));
  if (no || !shop) return no || t('The counter is empty');
  if (index === SHOP.items && shop.items.length <= SHOP.items) return !s.campaign.unlocked('shop:artifacts') ? t('Not in stock yet') : shop.artifact ? short(s, shop.artifact.price) : t('Sold');
  const ware = shop.items[index];
  if (!ware) return t('Sold');
  return room(p, 'bag') > 0 || room(p, 'chest') > 0 ? short(s, ware.price) : t('Bag and chest are full');
}
export function whyRefresh(s: Sim): Why {
  const shop = s.w.profile.parts.loot?.shop, no = service(s, 'service:shop', t('Galka'));
  return no || (!shop ? t('The counter is empty') : shop.refreshed ? t("That's all until the next run") : short(s, shop.refresh));
}
export function whyPotion(s: Sim, id: string): Why {
  if (s.w.run.kind !== 'camp') return t('Only at camp');
  return s.w.profile.potions.includes(id) ? (s.w.profile.potion === id ? t('Already in your pocket') : '') : t("Mint hasn't brewed it yet");
}
export function whySlot(s: Sim, c: Pick<CommandOf<'artifactSlot'>, 'slot' | 'id'>): Why {
  const p = s.w.profile, level = HERO.artifactSlotLevels[c.slot];
  if (p.level < level) return t`From level ${level}`;
  if (s.hero.inCombat()) return COMBAT;
  if (c.id && !p.artifacts.includes(c.id)) return t('Not found yet', 'artifact');
  return p.artifactSlots[c.slot] === c.id ? (c.id ? t('Already here') : t('Empty')) : '';
}
export function whyLens(s: Sim, id: string): Why {
  const p = s.w.profile;
  if (!p.lenses.includes(id)) return t`Guarded by ${data.bosses[data.lenses[id]?.boss]?.name ?? t('a boss')}`;
  return p.lens === id ? t('Already fitted') : s.hero.inCombat() ? COMBAT : '';
}
