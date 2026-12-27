import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import { forms } from '../../core/text.ts';
import { data } from '../../data/index.ts';
import { el, icons, itemName, itemPicture, num, picture, plural, svg, versus } from '../kit/index.ts';
import type { UiSound } from '../kit/index.ts';
import { newsLine, secret } from './words.ts';
import type { Line } from './words.ts';

/** A find shows 3 s. More than four at once aren't read: the oldest leaves earlier. In a tight window two finds and one event line. */
export const LOOT_TIME = 3;
const LOOT_MAX = [4, 2], HERALD_ROWS = [3, 1], HERALD_TIME = 3.2;
const LEAVE = 0.25;
/** Scene over: keep quiet about finds this much longer, s. */
export const AFTERGLOW = 3;

interface Call { group: string; title: string; lines: Line[] }

/** Finds on the left and event line on top. Own time, by frames: on pause everything waits. */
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
    herald.replaceChildren(el('b', 'title', c.title), el('div', 'rows', ...c.lines.slice(0, HERALD_ROWS[few]).map((l) => el('div', 'line', l.icon, el('span', '', el('b', '', l.title), l.text && el('small', '', l.text)))), ...(more > 0 ? [el('small', 'more', t`and ${num(more)} more`)] : [])));
    herald.classList.toggle('many', c.lines.length > 1);
    herald.classList.remove('leaving');
    left = HERALD_TIME + Math.min(2, c.lines.length - 1) * 0.8;
  }
  const sign = (id: string): HTMLElement => svg(icons[id], 'picture p48');

  return {
    loot, herald,
    tight(on: boolean): void { few = on ? 1 : 0; },
    event(s: Sim, e: GameEvent): void {
      // Lantern held out: value says how long the scene runs.
      if (e.type === 'cue' && e.id === 'snuffer.offer') hush = e.value + AFTERGLOW;
      // Boss still dying: words and reward after the beacon lights.
      if (e.type === 'beacon') hush = Math.max(hush, e.wait);
      if (e.type === 'pickup') {
        if (hush > 0) { later.push([s, e]); return; }
        if (e.kind === 'item' && e.item) {
          // The worn one already changed if the item replaced a lost one: nothing to compare.
          const uid = s.w.profile.worn[e.item.slot], worn = uid && uid !== e.item.uid ? s.loot.find(uid) : null;
          card(itemPicture(e.item, 48), e.item.rarity, itemName(e.item), el('small', '', t`Power ${num(e.item.power)}`), e.wagon ? el('span', 'versus away', svg(icons.bag), t("to Galka's wagon")) : versus(e.item, worn));
        } else if (e.kind === 'artifact') card(picture('artifact', e.ref, 48), 'legendary', data.artifacts[e.ref]?.name ?? t('Artifact'), el('small', '', t('Artifact')));
        else if (e.kind === 'note') card(sign('note'), 'common', t('Note'), el('small', '', t('Read it in the book')));
        else if (e.kind === 'lens') card(picture('lens', e.ref, 48), 'legendary', data.lenses[e.ref]?.name ?? t('Lens'), el('small', '', t('Lantern lens')));
        return;
      }
      if (e.type === 'levelUp') call('level', t('Level up'), { icon: sign('level'), title: t`Level ${num(e.level)}`, text: t('You have a charm point') });
      else if (e.type === 'unlock') { const l = secret(s.w.profile, e.id) ? null : newsLine(e.id); if (l) call('unlock', t('Unlocked', 'news'), l); }
      else if (e.type === 'achievement') { const l = newsLine(`achievement:${e.id}`); if (l) call('achievement', t('Achievement'), l); }
      else if (e.type === 'secret') {
        const all = s.map.spots.filter((p) => p.kind === 'secret').length;
        call('secret', t('Secret'), { icon: sign('secret'), title: all ? t`Found ${num(s.w.run.secrets)} of ${num(all)}` : t('Found'), text: '' });
      } else if (e.type === 'rest') call('rest', t('Campfire'), { icon: sign('rest'), title: t('The fire is lit'), text: s.w.run.kind === 'abyss' ? '' : t("You'll return here") });
      else if (e.type === 'lit') call('beacon', t('Beacon lit'), { icon: sign('beacon'), title: data.levels[e.level]?.name ?? t("It's warm now"), text: e.first ? t('Light: +1') : '' });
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
export const attempts = (n: number): string => (n === 1 ? t('Last attempt') : `${num(n)} ${plural(n, forms('attempt left', 'attempts left'))}`);
