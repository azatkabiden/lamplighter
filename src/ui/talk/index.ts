import type { Sim } from '../../core/api.ts';
import type { Button } from '../../core/types.ts';
import { button, cell, el, icons, keycap, picture, svg } from '../kit/index.ts';
import type { Screens, UiSound } from '../kit/index.ts';

export { talkCss } from './style.ts';

export type Key = Button | 'bag' | 'map' | 'pause' | 'up' | 'left' | 'down' | 'right';
/** Слово или клавиша игрока. */
export type Part = string | { key: string };
/** Где подсказка: под героем, над врагом, над предметом (under: под ним), в точке земли, над гнездом нижней полки. */
export type Spot =
  | { on: 'hero' } | { on: 'actor'; id: number } | { on: 'prop'; id: number; under?: boolean } | { on: 'point'; x: number; z: number }
  | { on: 'slot'; slot: 'potion' | 'flash' | 'art1' | 'art2' | 'art3' };
export interface HintCard { id: string; parts: Part[]; done: boolean }
export interface Line { who: string; name: string; note: boolean; text: string; at: number; of: number; skip: string }
export interface Chat { who: string; name: string; trade: string; lines: string[]; /** Дело жителя, null: его ещё нет. */ deed: { label: string; run(): void } | null }

/** Точка на экране, как у экрана боя. */
interface Point { x: number; y: number; seen: boolean }
export interface TalkHost {
  /** Тот же project, что у экрана боя. */
  project(x: number, y: number, z: number, out: Point): void;
  /** Подпись клавиши по её месту: input.label. */
  key(code: string): string;
  sound?(name: UiSound): void;
}
export interface TalkKit { host: TalkHost; screens: Screens }

/** Экран боя рисует гнёзда сам, подсказка встаёт над ними. */
const SLOTS = { potion: '.life .slot', flash: '.dock .flash', art1: '.arts .slot:nth-child(1)', art2: '.arts .slot:nth-child(2)', art3: '.arts .slot:nth-child(3)' };
/** Высота над землёй, м. */
const HEAD = 2.3, THING = 1.7;

