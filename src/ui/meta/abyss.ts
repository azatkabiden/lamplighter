import type { Sim } from '../../core/api.ts';
import { abyssConditions, abyssLoot, abyssPower, abyssRules } from '../../data/formulas.ts';
import { shadow } from '../../data/bosses.ts';
import { data } from '../../data/index.ts';
import { ABYSS, DIFFICULTY, STORAGE } from '../../data/rules.ts';
import { button, count, el, icons, num, panel, percent, picture, roll, svg, WORDS } from '../kit/index.ts';
import { ask, blocked, closeButton, launch, rolling, warning } from './host.ts';
import type { Kit } from './host.ts';
import { conditionIcons } from './icons.ts';
import { abyssPart, abyssRun } from './needs.ts';
import { conditionLine } from './trials.ts';

const ID = 'abyss', REST = 'abyss-rest';
const fact = (icon: string, name: string, value: string): HTMLElement => el('div', 'fact', svg(icons[icon], 'glyph'), el('span', '', name), el('b', '', value));

/** Вход у Игната: откуда начать, рекорды, условия. */
export function openAbyss(s: Sim, kit: Kit): void {
  const { screens } = kit, p = s.w.profile;
  if (!p.unlocked.includes('service:abyss')) {
    const root = panel({ title: 'Бездна', cls: 'meta bare', body: [el('div', 'nothing', svg(icons.lock, 'picture p96'), el('p', '', 'Спуск закрыт. Он откроется, когда загорится последний маяк Сумерек.'))], foot: [closeButton(kit, ID)] });
    screens.show({ id: ID, root });
    return;
  }
  const { starts, records } = abyssPart(p), best = p.counters['abyss.best'] ?? 0, mine = Math.round(s.hero.power()), stop = blocked(s);
  // Самый глубокий из тех, что по силам.
  let from = starts.filter((f) => abyssPower(f) <= mine).at(-1) ?? starts[0];
  const about = el('div', 'about-start paper'), rows = starts.map((f) => {
    const n = abyssConditions(f), ok = abyssPower(f) <= mine, b = el('button', 'row start', el('i', 'dot'), el('span', 'label', `С ${num(f)}-го этажа`, el('small', '', n ? count(n, WORDS.condition) : 'без условий')), el('span', `need ${ok ? 'ok' : 'hard'}`, el('small', '', 'Сила'), el('b', '', num(abyssPower(f)))));
    b.type = 'button';
    b.setAttribute('role', 'radio');
    // Выбирает нажатие, а не ход: мышь по дороге к кнопке этаж не сменит.
    b.addEventListener('click', () => { from = f; screens.sound('ui.accept'); paint(); go.focus(); });
    return b;
  });
  const go = button({ label: 'Спуститься', kind: 'main', icon: 'lamp', disabled: !!stop, onPress: () => launch(s, kit, go, { type: 'abyssStart', floor: from }) });
  function paint(): void {
    rows.forEach((r, i) => { r.setAttribute('aria-checked', String(starts[i] === from)); r.classList.toggle('picked', starts[i] === from); });
    const need = abyssPower(from), n = abyssConditions(from), boss = Math.ceil(from / ABYSS.bossEvery) * ABYSS.bossEvery;
    about.replaceChildren(
      el('h3', '', `С ${num(from)}-го этажа`),
      el('div', 'facts', fact('level', 'Нужна Сила', num(need)), fact('person', 'Твоя Сила', num(mine)), fact('skull', 'Правила', DIFFICULTY[abyssRules(from)].name), fact('beacon', 'Ближайший босс', `${num(boss)}-й этаж`), fact('rest', 'Привал', `каждые ${count(ABYSS.restEvery, WORDS.floor)}`)),
      el('p', `verdict ${need <= mine ? 'ok' : 'hard'}`, svg(icons[need <= mine ? 'check' : 'warn'], 'glyph'), need <= mine ? 'По силам.' : `Не хватает ${num(need - mine)}, будет тяжело.`),
    );
  }
  paint();
  const top = abyssLoot(p.beacons), next = p.beacons.night >= 15 ? 'Тьму' : 'Ночь';
  // Чего ещё не открыли ни глубина, ни пройденная сложность.
  const later = ABYSS.opens.map((f, i) => ({ f, by: ['Ночь', 'Тьму'][i] })).find((o) => !starts.includes(o.f));
  const list = roll(el('div', 'starts', ...rows));
  list.setAttribute('role', 'radiogroup');
  list.setAttribute('aria-label', 'Откуда начать');
  const medals = Object.values(data.melee).map((f) => el('div', `medal${records[f.id] ? '' : ' none'}`, el('span', 'nest', picture('item', f.id, 48)), el('span', '', el('small', '', f.name), el('b', '', records[f.id] ? `${num(records[f.id])}-й этаж` : 'ещё нет'))));
  const root = panel({
    title: 'Бездна', note: best ? `Глубже всего: ${num(best)}-й этаж` : 'Внизу темно. Зато наверху есть кому подождать.', cls: 'meta abyss',
    body: [
      stop && warning(stop),
      el('div', 'halls', el('section', '', el('h3', '', 'Откуда начать'), list, later && el('small', 'later', `Пройдёшь ${later.by}: можно начать с ${num(later.f)}-го этажа.`)), about, el('section', '', el('h3', '', 'Рекорды оружия'), el('div', 'medals', ...medals))),
      el('p', 'law', svg(icons.warn, 'glyph'), el('span', '', `На привале можно забрать всё. Погибнешь или уйдёшь раньше: пропадёт ${percent(ABYSS.loss)} угольков и вещей спуска. Опыт останется.${top < Infinity ? ` Вещи здесь не сильнее ${num(top)}, пока не пройдёшь ${next}.` : ''}`)),
      el('section', '', el('h3', '', 'Условия ', el('small', '', `с ${ABYSS.conditionFrom}-го этажа по одному каждые ${count(ABYSS.conditionEvery, WORDS.floor)}, вместе не больше ${num(ABYSS.conditionMax)}`)), el('ul', 'conditions wide', ...Object.keys(data.conditions).map(conditionLine))),
    ],
    foot: [closeButton(kit, ID), go],
  });
  screens.show({ id: ID, root: rolling(root), first: () => (stop ? rows[starts.indexOf(from)] : go) });
  rows[starts.indexOf(from)]?.scrollIntoView({ block: 'nearest' });
}

