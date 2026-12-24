import type { Sim } from '../../core/api.ts';
import type { CommandMap } from '../../core/commands.ts';
import { round } from '../../core/math.ts';
import { chance, pick } from '../../core/rng.ts';
import type { Profile, Run } from '../../core/types.ts';
import { artifactCost, refreshCost, shopCost } from '../../data/formulas.ts';
import { data } from '../../data/index.ts';
import { SHOP } from '../../data/rules.ts';
import { room, store } from './bag.ts';
import { memoryOf, named, remember, roll } from './roll.ts';
import { spend } from './smith.ts';
import { inCamp, limitOf, lists, missing, parts } from './state.ts';

/** Сила героя по лучшим вещам: снять их или сходить на лёгкий уровень ради дешёвого артефакта нельзя. */
function best(p: Profile): number {
  const items = lists(p).flat().filter((it) => !it.temporary);
  return (['melee', 'ranged', 'armor'] as const).reduce((sum, slot) => sum + items.reduce((v, it) => (it.slot === slot ? Math.max(v, it.power) : v), 1), 0) / 3;
}

function artifact(s: Sim, power: number): { id: string; price: number } | null {
  const p = s.w.profile, list = missing(p);
  return list.length ? { id: pick(s.w.rng.shop, list), price: artifactCost(Math.max(power, best(p))) } : null;
}

/** Сила завоза после вылазки: её Р, а на Ночи и Тьме не меньше средней Силы вещей героя: с разбросом товара выходит чуть сильнее надетого, иначе там покупать нечего. Потолок Бездны действует и здесь. */
export function wares(s: Sim, run: Pick<Run, 'power' | 'difficulty' | 'kind'>): number {
  const own = run.difficulty === 'dusk' ? 0 : round(best(s.w.profile));
  return Math.min(Math.max(run.power, own), limitOf(s, run.kind) - SHOP.power[1]);
}

/** Новый завоз Силы power. Артефактов больше не осталось: на их полке ещё одна вещь. */
export function restock(s: Sim, power: number, refreshed = false): void {
  const p = s.w.profile, rng = s.w.rng.shop, m = memoryOf(p), full = Object.keys(data.artifacts).every((id) => p.artifacts.includes(id));
  const items = Array.from({ length: SHOP.items + (full ? SHOP.artifacts : 0) }, () => {
    const item = named(p, roll(rng, p, m, { power, rank: 'plain', from: 'dusk', rarity: chance(rng, SHOP.rare) ? 'rare' : 'common', spread: SHOP.power }));
    remember(m, item);
    return { item, price: shopCost(item.power) };
  });
  parts(p).shop = { power, items, artifact: artifact(s, power), refresh: refreshCost(power), refreshed };
}

/** Артефакт нашёлся сам: на прилавке другой. */
export function reshelve(s: Sim): void {
  const { shop } = parts(s.w.profile);
  if (shop?.artifact && s.w.profile.artifacts.includes(shop.artifact.id)) shop.artifact = artifact(s, shop.power);
}

/** index 0–2 вещи, 3 артефакт или четвёртая вещь. */
export function buy(s: Sim, c: CommandMap['buy']): void {
  const p = s.w.profile, { shop } = parts(p), no = (): void => s.emit('denied', { what: 'buy' });
  if (!shop || !inCamp(s, 'service:shop')) return no();
  if (c.index === SHOP.items && shop.items.length <= SHOP.items) {
    const ware = shop.artifact;
    if (!ware || !s.campaign.unlocked('shop:artifacts') || p.artifacts.includes(ware.id) || !spend(s, ware.price, 'shop')) return no();
    shop.artifact = null;
    s.artifacts.own(ware.id);
    s.emit('pickup', { kind: 'artifact', amount: 0, ref: ware.id, item: null });
    return;
  }
  const ware = shop.items[c.index];
  if (!ware || !(room(p, 'bag') || room(p, 'chest')) || !spend(s, ware.price, 'shop')) return no();
  shop.items[c.index] = null;
  store(p, ware.item);
}

export function refreshShop(s: Sim): void {
  const { shop } = parts(s.w.profile);
  if (!shop || shop.refreshed || !inCamp(s, 'service:shop') || !spend(s, shop.refresh, 'refresh')) return s.emit('denied', { what: 'refreshShop' });
  restock(s, shop.power, true);
}
