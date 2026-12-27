import { t } from '../../core/text.ts';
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
/** Same rule as levelOpen in campaign: in order, each difficulty its own. */
export function wayOf(p: Sim['w']['profile'], number: number, d: Difficulty): Way {
  const lit = p.beacons[d], open = d === 'dusk' || p.unlocked.includes(`difficulty:${d}`);
  return !open || number > lit ? 'closed' : number < lit ? 'done' : 'next';
}
/** Hardest of the open ones: the road goes on there. */
export const hardest = (p: Sim['w']['profile']): Difficulty => [...ORDER].reverse().find((d) => d === 'dusk' || p.unlocked.includes(`difficulty:${d}`))!;

/** Item Power lying on the level: same bounds and cap as the loot roll, from worst common to best from elites, guardian and boss. */
export function finds(p: Sim['w']['profile'], need: number): [low: number, high: number] {
  const cap = LOOT.cap[p.beacons.night >= 15 ? 2 : p.beacons.dusk >= 15 ? 1 : 0], edges = Object.values(LOOT.power).flat(), at = (more: number): number => Math.max(1, Math.min(cap, round(Math.min(need, cap) + more)));
  return [at(Math.min(...edges)), at(Math.max(...edges))];
}

/** Map board in camp: worlds, beacons, difficulty, rewards. */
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
    // Like an item in the bag: selection shows the sheet, Enter or double click sets out.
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
    // While waiting the button isn't disabled but silent: else selection would go to a neighbor.
    start.setAttribute('aria-busy', 'true');
    host.send({ type: 'travel', level: l.id, difficulty: level });
    // Assembly takes you away on the travel event and closes the screen. Stayed put: refusal.
    setTimeout(() => {
      waiting = false;
      start.removeAttribute('aria-busy');
      if (!root.isConnected || root.closest('.leaving') || s.w.mod.campaign?.away) return;
      screens.sound('ui.error');
      notices.show({ id: 'travel', kind: 'error', title: t("The road didn't open"), text: t('Nothing was lost. Try again.') });
    }, 400);
  }

  function sheet(): void {
    const l = LEVELS[picked], way = wayOf(p, picked, level), need = l.power[level], boss = data.bosses[l.boss], foe = boss?.name ?? data.guards[l.guard]?.name, gap = power - Math.round(need), over = wagon();
    const gift = level === 'dusk' ? ARTIFACT_GIFTS[l.id] : undefined, [low, high] = finds(p, need);
    const line = (icon: HTMLElement, title: string, text = ''): HTMLElement => el('li', 'gift', icon, el('span', '', el('b', '', title), text && el('small', '', text)));
    const gifts = way === 'done' ? [] : [
      ...data.unlocks.filter((u) => u.level === l.id && u.difficulty === level).flatMap((u) => u.gives).filter((key) => !secret(p, key)).map(newsLine).filter((n) => !!n).map((n) => line(n.icon, n.title, n.text)),
      gift && !p.artifacts.includes(gift) && line(picture('artifact', gift, 48), data.artifacts[gift].name, t('Artifact')),
      boss && line(svg(icons.star, 'picture'), level === 'dusk' ? t('An item, rare or better') : t('Legendary item'), t('For the first win')),
    ].filter((n) => !!n);
    const word = way === 'done' ? ['check', t('The beacon is lit, you can go again')] : way === 'next' ? ['lamp', t('The road is open, the beacon awaits')] : ['lock', closedWhy()];
    start = button({ label: way === 'done' ? t('Replay') : t('Set out'), kind: 'main', key: () => options.keys.label('Enter'), disabled: way === 'closed' || over > 0, onPress: go });
    if (waiting) start.setAttribute('aria-busy', 'true');
    const word2 = gap >= 0 ? t('Within reach') : gap <= -8 ? t('Very hard') : t('A bit harder');
    paper.replaceChildren(
      el('header', '', el('h3', '', l.name), el('p', 'kind', `${data.worlds[l.world].name} · ${difficultyName(level)}`)),
      el('p', `state ${way}`, svg(icons[word[0]], 'glyph'), el('span', way === 'closed' ? 'why' : '', word[1])),
      el('div', `power ${gap >= 0 ? 'up' : 'down'}`, el('span', '', el('small', '', t('Power needed')), el('b', '', num(Math.round(need)))), el('span', '', el('small', '', t('Yours')), el('b', '', num(power))), el('div', 'word', svg(icons[gap >= 0 ? 'check' : 'down']), el('span', '', word2))),
      roll(el('div', 'rest',
        over > 0 ? el('p', 'why bad', svg(icons.warn, 'glyph'), el('span', '', t`Galka's wagon is overloaded. Salvage ${count(over, WORDS.item)}, then set out.`)) : '',
        el('p', '', `${l.special}.`), el('p', '', foe && `${boss ? t('Boss') : t('Guardian')}: `, foe && el('b', '', foe), t`${foe ? '. ' : ''}Finds of Power ${num(low)}\u2060–\u2060${num(high)}.`),
        gifts.length ? el('section', 'gifts', el('h4', '', t('For the first beacon')), el('ul', '', ...gifts)) : way === 'done' && el('p', 'kind', t('XP, embers and items are yours again. First-time rewards are already claimed.')))));
    deeds.replaceChildren(close, start);
  }
  function closedWhy(): string {
    if (level !== 'dusk' && !p.unlocked.includes(`difficulty:${level}`)) return t`First beat The Snuffer ${level === 'night' ? t('on Dusk') : t('on Night')}`;
    return t`First light the “${LEVELS[p.beacons[level]]?.name ?? LEVELS[0].name}” beacon`;
  }
  function paint(): void {
    const lit = p.beacons[level], open = wayOf(p, 0, level) === 'closed' ? -1 : lit;
    art.innerHTML = worldMap(lit, open);
    nodes.forEach((n, i) => { const way = wayOf(p, i, level); n.dataset.way = way; n.setAttribute('aria-label', t`${LEVELS[i].name}, ${way === 'done' ? t('beacon lit') : way === 'next' ? t('road open') : t('closed')}, Power ${num(Math.round(LEVELS[i].power[level]))}`); });
    lands.forEach((n, i) => n.classList.toggle('closed', open < i * 3));
    pick(Math.min(14, Math.max(0, open)));
  }

  const close = button({ label: t('Close'), kind: 'quiet', key: () => options.keys.label('Escape'), onPress: () => { screens.sound('ui.back'); screens.close('world'); } });
  const bar = tabs<Difficulty>({ label: t('Difficulty'), value: level, items: ORDER.map((d) => ({ id: d, label: difficultyName(d) })), onChange: (d) => { screens.sound('ui.focus'); level = d; const onPin = pins.contains(document.activeElement); paint(); if (onPin) nodes[picked].focus({ preventScroll: true }); } });
  ORDER.forEach((d, i) => { if (d !== 'dusk' && !p.unlocked.includes(`difficulty:${d}`)) { bar.children[i].prepend(svg(icons.lock, 'shut')); bar.children[i].setAttribute('aria-label', t`${difficultyName(d)}, closed`); } });
  const cap = (code: string): HTMLElement => { const k = keycap(() => options.keys.label(code)).root; k.setAttribute('aria-hidden', 'true'); k.hidden = !options.spare(code); return k; };
  const flip = (by: number): void => { const all = [...bar.querySelectorAll<HTMLElement>('.tab')], onTab = bar.contains(document.activeElement), next = all[(ORDER.indexOf(level) + by + 3) % 3]; next.click(); (onTab ? next : nodes[picked]).focus({ preventScroll: true }); };
  const total = ORDER.reduce((n, d) => n + p.beacons[d], 0);
  const root = panel({
    title: t('World map'), cls: 'menu world',
    body: [el('div', 'strip', cap('KeyQ'), bar, cap('KeyE'), el('p', 'score', svg(icons.beacon, 'glyph'), el('span', '', t`${num(total)} of 45`))), map, el('div', 'side', el('div', 'side-in', paper, deeds))],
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