/** Привал: забрать или рискнуть. Esc оставляет у костра, выбор подождёт. */
export function openAbyssRest(s: Sim, kit: Kit): void {
  const { screens, notices, host } = kit, a = abyssRun(s);
  if (!a) return;
  const { profile: p } = s.w, floor = s.abyss.depth(), seen = [...new Set(a.ahead.flatMap((f) => f.conditions))], grows = a.nextBonus > a.bonus, empty = !a.stake.embers && !a.stake.items;
  const loot = (o: { embers: number; items: number }): string => `${count(o.embers, WORDS.ember)} и ${count(o.items, WORDS.item)}`;
  const decide = (risk: boolean): void => {
    screens.sound('ui.accept');
    host.send({ type: 'abyssChoice', risk });
    if (abyssRun(s) && !s.w.run.over) { screens.sound('ui.error'); notices.show({ id: 'rest', kind: 'error', title: 'Выбор не принят', text: 'Добыча цела. Попробуй ещё раз.' }); return; }
    screens.close(REST);
  };
  const take = button({ label: 'Забрать', kind: 'main', icon: 'chest', note: empty ? 'спуск окончится' : 'спуск окончится, всё твоё', onPress: () => decide(false) });
  const risk = button({
    label: 'Рискнуть', icon: 'lamp', note: `ещё ${count(a.ahead.length, WORDS.floor)} без привала`,
    onPress: () => void ask(kit, { title: 'Рискнуть?', text: empty ? 'Терять пока нечего, но следующий привал не скоро.' : `Погибнешь или уйдёшь раньше привала: пропадёт ${loot(a.lose)}.`, yes: 'Рискнуть', no: 'Не надо' }).then((yes) => { if (yes) decide(true); }),
  });
  const full = p.bag.length >= STORAGE.bag && p.chest.length >= STORAGE.chest, carts = count(p.wagon.length, WORDS.item);
  const root = panel({
    title: 'Привал', note: `Позади ${num(floor)}-й этаж. Здоровье полное, внизу темно.`, cls: 'meta rest',
    body: [el('div', 'two',
      el('section', 'way paper', el('h3', '', 'Вернуться с добычей'),
        el('div', 'facts', fact('ember', 'Угольки', num(a.stake.embers)), fact('bag', 'Вещи', num(a.stake.items))),
        el('p', '', empty ? 'В этот раз добычи нет. Опыт уже твой.' : 'Всё это уже не пропадёт. Опыт тоже твой.'),
        p.wagon.length > 0 && warning(full ? `Сумка и сундук полны. Лишнее в повозке Галки: ${carts}.` : `В повозке Галки ждёт разбора: ${carts}.`)),
      el('section', 'way dark', el('h3', '', 'Идти глубже'),
        el('div', 'facts', fact('star', grows ? 'Прибавка к добыче' : 'Прибавка уже самая большая', grows ? a.bonus ? `+${percent(a.bonus)} → +${percent(a.nextBonus)}` : `+${percent(a.nextBonus)}` : `+${percent(a.bonus)}`), !empty && fact('warn', 'Можно потерять', loot(a.lose))),
        el('div', 'ahead', ...a.ahead.map((f) => el('div', 'floor', el('b', '', `${num(f.floor)}-й этаж`), el('span', '', el('small', '', 'Сила '), num(f.power)), el('span', 'marks-of', ...f.conditions.map((id) => { const i = svg(conditionIcons[id] ?? icons.warn, 'glyph'); i.title = data.conditions[id]?.name ?? ''; return i; })), !!f.boss && el('span', 'boss-ahead', svg(icons.skull, 'glyph'), f.floor === ABYSS.shadowFloor ? shadow.name : data.bosses[f.boss]?.name ?? 'Босс')))),
        seen.length > 0 && el('ul', 'conditions', ...seen.map(conditionLine))))],
    foot: [take, risk, closeButton(kit, REST, 'Ещё посидеть')],
  });
  screens.show({ id: REST, root: rolling(root), guard: 400, first: () => take });
}
