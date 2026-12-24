import type { Sim } from '../../core/api.ts';
import type { Item } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { DIFFICULTY } from '../../data/rules.ts';
import { button, count, el, icons, itemCard, num, panel, picture, roll, svg, WORDS } from '../kit/index.ts';
import { ask, blocked, closeButton, launch, readCard, warning } from './host.ts';
import type { Kit } from './host.ts';
import { conditionIcons } from './icons.ts';
import { trialsDay } from './needs.ts';
import type { Trial, TrialsDay } from './needs.ts';
import { dayName, TRIAL_WORD, soon, whereLevel } from './words.ts';

const ID = 'trials', CHEST = 'trials-chest';
export const conditionLine = (id: string): HTMLElement => {
  const c = data.conditions[id];
  return el('li', 'condition', svg(conditionIcons[id] ?? icons.warn, 'glyph'), el('span', '', el('b', '', c?.name ?? 'Неизвестное условие'), el('small', '', c?.about ?? 'Оно из другой версии игры.')));
};
const fact = (icon: string, name: string, value: string): HTMLElement => el('div', 'fact', svg(icons[icon], 'glyph'), el('span', '', name), el('b', '', value));
/** Слова те же, что на карте мира. */
const verdict = (need: number, mine: number): HTMLElement => el('p', `verdict ${need <= mine ? 'ok' : 'hard'}`, svg(icons[need <= mine ? 'check' : 'warn'], 'glyph'), `${need <= mine ? 'По силам' : need - mine >= 8 ? 'Очень тяжело' : 'Будет труднее'}: у тебя ${num(mine)}`);

const CLOCK: Record<TrialsDay['clock'], (d: TrialsDay) => string> = {
  ok: (d) => `Новые испытания ${soon(d.nextIn)}.`,
  early: (d) => `Новый день на часах наступил слишком быстро. Новые испытания ${soon(d.nextIn)}.`,
  back: (d) => `Часы ушли назад, поэтому ждём по времени игры. Новые испытания ${soon(d.nextIn)}.`,
};

/** Сундук открыли за прошлые испытания, и он дождался. */
const old = (d: TrialsDay): boolean => d.chest === 'open' && !!d.chestDay && d.chestDay !== d.day;
/** Где вещь лежит на самом деле. '' — у героя её нет. */
function keeps(s: Sim, uid: string): string {
  const p = s.w.profile, has = (list: Item[]): boolean => list.some((it) => it.uid === uid);
  return has(p.bag) ? 'Она уже в сумке.' : has(p.chest) ? 'Сумка полна, вещь легла в сундук.' : has(p.wagon) ? 'Сумка полна, вещь ждёт в повозке Галки.' : '';
}

