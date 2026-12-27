import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import { data } from '../../data/index.ts';
import type { DecorDef } from '../../data/types.ts';
import { count, counter, el, icons, num, panel, picture, svg, WORDS } from '../kit/index.ts';
import { ask, closeButton, rolling } from './host.ts';
import type { Kit } from './host.ts';
import { decorIcons } from './icons.ts';
import { freeDecor } from './needs.ts';
import { GIFT } from './words.ts';

const ID = 'decor';
export type Ware = { kind: 'owned' | 'free' | 'buy' | 'poor' | 'later'; label: string };
/** What can be done with the decoration now. */
export function ware(d: DecorDef, o: { owned: boolean; gifts: number; embers: number }): Ware {
  if (o.owned) return { kind: 'owned', label: t('Up at camp') };
  if (!d.price) return { kind: 'later', label: t('A gift for your first beacon') };
  if (o.gifts > 0) return { kind: 'free', label: t('Free', 'price') };
  if (o.embers < d.price) return { kind: 'poor', label: t`You're ${num(d.price - o.embers)} short` };
  return { kind: 'buy', label: t('Place') };
}

/** T41 shot, and while none, own drawing. */
function photo(id: string): HTMLElement {
  const p = picture('decor', id, 48);
  if (!p.querySelector('img') && decorIcons[id]) p.innerHTML = decorIcons[id];
  return p;
}

export function openDecor(s: Sim, kit: Kit): void {
  const { screens, notices, host } = kit, p = s.w.profile, purse = counter('ember', WORDS.ember), gift = el('p', 'gift'), all = Object.values(data.decor);
  const now = (d: DecorDef): Ware => ware(d, { owned: p.decor.includes(d.id), gifts: freeDecor(p), embers: p.embers });
  const cards = all.map((d) => {
    const state = el('span', 'state'), price = el('span', 'price', svg(icons.ember, 'glyph'), num(d.price)), node = el('button', 'row ware', el('span', 'nest', photo(d.id)), el('span', 'label', el('b', '', d.name), el('small', '', d.about)), el('span', 'deal', d.price > 0 && price, state));
    node.type = 'button';
    node.addEventListener('click', () => void put(d));
    return { d, node, state, price };
  });
  function paint(): void {
    const n = freeDecor(p), have = all.filter((d) => p.decor.includes(d.id)).length;
    purse.set(p.embers);
    gift.hidden = !n || have === all.length;
    gift.replaceChildren(svg(icons.level, 'glyph'), t`For starred achievements: ${count(n, GIFT)}. Pick a decoration, it goes up for free.`);
    root.querySelector('.head p')!.textContent = have === all.length ? t("Everything's in place. Lovely!") : t`Placed ${num(have)} of ${num(all.length)}`;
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
    const text = w.kind === 'free' ? t('Place it for one gift? You keep your embers.') : t`Place it for ${count(d.price, WORDS.ember)}? Decorations can't be returned.`;
    if (!(await ask(kit, { title: d.name, text, yes: t('Place') }))) return;
    host.send({ type: 'decor', id: d.id });
    if (!p.decor.includes(d.id)) { screens.sound('ui.error'); notices.show({ id: ID, kind: 'error', title: t("Couldn't place it"), text: t('Your embers are safe. Try again.') }); return; }
    paint();
    notices.show({ id: ID, icon: 'star', title: d.name, text: t("It's in the clearing already. Go see how it looks.") });
  }
  const root = panel({ title: t('Camp decorations'), note: ' ', cls: 'meta decor', body: [el('div', 'purse-row', gift, purse.root), el('div', 'wares', ...cards.map((c) => c.node))], foot: [closeButton(kit, ID)] });
  paint();
  screens.show({ id: ID, root: rolling(root), first: () => cards.find((c) => ['buy', 'free'].includes(now(c.d).kind))?.node ?? cards[0].node });
}
