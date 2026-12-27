import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import type { Button } from '../../core/types.ts';
import { button, cell, classCell, el, icons, keycap, LOOK, picture, svg } from '../kit/index.ts';
import type { KeyLabel, Screens, UiSound } from '../kit/index.ts';
import { choose, spots } from './place.ts';
import type { Box } from './place.ts';

export { talkCss } from './style.ts';

export type Key = Button | 'bag' | 'map' | 'pause' | 'up' | 'left' | 'down' | 'right';
/** Player's word or key. The label is live: hud.relabel() rereads it with the others. */
export type Part = string | { key: KeyLabel };
/** Where the hint is: under the hero, above a foe, above an object (under: below it), at a ground point, above a bottom shelf slot. */
export type Spot =
  | { on: 'hero' } | { on: 'actor'; id: number } | { on: 'prop'; id: number; under?: boolean } | { on: 'point'; x: number; z: number }
  | { on: 'slot'; slot: 'potion' | 'flash' | 'art1' | 'art2' | 'art3' };
export interface HintCard { id: string; parts: Part[]; done: boolean }
export interface Line { who: string; name: string; note: boolean; text: string; skip: KeyLabel }
export interface Chat {
  who: string; name: string; trade: string; lines: string[];
  /** Resident's business, null: not there yet. */
  deed: { label: string; run(): void } | null;
  /** Line was seen. Not reached: the resident says it another time. */
  seen(line: number): void;
}

/** Screen point, as on the combat screen. */
interface Point { x: number; y: number; seen: boolean }
export interface TalkHost {
  /** Same project as the combat screen. */
  project(x: number, y: number, z: number, out: Point): void;
  /** Key label by its position: input.label. */
  key(code: string): string;
  /** Label and position of the player action's key. */
  label(key: 'use'): string;
  code(key: 'use'): string;
  sound?(name: UiSound): void;
}
export interface TalkKit { host: TalkHost; screens: Screens }

/** The combat screen draws slots itself, the hint goes above them. */
const SLOTS = { potion: '.life .slot', flash: '.dock .flash', art1: '.arts .slot:nth-child(1)', art2: '.arts .slot:nth-child(2)', art3: '.arts .slot:nth-child(3)' };
/** What on the combat screen the hint doesn't cover. */
const HUD = '.compass,.purse,.boss,.order,.herald,.find,.notice,.status,.edge>span,.prompt,.dodges';
/** Height above ground and half width, m. A foe farther than NEAR yields to the hint. */
const HERO_TALL = 1.9, HERO_WIDE = 0.55, THING = 1.7, NEAR = 7;
/** Reread where combat screen parts are once every this many frames. */
const LOOK_EVERY = 6;

/**
 * Hint at a spot, line bottom right, conversation. app/story decides what and when.
 * Measures sizes itself: window, scale and new layout don't concern it.
 */
