import { t } from '../../core/text.ts';
import type { Item } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { SHOP } from '../../data/rules.ts';
import { count, el, icons, itemName, itemPicture, num, picture, RARITY_WORD, roll, SLOT_WORD, svg, versus, WORDS, worth } from '../kit/index.ts';
import { sheet } from './bag.ts';
import { action, openShell, purse, shelf as makeShelf, wornOf, sideSheet } from './common.ts';
import type { Ctx } from './common.ts';
import { room, whyBuy, whyRefresh } from './why.ts';

/** Counter line, vials or charms: a large button. Click and arrows select, Enter acts. */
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
  /** Under selection the artifact shelf. Once the hero has them all, a fourth item is there. */
  const relic = (): boolean => at === SHOP.items && (stock()?.items.length ?? 0) <= SHOP.items;
  const pick = (i: number) => (): void => { if (at !== i) { at = i; ctx.update(); } };
  const buy = action(ctx, { label: t('Buy'), code: 'KeyE', kind: 'main', icon: 'ember', run: () => {
    const shop = stock(), good = shop?.items[at]?.item, art = shop?.artifact, why = whyBuy(s, at);
    const ok = ctx.send({ type: 'buy', index: at }, why, () => (relic() ? !!art && p.artifacts.includes(art.id) : !!good && !!s.loot.find(good.uid)));
    if (!ok) return;
    const name = good ? itemName(good) : data.artifacts[art?.id ?? '']?.name ?? '';
    ctx.kit.notices.show({ id: 'items', icon: 'bag', title: name, text: relic() ? t('Yours for good now. Slot it in the inventory.') : good && p.bag.includes(good) ? t("It's in your bag.") : t("The bag is full, so it's in the chest."), time: 4 });
  } });
  const renew = action(ctx, { label: t('Refresh stock'), code: 'KeyR', run: () => {
    const was = stock()?.items;
    ctx.send({ type: 'refreshShop' }, whyRefresh(s), () => stock()?.items !== was);
  } });
  const cost = (v: number): HTMLElement => el('span', `cost${v > p.embers ? ' dear' : ''}`, svg(icons.ember, 'glyph'), el('b', '', num(v)), v > p.embers && el('small', '', t`${num(v - p.embers)} short`));
  const toBuy = (): void => { if (buy.off()) buy.press(); else buy.root.focus(); };
  const good = (it: Item, price: number, i: number): HTMLElement => ware(it.rarity, pick(i), toBuy, el('span', `nest ${it.rarity}`, itemPicture(it, 48)), el('span', 'what', el('b', '', itemName(it)), el('small', '', t`${RARITY_WORD[it.rarity]} · ${SLOT_WORD[it.slot].toLowerCase()} · Power ${num(it.power)} · ${worth(it).name.toLowerCase()} ${num(worth(it).value)}`), versus(it, wornOf(s, it))), cost(price));
  const gap = (i: number, title: string, text: string): HTMLElement => ware('sold', pick(i), () => buy.press(), el('span', 'nest empty'), el('span', 'what', el('b', '', title), el('small', '', text)));

  openShell(ctx, {
    id: 'shop', title: t("Galka's shop"), note: ctx.talk.shop, body: [el('div', 'counter-top', shelf, side)], have: [money.root, size], foot: [el('div', 'deeds', buy.root, renew.root)], actions: () => [buy, renew],
    first: () => shelf.querySelectorAll<HTMLElement>('.ware')[at],
    update() {
      const shop = stock();
      money.update();
      const art = shop?.artifact, open = s.campaign.unlocked('shop:artifacts');
      paint(`${JSON.stringify(shop)}|${open}|${p.embers}|${Object.values(p.worn)}`, at, () => (shop ? [...shop.items.map((w, i) => (w ? good(w.item, w.price, i) : gap(i, t('Sold'), t('New stock after your next run')))),
        ...(shop.items.length > SHOP.items ? [] : [!open ? gap(SHOP.items, t('Artifact'), t('Galka will bring them once Mint is back')) : art ? ware('legendary', pick(SHOP.items), toBuy, el('span', 'nest legendary', picture('artifact', art.id, 48)), el('span', 'what', el('b', '', data.artifacts[art.id]?.name ?? t('Artifact')), el('small', '', t`Artifact · Cooldown ${num(data.artifacts[art.id]?.cooldown ?? 0)} s`)), cost(art.price))
          : gap(SHOP.items, p.artifacts.length >= Object.keys(data.artifacts).length ? t('You have every artifact') : t('Sold'), p.artifacts.length >= Object.keys(data.artifacts).length ? t('Galka is jealous') : t('A new one after your next run'))])]
        : [el('p', 'empty', t('Galka is still laying out her goods. Drop by after a run.'))]));
      const it = shop?.items[at]?.item ?? null, def = relic() && open && art ? data.artifacts[art.id] : null, price = relic() ? art?.price : shop?.items[at]?.price;
      side.replaceChildren(...(def ? [el('article', 'card legendary', el('header', '', el('span', 'nest big legendary', picture('artifact', def.id, 96)), el('div', '', el('h3', '', def.name), el('p', 'kind', t('Artifact')), el('p', 'force', t('Cooldown '), el('b', '', num(def.cooldown)), t(' s')))), el('p', 'about legend', def.about), def.joke ? el('p', 'joke', def.joke) : '', el('p', 'about', t('Yours for good. Grows stronger along with you.')))]
        : sheet(ctx, it, shop ? t('Nothing here. Galka brings fresh stock after every run.') : t('The counter is empty.'))));
      size.textContent = t`Bag: ${room(p, 'bag') > 0 ? t`${num(room(p, 'bag'))} free` : t('full')}`;
      size.classList.toggle('full', room(p, 'bag') <= 0);
      buy.set({ hide: !shop, why: whyBuy(s, at), note: price ? count(price, WORDS.ember) : '' });
      renew.set({ hide: !shop, why: whyRefresh(s), note: shop ? t`${count(shop.refresh, WORDS.ember)}, one time` : '' });
    },
  });
}
