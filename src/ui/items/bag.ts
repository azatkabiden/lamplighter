import type { Item, Slot } from '../../core/types.ts';
import { HERO, STORAGE } from '../../data/rules.ts';
import { count, el, emptyTile, icons, itemCard, itemName, itemTile, num, SLOT_WORD, svg, tabs, WORDS } from '../kit/index.ts';
import { charmBoard } from './charms.ts';
import { action, emptyWords, filters, itemGrid, openShell, purse, repick, sift, spent, swap, total, wornOf, sideSheet } from './common.ts';
import type { Ctx } from './common.ts';
import { drawnHero } from './hero.ts';
import { relicBoard, relicTile } from './relics.ts';
import { everything, given, recutting, waits, whyEquip, whyLock, whyReset, whyScrap, worn } from './why.ts';

const SLOTS: readonly Slot[] = ['melee', 'ranged', 'armor'];
export type BagTab = 'things' | 'charms' | 'relics';

/** Почему вещь сейчас особенная: строка под карточкой. */
export function remark(ctx: Ctx, it: Item): HTMLElement | null {
  const { profile: p } = ctx.s.w;
  const text = waits(p, it.uid) ? 'Ждёт разбора. Её ещё можно надеть или вернуть.' : recutting(p, it.uid) ? 'Искра ждёт, какую чару выбрать. До этого вещь не разобрать.' : it.temporary ? 'Выдана на испытание, потом исчезнет. Очки чар вернутся.' : given(p, it) ? 'Оружие дано на испытание. Эту вещь можно надеть после него.' : it.starter ? 'Запасная вместо потерянной. За разбор ничего не дадут.' : '';
  return text ? el('p', 'remark', svg(icons.warn, 'glyph'), text) : null;
}
/** Карточка выбранной вещи и с чем её сравнили. */
export function sheet(ctx: Ctx, it: Item | null, none: string): Node[] {
  if (!it) return [el('p', 'empty', none)];
  const on = worn(ctx.s.w.profile, it), other = wornOf(ctx.s, it);
  return [itemCard(it, { worn: other, on }), ...(other && !on ? [el('p', 'beside', `Сейчас надето: ${itemName(other)}, Сила ${num(other.power)}`)] : []), ...[remark(ctx, it)].filter((n) => !!n)];
}
export const lockWord = (it: Item | null): string => (it?.locked ? 'Снять замок' : 'Замок');

