import type { Item } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { SHOP } from '../../data/rules.ts';
import { count, el, icons, itemName, itemPicture, num, picture, RARITY_WORD, roll, SLOT_WORD, svg, versus, WORDS, worth } from '../kit/index.ts';
import { sheet } from './bag.ts';
import { action, openShell, purse, shelf as makeShelf, wornOf, sideSheet } from './common.ts';
import type { Ctx } from './common.ts';
import { room, whyBuy, whyRefresh } from './why.ts';

/** Строка прилавка, склянки или чары: крупная кнопка. Выбирают щелчок и стрелки, дело делает Ввод. */
export function ware(cls: string, pick: () => void, use: () => void, ...kids: (Node | string | false)[]): HTMLButtonElement {
  const b = el('button', `ware ${cls}`, ...kids);
  b.type = 'button';
  b.addEventListener('focus', pick);
  b.addEventListener('click', (e) => { if (e.detail === 0) use(); });
  return b;
}

export function openShop(ctx: Ctx): void {
  const { s } = ctx, { profile: p } = s.w, stock = () => p.parts.loot?.shop ?? null, shelf = roll(el('div', 'shelf')), side = sideSheet(), money = purse(ctx), size = el('p', 'size'), paint = makeShelf(shelf);
  let at = 0;
  /** Под выбором полка артефакта. Когда все они у героя, там четвёртая вещь. */
  const relic = (): boolean => at === SHOP.items && (stock()?.items.length ?? 0) <= SHOP.items;
  const pick = (i: number) => (): void => { if (at !== i) { at = i; ctx.update(); } };
  const buy = action(ctx, { label: 'Купить', code: 'KeyE', kind: 'main', icon: 'ember', run: () => {
    const shop = stock(), good = shop?.items[at]?.item, art = shop?.artifact, why = whyBuy(s, at);
    const ok = ctx.send({ type: 'buy', index: at }, why, () => (relic() ? !!art && p.artifacts.includes(art.id) : !!good && !!s.loot.find(good.uid)));
    if (!ok) return;
    const name = good ? itemName(good) : data.artifacts[art?.id ?? '']?.name ?? '';
    ctx.kit.notices.show({ id: 'items', icon: 'bag', title: name, text: relic() ? 'Теперь твой навсегда. Поставь его в инвентаре.' : good && p.bag.includes(good) ? 'Лежит в сумке.' : 'Сумка полна, лежит в сундуке.', time: 4 });
  } });
  const renew = action(ctx, { label: 'Обновить товар', code: 'KeyR', run: () => {
    const was = stock()?.items;
    ctx.send({ type: 'refreshShop' }, whyRefresh(s), () => stock()?.items !== was);
  } });
  const cost = (v: number): HTMLElement => el('span', `cost${v > p.embers ? ' dear' : ''}`, svg(icons.ember, 'glyph'), el('b', '', num(v)), v > p.embers && el('small', '', `не хватает ${num(v - p.embers)}`));
  const toBuy = (): void => { if (buy.off()) buy.press(); else buy.root.focus(); };
  const good = (it: Item, price: number, i: number): HTMLElement => ware(it.rarity, pick(i), toBuy, el('span', `nest ${it.rarity}`, itemPicture(it, 48)), el('span', 'what', el('b', '', itemName(it)), el('small', '', `${RARITY_WORD[it.rarity]} · ${SLOT_WORD[it.slot].toLowerCase()} · Сила ${num(it.power)} · ${worth(it).name.toLowerCase()} ${num(worth(it).value)}`), versus(it, wornOf(s, it))), cost(price));
  const gap = (i: number, title: string, text: string): HTMLElement => ware('sold', pick(i), () => buy.press(), el('span', 'nest empty'), el('span', 'what', el('b', '', title), el('small', '', text)));

  openShell(ctx, {
    id: 'shop', title: 'Лавка Галки', note: ctx.talk.shop, body: [el('div', 'counter-top', shelf, side)], have: [money.root, size], foot: [el('div', 'deeds', buy.root, renew.root)], actions: () => [buy, renew],
    first: () => shelf.querySelectorAll<HTMLElement>('.ware')[at],
    update() {
      const shop = stock();
      money.update();
      const art = shop?.artifact, open = s.campaign.unlocked('shop:artifacts');
      paint(`${JSON.stringify(shop)}|${open}|${p.embers}|${Object.values(p.worn)}`, at, () => (shop ? [...shop.items.map((w, i) => (w ? good(w.item, w.price, i) : gap(i, 'Продано', 'Новое будет после вылазки'))),
        ...(shop.items.length > SHOP.items ? [] : [!open ? gap(SHOP.items, 'Артефакт', 'Галка привезёт их, когда вернётся Мята') : art ? ware('legendary', pick(SHOP.items), toBuy, el('span', 'nest legendary', picture('artifact', art.id, 48)), el('span', 'what', el('b', '', data.artifacts[art.id]?.name ?? 'Артефакт'), el('small', '', `Артефакт · Перезарядка ${num(data.artifacts[art.id]?.cooldown ?? 0)} с`)), cost(art.price))
          : gap(SHOP.items, p.artifacts.length >= Object.keys(data.artifacts).length ? 'Все артефакты у тебя' : 'Продано', p.artifacts.length >= Object.keys(data.artifacts).length ? 'Галка завидует' : 'Новый будет после вылазки')])]
        : [el('p', 'empty', 'Галка ещё раскладывает товар. Зайди после вылазки.')]));
      const it = shop?.items[at]?.item ?? null, def = relic() && open && art ? data.artifacts[art.id] : null, price = relic() ? art?.price : shop?.items[at]?.price;
      side.replaceChildren(...(def ? [el('article', 'card legendary', el('header', '', el('span', 'nest big legendary', picture('artifact', def.id, 96)), el('div', '', el('h3', '', def.name), el('p', 'kind', 'Артефакт'), el('p', 'force', 'Перезарядка ', el('b', '', num(def.cooldown)), ' с'))), el('p', 'about legend', def.about), def.joke ? el('p', 'joke', def.joke) : '', el('p', 'about', 'Остаётся навсегда. Сила растёт вместе с тобой.'))]
        : sheet(ctx, it, shop ? 'Здесь пусто. Свежий товар Галка привозит после каждой вылазки.' : 'Прилавок пуст.')));
      size.textContent = `Сумка: ${room(p, 'bag') > 0 ? `свободно ${num(room(p, 'bag'))}` : 'полна'}`;
      size.classList.toggle('full', room(p, 'bag') <= 0);
      buy.set({ hide: !shop, why: whyBuy(s, at), note: price ? count(price, WORDS.ember) : '' });
      renew.set({ hide: !shop, why: whyRefresh(s), note: shop ? `${count(shop.refresh, WORDS.ember)}, один раз` : '' });
    },
  });
}
