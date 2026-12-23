import type { Item } from '../../core/types.ts';
import { STORAGE } from '../../data/rules.ts';
import { count, el, num, tabs, WORDS } from '../kit/index.ts';
import { lockWord, sheet } from './bag.ts';
import { action, emptyWords, filters, itemGrid, openShell, purse, repick, sift, total, sideSheet } from './common.ts';
import type { Ctx } from './common.ts';
import { waits, whyLock, whyScrap, whyTake } from './why.ts';

type From = 'bag' | 'chest' | 'wagon';

/** Сумка слева, сундук или повозка Галки справа. Ввод перекладывает на другую сторону. */
export function openChest(ctx: Ctx): void {
  const { s } = ctx, { profile: p } = s.w, at = { bag: { i: 0 }, far: { i: 0 } };
  let far: 'chest' | 'wagon' = p.wagon.length ? 'wagon' : 'chest', side: 'bag' | 'far' = 'bag', picked = { bag: '', far: '' };
  const item = (): Item | null => s.loot.find(picked[side]), from = (): From => (side === 'bag' ? 'bag' : far), used = (l: 'bag' | 'chest'): number => p[l].filter((it) => !it.temporary).length;
  const pick = (where: 'bag' | 'far', uid: string): void => { if (side === where && picked[where] === uid) return; side = where; picked[where] = uid; ctx.update(); };
  const move = action(ctx, { label: 'В сундук', code: 'KeyE', kind: 'main', run: () => {
    const it = item(), a = from(), to = a === 'bag' ? 'chest' : 'bag';
    if (it) ctx.send({ type: 'take', uid: it.uid, from: a, to }, whyTake(s, it, to), () => p[to].includes(it));
  } });
  const melt = action(ctx, { label: 'Разобрать', code: 'KeyX', run: () => { const it = item(); if (!it) return; if (waits(p, it.uid)) ctx.scrap.undo(); else ctx.scrap.start([it], whyScrap(s, it)); } });
  const lock = action(ctx, { label: 'Замок', code: 'KeyF', kind: 'quiet', run: () => { const it = item(); if (it) { const on = !it.locked; ctx.send({ type: 'lock', uid: it.uid, on }, whyLock(s, it), () => it.locked === on); } } });
  const grids = {
    bag: itemGrid(ctx, { label: 'Сумка', empty: '', picked: () => (side === 'bag' ? picked.bag : ''), pick: (it) => pick('bag', it.uid), use: () => move.press() }),
    far: itemGrid(ctx, { label: 'Сундук', empty: '', picked: () => (side === 'far' ? picked.far : ''), pick: (it) => pick('far', it.uid), use: () => move.press() }),
  };
  const head = el('h3'), bar = el('div', 'far-bar'), sheetBox = sideSheet(), money = purse(ctx), alarm = el('p', 'size full');
  let drawn = '';
  /** Повозка появляется вкладкой, только когда в ней что-то ждёт. */
  function paintBar(): void {
    if (far === 'wagon' && !p.wagon.length) far = 'chest';
    const full = `${num(used('chest'))} из ${num(STORAGE.chest)}`, chest = `Сундук ${p.wagon.length ? full.replace(' из ', '/') : full}`, key = `${chest}|${p.wagon.length}|${far}`;
    if (key === drawn) return;
    const held = bar.contains(document.activeElement);
    drawn = key;
    bar.replaceChildren(p.wagon.length ? tabs<'chest' | 'wagon'>({ label: 'Откуда', value: far, items: [{ id: 'chest', label: chest }, { id: 'wagon', label: 'Повозка', badge: p.wagon.length }], onChange: (id) => { far = id; ctx.update(); } }) : el('h3', '', chest));
    if (held) bar.querySelector<HTMLElement>('[aria-selected=true]')?.focus();
  }
  openShell(ctx, {
    id: 'chest', title: 'Сундук вещей', body: [filters(ctx), el('div', 'stores', el('div', 'store', head, grids.bag.root), el('div', 'store', bar, grids.far.root), sheetBox)], have: [money.root], foot: [alarm, el('div', 'deeds', move.root, melt.root, lock.root)],
    actions: () => [move, melt, lock],
    first: () => grids[side].focus() || grids[side === 'bag' ? 'far' : 'bag'].focus() || bar.querySelector<HTMLElement>('button'),
    update() {
      paintBar();
      const near = sift(p.bag, ctx.filter), away = sift(p[far], ctx.filter);
      picked = { bag: repick(near, picked.bag, at.bag), far: repick(away, picked.far, at.far) };
      if (!picked[side]) side = side === 'bag' ? 'far' : 'bag';
      head.textContent = `Сумка ${num(used('bag'))} из ${num(STORAGE.bag)}`;
      head.classList.toggle('full', used('bag') >= STORAGE.bag);
      grids.bag.set(near);
      grids.far.set(away);
      grids.bag.root.querySelector('.empty')?.replaceChildren(emptyWords(ctx, p.bag, 'Сумка пуста.'));
      grids.far.root.querySelector('.empty')?.replaceChildren(emptyWords(ctx, p[far], 'Сундук пуст. Сложи сюда всё, что жалко.'));
      const it = item(), to = from() === 'bag' ? 'chest' : 'bag', over = p.wagon.filter((o) => !waits(p, o.uid)).length - STORAGE.wagon;
      sheetBox.replaceChildren(...sheet(ctx, it, 'Здесь будет вещь, на которую смотришь.'));
      money.update();
      alarm.textContent = over > 0 ? `До вылазки разбери ещё ${count(over, WORDS.item)} из повозки` : p.wagon.length ? `В повозке ждёт ${count(p.wagon.length, WORDS.item)}` : '';
      move.set({ hide: !it, label: to === 'chest' ? 'В сундук' : 'В сумку', why: it ? whyTake(s, it, to) : '' });
      melt.set({ hide: !it || !p.unlocked.includes('service:scrap'), ...(it && waits(p, it.uid) ? { label: 'Вернуть', note: 'ещё не поздно' } : { why: it ? whyScrap(s, it) : '', note: it ? `+${count(total([it]), WORDS.ember)}` : '' }) });
      lock.set({ hide: !it, label: lockWord(it), why: it ? whyLock(s, it) : '' });
    },
  });
}
