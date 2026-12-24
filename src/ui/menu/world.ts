import type { Sim } from '../../core/api.ts';
import { round } from '../../core/math.ts';
import type { Difficulty } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { ARTIFACT_GIFTS, LOOT, STORAGE } from '../../data/rules.ts';
import { newsLine, secret } from '../hud/words.ts';
import { button, count, el, icons, keycap, num, panel, picture, roll, svg, tabs, WORDS } from '../kit/index.ts';
import { LANDS, MAP, NODES, worldMap, WORLDS } from './art.ts';
import type { MenuKit } from './host.ts';
import { difficultyName, LEVELS } from './words.ts';

const ORDER: Difficulty[] = ['dusk', 'night', 'dark'];
export type Way = 'done' | 'next' | 'closed';
/** То же правило, что levelOpen в кампании: по порядку, на каждой сложности свой. */
export function wayOf(p: Sim['w']['profile'], number: number, d: Difficulty): Way {
  const lit = p.beacons[d], open = d === 'dusk' || p.unlocked.includes(`difficulty:${d}`);
  return !open || number > lit ? 'closed' : number < lit ? 'done' : 'next';
}
/** Самая трудная из открытых: на ней и дорога дальше. */
export const hardest = (p: Sim['w']['profile']): Difficulty => [...ORDER].reverse().find((d) => d === 'dusk' || p.unlocked.includes(`difficulty:${d}`))!;

/** Какой Силы вещи лежат на уровне: те же границы и потолок, что у броска добычи, от худшей обычной до лучшей с элитных, стража и босса. */
export function finds(p: Sim['w']['profile'], need: number): [low: number, high: number] {
  const cap = LOOT.cap[p.beacons.night >= 15 ? 2 : p.beacons.dusk >= 15 ? 1 : 0], edges = Object.values(LOOT.power).flat(), at = (more: number): number => Math.max(1, Math.min(cap, round(Math.min(need, cap) + more)));
  return [at(Math.min(...edges)), at(Math.max(...edges))];
}