export function openBag(ctx: Ctx, start: BagTab = 'things'): void {
  const { s, kit } = ctx, { profile: p } = s.w, at = { i: 0 };
  let tab = start, items: Item[] = [], picked = (start === 'things' && p.bag.find((it) => it.fresh)?.uid) || p.worn.melee, looked = '';
  const item = (): Item | null => s.loot.find(picked);
  /** Метка «новое» уходит, когда от вещи отвернулись: до этого её видно. */
  const leave = (): void => { const it = looked && looked !== picked ? s.loot.find(looked) : null; if (it?.fresh) ctx.tell({ type: 'seen', uid: it.uid }); looked = picked; };
  const pick = (uid: string): void => { if (uid === picked) return; picked = uid; ctx.update(); };

  // ─── Герой: место для модели, по бокам надетое и артефакты
  const place = el('div', 'stand'), stand = kit.host.hero?.(place, s), gear = el('div', 'gear'), arts = el('div', 'gear arts'), facts = el('div', 'body-facts');
  if (!stand) place.append(drawnHero());
  let dressed = '';
  function paintHero(): void {
    const me = s.hero.actor(), key = SLOTS.map((k) => p.worn[k]).join();
    if (key !== dressed) { dressed = key; stand?.refresh?.(); }
    const was = document.activeElement as HTMLElement | null, mine = gear.contains(was) || arts.contains(was) ? was!.dataset.spot : undefined;
    gear.replaceChildren(...SLOTS.map((slot) => {
      const it = s.hero.weapon(slot);
      const node = it ? itemTile(it, { on: true, onPress: () => { if (tab === 'relics') { tab = 'things'; bar.go(tab); } picked = it.uid; ctx.update(); } }) : emptyTile(`${SLOT_WORD[slot]}: пусто`, undefined, () => ctx.refuse(`${SLOT_WORD[slot]}: пусто. Надень вещь из сумки`));
      if (it?.temporary) { node.querySelector('.on')?.replaceWith(svg(icons.lock, 'locked')); node.setAttribute('aria-label', `${node.getAttribute('aria-label')}, дано на испытание`); }
      node.classList.toggle('picked', !!it && it.uid === picked && tab !== 'relics');
      node.dataset.spot = slot;
      return node;
    }));
    arts.replaceChildren(...([0, 1, 2] as const).map((slot) => {
      const node = relicTile(s, slot, () => { tab = 'relics'; bar.go(tab); relics.aim(slot); ctx.update(); }, ctx.refuse);
      node.dataset.spot = `art${slot}`;
      return node;
    }));
    if (mine) spotOf(mine)?.focus();
    const row = (name: string, value: string): HTMLElement => el('div', '', el('span', '', name), el('b', '', value));
    facts.replaceChildren(row('Уровень', num(p.level)), row('Сила', num(s.hero.power(), 1)), row('Здоровье', num(me.maxHp)));
  }
  const spotOf = (spot: string): HTMLElement | null => hero.querySelector(`[data-spot="${spot}"]`);
  const hero = el('div', 'hero-side', el('div', 'doll', gear, place, arts), facts);

  // ─── Вещи
  const grid = itemGrid(ctx, { label: 'Сумка', empty: '', picked: () => picked, pick: (it) => pick(it.uid), use: () => wear.press() });
  const side = sideSheet(), size = el('p', 'size'), things = el('div', 'things', filters(ctx), grid.root, side);
  const wear = action(ctx, { label: 'Надеть', code: 'KeyE', kind: 'main', run: () => {
    const it = item();
    if (!it) return;
    if (ctx.send({ type: 'equip', uid: it.uid }, whyEquip(s, it), () => worn(p, it))) ctx.scrap.sync();
  } });
  const melt = action(ctx, { label: 'Разобрать', code: 'KeyX', run: () => { const it = item(); if (!it) return; if (waits(p, it.uid)) ctx.scrap.undo(); else void ctx.scrap.start([it]); } });
  const lock = action(ctx, { label: 'Замок', code: 'KeyF', kind: 'quiet', run: () => { const it = item(); if (it) { const on = !it.locked; ctx.send({ type: 'lock', uid: it.uid, on }, whyLock(s, it), () => it.locked === on); } } });
  const charm = action(ctx, { label: 'Чары', code: 'KeyC', kind: 'quiet', run: () => { tab = 'charms'; bar.go(tab); ctx.update(); charms.first()?.focus(); } });

  // ─── Чары
  const charms = charmBoard(ctx, item);
  /** Снятое держит очки зря. */
  const idle = (): Item[] => everything(p).filter((it) => !worn(p, it) && !waits(p, it.uid) && spent(it) > 0);
  const reset = action(ctx, { label: 'Вернуть очки', code: 'KeyR', run: () => { const it = item(); if (it) ctx.send({ type: 'charmsReset', uid: it.uid }, whyReset(s, it), () => spent(it) === 0); } });
  const gather = action(ctx, { label: 'Собрать со снятых', code: 'KeyG', run: () => {
    const all = idle();
    for (const it of all.slice(1)) ctx.tell({ type: 'charmsReset', uid: it.uid });
    if (all[0]) ctx.send({ type: 'charmsReset', uid: all[0].uid }, whyReset(s, all[0]), () => idle().length === 0);
    charms.first()?.focus();
  } });
  const back = action(ctx, { label: 'К вещам', code: 'KeyC', kind: 'quiet', run: () => { tab = 'things'; bar.go(tab); ctx.update(); if (!grid.focus()) bar.focus(); } });

  const relics = relicBoard(ctx);

  // ─── Вкладки
  const page = el('div', 'page'), foot = el('div', 'deeds'), money = purse(ctx), bar = makeTabs();
  function makeTabs(): { root: HTMLElement; go(id: BagTab): void; focus(): void } {
    const root = el('div', 'tab-place');
    let drawn = '';
    const build = (): void => {
      const fresh = p.bag.filter((it) => it.fresh).length, free = Math.max(0, s.enchants.points()), key = `${fresh}|${free}|${tab}`;
      if (key === drawn) return;
      const held = root.contains(document.activeElement);
      drawn = key;
      root.replaceChildren(tabs<BagTab>({ label: 'Разделы инвентаря', value: tab, items: [{ id: 'things', label: 'Вещи', badge: fresh }, { id: 'charms', label: 'Чары', badge: free }, { id: 'relics', label: 'Артефакты и линза' }], onChange: (id) => { tab = id; ctx.update(); } }));
      if (held) focus();
    };
    const focus = (): void => root.querySelector<HTMLElement>('[aria-selected=true]')?.focus();
    return { root, go: build, focus };
  }
  const deeds = { things: [wear, melt, charm, lock], charms: [reset, gather, back], relics: relics.actions };
  let shown: BagTab | '' = '';

  openShell(ctx, {
    id: 'bag', key: 'bag', title: 'Инвентарь', body: [hero, el('div', 'work', bar.root, page)], have: [money.root, size], foot: [foot],
    actions: () => deeds[tab],
    first: () => (tab === 'things' && grid.focus() ? true : (tab === 'charms' ? charms.first() : relics.first()) ?? spotOf('melee') ?? hero.querySelector<HTMLElement>('button')),
    update() {
      items = sift(p.bag, ctx.filter);
      // Чары правят и ту вещь, которую отбор спрятал.
      if (tab === 'things' || !item()) picked = repick(items, picked, at);
      leave();
      money.update();
      bar.go(tab);
      if (shown !== tab) { shown = tab; swap(page, { things, charms: charms.root, relics: relics.root }[tab]); swap(foot, ...deeds[tab].map((a) => a.root)); }
      paintHero();
      const it = item();
      if (tab === 'things') {
        grid.set(items, emptyWords(ctx, p.bag, 'Сумка пуста. Находки лягут сюда.'));
        side.replaceChildren(...sheet(ctx, it, 'Здесь будет описание вещи.'));
        size.textContent = `Сумка ${num(p.bag.filter((o) => !o.temporary).length)} из ${num(STORAGE.bag)}`;
        size.classList.toggle('full', p.bag.filter((o) => !o.temporary).length >= STORAGE.bag);
        wear.set({ hide: !it, why: it ? whyEquip(s, it) : '' });
        melt.set({ hide: !it || !p.unlocked.includes('service:scrap'), ...(it && waits(p, it.uid) ? { label: 'Вернуть', note: 'ещё не поздно' } : { why: it ? whyScrap(s, it) : '', note: it ? `+${count(total([it]), WORDS.ember)}` : '' }) });
        charm.set({ hide: !it?.charms.length });
        lock.set({ hide: !it, label: lockWord(it), why: it ? whyLock(s, it) : '' });
      } else if (tab === 'charms') {
        const lost = idle(), sum = lost.reduce((v, o) => v + spent(o), 0);
        charms.update();
        size.textContent = `Свободно: ${count(Math.max(0, s.enchants.points()), WORDS.point)}`;
        size.classList.remove('full');
        reset.set({ hide: !it?.charms.length, why: it ? whyReset(s, it) : '', note: it ? `+${count(spent(it), WORDS.point)}` : '' });
        gather.set({ hide: !lost.length, why: lost[0] && s.hero.inCombat() ? whyReset(s, lost[0]) : '', note: `+${count(sum, WORDS.point)}, ${count(lost.length, WORDS.item)}` });
        back.set({});
      } else {
        relics.update();
        const open = HERO.artifactSlotLevels.filter((l) => p.level >= l).length;
        size.textContent = `Открыто мест: ${num(open)} из 3`;
        size.classList.remove('full');
      }
    },
    onClose() { picked = ''; leave(); stand?.dispose(); },
  });
}
