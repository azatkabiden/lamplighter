import type { Item } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { charmCost } from '../../data/formulas.ts';
import { charmText, count, el, icons, itemName, itemPicture, num, percent, RARITY_WORD, roll, svg, WORDS } from '../kit/index.ts';
import type { Ctx } from './common.ts';
import { wornOf } from './common.ts';
import { waits, whyLevel, whyPick, worn } from './why.ts';

type Level = 0 | 1 | 2 | 3;
export const charmName = (id: string): string => data.charms[id]?.name ?? 'Неизвестная чара';

/** Только то, что растёт: полная фраза стоит на самой чаре. */
const gain = (id: string, level: number): string => [...(data.charms[id]?.about ?? '').matchAll(/\{(\w+)\}/g)].map(([, k]) => percent(data.charms[id].levels[k]?.[level - 1] ?? 0)).join(' · ');

/** Чары одной вещи: места столбцами, в каждом выбор из двух и три ступени. Ступень и берут, и возвращают одним нажатием. */
export function charmBoard(ctx: Ctx, item: () => Item | null) {
  const { s } = ctx, p = s.w.profile, root = el('div', 'charm-board');

  function place(it: Item, at: number): HTMLElement {
    const c = it.charms[at], id = c.pick >= 0 ? c.options[c.pick as 0 | 1] : '', stuck = whyPick(s, it, at);
    const options = c.options.map((o, i) => {
      const on = c.pick === i, b = el('button', `option${on ? ' on' : ''}`, el('b', '', charmName(o)), el('span', '', charmText(o, on ? c.level : 1)), on ? svg(icons.check, 'tick') : !!stuck && svg(icons.lock, 'tick'));
      b.type = 'button';
      b.dataset.spot = `${at}-o${i}`;
      b.setAttribute('aria-pressed', String(on));
      b.addEventListener('click', () => { if (!on) ctx.send({ type: 'charmPick', uid: it.uid, place: at, option: i as 0 | 1 }, whyPick(s, it, at), () => it.charms[at].pick === i); });
      if (!on && stuck) b.classList.add('off');
      return b;
    });
    const steps = !id ? [el('p', 'clue', 'Выбери одну из двух. Передумать можно, пока нет очков.')] : [1, 2, 3].map((n) => {
      const full = c.level >= n, to = (full ? n - 1 : n) as Level, why = whyLevel(s, it, at, to), price = charmCost(n) - charmCost(full ? n - 1 : c.level);
      const b = el('button', `step${full ? ' full' : ''}${why ? ' off' : ''}`, el('i', 'gem'), el('b', '', gain(id, n)), el('small', '', full ? `вернуть ${count(charmCost(c.level) - charmCost(n - 1), WORDS.point)}` : why || count(price, WORDS.point)));
      b.type = 'button';
      b.dataset.spot = `${at}-s${n}`;
      b.setAttribute('aria-pressed', String(full));
      b.setAttribute('aria-label', `Ступень ${n}: ${charmText(id, n)} ${full ? `Вложена, вернётся ${count(charmCost(c.level) - charmCost(n - 1), WORDS.point)}.` : why || `Стоит ${count(price, WORDS.point)}.`}`);
      b.addEventListener('click', () => ctx.send({ type: 'charmLevel', uid: it.uid, place: at, level: to }, why, () => it.charms[at].level === to));
      return b;
    });
    return el('section', 'place paper', el('h3', '', it.charms.length > 1 ? `Чара ${num(at + 1)}` : 'Чара'), el('div', 'pair', ...options), el('div', 'steps', ...steps));
  }

  return {
    root,
    first: (): HTMLElement | null => root.querySelector<HTMLElement>('.option:not(.on):not(.off)') ?? root.querySelector<HTMLElement>('button'),
    update(): void {
      const it = item(), held = root.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.spot : undefined;
      if (!it) { root.replaceChildren(el('p', 'empty', 'Выбери вещь слева или в сумке.')); return; }
      const other = wornOf(s, it), idle = !worn(p, it), weaker = idle && other && other.power > it.power;
      const line = waits(p, it.uid) ? 'Вещь ждёт разбора: чары не тронуть.' : s.hero.inCombat() ? 'Идёт бой. Чару выбрать можно, очки вложишь после.' : weaker ? `Слабее надетой на ${num(Math.round(other.power) - Math.round(it.power))}. Чары действуют только на надетой.` : idle ? 'Чары действуют только на надетой.' : 'Вещь на тебе, чары действуют.';
      root.replaceChildren(
        el('header', 'charm-head', el('span', `nest ${it.rarity}`, itemPicture(it, 48)), el('div', '', el('h3', '', itemName(it)), el('p', '', `${RARITY_WORD[it.rarity]} · Сила ${num(it.power)}`)), el('p', `state${idle || waits(p, it.uid) || s.hero.inCombat() ? '' : ' works'}`, line)),
        it.charms.length ? roll(el('div', 'places', ...it.charms.map((_, i) => place(it, i)))) : el('p', 'empty', 'Чар на этой вещи нет.'));
      if (held) root.querySelector<HTMLElement>(`[data-spot="${held}"]`)?.focus();
    },
  };
}