/** Доска карты в лагере: миры, маяки, сложность, награды. */
export function openWorldMap(s: Sim, { host, screens, notices, options }: Pick<MenuKit, 'host' | 'screens' | 'notices' | 'options'>): void {
  const { profile: p } = s.w, power = Math.round(s.hero.power());
  let level = s.w.run.difficulty, picked = 0;
  if (level !== 'dusk' && !p.unlocked.includes(`difficulty:${level}`)) level = hardest(p);
  const art = el('div', 'drawing'), pins = el('div', 'pins'), paper = el('div', 'paper'), deeds = el('div', 'deeds');
  let start: HTMLButtonElement, waiting = false;
  const lands = WORLDS.map((w) => { const [x, y] = LANDS[w].name, n = el('b', 'land', data.worlds[w].name); n.style.left = `${(x / MAP.w) * 100}%`; n.style.top = `${(y / MAP.h) * 100}%`; return n; });
  const map = el('div', 'atlas', art, ...lands, pins);
  const wagon = (): number => { const scrap = p.parts.loot?.scrap?.uids ?? []; return p.wagon.filter((it) => !scrap.includes(it.uid)).length - STORAGE.wagon; };

  const nodes = LEVELS.map((l) => {
    const n = el('button', `pin${l.boss ? ' big' : ''}`, svg(icons.beacon, 'fire'), el('b', '', l.id));
    n.type = 'button';
    n.style.left = `${(NODES[l.number][0] / MAP.w) * 100}%`;
    n.style.top = `${(NODES[l.number][1] / MAP.h) * 100}%`;
    // Как вещь в сумке: выбор показывает лист, Enter или двойной щелчок ведёт в путь.
    n.addEventListener('focus', () => pick(l.number));
    n.addEventListener('click', (e) => { if (e.detail === 0) go(); });
    n.addEventListener('dblclick', go);
    return n;
  });
  pins.append(...nodes);

  function pick(number: number): void { picked = number; nodes.forEach((n, i) => { n.classList.toggle('picked', i === picked); n.setAttribute('aria-pressed', String(i === picked)); }); sheet(); }
  function go(): void {
    const l = LEVELS[picked];
    if (wayOf(p, picked, level) === 'closed' || wagon() > 0) { screens.sound('ui.error'); if (!root.closest('.calm')) paper.querySelector('.why')?.animate?.([{ transform: 'translateX(-.4rem)' }, { transform: 'translateX(.4rem)' }, { transform: 'none' }], 160); return; }
    if (waiting) return;
    waiting = true;
    screens.sound('ui.accept');
    // Пока ждём, кнопка не гаснет, а молчит: иначе выбор ушёл бы на соседнюю.
    start.setAttribute('aria-busy', 'true');
    host.send({ type: 'travel', level: l.id, difficulty: level });
    // Увозит сборка по событию travel, она же закроет экран. Осталась на месте: отказ.
    setTimeout(() => {
      waiting = false;
      start.removeAttribute('aria-busy');
      if (!root.isConnected || root.closest('.leaving') || s.w.mod.campaign?.away) return;
      screens.sound('ui.error');
      notices.show({ id: 'travel', kind: 'error', title: 'Дорога не открылась', text: 'Ничего не потеряно. Попробуй ещё раз.' });
    }, 400);
  }

  function sheet(): void {
    const l = LEVELS[picked], way = wayOf(p, picked, level), need = l.power[level], boss = data.bosses[l.boss], foe = boss?.name ?? data.guards[l.guard]?.name, gap = power - Math.round(need), over = wagon();
    const gift = level === 'dusk' ? ARTIFACT_GIFTS[l.id] : undefined, [low, high] = finds(p, need);
    const line = (icon: HTMLElement, title: string, text = ''): HTMLElement => el('li', 'gift', icon, el('span', '', el('b', '', title), text && el('small', '', text)));
    const gifts = way === 'done' ? [] : [
      ...data.unlocks.filter((u) => u.level === l.id && u.difficulty === level).flatMap((u) => u.gives).filter((key) => !secret(p, key)).map(newsLine).filter((n) => !!n).map((n) => line(n.icon, n.title, n.text)),
      gift && !p.artifacts.includes(gift) && line(picture('artifact', gift, 48), data.artifacts[gift].name, 'Артефакт'),
      boss && line(svg(icons.star, 'picture'), level === 'dusk' ? 'Вещь не хуже редкой' : 'Легендарная вещь', 'За первую победу'),
    ].filter((n) => !!n);
    const word = way === 'done' ? ['check', 'Маяк горит, можно пройти снова'] : way === 'next' ? ['lamp', 'Дорога открыта, маяк ждёт'] : ['lock', closedWhy()];
    start = button({ label: way === 'done' ? 'Повторить' : 'В путь', kind: 'main', key: () => options.keys.label('Enter'), disabled: way === 'closed' || over > 0, onPress: go });
    if (waiting) start.setAttribute('aria-busy', 'true');
    const word2 = gap >= 0 ? 'По силам' : gap <= -8 ? 'Очень тяжело' : 'Будет труднее';
    paper.replaceChildren(
      el('header', '', el('h3', '', l.name), el('p', 'kind', `${data.worlds[l.world].name} · ${difficultyName(level)}`)),
      el('p', `state ${way}`, svg(icons[word[0]], 'glyph'), el('span', way === 'closed' ? 'why' : '', word[1])),
      el('div', `power ${gap >= 0 ? 'up' : 'down'}`, el('span', '', el('small', '', 'Нужна Сила'), el('b', '', num(Math.round(need)))), el('span', '', el('small', '', 'Твоя'), el('b', '', num(power))), el('div', 'word', svg(icons[gap >= 0 ? 'check' : 'down']), el('span', '', word2))),
      roll(el('div', 'rest',
        over > 0 ? el('p', 'why bad', svg(icons.warn, 'glyph'), el('span', '', `Повозка Галки переполнена. Разбери ещё ${count(over, WORDS.item)}, потом в путь.`)) : '',
        el('p', '', `${l.special}.`), el('p', '', foe && `${boss ? 'Босс' : 'Страж'}: `, foe && el('b', '', foe), `${foe ? '. ' : ''}Находки Силы ${num(low)}\u2060–\u2060${num(high)}.`),
        gifts.length ? el('section', 'gifts', el('h4', '', 'За первый маяк'), el('ul', '', ...gifts)) : way === 'done' && el('p', 'kind', 'Опыт, угольки и вещи снова твои. Первые награды уже получены.'))));
    deeds.replaceChildren(close, start);
  }
  function closedWhy(): string {
    if (level !== 'dusk' && !p.unlocked.includes(`difficulty:${level}`)) return `Сначала победи Гасильщика ${level === 'night' ? 'на Сумерках' : 'на Ночи'}`;
    return `Сначала зажги маяк «${LEVELS[p.beacons[level]]?.name ?? LEVELS[0].name}»`;
  }
  function paint(): void {
    const lit = p.beacons[level], open = wayOf(p, 0, level) === 'closed' ? -1 : lit;
    art.innerHTML = worldMap(lit, open);
    nodes.forEach((n, i) => { const way = wayOf(p, i, level); n.dataset.way = way; n.setAttribute('aria-label', `${LEVELS[i].name}, ${way === 'done' ? 'маяк горит' : way === 'next' ? 'дорога открыта' : 'закрыто'}, Сила ${num(Math.round(LEVELS[i].power[level]))}`); });
    lands.forEach((n, i) => n.classList.toggle('closed', open < i * 3));
    pick(Math.min(14, Math.max(0, open)));
  }

  const close = button({ label: 'Закрыть', kind: 'quiet', key: () => options.keys.label('Escape'), onPress: () => { screens.sound('ui.back'); screens.close('world'); } });
  const bar = tabs<Difficulty>({ label: 'Сложность', value: level, items: ORDER.map((d) => ({ id: d, label: difficultyName(d) })), onChange: (d) => { screens.sound('ui.focus'); level = d; const onPin = pins.contains(document.activeElement); paint(); if (onPin) nodes[picked].focus({ preventScroll: true }); } });
  ORDER.forEach((d, i) => { if (d !== 'dusk' && !p.unlocked.includes(`difficulty:${d}`)) { bar.children[i].prepend(svg(icons.lock, 'shut')); bar.children[i].setAttribute('aria-label', `${difficultyName(d)}, закрыто`); } });
  const cap = (code: string): HTMLElement => { const k = keycap(() => options.keys.label(code)).root; k.setAttribute('aria-hidden', 'true'); k.hidden = !options.spare(code); return k; };
  const flip = (by: number): void => { const all = [...bar.querySelectorAll<HTMLElement>('.tab')], onTab = bar.contains(document.activeElement), next = all[(ORDER.indexOf(level) + by + 3) % 3]; next.click(); (onTab ? next : nodes[picked]).focus({ preventScroll: true }); };
  const total = ORDER.reduce((n, d) => n + p.beacons[d], 0);
  const root = panel({
    title: 'Карта мира', cls: 'menu world',
    body: [el('div', 'strip', cap('KeyQ'), bar, cap('KeyE'), el('p', 'score', svg(icons.beacon, 'glyph'), el('span', '', `${num(total)} из 45`))), map, el('div', 'side', el('div', 'side-in', paper, deeds))],
  });
  paint();
  screens.show({
    id: 'world', key: 'map', root, first: () => nodes[picked],
    onKey(e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return false;
      if ((e.code === 'KeyQ' || e.code === 'KeyE') && options.spare(e.code)) { if (!e.repeat) flip(e.code === 'KeyQ' ? -1 : 1); return true; }
      if (e.code === 'PageDown' || e.code === 'PageUp') { const r = paper.querySelector('.rest')!; r.scrollBy({ top: r.clientHeight * (e.code === 'PageDown' ? 0.8 : -0.8) }); return true; }
      return false;
    },
  });
}
