import type { Input } from '../../core/commands.ts';
import { makeCursor } from './cursor.ts';
import { ACTIONS, bindable, MENU, mouseCode } from './keys.ts';
import type { Controls, MenuAction } from './keys.ts';
import { makeLabels } from './labels.ts';
import { makeState } from './state.ts';

export type { Action, Bindings, Controls, MenuAction } from './keys.ts';
export { ACTIONS, bindable, controls, DEFAULTS, doubles, readControls } from './keys.ts';
export { makePace, paceSetting } from './pace.ts';

export interface InputOptions {
  /** Инвентарь, карта, пауза. Приходит и при выключенном вводе: той же клавишей экран закрывают. true — клавиша обработана; false на чужом экране: Tab тогда ходит по кнопкам. */
  onMenu?(action: MenuAction): boolean | void;
  /** Раскладка сменилась, подписи пора перерисовать. */
  onLabels?(): void;
}

/** Бит кнопки 0…4 в поле buttons. */
const BIT = [1, 4, 2, 8, 16];
/** Этими клавишами ходят по открытому экрану, его они не закрывают. Tab особый: сначала спрашиваем onMenu, отказался — ходит по кнопкам. */
const WALKS_UI = /^(Enter|NumpadEnter|Space|Arrow\w+)$/;

/**
 * aim переводит точку страницы (точки CSS) в точку на земле.
 *
 * Договор: пауза и любой открытый экран ставят enabled = false, закрытие возвращает true. Одной остановки цикла мало:
 * read() тогда не зовут, нажатия копятся и сработают разом. Каждая смена enabled сбрасывает всё нажатое и удержанное.
 */
