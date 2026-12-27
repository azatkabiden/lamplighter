import { t } from '../../core/text.ts';
import type { Item } from '../../core/types.ts';
import { charmText, count, el, icons, itemCard, itemName, itemPicture, num, roll, svg, WORDS } from '../kit/index.ts';
import { remark } from './bag.ts';
import { charmName } from './charms.ts';
import { action, emptyWords, filters, itemGrid, openShell, purse, repick, shelf, sift, swap, wornOf } from './common.ts';
import type { Ctx } from './common.ts';
import { ware } from './shop.ts';
import { everything, priceRecut, whyRecut, worn } from './why.ts';

/** This many ms a new pick isn't taken. */
const LOOK = 400;

/** Gem cutter: pick item and charm, pay, take one of two new ones or keep the old. An unfinished pick waits here. */
export function openGems(ctx: Ctx): void {
  const { s } = ctx, { profile: p } = s.w, box = el('div', 'page'), foot = el('div', 'deeds'), promise = el('p', 'size promise'), money = purse(ctx), at = { i: 0 };
  const find = (uid: string): Item | null => s.loot.find(uid), offer = () => { const r = p.parts.enchants?.recut; return r && find(r.uid) ? r : null; };
  let picked = p.worn.melee, place = 0, option: 0 | 1 | 2 = 0, shown = '';

  const go = (a: typeof cut): void => { if (a.off()) a.press(); else a.root.focus(); };
  const cut = action(ctx, { label: t('Recut'), code: 'KeyE', kind: 'main', icon: 'xp', run: () => {
    const it = find(picked);
    if (it && ctx.send({ type: 'recut', uid: it.uid, place }, whyRecut(s, it), () => offer()?.uid === it.uid)) { option = 0; asked = performance.now(); ctx.update(); three.querySelector<HTMLElement>('.ware')?.focus(); }
  } });
  let asked = -Infinity;
  const grid = itemGrid(ctx, { label: t('Items'), empty: '', picked: () => picked, pick: (it) => { if (picked !== it.uid) { picked = it.uid; place = 0; ctx.update(); } }, use: () => { const n = rows.querySelector<HTMLElement>('.ware'); if (n) n.focus(); else cut.press(); } });
  const card = el('div', 'gem-item'), rows = el('div', 'shelf'), side = el('div', 'side paper', card), choose = el('div', 'things gems-page', filters(ctx), grid.root, roll(el('div', 'gem-side', side, rows)));

  const take = action(ctx, { label: t('Take', 'action'), code: 'KeyE', kind: 'main', icon: 'check', run: () => {
    // A second press on "Recut" would land here: the pick is forever, let them see it.
    if (performance.now() - asked < LOOK) return;
    if (ctx.send({ type: 'recutPick', option }, '', () => !offer())) grid.focus();
  } });
  const three = el('div', 'three'), what = el('p', 'what-line'), final = roll(el('div', 'final', what, three)), paintRows = shelf(rows), paintThree = shelf(three);

  openShell(ctx, {
    id: 'gems', title: t('Spark the gem cutter'), note: ctx.talk.gems, body: [box], have: [money.root], foot: [promise, foot], actions: () => (offer() ? [take] : [cut]),
    first: () => (offer() ? three.querySelectorAll<HTMLElement>('.ware')[option] : grid.focus() || box.querySelector<HTMLElement>('button')),
    update() {
      money.update();
      const wait = offer(), mode = wait ? 'final' : 'choose';
      if (shown !== mode) { shown = mode; box.replaceChildren(wait ? final : choose); swap(foot, wait ? take.root : cut.root); }
      if (wait) {
        promise.textContent = '';
        const it = find(wait.uid)!, old = it.charms[wait.place], was = old.pick >= 0 ? old.options[old.pick as 0 | 1] : '';
        what.replaceChildren(el('span', `nest ${it.rarity}`, itemPicture(it, 48)), el('span', '', el('b', '', itemName(it)), el('small', '', t`The work is paid for. ${old.level ? t`Rank ${num(old.level)} stays` : t('The charm has no points')}, whatever comes out.`)));
        const one = (i: 0 | 1 | 2, head: string, name: string, text: string): HTMLElement => ware(`stone ${i === 2 ? 'old' : 'new'}`, () => { if (option !== i) { option = i; ctx.update(); } }, () => go(take), el('small', '', head), svg(icons[i === 2 ? 'same' : 'xp'], 'picture p48'), el('b', '', name), el('span', '', text));
        paintThree(JSON.stringify(wait), option, () => [...wait.options.map((id, i) => one(i as 0 | 1, t('New'), charmName(id), charmText(id, old.level))), one(2, t('As it was'), was ? charmName(was) : t('Not chosen'), was ? charmText(was, old.level) : old.options.map(charmName).join(t(' or ')))]);
        take.set({ label: option === 2 ? t('Keep as it was') : t`Take: ${charmName(wait.options[option])}`, note: t('no changing your mind') });
        return;
      }
      const all = everything(p).filter((it) => it.charms.length), items = sift(all, ctx.filter), before = picked;
      picked = repick(items, picked, at);
      if (picked !== before) place = 0;
      grid.set(items, emptyWords(ctx, all, t('Nothing to change: no items with charms.')));
      const it = find(picked);
      card.replaceChildren(...(it ? [itemCard({ ...it, charms: [] } as Item, { worn: wornOf(s, it), on: worn(p, it) }), remark(ctx, it) ?? ''] : [el('p', 'empty', t('The item and its charms will appear here.'))]));
      paintRows(`${picked}|${JSON.stringify(it?.charms)}`, place, () => (it?.charms ?? []).map((c, i) => {
        const id = c.pick >= 0 ? c.options[c.pick as 0 | 1] : '';
        return ware('charm-row', () => { if (place !== i) { place = i; ctx.update(); } }, () => go(cut), el('span', 'what', el('b', '', id ? charmName(id) : t('No charm chosen')), el('small', '', id ? charmText(id, c.level) : c.options.map(charmName).join(t(' or ')))), el('span', 'pips', ...[1, 2, 3].map((n) => el('i', n <= c.level ? 'full' : ''))));
      }));
      const c = it?.charms[place], name = c && c.pick >= 0 && charmName(c.options[c.pick as 0 | 1]);
      promise.textContent = c ? t`You'll get two new charms to choose from. You can keep the old one${c.level ? t`, and rank ${num(c.level)} stays either way` : ''}.` : '';
      cut.set({ hide: !it, label: name ? t`Recut: ${name}` : t('Recut'), why: it ? whyRecut(s, it) : '', note: it ? count(priceRecut(it), WORDS.ember) : '' });
    },
  });
}
