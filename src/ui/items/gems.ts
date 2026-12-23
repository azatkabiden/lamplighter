import type { Item } from '../../core/types.ts';
import { charmText, count, el, icons, itemCard, itemName, itemPicture, num, roll, svg, WORDS } from '../kit/index.ts';
import { remark } from './bag.ts';
import { charmName } from './charms.ts';
import { action, emptyWords, filters, itemGrid, openShell, purse, repick, shelf, sift, swap, wornOf } from './common.ts';
import type { Ctx } from './common.ts';
import { ware } from './shop.ts';
import { everything, priceRecut, whyRecut, worn } from './why.ts';

/** Столько мс новый выбор не берётся. */
const LOOK = 400;

/** Огранщица: выбрать вещь и чару, заплатить, взять одну из двух новых или оставить старую. Незаконченный выбор ждёт здесь. */
export function openGems(ctx: Ctx): void {
  const { s } = ctx, { profile: p } = s.w, box = el('div', 'page'), foot = el('div', 'deeds'), promise = el('p', 'size promise'), money = purse(ctx), at = { i: 0 };
  const find = (uid: string): Item | null => s.loot.find(uid), offer = () => { const r = p.parts.enchants?.recut; return r && find(r.uid) ? r : null; };
  let picked = p.worn.melee, place = 0, option: 0 | 1 | 2 = 0, shown = '';

  const go = (a: typeof cut): void => { if (a.off()) a.press(); else a.root.focus(); };
  const cut = action(ctx, { label: 'Перековать', code: 'KeyE', kind: 'main', icon: 'xp', run: () => {
    const it = find(picked);
    if (it && ctx.send({ type: 'recut', uid: it.uid, place }, whyRecut(s, it), () => offer()?.uid === it.uid)) { option = 0; asked = performance.now(); ctx.update(); three.querySelector<HTMLElement>('.ware')?.focus(); }
  } });
  let asked = -Infinity;
  const grid = itemGrid(ctx, { label: 'Вещи', empty: '', picked: () => picked, pick: (it) => { if (picked !== it.uid) { picked = it.uid; place = 0; ctx.update(); } }, use: () => { const n = rows.querySelector<HTMLElement>('.ware'); if (n) n.focus(); else cut.press(); } });
  const card = el('div', 'gem-item'), rows = el('div', 'shelf'), side = el('div', 'side paper', card), choose = el('div', 'things gems-page', filters(ctx), grid.root, roll(el('div', 'gem-side', side, rows)));

  const take = action(ctx, { label: 'Взять', code: 'KeyE', kind: 'main', icon: 'check', run: () => {
    // Второе нажатие по «Перековать» попало бы сюда: выбор навсегда, даём его увидеть.
    if (performance.now() - asked < LOOK) return;
    if (ctx.send({ type: 'recutPick', option }, '', () => !offer())) grid.focus();
  } });
  const three = el('div', 'three'), what = el('p', 'what-line'), final = roll(el('div', 'final', what, three)), paintRows = shelf(rows), paintThree = shelf(three);

  openShell(ctx, {
    id: 'gems', title: 'Огранщица Искра', note: ctx.talk.gems, body: [box], have: [money.root], foot: [promise, foot], actions: () => (offer() ? [take] : [cut]),
    first: () => (offer() ? three.querySelectorAll<HTMLElement>('.ware')[option] : grid.focus() || box.querySelector<HTMLElement>('button')),
    update() {
      money.update();
      const wait = offer(), mode = wait ? 'final' : 'choose';
      if (shown !== mode) { shown = mode; box.replaceChildren(wait ? final : choose); swap(foot, wait ? take.root : cut.root); }
      if (wait) {
        promise.textContent = '';
        const it = find(wait.uid)!, old = it.charms[wait.place], was = old.pick >= 0 ? old.options[old.pick as 0 | 1] : '';
        what.replaceChildren(el('span', `nest ${it.rarity}`, itemPicture(it, 48)), el('span', '', el('b', '', itemName(it)), el('small', '', `Работа оплачена. ${old.level ? `Ступень ${num(old.level)} останется` : 'Очков в чаре нет'}, что бы ни вышло.`)));
        const one = (i: 0 | 1 | 2, head: string, name: string, text: string): HTMLElement => ware(`stone ${i === 2 ? 'old' : 'new'}`, () => { if (option !== i) { option = i; ctx.update(); } }, () => go(take), el('small', '', head), svg(icons[i === 2 ? 'same' : 'xp'], 'picture p48'), el('b', '', name), el('span', '', text));
        paintThree(JSON.stringify(wait), option, () => [...wait.options.map((id, i) => one(i as 0 | 1, 'Новая', charmName(id), charmText(id, old.level))), one(2, 'Как было', was ? charmName(was) : 'Не выбрана', was ? charmText(was, old.level) : old.options.map(charmName).join(' или '))]);
        take.set({ label: option === 2 ? 'Оставить как было' : `Взять: ${charmName(wait.options[option])}`, note: 'передумать будет нельзя' });
        return;
      }
      const all = everything(p).filter((it) => it.charms.length), items = sift(all, ctx.filter), before = picked;
      picked = repick(items, picked, at);
      if (picked !== before) place = 0;
      grid.set(items);
      grid.root.querySelector('.empty')?.replaceChildren(emptyWords(ctx, all, 'Нечего менять: вещей с чарами нет.'));
      const it = find(picked);
      card.replaceChildren(...(it ? [itemCard({ ...it, charms: [] } as Item, { worn: wornOf(s, it), on: worn(p, it) }), remark(ctx, it) ?? ''] : [el('p', 'empty', 'Здесь будет вещь и её чары.')]));
      paintRows(`${picked}|${JSON.stringify(it?.charms)}`, place, () => (it?.charms ?? []).map((c, i) => {
        const id = c.pick >= 0 ? c.options[c.pick as 0 | 1] : '';
        return ware('charm-row', () => { if (place !== i) { place = i; ctx.update(); } }, () => go(cut), el('span', 'what', el('b', '', id ? charmName(id) : 'Чара не выбрана'), el('small', '', id ? charmText(id, c.level) : c.options.map(charmName).join(' или '))), el('span', 'pips', ...[1, 2, 3].map((n) => el('i', n <= c.level ? 'full' : ''))));
      }));
      const c = it?.charms[place], name = c && (c.pick >= 0 ? charmName(c.options[c.pick as 0 | 1]) : 'пустое место');
      promise.textContent = c ? `Придут две новые чары на выбор. Старую можно оставить${c.level ? `, ступень ${num(c.level)} сохранится` : ''}.` : '';
      cut.set({ hide: !it, label: name ? `Перековать: ${name}` : 'Перековать', why: it ? whyRecut(s, it) : '', note: it ? count(priceRecut(it), WORDS.ember) : '' });
    },
  });
}
