import type { Sim } from '../../core/api.ts';
import type { CommandOf } from '../../core/commands.ts';
import type { Item, Profile } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { charmCost, MAX_UPGRADES, recutCost, transferCost, upgradeCost } from '../../data/formulas.ts';
import { HERO, SHOP, STORAGE } from '../../data/rules.ts';
import { count, WORDS } from '../kit/format.ts';

/**
 * Почему нельзя, словами. '' значит можно. Решает всё равно sim: здесь только объяснение, его сверяет с командами why.test.ts.
 */
export type Why = string;

export const waits = (p: Profile, uid: string): boolean => !!p.parts.loot?.scrap?.uids.includes(uid);
/** Снята только на время испытания: вернётся. */
export const lent = (p: Profile, it: Item): boolean => p.parts.loot?.lent[it.slot] === it.uid;
export const worn = (p: Profile, it: Item): boolean => p.worn[it.slot] === it.uid;
export const recutting = (p: Profile, uid: string): boolean => p.parts.enchants?.recut?.uid === uid;
export const atHome = (s: Sim): boolean => s.w.run.kind === 'camp' || s.w.run.over !== '';
export const everything = (p: Profile): Item[] => [...p.bag, ...p.chest, ...p.wagon];
export const room = (p: Profile, at: 'bag' | 'chest'): number => STORAGE[at] - p[at].filter((it) => !it.temporary).length;

const COMBAT = 'Сначала закончи бой', PENDING = 'Ждёт разбора, сначала верни', LOAN = 'Выдана на испытание', GIVEN = 'Оружие дано на испытание';
const short = (s: Sim, cost: number): Why => (s.w.profile.embers < cost ? `Не хватает ${count(cost - s.w.profile.embers, WORDS.ember)}` : '');
const service = (s: Sim, id: string, who: string): Why => (s.w.run.kind !== 'camp' ? 'Только в лагере' : s.campaign.unlocked(id) ? '' : `${who} пока не умеет`);

/** Место занято вещью, выданной на испытание: до его конца не сменить. */
export const given = (p: Profile, it: Item): boolean => p.bag.some((o) => o.temporary && o.slot === it.slot && o !== it);

export function whyEquip(s: Sim, it: Item): Why {
  const p = s.w.profile;
  if (!p.bag.includes(it)) return 'Сначала положи в сумку';
  if (worn(p, it)) return 'Уже на тебе';
  if (given(p, it)) return GIVEN;
  return it.slot === 'armor' && s.hero.inCombat() ? 'Броню в бою не сменить' : '';
}
/** Разобрать или отдать в переплавку. */
function whyPart(p: Profile, it: Item): Why {
  if (it.temporary) return LOAN;
  if (worn(p, it)) return 'На тебе, сначала смени';
  if (lent(p, it)) return 'Вернётся после испытания';
  if (it.locked) return 'Под замком';
  if (waits(p, it.uid)) return 'Уже ждёт разбора';
  return recutting(p, it.uid) ? 'Искра ждёт выбора чары' : '';
}
export function whyScrap(s: Sim, it: Item): Why {
  if (!s.campaign.unlocked('service:scrap')) return 'Разбору научит Захар';
  if (s.hero.inCombat()) return COMBAT;
  if (!atHome(s) && !s.w.profile.bag.includes(it)) return 'Только в лагере';
  return whyPart(s.w.profile, it);
}
export function whyTake(s: Sim, it: Item, to: 'bag' | 'chest'): Why {
  const p = s.w.profile;
  if (!atHome(s)) return 'Сундук остался в лагере';
  if (it.temporary) return LOAN;
  if (worn(p, it)) return 'На тебе, сначала смени';
  if (lent(p, it)) return 'Вернётся после испытания';
  if (waits(p, it.uid)) return PENDING;
  return room(p, to) > 0 ? '' : to === 'bag' ? 'Сумка полна' : 'Сундук полон';
}
export const whyLock = (s: Sim, it: Item): Why => (waits(s.w.profile, it.uid) ? PENDING : '');

