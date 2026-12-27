import { t } from '../../core/text.ts';
import type { Item } from '../../core/types.ts';
import { MAX_UPGRADES, scrapValue, transferCost } from '../../data/formulas.ts';
import { count, el, icons, itemCard, itemName, itemPicture, num, pair, plural, svg, tabs, WORDS, worth } from '../kit/index.ts';
import { remark } from './bag.ts';
import { action, ask, CHANGED, emptyWords, filters, itemGrid, openShell, purse, repick, sift, swap, total, wornOf, sideSheet } from './common.ts';
import type { Ctx } from './common.ts';
import { everything, priceUpgrade, waits, whyScrap, whyTransfer, whyUpgrade, worn } from './why.ts';

/** A second press sooner than this, ms, is accidental: an upgrade can't be undone. */
const AGAIN = 400;

export type ForgeTab = 'upgrade' | 'transfer' | 'scrap';

/** Was and will be: large, with an arrow. */
export const change = (name: string, was: string, now: string, rise = true): HTMLElement => el('p', 'change', el('span', '', name), el('b', 'was', was), el('i', 'to'), el('b', `now${rise ? '' : ' less'}`, now));
const price = (ctx: Ctx, cost: number, free = ''): HTMLElement => el('p', `price${cost > ctx.s.w.profile.embers ? ' dear' : ''}`, svg(icons.ember, 'glyph'), el('b', '', num(cost)), el('span', '', cost ? plural(cost, WORDS.ember) : free));

