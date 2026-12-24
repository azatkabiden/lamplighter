import type { Sim } from '../../core/api.ts';
import type { Button } from '../../core/types.ts';
import { button, cell, classCell, el, icons, keycap, LOOK, picture, svg } from '../kit/index.ts';
import type { KeyLabel, Screens, UiSound } from '../kit/index.ts';
import { choose, spots } from './place.ts';
import type { Box } from './place.ts';

export { talkCss } from './style.ts';

export type Key = Button | 'bag' | 'map' | 'pause' | 'up' | 'left' | 'down' | 'right';
/** Слово или клавиша игрока. Подпись живая: hud.relabel() перечитает её вместе с остальными. */
export type Part = string | { key: KeyLabel };
/** Где подсказка: под героем, над врагом, над предметом (under: под ним), в точке земли, над гнездом нижней полки. */
export type Spot =
  | { on: 'hero' } | { on: 'actor'; id: number } | { on: 'prop'; id: number; under?: boolean } | { on: 'point'; x: number; z: number }
  | { on: 'slot'; slot: 'potion' | 'flash' | 'art1' | 'art2' | 'art3' };
export interface HintCard { id: string; parts: Part[]; done: boolean }
export interface Line { who: string; name: string; note: boolean; text: string; skip: KeyLabel }
export interface Chat {
  who: string; name: string; trade: string; lines: string[];
  /** Дело жителя, null: его ещё нет. */
  deed: { label: string; run(): void } | null;
  /** Строку увидели. До неё не дошли: житель скажет её в другой раз. */
  seen(line: number): void;
}

/** Точка на экране, как у экрана боя. */
interface Point { x: number; y: number; seen: boolean }
export interface TalkHost {
  /** Тот же project, что у экрана боя. */
  project(x: number, y: number, z: number, out: Point): void;
  /** Подпись клавиши по её месту: input.label. */
  key(code: string): string;
  /** Подпись и место клавиши действия игрока. */
  label(key: 'use'): string;
  code(key: 'use'): string;
  sound?(name: UiSound): void;
}
export interface TalkKit { host: TalkHost; screens: Screens }

/** Экран боя рисует гнёзда сам, подсказка встаёт над ними. */
const SLOTS = { potion: '.life .slot', flash: '.dock .flash', art1: '.arts .slot:nth-child(1)', art2: '.arts .slot:nth-child(2)', art3: '.arts .slot:nth-child(3)' };
/** Чего на экране боя подсказка не закрывает. */
const HUD = '.compass,.purse,.boss,.order,.herald,.find,.notice,.status,.edge>span,.prompt,.dodges';
/** Рост над землёй и полширины, м. Враг дальше NEAR подсказке уступает. */
const HERO_TALL = 1.9, HERO_WIDE = 0.55, THING = 1.7, NEAR = 7;
/** Раз в столько кадров перечитываем, где стоят части экрана боя. */
const LOOK_EVERY = 6;

/**
 * Подсказка у места, реплика справа внизу, разговор. Что и когда показать, решает app/story.
 * Размеры меряет сам: окно, масштаб и новая раскладка его не касаются.
 */