export function makeTalk(root: HTMLElement, { host, screens }: TalkKit) {
  const layer = el('div', 'talk'), at: Point = { x: 0, y: 0, seen: true };
  const keys = el('span', 'talk-keys'), words = el('span'), tail = el('i', 'talk-tail'), way = el('i', 'talk-way'), hint = el('div', 'talk-hint', tail, keys, words, svg(icons.check, 'talk-tick'), way);
  // A screen reader hears text change, not a new node: both spots are empty and always there, the picture beside is hidden from it.
  const tell = (): HTMLElement => { const n = el('p', 'talk-live'); n.setAttribute('role', 'status'); return n; }, tip = tell(), voice = tell();
  hint.setAttribute('aria-hidden', 'true');
  hint.hidden = true;
  layer.append(tip, voice, hint);
  // Under screens, over the combat screen.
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

  /** Actor or object spot on screen: from ground to tall. */
  function body(x: number, z: number, tall: number, wide: number): Box {
    host.project(x - wide, 0, z, at);
    const left = at.x, bottom = at.y;
    host.project(x + wide, tall, z, at);
    return { left, right: at.x, top: at.y, bottom };
  }
  /** Hero, nearby foes and combat screen parts. */
  function busy(s: Sim): Box[] {
    if (count-- <= 0) {
      count = LOOK_EVERY;
      still = [...root.querySelectorAll(HUD)].filter((n) => !n.closest('.camp .dodges')).map((n) => n.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
    }
    const me = s.hero.actor(), out = [body(me.x, me.z, HERO_TALL, HERO_WIDE), ...still];
    for (const a of s.w.actors) if (a.team === 'foe' && !a.dead && !a.hidden && Math.hypot(a.x - me.x, a.z - me.z) < NEAR) out.push(body(a.x, a.z, HERO_TALL, Math.max(HERO_WIDE, a.r)));
    return out;
  }
  /** What the hint shows. null: it's gone, the hint fades where it was. */
  function target(s: Sim, p: Spot): Box | null {
    if (p.on === 'slot') { const r = root.querySelector(SLOTS[p.slot])?.getBoundingClientRect(); return r?.width ? { left: r.left, right: r.right, top: floor, bottom: r.bottom } : null; }
    const o = p.on === 'hero' ? s.hero.actor() : p.on === 'actor' ? s.actor(p.id) : p.on === 'prop' ? s.prop(p.id) : p;
    if (!o) return null;
    const box = body(o.x, o.z, p.on === 'prop' ? THING : HERO_TALL, HERO_WIDE);
    // Roll dots under the hero.
    if (p.on === 'hero') box.bottom += 2.4 * rem;
    return box;
  }

  return {
    root: layer,
    /** Where to put the hint. Called before hint and every frame. */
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
      const [, text, sign] = l.note ? SIGNED.exec(l.text.replace(/^[«“]|[»”]$/g, ''))! : ['', l.text, ''];
      next = el('span', 'talk-next', keycap(l.skip).root, t('next'));
      speech = el('div', `talk-line${l.note ? ' note' : ''}`, l.note ? svg(icons.note, 'picture') : picture(FACE[l.who] ?? 'person', l.who, 48), el('p', '', !l.note && el('b', '', l.name), text, sign ? el('span', 'talk-foot', next, el('span', 'talk-sign', sign)) : next));
      speech.setAttribute('aria-hidden', 'true');
      layer.append(speech);
      host.sound?.('ui.focus');
    },
    /** Every frame after the camera. Under an open screen the layer isn't visible, results are a screen too. */
    frame(s: Sim): void {
      // E now opens the chest rather than advancing the line.
      next?.classList.toggle('off', !!s.w.hero.useProp);
      const aim = !hint.hidden && spot && target(s, spot);
      if (!aim) return;
      const low = spot!.on === 'hero' || (spot!.on === 'prop' && !!(spot as { under?: boolean }).under), list = spots(aim, width, height, 0.8 * rem, low), edge = 1.2 * rem;
      // A status icon may be above a slot: then above it or beside. Margin for all: corners above the shelf.
      if (spot!.on === 'slot') { const [b] = list, by = (x: number, y: number): Box => ({ left: b.left + x, right: b.right + x, top: b.top + y, bottom: b.bottom + y }); list.splice(1, 9, by(0, -4.2 * rem), by(width / 2, 0), by(-width / 2, 0)); }
      list.push({ left: edge, right: edge + width, top: floor, bottom: floor + height }, { left: innerWidth, right: innerWidth + width, top: floor, bottom: floor + height });
      const got = choose(list, busy(s), { left: edge, top: edge, right: innerWidth - edge, bottom: floor - edge / 2 }, 0.6 * rem, was), b = got.box;
      was = got.at;
      // The tail lies if the plate was moved.
      const middle = (aim.left + aim.right) / 2, above = b.bottom <= aim.top + 1;
      point(Math.abs((b.left + b.right) / 2 - middle) < 2 && (above ? aim.top - b.bottom : b.top - aim.bottom) < 1.2 * rem && (above || b.top >= aim.bottom - 1));
      up(!above);
      // Target off edge: a plate at the edge shows where to go.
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
      const mouse = host.code('use').startsWith('Mouse'), more = button({ label: t('Next'), key: mouse ? undefined : () => host.label('use'), onPress() { i++; const held = document.activeElement === more; host.sound?.('ui.focus'); show(); if (more.hidden && held) (deed ?? bye).focus({ preventScroll: true }); } });
      const deed = c.deed && button({ label: c.deed.label, kind: 'main', onPress() { screens.sound('ui.accept'); close(); c.deed!.run(); } });
      const bye = button({ label: t('Bye'), kind: 'quiet', key: () => host.key('Escape'), onPress() { screens.sound('ui.back'); close(); } });
      const panel = el('section', 'panel talk-chat', el('header', 'head', el('h2', '', c.name), el('p', '', c.trade)), el('div', 'body', el('div', 'talk-who', el('span', 'nest big', picture('person', c.who, 96)), said), beads), el('footer', 'foot', deed, more, bye));
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-label', c.name);
      show();
      screens.show({ id: 'talk', root: panel, first: () => (more.hidden ? deed ?? bye : deed ?? more),
        // E pages here too. Read out: exits, rather than pressing the selected action.
        onKey(e) { if (e.code !== host.code('use')) return false; if (!e.repeat) (more.hidden ? bye : more).click(); return true; },
      });
    },
    /** Big combat message on top: "unlocked", new level. */
    big(): boolean { const n = root.querySelector<HTMLElement>('.herald'); return !!n && !n.hidden; },
    close(): void { screens.close('talk'); },
    dispose(): void { root.removeEventListener(LOOK, measure); watch.disconnect(); screens.close('talk'); layer.remove(); },
  };
}
/** Note: words and signature, if it was left. */
const SIGNED = new RegExp(`^(.*?)(?:(?: —)? (${[t('I.'), t('Zahar'), t('Mint'), t('Spark'), t('Tikhon')].join('|').replace('.', '\\.')}))?$`);
/** Bosses have a foe portrait. */
const FACE: Record<string, 'foe'> = { stump: 'foe', toad: 'foe', drill: 'foe', owl: 'foe', snuffer: 'foe' };
export type TalkView = Omit<ReturnType<typeof makeTalk>, 'root'>;
