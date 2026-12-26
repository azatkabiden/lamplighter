import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import { data } from '../../data/index.ts';
import { el, icons, itemName, itemPicture, num, picture, plural, svg, versus } from '../kit/index.ts';
import type { UiSound } from '../kit/index.ts';
import { newsLine, secret } from './words.ts';
import type { Line } from './words.ts';

/** Находка видна 3 с. Больше четырёх сразу не читают: старшая уходит раньше. В тесном окне две находки и одна строка событий. */
export const LOOT_TIME = 3;
const LOOT_MAX = [4, 2], HERALD_ROWS = [3, 1], HERALD_TIME = 3.2;
const LEAVE = 0.25;
/** Сцена кончилась: столько ещё молчим о находках, с. */
export const AFTERGLOW = 3;

interface Call { group: string; title: string; lines: Line[] }

/** Находки слева и строка событий сверху. Время своё, по кадрам: на паузе всё ждёт. */
export function makeNews(sound: (name: UiSound) => void) {
  const loot = el('div', 'loot'), herald = el('div', 'herald');
  herald.setAttribute('role', 'status');
  herald.hidden = true;
  const cards: { node: HTMLElement; left: number }[] = [], queue: Call[] = [];
  let left = 0, few: 0 | 1 = 0, hush = 0;
  const later: [Sim, GameEvent][] = [];

  function card(pic: HTMLElement, rarity: string, title: string, ...rest: (HTMLElement | string)[]): void {
    const node = el('div', `find ${rarity}`, el('span', `nest ${rarity}`, pic), el('div', '', el('b', '', title), el('span', 'rest', ...rest)));
    loot.prepend(node);
    cards.push({ node, left: LOOT_TIME });
    while (cards.filter((c) => c.left > LEAVE).length > LOOT_MAX[few]) cards.find((c) => c.left > LEAVE)!.left = LEAVE;
  }
  function call(group: string, title: string, line: Line): void {
    const last = queue.at(-1);
    if (last?.group === group) last.lines.push(line); else queue.push({ group, title, lines: [line] });
  }
  function next(): void {
    const c = queue.shift();
    herald.hidden = !c;
    if (!c) return;
    const more = c.lines.length - HERALD_ROWS[few];
    herald.replaceChildren(el('b', 'title', c.title), el('div', 'rows', ...c.lines.slice(0, HERALD_ROWS[few]).map((l) => el('div', 'line', l.icon, el('span', '', el('b', '', l.title), l.text && el('small', '', l.text)))), ...(more > 0 ? [el('small', 'more', `и ещё ${num(more)}`)] : [])));
    herald.classList.toggle('many', c.lines.length > 1);
    herald.classList.remove('leaving');
    left = HERALD_TIME + Math.min(2, c.lines.length - 1) * 0.8;
  }
  const sign = (id: string): HTMLElement => svg(icons[id], 'picture p48');

  return {
    loot, herald,
    tight(on: boolean): void { few = on ? 1 : 0; },
    event(s: Sim, e: GameEvent): void {
      // Фонарь протянут: value говорит, сколько идёт сцена.
      if (e.type === 'cue' && e.id === 'snuffer.offer') hush = e.value + AFTERGLOW;
      // Босс ещё погибает: слова и награда после того, как загорится маяк.
      if (e.type === 'beacon') hush = Math.max(hush, e.wait);
      if (e.type === 'pickup') {
        if (hush > 0) { later.push([s, e]); return; }
        if (e.kind === 'item' && e.item) {
          // Надетая уже сменилась, если вещь пришла вместо пропавшей: сравнивать не с чем.
          const uid = s.w.profile.worn[e.item.slot], worn = uid && uid !== e.item.uid ? s.loot.find(uid) : null;
          card(itemPicture(e.item, 48), e.item.rarity, itemName(e.item), el('small', '', `Сила ${num(e.item.power)}`), e.wagon ? el('span', 'versus away', svg(icons.bag), 'в повозку Галки') : versus(e.item, worn));
        } else if (e.kind === 'artifact') card(picture('artifact', e.ref, 48), 'legendary', data.artifacts[e.ref]?.name ?? 'Артефакт', el('small', '', 'Артефакт'));
        else if (e.kind === 'note') card(sign('note'), 'common', 'Записка', el('small', '', 'Прочесть можно в книге'));
        else if (e.kind === 'lens') card(picture('lens', e.ref, 48), 'legendary', data.lenses[e.ref]?.name ?? 'Линза', el('small', '', 'Линза фонаря'));
        return;
      }
      if (e.type === 'levelUp') call('level', 'Новый уровень', { icon: sign('level'), title: `Уровень ${num(e.level)}`, text: 'Есть очко чар' });
      else if (e.type === 'unlock') { const l = secret(s.w.profile, e.id) ? null : newsLine(e.id); if (l) call('unlock', 'Открылось', l); }
      else if (e.type === 'achievement') { const l = newsLine(`achievement:${e.id}`); if (l) call('achievement', 'Достижение', l); }
      else if (e.type === 'secret') {
        const all = s.map.spots.filter((p) => p.kind === 'secret').length;
        call('secret', 'Секрет', { icon: sign('secret'), title: all ? `Найдено ${num(s.w.run.secrets)} из ${num(all)}` : 'Найден', text: '' });
      } else if (e.type === 'rest') call('rest', 'Привал', { icon: sign('rest'), title: 'Огонь горит', text: s.w.run.kind === 'abyss' ? '' : 'Возврат будет отсюда' });
      else if (e.type === 'lit') call('beacon', 'Маяк зажжён', { icon: sign('beacon'), title: data.levels[e.level]?.name ?? 'Стало тепло', text: e.first ? 'Свет: +1' : '' });
      else if (e.type === 'denied' && e.what !== 'burrow') sound('ui.error');
    },
    update(dt: number): void {
      for (let i = cards.length - 1; i >= 0; i--) {
        const c = cards[i], was = c.left;
        c.left -= dt;
        if (was > LEAVE && c.left <= LEAVE) c.node.classList.add('leaving');
        if (c.left <= 0) { c.node.remove(); cards.splice(i, 1); }
      }
      if (hush > 0) { hush -= dt; if (hush <= 0) for (const [s, e] of later.splice(0)) this.event(s, e); }
      if (left <= 0) { if (queue.length && hush <= 0) next(); return; }
      const was = left;
      left -= dt;
      if (was > LEAVE && left <= LEAVE) herald.classList.add('leaving');
      if (left <= 0) next();
    },
    clear(): void { for (const c of cards) c.node.remove(); cards.length = queue.length = later.length = 0; left = hush = 0; herald.hidden = true; },
  };
}
export const attempts = (n: number): string => (n === 1 ? 'Последняя попытка' : `${plural(n, ['Осталась', 'Осталось', 'Осталось'])} ${num(n)} ${plural(n, ['попытка', 'попытки', 'попыток'])}`);