export function makeInput(aim: (x: number, y: number) => { x: number; z: number }, o: InputOptions = {}) {
  const state = makeState(), labels = makeLabels(o.onLabels), cursor = makeCursor(), off = new AbortController();
  const mouse = { x: innerWidth / 2, y: innerHeight / 2 };
  /** Физическая кнопка → за что она нажата (Ctrl могут отпустить раньше) и её бит в buttons. У бота в WebKit buttons пустое: бит 0, по нему не судим. */
  const clicks = new Map<number, { code: string; bit: number }>();
  let enabled = true;
  let waiting: ((code: string | null) => void) | null = null;
  /** Клик, которым назначили кнопку мыши, не должен нажать то, что под курсором. */
  let swallow = false;

  const release = (): void => { state.release(); clicks.clear(); };
  const caught = (code: string | null): void => { const done = waiting; waiting = null; done?.(code); };
  const typing = (e: Event): boolean => e.target instanceof Element && !!e.target.closest('input:not([type=checkbox],[type=radio],[type=range],[type=button]), textarea, [contenteditable]');
  const menu = (code: string): boolean => {
    let used = false;
    for (const a of MENU) if (state.controls.keys[a] === code && o.onMenu?.(a)) used = true;
    return used;
  };
  const move = (x: number, y: number): void => { mouse.x = x; mouse.y = y; cursor.move(x, y); };
  const listen = <E extends Event>(target: EventTarget, type: string, f: (e: E) => void): void => target.addEventListener(type, f as (e: Event) => void, { signal: off.signal, passive: false, capture: true });

  listen<KeyboardEvent>(window, 'keydown', (e) => {
    swallow = false;
    if (e.key === 'Meta') state.down(e.code);
    if (!e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) labels.learn(e.code, e.key);
    if (waiting) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat && bindable(e.code)) caught(e.code);
      return;
    }
    if (e.metaKey || typing(e)) return;
    const { keys } = state.controls;
    if (enabled) {
      if (e.code === 'Tab' || ACTIONS.some((a) => keys[a] === e.code)) e.preventDefault();
      state.down(e.code, e.repeat);
    }
    const combo = (e.ctrlKey || e.altKey) && !/^(Control|Alt)/.test(e.code);
    if (!e.repeat && !combo && (enabled || !(WALKS_UI.test(e.code) || (e.code === 'Tab' && e.shiftKey))) && menu(e.code)) e.preventDefault();
  });
  listen<KeyboardEvent>(window, 'keyup', (e) => state.up(e.code));

  listen<PointerEvent>(window, 'pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    move(e.clientX, e.clientY);
    // Отпускание могло случиться за окном или под чужим меню.
    for (const [b, { code, bit }] of clicks) if (bit && !(e.buttons & bit)) { state.up(code); clicks.delete(b); }
  });
  listen<MouseEvent>(window, 'mousedown', (e) => {
    const code = mouseCode(e.button, e.ctrlKey, state.controls.keys);
    swallow = !!waiting;
    if (waiting) { e.preventDefault(); e.stopImmediatePropagation(); if (bindable(code)) caught(code); return; }
    if (e.button > 2) e.preventDefault();
    // Левой кнопкой нажимают на сам экран.
    if (enabled || e.button !== 0) menu(code);
    if (!enabled) return;
    e.preventDefault();
    // Бот нажимает без движения; дробную точку от pointermove целая из mousedown не портит.
    if (Math.abs(e.clientX - mouse.x) > 1 || Math.abs(e.clientY - mouse.y) > 1) move(e.clientX, e.clientY);
    clicks.set(e.button, { code, bit: e.buttons & BIT[e.button] });
    state.down(code);
  });
  listen<MouseEvent>(window, 'mouseup', (e) => {
    const click = clicks.get(e.button);
    clicks.delete(e.button);
    if (click) state.up(click.code);
    if (e.button > 2) e.preventDefault(); // «Назад» и «Вперёд»
  });
  listen<MouseEvent>(window, 'click', (e) => { if (swallow && e.detail > 0) { e.preventDefault(); e.stopImmediatePropagation(); } });
  listen(window, 'contextmenu', (e) => e.preventDefault());
  for (const type of ['dragstart', 'selectstart', 'auxclick']) listen(window, type, (e) => { if (enabled) e.preventDefault(); });
  // Щипок тачпадом приходит как Ctrl+колесо и меняет масштаб страницы.
  listen<WheelEvent>(window, 'wheel', (e) => { if (e.cancelable && (enabled || e.ctrlKey)) e.preventDefault(); });
  // То же в WebKit; последнее — сильное нажатие с поиском слова.
  for (const type of ['gesturestart', 'gesturechange', 'gestureend', 'webkitmouseforcewillbegin']) listen(window, type, (e) => e.preventDefault());
  listen(window, 'blur', release);
  listen(window, 'pagehide', release);
  listen(document, 'visibilitychange', () => { if (document.hidden) release(); });

  const layout = (navigator as { keyboard?: { getLayoutMap?(): Promise<Iterable<[string, string]>> } }).keyboard;
  layout?.getLayoutMap?.().then(labels.adopt).catch(() => {});
  move(mouse.x, mouse.y);
  cursor.show(true);

  return {
    /** Где курсор, точки CSS. */
    mouse: mouse as Readonly<typeof mouse>,
    /** Ввод на один шаг. Точка на земле считается заново каждый шаг: камера едет и под неподвижным курсором. */
    read: (): Input => state.read(aim(mouse.x, mouse.y)),
    release,
    /** false — пауза или открыт экран: герой не слушается, курсор обычный, колесо и клавиши достаются интерфейсу. */
    get enabled(): boolean { return enabled; },
    set enabled(on: boolean) { if (on === enabled) return; enabled = on; release(); cursor.show(on); },
    get controls(): Controls { return state.controls; },
    set controls(c: Controls) { state.controls = c; clicks.clear(); },
    label: labels.label,
    /** Ждёт клавишу для переназначения. Негодные пропускает. null — отменили через cancelCapture. Escape решает экран настроек: он годится паузе. */
    capture(): Promise<string | null> { caught(null); release(); return new Promise((done) => { waiting = done; }); },
    cancelCapture: (): void => caught(null),
    dispose(): void { off.abort(); caught(null); cursor.remove(); },
  };
}