export function openForge(ctx: Ctx, start: ForgeTab = 'upgrade'): void {
  const { s, kit } = ctx, { profile: p } = s.w, box = el('div', 'page'), foot = el('div', 'deeds'), money = purse(ctx), marks = new Set<string>();
  let tab = start, picked = p.worn.melee, legend = '', given = '', near = '';
  const at = { up: { i: 0 }, legend: { i: 0 }, given: { i: 0 }, scrap: { i: 0 } }, find = (uid: string): Item | null => s.loot.find(uid);
  const none = t('No items. Bring something back from the trail.');

  // ─── Upgrade. Enter on an item puts selection on the button: embers aren't spent in one press.
  let forged = -Infinity;
  const upgrade = action(ctx, { label: t('Upgrade'), code: 'KeyE', kind: 'main', icon: 'tool', run: () => {
    if (performance.now() - forged < AGAIN) return;
    const it = find(picked), was = it?.power ?? 0;
    if (it && ctx.send({ type: 'upgrade', uid: it.uid }, whyUpgrade(s, it), () => it.power > was)) forged = performance.now();
  } });
  const upGrid = itemGrid(ctx, { label: t('Items'), empty: none, picked: () => picked, pick: (it) => { if (picked !== it.uid) { picked = it.uid; ctx.update(); } }, use: () => { if (upgrade.off()) upgrade.press(); else upgrade.root.focus(); } });
  const upSide = sideSheet();
  const upPage = el('div', 'things', filters(ctx), upGrid.root, upSide);

  // ─── Transfer
  const melt = action(ctx, { label: t('Transfer', 'action'), code: 'KeyE', kind: 'main', icon: 'ember', run: () => void fuse() });
  async function fuse(): Promise<void> {
    const to = find(legend), from = find(given);
    if (!to || !from) return;
    const why = whyTransfer(s, to, from), cost = transferCost(to.power, from.power);
    if (why) { ctx.refuse(why); return; }
    const lost = to.upgrades ? t` The old upgrades on “${itemName(to)}” will be lost.` : '';
    if (!(await ask(ctx, { title: t('Transfer Power?'), text: t`“${itemName(to)}” gets Power ${num(from.power)}. “${itemName(from)}” will be gone for good.${lost} Cost: ${count(cost, WORDS.ember)}.`, yes: t('Transfer', 'action') }))) return;
    // The world could change under the question: don't silently pay a different price.
    if (find(to.uid) !== to || find(from.uid) !== from || transferCost(to.power, from.power) !== cost) { ctx.refuse(CHANGED); ctx.update(); return; }
    const power = from.power;
    if (ctx.send({ type: 'transfer', legend: to.uid, from: from.uid }, whyTransfer(s, to, from), () => !find(from.uid) && to.power === power)) legends.focus();
  }
  const legends = itemGrid(ctx, { label: t('Legendary'), empty: t('No legendary items yet.'), picked: () => legend, pick: (it) => { if (legend !== it.uid) { legend = it.uid; ctx.update(); } }, use: () => { if (!donors.focus()) ctx.refuse(t('You need a stronger item')); } });
  const donors = itemGrid(ctx, { label: t('What to give up'), empty: t('No stronger item for this slot.'), picked: () => given, pick: (it) => { if (given !== it.uid) { given = it.uid; ctx.update(); } }, use: () => { if (melt.off()) melt.press(); else melt.root.focus(); } });
  const deal = sideSheet(), fusePage = el('div', 'stores', el('div', 'store', el('h3', '', t('Legendary item')), legends.root), el('div', 'store', el('h3', '', t('Whose Power to transfer')), donors.root), deal);

  // ─── Salvage
  const clear = action(ctx, { label: t('Clear marks'), code: 'KeyR', kind: 'quiet', run: () => { marks.clear(); kit.screens.sound('ui.back'); ctx.update(); } });
  const junk = action(ctx, { label: t('Mark all common'), code: 'KeyG', kind: 'plain', run: () => { for (const it of s.loot.junk()) marks.add(it.uid); kit.screens.sound('ui.accept'); ctx.update(); } });
  const scrap = action(ctx, { label: t('Salvage'), code: 'KeyE', kind: 'main', icon: 'ember', run: () => void ctx.scrap.start(everything(p).filter((it) => marks.has(it.uid))).then((ok) => { if (ok) { marks.clear(); ctx.update(); } }) });
  const scrapGrid = itemGrid(ctx, {
    label: t('What to salvage'), empty: none, tap: true, picked: () => near, marked: (it) => marks.has(it.uid), pick: (it) => { if (near !== it.uid) { near = it.uid; ctx.update(); } },
    use: (it) => { const why = whyScrap(s, it); if (waits(p, it.uid)) { ctx.scrap.undo(); return; } if (why) { ctx.refuse(why); return; } if (!marks.delete(it.uid)) marks.add(it.uid); kit.screens.sound('ui.accept'); ctx.update(); },
  });
  const ledger = sideSheet(), scrapPage = el('div', 'things', filters(ctx), scrapGrid.root, ledger);

  const pages = { upgrade: upPage, transfer: fusePage, scrap: scrapPage }, deeds = { upgrade: [upgrade], transfer: [melt], scrap: [scrap, junk, clear] };
  const bar = tabs<ForgeTab>({ label: t('Forge services'), value: tab, items: [{ id: 'upgrade', label: t('Upgrade') }, { id: 'transfer', label: t('Transfer', 'action') }, { id: 'scrap', label: t('Salvage') }], onChange: (id) => { tab = id; ctx.update(); } });
  let shown = '';

  openShell(ctx, {
    id: 'forge', title: t("Zahar's forge"), note: ctx.talk.forge, body: [bar, box], have: [money.root], foot: [foot], actions: () => deeds[tab],
    first: () => (tab === 'upgrade' ? upGrid.focus() : tab === 'transfer' ? legends.focus() : scrapGrid.focus()) || bar.querySelector<HTMLElement>('[aria-selected=true]'),
    update() {
      const all = everything(p);
      money.update();
      if (shown !== tab) { shown = tab; swap(box, pages[tab]); swap(foot, ...deeds[tab].map((a) => a.root)); }
      if (tab === 'upgrade') {
        const items = sift(all, ctx.filter);
        picked = repick(items, picked, at.up);
        upGrid.set(items, emptyWords(ctx, all, none));
        const it = find(picked), cost = it ? priceUpgrade(s, it) : 0, top = !!it && it.upgrades >= MAX_UPGRADES;
        upSide.replaceChildren(...(it ? [
          itemCard({ ...it, charms: [] } as Item, { worn: wornOf(s, it), on: worn(p, it) }),
          el('div', 'work-order', top ? el('p', 'change', t('Fully upgraded')) : change(t('Power'), num(it.power), num(it.power + 1)), !top && change(worth(it).name, ...pair(worth(it).value, worth(it, it.power + 1).value)),
            el('div', 'pegs', ...Array.from({ length: MAX_UPGRADES }, (_, i) => el('i', i < it.upgrades ? 'full' : ''))), el('p', 'kind', t`Upgraded ${num(it.upgrades)} of ${num(MAX_UPGRADES)}`),
            !top && price(ctx, cost, t("first one's free"))),
          remark(ctx, it) ?? '',
        ] : [el('p', 'empty', t('Pick an item.'))]));
        upgrade.set({ hide: !it, why: it ? whyUpgrade(s, it) : '', note: cost ? count(cost, WORDS.ember) : t('free') });
      } else if (tab === 'transfer') {
        const mine = sift(all.filter((it) => it.rarity === 'legendary' && !it.temporary), { slot: '', rarity: '', sort: 'power' });
        legend = repick(mine, legend, at.legend);
        const to = find(legend), fit = to ? sift(all.filter((it) => it.slot === to.slot && it.power > to.power && it !== to), { slot: '', rarity: '', sort: 'power' }) : [];
        if (!fit.some((it) => it.uid === given)) given = fit.find((it) => to && !whyTransfer(s, to, it))?.uid ?? '';
        given = repick(fit, given, at.given);
        legends.set(mine);
        donors.set(fit, to ? t('No stronger item for this slot.') : t('You need a legendary first.'));
        const from = find(given), cost = to && from ? transferCost(to.power, from.power) : 0;
        deal.replaceChildren(...(to && from ? [el('h3', '', itemName(to)), change(t('Power'), num(to.power), num(from.power)), change(worth(to).name, ...pair(worth(to).value, worth(to, from.power).value)), change(t('Upgraded'), num(to.upgrades), num(from.upgrades), from.upgrades > to.upgrades), el('p', 'about', t('Name, trait and charms stay.')),
          el('p', 'remark', svg(icons.warn, 'glyph'), t`“${itemName(from)}” will be gone for good. Charm points come back.`), price(ctx, cost)]
          : [el('h3', '', t('Transfer')), el('p', 'about', t('A legendary takes the Power of another item of the same type. That one is gone, your favorite lives on.')), el('p', 'empty', !to ? t('No legendary items yet.') : t`“${itemName(to)}” is still the strongest of its type.`)]));
        melt.set({ hide: !to || !from, why: to && from ? whyTransfer(s, to, from) : '', note: count(cost, WORDS.ember) });
      } else {
        const items = sift(all, ctx.filter);
        for (const uid of marks) { const it = find(uid); if (!it || whyScrap(s, it)) marks.delete(uid); }
        near = repick(items, near, at.scrap);
        scrapGrid.set(items, emptyWords(ctx, all, none));
        const list = all.filter((it) => marks.has(it.uid)).sort((a, b) => scrapValue(b) - scrapValue(a)), it = find(near), sum = total(list), plain = s.loot.junk().filter((o) => !marks.has(o.uid)), why = it ? whyScrap(s, it) : '';
        ledger.replaceChildren(...(it ? [el('div', 'line-item now', itemPicture(it, 48), el('span', '', el('b', '', itemName(it)), el('small', '', t`Power ${num(it.power)}`)), el('b', why ? 'no' : '', why || `+${num(scrapValue(it))}`))] : []),
          el('h3', 'sum', el('span', '', list.length ? t`Marked: ${count(list.length, WORDS.item)}` : t('Nothing marked')), list.length > 0 && el('b', '', `+${num(sum)}`)),
          list.length ? el('div', 'ledger', ...list.map((o) => el('div', 'line-item', el('span', '', itemName(o), el('small', '', ` ${num(o.power)}`)), el('b', '', `+${num(scrapValue(o))}`)))) : el('p', 'about', t("Mark what you don't need. Some of the embers you spent come back, and all the charm points.")));
        scrap.set({ why: list.length ? '' : t("Mark what you don't need"), label: list.length ? t`Salvage ${count(list.length, WORDS.item)}` : t('Salvage'), note: list.length ? `+${count(sum, WORDS.ember)}` : '' });
        junk.set({ why: plain.length ? '' : t('No common items left'), note: plain.length ? `${count(plain.length, WORDS.item)}, +${count(total(plain), WORDS.ember)}` : '' });
        clear.set({ why: list.length ? '' : t('Nothing to clear') });
      }
    },
  });
}