/** Подсказка у места, реплика над полкой, разговор. Что и когда показать, решает app/story. */
export function makeTalk(root: HTMLElement, { host, screens }: TalkKit) {
  const layer = el('div', 'talk'), at: Point = { x: 0, y: 0, seen: true };
  const keys = el('span', 'keys'), words = el('span'), plate = el('div', 'plate', keys, words, svg(icons.check, 'tick')), tail = el('i', 'tail'), hint = el('div', 'hint', tail, plate);
  hint.setAttribute('role', 'status');
  hint.hidden = true;
  layer.append(hint);
  // Под экранами, над экраном боя.
  root.append(layer);
  let spot: Spot | null = null, speech: HTMLElement | null = null, wide = 0, tall = 0, half = 0, high = 0, rem = 10, slot: HTMLElement | null = null;
  const under = cell((v: boolean) => { hint.classList.toggle('under', v); }), away = cell((v: boolean) => { layer.classList.toggle('away', v); });
  const move = cell((v: string) => { hint.style.transform = v; }), shift = cell((v: number) => { plate.style.left = `${v}px`; }), point = cell((v: boolean) => { tail.hidden = !v; });
  const measure = (): void => { wide = innerWidth; tall = innerHeight; rem = parseFloat(getComputedStyle(document.documentElement).fontSize); half = plate.offsetWidth / 2; high = plate.offsetHeight; };
  addEventListener('resize', measure);

  /** Соседи выше гнезда: фонарь рядом с артефактами, значки состояний у зелья. */
  function over(id: string): number {
    const near = id === 'potion' ? [...root.querySelectorAll('.statuses .status')].find((e) => e.getClientRects().length) : root.querySelector(SLOTS.flash);
    return near?.getBoundingClientRect().top ?? Infinity;
  }
  /** Пишет место в at. false: места больше нет, подсказка догорает там, где была. */
  function find(s: Sim, p: Spot): boolean {
    if (p.on === 'slot') {
      if (!slot?.isConnected) slot = root.querySelector(SLOTS[p.slot]);
      const r = slot?.getBoundingClientRect();
      if (!r?.width) return false;
      at.x = r.left + r.width / 2; at.y = Math.min(r.top, over(p.slot)) - 0.6 * rem; at.seen = true;
      return true;
    }
    const o = p.on === 'hero' ? s.hero.actor() : p.on === 'actor' ? s.actor(p.id) : p.on === 'prop' ? s.prop(p.id) : p;
    if (!o) return false;
    const low = p.on === 'hero' || (p.on === 'prop' && p.under);
    host.project(o.x, low ? 0 : p.on === 'prop' ? THING : HEAD, o.z, at);
    if (low) at.y += 3.8 * rem;
    return true;
  }

  return {
    root: layer,
    /** Куда поставить подсказку. Зовётся до hint и каждый кадр. */
    aim(p: Spot): void { if (p.on !== spot?.on || (p.on === 'slot' && spot.on === 'slot' && p.slot !== spot.slot)) slot = null; spot = p; },
    hint(h: HintCard | null): void {
      hint.hidden = !h;
      if (!h) return;
      hint.dataset.hint = h.id;
      hint.classList.toggle('done', h.done);
      keys.replaceChildren(...h.parts.flatMap((p) => (typeof p === 'string' ? [] : [keycap(p.key).root])));
      words.textContent = h.parts.filter((p) => typeof p === 'string').join(' ');
      if (!h.done) for (const a of plate.getAnimations()) { a.cancel(); a.play(); }
      measure();
    },
    line(l: Line | null): void {
      speech?.remove();
      speech = null;
      if (!l) return;
      const face = el('span', l.note ? 'face' : 'nest face', l.note ? svg(icons.note, 'picture') : picture(l.who in FACE ? FACE[l.who] : 'person', l.who, 96));
      speech = el('div', `speech${l.note ? ' sheet' : ''}`, face, el('div', 'words', el('b', 'name', l.name), el('p', '', l.note ? l.text.replace(/^«|»$/g, '') : l.text)), el('span', 'next', keycap(l.skip).root));
      speech.setAttribute('role', 'status');
      layer.append(speech);
      host.sound?.('ui.focus');
    },
    /** Каждый кадр после камеры. closed: идут итоги. */
    frame(s: Sim, closed: boolean): void {
      away(closed);
      if (hint.hidden || !spot || !find(s, spot)) return;
      const low = spot.on === 'hero' || (spot.on === 'prop' && !!spot.under), side = 1.6 * rem;
      const free = spot.on === 'slot' ? tall : tall - 13 * rem, x = Math.min(wide - side, Math.max(side, at.x));
      let y = low ? Math.min(free - high, at.y) : Math.min(free, Math.max(high + 7 * rem, at.y));
      // Карта и угольки справа сверху.
      if (x + half > wide - 21 * rem && (low ? y : y - high) < 26 * rem && y > 0) y = Math.max(y, 26 * rem + (low ? 0 : high));
      under(low);
      // Хвостик врёт, если место за краем.
      point(at.seen && Math.abs(x - at.x) < 1 && Math.abs(y - at.y) < 1);
      shift(Math.round(Math.max(side + half - x, Math.min(wide - side - half - x, 0))));
      move(`translate(${Math.round(x)}px,${Math.round(y)}px)`);
    },
    talk(c: Chat): void {
      if (screens.open) return;
      let i = 0;
      const text = el('p'), said = el('div', 'said paper', text), beads = el('div', 'beads', ...c.lines.map(() => el('i')));
      const show = (): void => { text.textContent = c.lines[i] ?? '…'; [...beads.children].forEach((b, n) => b.classList.toggle('on', n === i)); more.hidden = i >= c.lines.length - 1; };
      said.setAttribute('aria-live', 'polite');
      beads.hidden = c.lines.length < 2;
      const close = (): void => { screens.close('talk'); };
      const more = button({ label: 'Дальше', onPress() { i++; const held = document.activeElement === more; host.sound?.('ui.focus'); show(); if (more.hidden && held) (deed ?? bye).focus({ preventScroll: true }); } });
      const deed = c.deed && button({ label: c.deed.label, kind: 'main', onPress() { screens.sound('ui.accept'); close(); c.deed!.run(); } });
      const bye = button({ label: 'Пока', kind: 'quiet', key: host.key('Escape'), onPress() { screens.sound('ui.back'); close(); } });
      show();
      const root = el('section', 'panel chat', el('header', 'head', el('h2', '', c.name), el('p', '', c.trade)), el('div', 'body', el('div', 'who', el('span', 'nest big', picture('person', c.who, 96)), said), beads), el('footer', 'foot', deed, more, bye));
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-modal', 'true');
      root.setAttribute('aria-label', c.name);
      screens.show({ id: 'talk', root, first: () => (more.hidden ? deed ?? bye : deed ?? more) });
    },
    close(): void { screens.close('talk'); },
    dispose(): void { removeEventListener('resize', measure); screens.close('talk'); layer.remove(); },
  };
}
/** У боссов портрет врага. */
const FACE: Record<string, 'foe'> = { stump: 'foe', toad: 'foe', drill: 'foe', owl: 'foe', snuffer: 'foe' };
export type TalkView = Omit<ReturnType<typeof makeTalk>, 'root'>;