// ─── Захар
export const priceUpgrade = (s: Sim, it: Item): number => (s.w.profile.parts.loot?.freeUpgrade ?? true ? 0 : upgradeCost(it.power, it.upgrades));
export function whyUpgrade(s: Sim, it: Item): Why {
  return service(s, 'service:upgrade', 'Захар') || (it.temporary ? LOAN : waits(s.w.profile, it.uid) ? PENDING : it.upgrades >= MAX_UPGRADES ? 'Дальше некуда' : short(s, priceUpgrade(s, it)));
}
export function whyTransfer(s: Sim, to: Item, from: Item): Why {
  const p = s.w.profile, no = service(s, 'service:transfer', 'Захар');
  if (no) return no;
  if (to.temporary) return LOAN;
  if (waits(p, to.uid)) return PENDING;
  if (to.rarity !== 'legendary' || to.slot !== from.slot || to === from) return 'Эти вещи не пара';
  if (from.power <= to.power) return 'Нужна вещь сильнее';
  return whyPart(p, from) || short(s, transferCost(to.power, from.power));
}

// ─── Чары
export function whyPick(s: Sim, it: Item, place: number): Why {
  if (waits(s.w.profile, it.uid)) return PENDING;
  if (it.charms[place].level > 0) return 'Сначала верни очки или иди к Искре';
  return s.hero.inCombat() && s.w.run.conditions.includes('swap') ? COMBAT : '';
}
export function whyLevel(s: Sim, it: Item, place: number, level: number): Why {
  const c = it.charms[place], need = charmCost(level) - charmCost(c.level) - s.enchants.points();
  if (waits(s.w.profile, it.uid)) return PENDING;
  if (s.hero.inCombat()) return COMBAT;
  if (c.pick < 0) return 'Сначала выбери чару';
  return need > 0 ? `Не хватает ${count(need, WORDS.point)}` : '';
}
export const whyReset = (s: Sim, it: Item): Why => (waits(s.w.profile, it.uid) ? PENDING : s.hero.inCombat() ? COMBAT : it.charms.some((c) => c.level > 0) ? '' : 'Очков здесь нет');
export const priceRecut = (it: Item): number => recutCost(it.power);
export function whyRecut(s: Sim, it: Item): Why {
  const p = s.w.profile, offer = p.parts.enchants?.recut, no = service(s, 'service:recut', 'Искра');
  if (no) return no;
  if (offer && everything(p).some((o) => o.uid === offer.uid)) return 'Сначала закончи прошлую';
  if (it.temporary) return LOAN;
  if (waits(p, it.uid)) return PENDING;
  return it.charms.length ? short(s, priceRecut(it)) : 'Чар на ней нет';
}

// ─── Галка, Мята, артефакты
export function whyBuy(s: Sim, index: number): Why {
  const p = s.w.profile, shop = p.parts.loot?.shop, no = service(s, 'service:shop', 'Галка');
  if (no || !shop) return no || 'Прилавок пуст';
  if (index === SHOP.items && shop.items.length <= SHOP.items) return !s.campaign.unlocked('shop:artifacts') ? 'Ещё не привезли' : shop.artifact ? short(s, shop.artifact.price) : 'Продано';
  const ware = shop.items[index];
  if (!ware) return 'Продано';
  return room(p, 'bag') > 0 || room(p, 'chest') > 0 ? short(s, ware.price) : 'Сумка и сундук полны';
}
export function whyRefresh(s: Sim): Why {
  const shop = s.w.profile.parts.loot?.shop, no = service(s, 'service:shop', 'Галка');
  return no || (!shop ? 'Прилавок пуст' : shop.refreshed ? 'До новой вылазки всё' : short(s, shop.refresh));
}
export function whyPotion(s: Sim, id: string): Why {
  if (s.w.run.kind !== 'camp') return 'Только в лагере';
  return s.w.profile.potions.includes(id) ? (s.w.profile.potion === id ? 'Уже в кармане' : '') : 'Мята ещё не сварила';
}
export function whySlot(s: Sim, c: Pick<CommandOf<'artifactSlot'>, 'slot' | 'id'>): Why {
  const p = s.w.profile, level = HERO.artifactSlotLevels[c.slot];
  if (p.level < level) return `С ${level}-го уровня`;
  if (s.hero.inCombat()) return COMBAT;
  if (c.id && !p.artifacts.includes(c.id)) return 'Ещё не найден';
  return p.artifactSlots[c.slot] === c.id ? (c.id ? 'Уже здесь' : 'Пусто') : '';
}
export function whyLens(s: Sim, id: string): Why {
  const p = s.w.profile;
  if (!p.lenses.includes(id)) return `Хранит ${data.bosses[data.lenses[id]?.boss]?.name ?? 'босс'}`;
  return p.lens === id ? 'Уже в фонаре' : s.hero.inCombat() ? COMBAT : '';
}
