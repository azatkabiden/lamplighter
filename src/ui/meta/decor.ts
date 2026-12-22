import type { Sim } from '../../core/api.ts';
import { data } from '../../data/index.ts';
import type { DecorDef } from '../../data/types.ts';
import { confirm, count, counter, el, icons, num, panel, svg, WORDS } from '../kit/index.ts';
import { closeButton } from './host.ts';
import type { MetaKit } from './host.ts';
import { decorIcons } from './icons.ts';
import { freeDecor } from './needs.ts';
import { FORMS } from './words.ts';

const ID = 'decor';
export type Ware = { kind: 'owned' | 'free' | 'buy' | 'poor' | 'later'; label: string };
/** Что можно сделать с украшением сейчас. */
export function ware(d: DecorDef, o: { owned: boolean; gifts: number; embers: number }): Ware {
  if (o.owned) return { kind: 'owned', label: 'Стоит в лагере' };
  if (!d.price) return { kind: 'later', label: 'Подарят за первый маяк' };
  if (o.gifts > 0) return { kind: 'free', label: 'Бесплатно' };
  if (o.embers < d.price) return { kind: 'poor', label: `Не хватает ${num(d.price - o.embers)}` };
  return { kind: 'buy', label: 'Поставить' };
}

export function openDecor(s: Sim, kit: MetaKit): void {
  const { screens, notices, host } = kit, p = s.w.profile, purse = counter('ember', WORDS.ember), gift = el('p', 'gift'), all = Object.values(data.decor);
  const now = (d: DecorDef): Ware => ware(d, { owned: p.decor.includes(d.id), gifts: freeDecor(p), embers: p.embers });
  const cards = all.map((d) => {
    const state = el('span', 'state'), price = el('span', 'price', svg(icons.ember, 'glyph'), num(d.price)), node = el('button', 'row ware', el('span', 'nest', svg(decorIcons[d.id] ?? icons.star, 'picture p48')), el('span', 'label', el('b', '', d.name), el('small', '', d.about)), el('span', 'deal', d.price > 0 && price, state));
    node.type = 'button';
    node.addEventListener('click', () => void put(d));
    return { d, node, state, price };
  });
  function paint(): void {
    const n = freeDecor(p), have = all.filter((d) => p.decor.includes(d.id)).length;
    purse.set(p.embers);
    gift.hidden = !n || have === all.length;
    gift.replaceChildren(svg(icons.level, 'glyph'), `За достижения со звездой: ${count(n, FORMS.gift)}. Выбери украшение, оно встанет бесплатно.`);
    root.querySelector('.head p')!.textContent = have === all.length ? 'Всё на местах. Красота!' : `Стоит ${num(have)} из ${num(all.length)}`;
    for (const { d, node, state, price } of cards) {
      const w = now(d);
      node.className = `row ware ${w.kind}`;
      node.setAttribute('aria-disabled', String(w.kind !== 'buy' && w.kind !== 'free'));
      state.replaceChildren(w.kind === 'owned' ? svg(icons.check, 'glyph') : '', w.label);
      price.hidden = w.kind === 'owned';
    }
  }
  async function put(d: DecorDef): Promise<void> {
    const w = now(d);
    if (w.kind !== 'buy' && w.kind !== 'free') { screens.sound('ui.error'); return; }
    const text = w.kind === 'free' ? 'Поставить за один подарок? Угольки останутся.' : `Поставить за ${count(d.price, WORDS.ember)}? Вернуть украшение нельзя.`;
    if (!(await confirm(screens, { title: d.name, text, yes: 'Поставить' }))) return;
    host.send({ type: 'decor', id: d.id });
    if (!p.decor.includes(d.id)) { screens.sound('ui.error'); notices.show({ id: ID, kind: 'error', title: 'Поставить не вышло', text: 'Угольки на месте. Попробуй ещё раз.' }); return; }
    paint();
    notices.show({ id: ID, icon: 'star', title: d.name, text: 'Уже на поляне. Посмотри, как встало.' });
  }
  const root = panel({ title: 'Украшения лагеря', note: ' ', cls: 'meta decor', body: [el('div', 'purse-row', gift, purse.root), el('div', 'wares', ...cards.map((c) => c.node))], foot: [closeButton(kit, ID)] });
  paint();
  screens.show({ id: ID, root, first: () => cards.find((c) => ['buy', 'free'].includes(now(c.d).kind))?.node ?? cards[0].node });
}
