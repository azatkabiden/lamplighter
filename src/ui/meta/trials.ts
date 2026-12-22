import type { Sim } from '../../core/api.ts';
import type { Item } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { DIFFICULTY } from '../../data/rules.ts';
import { button, confirm, count, el, icons, itemCard, num, panel, picture, svg, WORDS } from '../kit/index.ts';
import { blocked, closeButton, launch, reveal, warning } from './host.ts';
import type { MetaKit } from './host.ts';
import { CONDITION_ICON } from './icons.ts';
import { trialsDay } from './needs.ts';
import type { Trial, TrialsDay } from './needs.ts';
import { dayName, TRIAL_WORD, soon, whereLevel } from './words.ts';

const ID = 'trials', CHEST = 'trials-chest';
export const conditionLine = (id: string): HTMLElement => {
  const c = data.conditions[id];
  return el('li', 'condition', svg(icons[CONDITION_ICON[id] ?? 'warn'], 'glyph'), el('span', '', el('b', '', c?.name ?? 'Неизвестное условие'), el('small', '', c?.about ?? 'Оно из другой версии игры.')));
};
const fact = (icon: string, name: string, value: string, note: string): HTMLElement => el('div', 'fact', svg(icons[icon], 'glyph'), el('span', '', name, el('small', '', ` ${note}`)), el('b', '', value));

const CLOCK: Record<TrialsDay['clock'], (d: TrialsDay) => string> = {
  ok: (d) => `Новые испытания ${soon(d.nextIn)}. Пропустишь день, ничего не пропадёт.`,
  early: (d) => `Новый день на часах наступил слишком быстро. Новые испытания ${soon(d.nextIn)}.`,
  back: (d) => `Часы ушли назад, поэтому ждём по времени игры. Новые испытания ${soon(d.nextIn)}.`,
};

export function openTrials(s: Sim, kit: MetaKit): { refresh(): void } {
  const { screens } = kit, body = el('div', 'days'), strip = el('div', 'reward'), root = panel({ title: 'Испытания дня', note: ' ', cls: 'meta trials', body: [body], foot: [strip, closeButton(kit, ID)] }), note = root.querySelector('.head p')!;
  let drawn = '';

  function card(t: Trial, i: number, day: TrialsDay, stop: string): HTMLElement {
    const gear = data[t.slot][t.family], mine = Math.round(s.hero.power()), go = button({ label: t.done ? 'Пройти ещё раз' : 'Выйти', kind: t.done ? 'plain' : 'main', note: t.done ? 'без награды' : '', disabled: !!stop, onPress: () => launch(s, kit, go, { type: 'trialStart', index: i as 0 | 1 | 2, date: day.day }) });
    go.dataset.trial = String(i);
    return el('article', `trial paper${t.done ? ' passed' : ''}`,
      el('header', '', el('h3', '', TRIAL_WORD[i]), t.done && el('span', 'done', svg(icons.check, 'glyph'), 'Пройдено')),
      el('p', 'place', data.levels[t.level]?.name ?? 'Неизвестное место', el('small', '', ` ${DIFFICULTY[t.difficulty].name}`)),
      el('div', 'facts', fact('level', 'Нужна Сила', num(t.power), `твоя ${num(mine)}`)),
      el('div', 'lent', el('span', 'nest', picture('item', t.family, 48)), el('span', '', el('small', '', 'Оружие на время'), el('b', '', gear?.name ?? 'Неизвестная вещь'))),
      el('ul', 'conditions', ...t.conditions.map(conditionLine)),
      el('div', 'prize', el('small', '', t.done ? 'Награда получена' : 'Награда'), el('b', '', `${count(t.embers, WORDS.ember)} и редкая вещь`)), go);
  }
  function chest(day: TrialsDay): void {
    const done = day.list.filter((t) => t.done).length;
    const text = day.chest === 'taken' ? 'Вещь из него уже у тебя.' : day.chest === 'open' ? 'Ключ у тебя. Из трёх вещей можно взять одну.' : `Ключ дают за все три испытания дня. Пройдено ${num(done)} из ${num(day.list.length)}.`;
    strip.className = `reward ${day.chest}`;
    strip.replaceChildren(svg(icons[day.chest === 'closed' ? 'lock' : day.chest === 'open' ? 'key' : 'check'], 'glyph'), el('span', 'label', el('b', '', 'Сундук Тихона'), el('span', '', text)), day.chest === 'open' && button({ label: 'Открыть', kind: 'main', icon: 'chest', onPress: () => { screens.sound('ui.accept'); openChest(day); } }) || '');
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
    note.textContent = `${dayName(day.day)} · ${CLOCK[day.clock](day)}`;
    body.replaceChildren(...(stop ? [warning(stop)] : []), el('div', 'three', ...day.list.map((t, i) => card(t, i, day, stop))));
    chest(day);
    if (held) (body.querySelector<HTMLElement>(`[data-trial="${held}"]:not(:disabled)`) ?? root.querySelector<HTMLElement>('.foot button'))?.focus();
  }
  function openChest(day: TrialsDay): void {
    const take = async (it: Item, i: number): Promise<void> => {
      if (!(await confirm(screens, { title: 'Взять эту вещь?', text: 'Две другие останутся в сундуке, и он закроется до новых испытаний.', yes: 'Взять', no: 'Ещё подумать' }))) return;
      kit.host.send({ type: 'trialPick', index: i as 0 | 1 | 2 });
      if (trialsDay(s)?.chest === 'open') { screens.sound('ui.error'); kit.notices.show({ id: 'chest', kind: 'error', title: 'Сундук не поддался', text: 'Вещи на месте. Попробуй ещё раз.' }); return; }
      screens.close(CHEST);
      paint();
      kit.notices.show({ id: 'chest', icon: 'chest', title: 'Вещь твоя', text: s.w.profile.wagon.some((w) => w.uid === it.uid) ? 'Сумка полна, вещь ждёт в повозке Галки.' : 'Она уже в сумке.' });
      root.querySelector<HTMLElement>('.foot button')?.focus();
    };
    const worn = (it: Item): Item | null => s.loot.find(s.w.profile.worn[it.slot]);
    const box = panel({ title: 'Сундук Тихона', note: 'Выбери одну вещь из трёх', cls: 'meta chest', body: [el('div', 'three', ...day.choice.map((it, i) => el('div', 'offer', el('div', 'paper', itemCard(it, { worn: worn(it) })), button({ label: 'Взять', kind: 'main', onPress: () => void take(it, i) }))))], foot: [closeButton(kit, CHEST, 'Выбрать позже')] });
    screens.show({ id: CHEST, root: box });
    reveal();
  }
  paint();
  screens.show({ id: ID, root, first: () => root.querySelector<HTMLElement>('.reward.open button, .trial:not(.passed) .button:not(:disabled)') });
  reveal();
  return { refresh: paint };
}
