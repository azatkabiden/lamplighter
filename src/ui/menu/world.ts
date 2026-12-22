import type { Sim } from '../../core/api.ts';
import type { Difficulty } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { ARTIFACT_GIFTS, LOOT, STORAGE } from '../../data/rules.ts';
import { newsLine } from '../hud/words.ts';
import { button, count, el, icons, num, panel, picture, svg, tabs, WORDS } from '../kit/index.ts';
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

/** Доска карты в лагере: миры, маяки, сложность, награды. */
export function openWorldMap(s: Sim, { host, screens, notices }: Pick<MenuKit, 'host' | 'screens' | 'notices'>): void {
  const { profile: p } = s.w, power = Math.round(s.hero.power());
  let level = s.w.run.difficulty, picked = 0;
  if (level !== 'dusk' && !p.unlocked.includes(`difficulty:${level}`)) level = hardest(p);
  const art = el('div', 'art'), pins = el('div', 'pins'), side = el('div', 'side paper');
  const map = el('div', 'atlas-box', art, ...WORLDS.map((w) => { const [x, y] = LANDS[w].name, n = el('b', 'land', data.worlds[w].name); n.style.left = `${(x / MAP.w) * 100}%`; n.style.top = `${(y / MAP.h) * 100}%`; return n; }), pins);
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
    if (wayOf(p, picked, level) === 'closed' || wagon() > 0) { screens.sound('ui.error'); side.querySelector('.why')?.animate?.([{ transform: 'translateX(-.4rem)' }, { transform: 'translateX(.4rem)' }, { transform: 'none' }], 160); return; }
    screens.sound('ui.accept');
    host.send({ type: 'travel', level: l.id, difficulty: level });
    // Увозит сборка по событию travel, она же закроет экран. Осталась на месте: отказ.
    setTimeout(() => { if (root.isConnected && screens.top?.id === 'world' && !s.w.mod.campaign.away) notices.show({ id: 'travel', kind: 'error', title: 'Дорога не открылась', text: 'Попробуй ещё раз.' }); }, 400);
  }

  function sheet(): void {
    const l = LEVELS[picked], way = wayOf(p, picked, level), need = l.power[level], boss = data.bosses[l.boss], foe = boss?.name ?? data.foes[l.guard]?.name, gap = power - Math.round(need), over = wagon();
    const gift = level === 'dusk' ? ARTIFACT_GIFTS[l.id] : undefined, cap = LOOT.cap[p.beacons.night > 14 ? 2 : p.beacons.dusk > 14 ? 1 : 0], [low, high] = LOOT.power.plain;
    const line = (icon: HTMLElement, title: string, text = ''): HTMLElement => el('li', 'line', icon, el('span', '', el('b', '', title), text && el('small', '', text)));
    const gifts = way === 'done' ? [] : [
      ...data.unlocks.filter((u) => u.level === l.id && u.difficulty === level).flatMap((u) => u.gives).map(newsLine).filter((n) => !!n).map((n) => line(n.icon, n.title, n.text)),
      gift && !p.artifacts.includes(gift) && line(picture('artifact', gift, 48), data.artifacts[gift].name, 'Артефакт'),
      boss && line(svg(icons.star, 'picture'), level === 'dusk' ? 'Вещь не хуже редкой' : 'Легендарная вещь', 'За первую победу'),
    ].filter((n) => !!n);
    const word = way === 'done' ? ['check', 'Маяк горит, можно пройти снова'] : way === 'next' ? ['lamp', 'Дорога открыта, маяк ждёт'] : ['lock', closedWhy()];
    const start = button({ label: way === 'done' ? 'Пройти снова' : 'В путь', kind: 'main', icon: 'lamp', disabled: way === 'closed' || over > 0, onPress: go });
    side.replaceChildren(
      el('header', '', el('h3', '', l.name), el('p', 'kind', `${data.worlds[l.world].name} · ${difficultyName(level)}`)),
      el('p', `state ${way}`, svg(icons[word[0]], 'glyph'), el('span', way === 'closed' ? 'why' : '', word[1])),
      el('p', `force versus ${gap >= 0 ? 'up' : 'down'}`, el('span', 'need', 'Нужна Сила ', el('b', '', num(Math.round(need)))), svg(icons[gap >= 0 ? 'check' : 'down']), el('span', '', gap >= 0 ? `твоя ${num(power)}` : `твоя ${num(power)}, ${gap <= -8 ? 'будет очень тяжело' : 'будет труднее'}`)),
      el('p', '', `${l.special}.`), el('p', '', `${boss ? 'Босс' : 'Страж'}: `, el('b', '', foe ?? 'неизвестен'), `. Находки Силы ${num(Math.max(1, Math.round(Math.min(cap, need + low))))}–${num(Math.round(Math.min(cap, need + high)))}.`),
      gifts.length ? el('section', 'gifts', el('h4', '', 'За первый маяк'), el('ul', '', ...gifts)) : el('p', 'quiet-note', way === 'done' ? 'Опыт, угольки и вещи снова твои. Первые награды уже получены.' : ''),
      over > 0 ? el('p', 'why bad', svg(icons.warn, 'glyph'), el('span', '', `Повозка Галки переполнена. Разбери ещё ${count(over, WORDS.item)}, потом в путь.`)) : '', el('div', 'go', start));
  }
  function closedWhy(): string {
    if (level !== 'dusk' && !p.unlocked.includes(`difficulty:${level}`)) return `Сначала победи Гасильщика ${level === 'night' ? 'на Сумерках' : 'на Ночи'}`;
    return `Сначала зажги маяк «${LEVELS[p.beacons[level]]?.name ?? LEVELS[0].name}»`;
  }
  function paint(): void {
    const lit = p.beacons[level], open = wayOf(p, 0, level) === 'closed' ? -1 : lit;
    art.innerHTML = worldMap(lit, open);
    nodes.forEach((n, i) => { const way = wayOf(p, i, level); n.dataset.way = way; n.setAttribute('aria-label', `${LEVELS[i].name}, ${way === 'done' ? 'маяк горит' : way === 'next' ? 'дорога открыта' : 'закрыто'}, Сила ${num(Math.round(LEVELS[i].power[level]))}`); });
    pick(Math.min(14, Math.max(0, open)));
  }

  const close = button({ label: 'Назад к костру', kind: 'quiet', onPress: () => { screens.sound('ui.back'); screens.close('world'); } });
  const bar = tabs<Difficulty>({ label: 'Сложность', value: level, items: ORDER.map((d) => ({ id: d, label: difficultyName(d) })), onChange: (d) => { screens.sound('ui.focus'); level = d; paint(); } });
  ORDER.forEach((d, i) => { if (d !== 'dusk' && !p.unlocked.includes(`difficulty:${d}`)) { bar.children[i].prepend(svg(icons.lock, 'tab-lock')); bar.children[i].setAttribute('aria-label', `${difficultyName(d)}, закрыто`); } });
  const root = panel({ title: 'Карта мира', cls: 'world', body: [el('div', 'top-row', bar, el('p', 'light', svg(icons.beacon, 'glyph'), el('b', '', `${num(ORDER.reduce((n, d) => n + p.beacons[d], 0))} из 45`)), close), el('div', 'world-row', map, side)] });
  paint();
  screens.show({ id: 'world', key: 'map', root, first: () => nodes[picked] });
}
