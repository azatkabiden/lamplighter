import { data } from '../../data/index.ts';
import { el, icons, num, picture, roll, svg } from '../kit/index.ts';
import { action, openShell, shelf as makeShelf, sideSheet } from './common.ts';
import type { Ctx } from './common.ts';
import { ware } from './shop.ts';
import { whyPotion } from './why.ts';

export function openHerbs(ctx: Ctx): void {
  const { s } = ctx, { profile: p } = s.w, shelf = roll(el('div', 'shelf')), side = sideSheet(), all = Object.keys(data.potions), paint = makeShelf(shelf);
  let id = p.potion;
  const pick = (v: string) => (): void => { if (id !== v) { id = v; ctx.update(); } };
  const take = action(ctx, { label: 'Взять с собой', code: 'KeyE', kind: 'main', icon: 'resin', run: () => ctx.send({ type: 'potion', id }, whyPotion(s, id), () => p.potion === id) });
  openShell(ctx, {
    id: 'herbs', title: 'Травница Мята', note: ctx.talk.herbs, body: [el('div', 'counter-top', shelf, side)], have: [], foot: [el('p', 'size', 'С собой одно зелье. Менять можно сколько угодно.'), el('div', 'deeds', take.root)], actions: () => [take],
    first: () => shelf.querySelectorAll<HTMLElement>('.ware')[all.indexOf(id)],
    update() {
      paint(`${p.potions}|${p.potion}`, all.indexOf(id), () => all.map((v) => {
        const def = data.potions[v], have = p.potions.includes(v);
        return ware(have ? 'common' : 'sold', pick(v), () => take.press(), el('span', `nest${have ? '' : ' empty'}`, have ? picture('potion', v, 48) : svg(icons.lock, 'picture p48')), el('span', 'what', el('b', '', def.name), el('small', '', have ? def.about : 'Мята ещё не сварила')), p.potion === v && el('span', 'versus same', svg(icons.check), 'с собой'));
      }));
      const def = data.potions[id], now = data.potions[p.potion], row = (name: string, v: string): HTMLElement => el('div', 'line-item', el('span', '', name), el('b', '', v));
      side.replaceChildren(el('article', 'card', el('header', '', el('span', 'nest big', picture('potion', id, 96)), el('div', '', el('h3', '', def.name), el('p', 'kind', 'Зелье'))), el('p', 'about legend', def.about),
        row('Действует', `${num(def.time, 1)} с`), row('Перезарядка', `${num(def.numbers.cooldown)} с`), id !== p.potion ? el('p', 'beside', `Сейчас с собой: ${now.name}. ${now.about}`) : ''));
      take.set({ why: whyPotion(s, id) });
    },
  });
}
