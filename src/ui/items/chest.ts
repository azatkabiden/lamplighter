import { t } from '../../core/text.ts';
import type { Item } from '../../core/types.ts';
import { STORAGE } from '../../data/rules.ts';
import { count, el, num, tabs, WORDS } from '../kit/index.ts';
import { lockWord, sheet } from './bag.ts';
import { action, emptyWords, filters, itemGrid, openShell, purse, repick, sift, total, sideSheet } from './common.ts';
import type { Ctx } from './common.ts';
import { waits, whyLock, whyScrap, whyTake } from './why.ts';

type From = 'bag' | 'chest' | 'wagon';

/** Bag left, chest or Galka's wagon right. Enter moves to the other side. */
export function openChest(ctx: Ctx): void {
  const { s } = ctx, { profile: p } = s.w, at = { bag: { i: 0 }, far: { i: 0 } };
  let far: 'chest' | 'wagon' = p.wagon.length ? 'wagon' : 'chest', side: 'bag' | 'far' = 'bag', picked = { bag: '', far: '' };
  const item = (): Item | null => s.loot.find(picked[side]), from = (): From => (side === 'bag' ? 'bag' : far), used = (l: 'bag' | 'chest'): number => p[l].filter((it) => !it.temporary).length;
  const pick = (where: 'bag' | 'far', uid: string): void => { if (side === where && picked[where] === uid) return; side = where; picked[where] = uid; ctx.update(); };
  const move = action(ctx, { label: t('To chest'), code: 'KeyE', kind: 'main', run: () => {
    const it = item(), a = from(), to = a === 'bag' ? 'chest' : 'bag';
    if (it) ctx.send({ type: 'take', uid: it.uid, from: a, to }, whyTake(s, it, to), () => p[to].includes(it));
  } });
  const melt = action(ctx, { label: t('Salvage'), code: 'KeyX', run: () => { const it = item(); if (!it) return; if (waits(p, it.uid)) ctx.scrap.undo(); else void ctx.scrap.start([it]); } });
  const lock = action(ctx, { label: t('Lock'), code: 'KeyF', kind: 'quiet', run: () => { const it = item(); if (it) { const on = !it.locked; ctx.send({ type: 'lock', uid: it.uid, on }, whyLock(s, it), () => it.locked === on); } } });
  const grids = {
    bag: itemGrid(ctx, { label: t('Bag'), empty: '', picked: () => (side === 'bag' ? picked.bag : ''), pick: (it) => pick('bag', it.uid), use: () => move.press() }),
    far: itemGrid(ctx, { label: t('Chest'), empty: '', picked: () => (side === 'far' ? picked.far : ''), pick: (it) => pick('far', it.uid), use: () => move.press() }),
  };
  const head = el('h3'), bar = el('div', 'far-bar'), sheetBox = sideSheet(), money = purse(ctx), alarm = el('p', 'size full');
  let drawn = '';
  /** The wagon appears as a tab only when something waits in it. */
  function paintBar(): void {
    if (far === 'wagon' && !p.wagon.length) far = 'chest';
    const full = t`${num(used('chest'))} of ${num(STORAGE.chest)}`, chest = t`Chest ${p.wagon.length ? full.replace(t(' of '), '/') : full}`, key = `${chest}|${p.wagon.length}|${far}`;
    if (key === drawn) return;
    const held = bar.contains(document.activeElement);
    drawn = key;
    bar.replaceChildren(p.wagon.length ? tabs<'chest' | 'wagon'>({ label: t('From'), value: far, items: [{ id: 'chest', label: chest }, { id: 'wagon', label: t('Wagon'), badge: p.wagon.length }], onChange: (id) => { far = id; ctx.update(); } }) : el('h3', '', chest));
    if (held) bar.querySelector<HTMLElement>('[aria-selected=true]')?.focus();
  }
  openShell(ctx, {
    id: 'chest', title: t('Item chest'), body: [filters(ctx), el('div', 'stores', el('div', 'store', head, grids.bag.root), el('div', 'store', bar, grids.far.root), sheetBox)], have: [money.root], foot: [alarm, el('div', 'deeds', move.root, melt.root, lock.root)],
    actions: () => [move, melt, lock],
    first: () => grids[side].focus() || grids[side === 'bag' ? 'far' : 'bag'].focus() || bar.querySelector<HTMLElement>('button'),
    update() {
      paintBar();
      const near = sift(p.bag, ctx.filter), away = sift(p[far], ctx.filter);
      picked = { bag: repick(near, picked.bag, at.bag), far: repick(away, picked.far, at.far) };
      if (!picked[side]) side = side === 'bag' ? 'far' : 'bag';
      head.textContent = t`Bag ${num(used('bag'))} of ${num(STORAGE.bag)}`;
      head.classList.toggle('full', used('bag') >= STORAGE.bag);
      grids.bag.set(near, emptyWords(ctx, p.bag, t('The bag is empty.')));
      grids.far.set(away, emptyWords(ctx, p[far], t("The chest is empty. Stash whatever you can't part with.")));
      const it = item(), to = from() === 'bag' ? 'chest' : 'bag', over = p.wagon.filter((o) => !waits(p, o.uid)).length - STORAGE.wagon;
      sheetBox.replaceChildren(...sheet(ctx, it, t("The item you're looking at will appear here.")));
      money.update();
      alarm.textContent = over > 0 ? t`Before the next run, salvage ${count(over, WORDS.item)} from the wagon` : p.wagon.length ? t`Waiting in the wagon: ${count(p.wagon.length, WORDS.item)}` : '';
      move.set({ hide: !it, label: to === 'chest' ? t('To chest') : t('To bag'), why: it ? whyTake(s, it, to) : '' });
      melt.set({ hide: !it || !p.unlocked.includes('service:scrap'), ...(it && waits(p, it.uid) ? { label: t('Undo'), note: t('not too late') } : { why: it ? whyScrap(s, it) : '', note: it ? `+${count(total([it]), WORDS.ember)}` : '' }) });
      lock.set({ hide: !it, label: lockWord(it), why: it ? whyLock(s, it) : '' });
    },
  });
}