export function makeTalk(root: HTMLElement, { host, screens }: TalkKit) {
  const layer = el('div', 'talk'), at: Point = { x: 0, y: 0, seen: true };
  const keys = el('span', 'talk-keys'), words = el('span'), tail = el('i', 'talk-tail'), way = el('i', 'talk-way'), hint = el('div', 'talk-hint', tail, keys, words, svg(icons.check, 'talk-tick'), way);
  // Чтец экрана слышит перемену текста, а не новый узел: оба места пусты и стоят всегда, картинка рядом для него скрыта.
  const tell = (): HTMLElement => { const n = el('p', 'talk-live'); n.setAttribute('role', 'status'); return n; }, tip = tell(), voice = tell();
  hint.setAttribute('aria-hidden', 'true');
  hint.hidden = true;
  layer.append(tip, voice, hint);
  // Под экранами, над экраном боя.
  root.append(layer);
  let spot: Spot | null = null, speech: HTMLElement | null = null, next: HTMLElement | null = null, rem = 10, floor = 0, width = 0, height = 0, was = 0, count = 0, still: Box[] = [];
  const up = classCell(tail, 'up'), move = cell((v: string) => { hint.style.transform = v; }), point = cell((v: boolean) => { tail.hidden = !v; }), turn = cell((v: string) => { way.hidden = !v; way.style.transform = v; });
  const plain = (parts: Part[]): string => parts.map((p) => (typeof p === 'string' ? p : typeof p.key === 'string' ? p.key : p.key())).join(' ');
  function measure(): void {
    rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    floor = innerHeight - (parseFloat(root.style.getPropertyValue('--floor')) || 9 * rem);
    width = hint.offsetWidth; height = hint.offsetHeight;
    count = 0;
  }
  const watch = new ResizeObserver(measure);
  watch.observe(hint);
  root.addEventListener(LOOK, measure);

  /** Место существа или предмета на экране: от земли до tall. */
  function body(x: number, z: number, tall: number, wide: number): Box {
    host.project(x - wide, 0, z, at);
    const left = at.x, bottom = at.y;
    host.project(x + wide, tall, z, at);
    return { left, right: at.x, top: at.y, bottom };
  }
  /** Герой, враги рядом и части экрана боя. */
  function busy(s: Sim): Box[] {
    if (count-- <= 0) {
      count = LOOK_EVERY;
      still = [...root.querySelectorAll(HUD)].filter((n) => !n.closest('.camp .dodges')).map((n) => n.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
    }
    const me = s.hero.actor(), out = [body(me.x, me.z, HERO_TALL, HERO_WIDE), ...still];
    for (const a of s.w.actors) if (a.team === 'foe' && !a.dead && !a.hidden && Math.hypot(a.x - me.x, a.z - me.z) < NEAR) out.push(body(a.x, a.z, HERO_TALL, Math.max(HERO_WIDE, a.r)));
    return out;
  }
  /** Что подсказка показывает. null: этого больше нет, подсказка догорает там, где была. */
  function target(s: Sim, p: Spot): Box | null {
    if (p.on === 'slot') { const r = root.querySelector(SLOTS[p.slot])?.getBoundingClientRect(); return r?.width ? { left: r.left, right: r.right, top: floor, bottom: r.bottom } : null; }
    const o = p.on === 'hero' ? s.hero.actor() : p.on === 'actor' ? s.actor(p.id) : p.on === 'prop' ? s.prop(p.id) : p;
    if (!o) return null;
    const box = body(o.x, o.z, p.on === 'prop' ? THING : HERO_TALL, HERO_WIDE);
    // Под героем точки перекатов.
    if (p.on === 'hero') box.bottom += 2.4 * rem;
    return box;
  }

  return {
    root: layer,
    /** Куда поставить подсказку. Зовётся до hint и каждый кадр. */
    aim(p: Spot): void { spot = p; },
    hint(h: HintCard | null): void {
      hint.hidden = !h;
      if (!h) tip.textContent = ''; else if (hint.dataset.hint !== h.id || !h.done) tip.textContent = plain(h.parts);
      if (!h) return;
      if (hint.dataset.hint !== h.id) was = 0;
      hint.dataset.hint = h.id;
      hint.classList.toggle('done', h.done);
      keys.replaceChildren(...h.parts.flatMap((p) => (typeof p === 'string' ? [] : [keycap(p.key).root])));
      words.textContent = h.parts.filter((p) => typeof p === 'string').join(' ');
      if (!h.done) for (const a of hint.getAnimations()) { a.cancel(); a.play(); }
      measure();
    },
    line(l: Line | null): void {
      speech?.remove();
      speech = next = null;
      voice.textContent = l ? `${l.name}: ${l.text}` : '';
      if (!l) return;
      const [, text, sign] = l.note ? SIGNED.exec(l.text.replace(/^«|»$/g, ''))! : ['', l.text, ''];
      next = el('span', 'talk-next', keycap(l.skip).root, 'дальше');
      speech = el('div', `talk-line${l.note ? ' note' : ''}`, l.note ? svg(icons.note, 'picture') : picture(FACE[l.who] ?? 'person', l.who, 48), el('p', '', !l.note && el('b', '', l.name), text, sign ? el('span', 'talk-foot', next, el('span', 'talk-sign', sign)) : next));
      speech.setAttribute('aria-hidden', 'true');
      layer.append(speech);
      host.sound?.('ui.focus');
    },
    /** Каждый кадр после камеры. Под открытым экраном слоя не видно, итоги тоже экран. */
    frame(s: Sim): void {
      // E сейчас откроет сундук, а не перевернёт реплику.
      next?.classList.toggle('off', !!s.w.hero.useProp);
      const aim = !hint.hidden && spot && target(s, spot);
      if (!aim) return;
      const low = spot!.on === 'hero' || (spot!.on === 'prop' && !!(spot as { under?: boolean }).under), list = spots(aim, width, height, 0.8 * rem, low), edge = 1.2 * rem;
      // Над гнездом бывает значок состояния: тогда выше него или рядом. Запас для всех: углы над полкой.
      if (spot!.on === 'slot') { const [b] = list, by = (x: number, y: number): Box => ({ left: b.left + x, right: b.right + x, top: b.top + y, bottom: b.bottom + y }); list.splice(1, 9, by(0, -4.2 * rem), by(width / 2, 0), by(-width / 2, 0)); }
      list.push({ left: edge, right: edge + width, top: floor, bottom: floor + height }, { left: innerWidth, right: innerWidth + width, top: floor, bottom: floor + height });
      const got = choose(list, busy(s), { left: edge, top: edge, right: innerWidth - edge, bottom: floor - edge / 2 }, 0.6 * rem, was), b = got.box;
      was = got.at;
      // Хвостик врёт, если плашку сдвинули.
      const middle = (aim.left + aim.right) / 2, above = b.bottom <= aim.top + 1;
      point(Math.abs((b.left + b.right) / 2 - middle) < 2 && (above ? aim.top - b.bottom : b.top - aim.bottom) < 1.2 * rem && (above || b.top >= aim.bottom - 1));
      up(!above);
      // Цель за краем: плашка у края показывает, куда идти.
      const x = middle, y = (aim.top + aim.bottom) / 2, away = spot!.on !== 'slot' && (x < edge || x > innerWidth - edge || y < edge || y > floor);
      turn(away ? `rotate(${Math.round((Math.atan2(y - (b.top + b.bottom) / 2, x - (b.left + b.right) / 2) * 180) / Math.PI / 15) * 15}deg)` : '');
      move(`translate(${Math.round(b.left)}px,${Math.round(b.top)}px)`);
    },
    talk(c: Chat): void {
      if (screens.open) return;
      let i = 0;
      const text = el('p'), said = el('div', 'talk-said paper', text), beads = el('div', 'talk-beads', ...c.lines.map(() => el('i')));
      const show = (): void => { text.textContent = c.lines[i] ?? '…'; [...beads.children].forEach((b, n) => b.classList.toggle('on', n === i)); more.hidden = i >= c.lines.length - 1; if (i < c.lines.length) c.seen(i); };
      said.setAttribute('aria-live', 'polite');
      beads.hidden = c.lines.length < 2;
      const close = (): void => { screens.close('talk'); };
      const mouse = host.code('use').startsWith('Mouse'), more = button({ label: 'Дальше', key: mouse ? undefined : () => host.label('use'), onPress() { i++; const held = document.activeElement === more; host.sound?.('ui.focus'); show(); if (more.hidden && held) (deed ?? bye).focus({ preventScroll: true }); } });
      const deed = c.deed && button({ label: c.deed.label, kind: 'main', onPress() { screens.sound('ui.accept'); close(); c.deed!.run(); } });
      const bye = button({ label: 'Пока', kind: 'quiet', key: () => host.key('Escape'), onPress() { screens.sound('ui.back'); close(); } });
      const panel = el('section', 'panel talk-chat', el('header', 'head', el('h2', '', c.name), el('p', '', c.trade)), el('div', 'body', el('div', 'talk-who', el('span', 'nest big', picture('person', c.who, 96)), said), beads), el('footer', 'foot', deed, more, bye));
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-label', c.name);
      show();
      screens.show({ id: 'talk', root: panel, first: () => (more.hidden ? deed ?? bye : deed ?? more),
        // E листает и здесь. Дочитал: выходит, а не жмёт дело, на котором стоит выбор.
        onKey(e) { if (e.code !== host.code('use')) return false; if (!e.repeat) (more.hidden ? bye : more).click(); return true; },
      });
    },
    /** Наверху большое сообщение боя: «открылось», новый уровень. */
    big(): boolean { const n = root.querySelector<HTMLElement>('.herald'); return !!n && !n.hidden; },
    close(): void { screens.close('talk'); },
    dispose(): void { root.removeEventListener(LOOK, measure); watch.disconnect(); screens.close('talk'); layer.remove(); },
  };
}
/** Записка: слова и подпись, если её оставили. */
const SIGNED = /^(.*?)(?: (И\.|Захар|Мята|Искра|Тихон))?$/;
/** У боссов портрет врага. */
const FACE: Record<string, 'foe'> = { stump: 'foe', toad: 'foe', drill: 'foe', owl: 'foe', snuffer: 'foe' };
export type TalkView = Omit<ReturnType<typeof makeTalk>, 'root'>;