export function openTrials(s: Sim, kit: Kit, onClose: () => void): { refresh(): void } {
  const { screens } = kit, body = el('div', 'days'), strip = el('div', 'reward'), root = panel({ title: 'Испытания дня', note: ' ', cls: 'meta trials', body: [body], foot: [strip, closeButton(kit, ID)] }), note = root.querySelector('.head p')!;
  let drawn = '';

  function card(t: Trial, i: number, day: TrialsDay, stop: string): HTMLElement {
    const gear = data[t.slot][t.family], mine = Math.round(s.hero.power()), go = button({ label: t.done ? 'Пройти ещё раз' : 'В путь', kind: t.done ? 'plain' : 'main', note: t.done ? 'без награды' : t.tried ? 'без находок' : '', disabled: !!stop, onPress: () => launch(s, kit, go, { type: 'trialStart', index: i as 0 | 1 | 2, date: day.day }) });
    go.dataset.trial = String(i);
    return el('article', `trial paper${t.done ? ' passed' : ''}`, roll(el('div', 'text',
      el('header', '', el('h3', '', TRIAL_WORD[i]), t.done && el('span', 'done', svg(icons.check, 'glyph'), 'Пройдено')),
      el('p', 'place', data.levels[t.level]?.name ?? 'Неизвестное место', el('small', '', ` ${DIFFICULTY[t.difficulty].name}`)),
      el('div', 'facts', fact('level', 'Нужна Сила', num(t.power)), verdict(t.power, mine)),
      el('div', 'lent', el('span', 'nest', picture('item', t.family, 48)), el('span', '', el('small', '', 'Оружие', el('span', '', ' на время')), el('b', '', gear?.name ?? 'Неизвестная вещь'))),
      // В тесноте описания уходят под прокрутку, имена условий остаются на виду.
      t.conditions.length > 0 && el('p', 'names', el('small', '', 'Условия '), el('b', '', t.conditions.map((id) => data.conditions[id]?.name ?? 'Неизвестное условие').join(', '))),
      el('ul', 'conditions', ...t.conditions.map(conditionLine)),
      el('div', 'prize', el('small', '', t.done ? 'Награда получена' : 'Награда'), el('b', '', `${count(t.embers, WORDS.ember)} и редкая вещь`), t.tried && !t.done && el('p', 'again', 'Повтор: до победы без находок и опыта')))), go);
  }
  function chest(day: TrialsDay): void {
    const done = day.list.filter((t) => t.done).length;
    const text = day.chest === 'taken' ? 'Вещь из него уже у тебя.' : day.chest === 'open' ? `${old(day) ? `Сундук за ${dayName(day.chestDay)} дождался.` : 'Ключ у тебя.'} Из трёх вещей можно взять одну, спешить некуда.` : `Ключ дают за все три испытания дня. Пройдено ${num(done)} из ${num(day.list.length)}.`;
    strip.className = `reward ${day.chest}`;
    strip.replaceChildren(svg(icons[day.chest === 'closed' ? 'lock' : day.chest === 'open' ? 'key' : 'check'], 'glyph'), el('span', 'label', el('b', '', 'Сундук Тихона'), el('span', '', text)), day.chest === 'open' && button({ label: 'Открыть', kind: 'main', icon: 'chest', onPress: () => { screens.sound('ui.accept'); openChest(); } }) || '');
  }
  function paint(): void {
    const open = s.w.profile.unlocked.includes('service:trials'), day = open ? trialsDay(s) : null, stop = blocked(s), stamp = JSON.stringify([open, day, stop, Math.round(s.hero.power())]);
    if (stamp === drawn) return;
    drawn = stamp;
    root.classList.toggle('bare', !day);
    const at = document.activeElement as HTMLElement | null, held = body.contains(at) || strip.contains(at) ? at!.dataset.trial ?? 'chest' : '';
    if (!day) {
      note.textContent = open ? 'Доска пока пуста' : 'Доска ещё не стоит';
      body.replaceChildren(el('div', 'nothing', svg(icons.clock, 'picture p96'), el('p', '', open ? 'Тихон ещё чертит сегодняшние тропы. Загляни чуть позже.' : `Испытания найдёт проводник. Его давно не видели, искать стоит здесь: ${whereLevel(s.w.profile, '4-1')}.`)));
      return;
    }
    note.replaceChildren(`${dayName(day.day)} · ${CLOCK[day.clock](day)}`, day.clock === 'ok' ? el('span', 'extra', ' Пропустишь день, ничего не пропадёт.') : '');
    body.replaceChildren(...(stop ? [warning(stop)] : []), el('div', 'three', ...day.list.map((t, i) => card(t, i, day, stop))));
    chest(day);
    if (held) (body.querySelector<HTMLElement>(`[data-trial="${held}"]:not(:disabled)`) ?? root.querySelector<HTMLElement>('.foot button'))?.focus();
  }
  function openChest(): void {
    const day = trialsDay(s)!;
    const shut = (): void => {
      screens.close(CHEST);
      paint();
      root.querySelector<HTMLElement>('.foot button')?.focus();
    };
    const take = async (it: Item, i: number): Promise<void> => {
      const text = old(day) ? 'Две другие останутся в сундуке. За новые испытания дадут новый ключ.' : 'Две другие останутся в сундуке, и он закроется до новых испытаний.';
      if (!(await ask(kit, { title: 'Взять эту вещь?', text, yes: 'Взять', no: 'Ещё подумать' }))) return;
      const offered = (d: TrialsDay | null): boolean => d?.chest === 'open' && d.choice[i]?.uid === it.uid;
      // Модуль может менять тот же объект: день запоминаем до команды.
      const ready = offered(trialsDay(s)), date = trialsDay(s)?.day;
      if (ready) kit.host.send({ type: 'trialPick', index: i as 0 | 1 | 2 });
      const now = trialsDay(s), place = keeps(s, it.uid);
      if (place || (ready && now?.chest === 'taken' && now.day === date)) {
        shut();
        kit.notices.show({ id: 'chest', icon: 'chest', title: 'Вещь твоя', text: place || 'Ищи её среди своих вещей.' });
        return;
      }
      screens.sound('ui.error');
      if (offered(now)) { kit.notices.show({ id: 'chest', kind: 'error', title: 'Сундук не поддался', text: 'Вещи на месте. Попробуй ещё раз.' }); return; }
      shut();
      kit.notices.show({ id: 'chest', kind: 'error', title: 'Сундук уже закрыт', text: 'Вещь взять не удалось, она осталась внутри.' });
    };
    const worn = (it: Item): Item | null => s.loot.find(s.w.profile.worn[it.slot]);
    const offers = day.choice.map((it, i) => el('div', 'offer', el('div', 'paper', roll(el('div', 'text', itemCard(it, { worn: worn(it) })))), button({ label: 'Взять', kind: 'main', onPress: () => void take(it, i) })));
    const box = panel({ title: 'Сундук Тихона', note: old(day) ? `Он открыт с ${dayName(day.chestDay)}. Выбери одну вещь из трёх` : 'Выбери одну вещь из трёх', cls: 'meta chest', body: [el('div', 'three', ...offers)], foot: [closeButton(kit, CHEST, 'Выбрать позже')] });
    screens.show({ id: CHEST, root: box, onKey: readCard });
  }
  paint();
  screens.show({ id: ID, root, first: () => root.querySelector<HTMLElement>('.reward.open button') ?? root.querySelector<HTMLElement>('.trial:not(.passed) .button:not(:disabled)'), onKey: readCard, onClose });
  return { refresh: paint };
}
