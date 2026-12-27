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
  /** Inventory, map, pause. Arrives with input off too: the same key closes the screen. true — the key is handled; false on a foreign screen: Tab then walks the buttons. */
  onMenu?(action: MenuAction): boolean | void;
  /** Layout changed, time to redraw labels. */
  onLabels?(): void;
}

/** Button bit 0…4 in the buttons field. */
const BIT = [1, 4, 2, 8, 16];
/** These keys navigate an open screen, they do not close it. Tab is special: ask onMenu first, if it declines, it walks the buttons. */
const WALKS_UI = /^(Enter|NumpadEnter|Space|Arrow\w+)$/;

/**
 * aim maps a page point (CSS pixels) to a point on the ground.
 *
 * Contract: pause and any open screen set enabled = false, closing restores true. Stopping the loop alone is not enough:
 * read() is then not called, presses pile up and fire at once. Every change of enabled resets all pressed and held.
 */
export function makeInput(aim: (x: number, y: number) => { x: number; z: number }, o: InputOptions = {}) {
  const state = makeState(), labels = makeLabels(o.onLabels), cursor = makeCursor(), off = new AbortController();
  const mouse = { x: innerWidth / 2, y: innerHeight / 2 };
  /** Physical button → what it was pressed for (Ctrl may be released earlier) and its bit in buttons. The bot in WebKit has empty buttons: bit 0, not judged by it. */
  const clicks = new Map<number, { code: string; bit: number }>();
  let enabled = true;
  let waiting: ((code: string | null) => void) | null = null;
  /** The click that assigned a mouse button must not press what is under the cursor. */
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
    // The release may have happened outside the window or under another menu.
    for (const [b, { code, bit }] of clicks) if (bit && !(e.buttons & bit)) { state.up(code); clicks.delete(b); }
  });
  listen<MouseEvent>(window, 'mousedown', (e) => {
    const code = mouseCode(e.button, e.ctrlKey, state.controls.keys);
    swallow = !!waiting;
    if (waiting) { e.preventDefault(); e.stopImmediatePropagation(); if (bindable(code)) caught(code); return; }
    if (e.button > 2) e.preventDefault();
    // The left button clicks on the screen itself.
    if (enabled || e.button !== 0) menu(code);
    if (!enabled) return;
    e.preventDefault();
    // The bot clicks without moving; the integer point from mousedown does not spoil the fractional one from pointermove.
    if (Math.abs(e.clientX - mouse.x) > 1 || Math.abs(e.clientY - mouse.y) > 1) move(e.clientX, e.clientY);
    clicks.set(e.button, { code, bit: e.buttons & BIT[e.button] });
    state.down(code);
  });
  listen<MouseEvent>(window, 'mouseup', (e) => {
    const click = clicks.get(e.button);
    clicks.delete(e.button);
    if (click) state.up(click.code);
    if (e.button > 2) e.preventDefault(); // "Back" and "Forward"
  });
  listen<MouseEvent>(window, 'click', (e) => { if (swallow && e.detail > 0) { e.preventDefault(); e.stopImmediatePropagation(); } });
  listen(window, 'contextmenu', (e) => e.preventDefault());
  for (const type of ['dragstart', 'selectstart', 'auxclick']) listen(window, type, (e) => { if (enabled) e.preventDefault(); });
  // A trackpad pinch arrives as Ctrl+wheel and zooms the page.
  listen<WheelEvent>(window, 'wheel', (e) => { if (e.cancelable && (enabled || e.ctrlKey)) e.preventDefault(); });
  // Same in WebKit; the last one is a force click with word lookup.
  for (const type of ['gesturestart', 'gesturechange', 'gestureend', 'webkitmouseforcewillbegin']) listen(window, type, (e) => e.preventDefault());
  listen(window, 'blur', release);
  listen(window, 'pagehide', release);
  listen(document, 'visibilitychange', () => { if (document.hidden) release(); });

  const layout = (navigator as { keyboard?: { getLayoutMap?(): Promise<Iterable<[string, string]>> } }).keyboard;
  layout?.getLayoutMap?.().then(labels.adopt).catch(() => {});
  move(mouse.x, mouse.y);
  cursor.show(true);

  return {
    /** Where the cursor is, CSS pixels. */
    mouse: mouse as Readonly<typeof mouse>,
    /** Input for one tick. The ground point is recomputed every tick: the camera moves even under a still cursor. */
    read: (): Input => state.read(aim(mouse.x, mouse.y)),
    release,
    /** false — pause or a screen is open: the hero does not obey, the cursor is normal, wheel and keys go to the UI. */
    get enabled(): boolean { return enabled; },
    set enabled(on: boolean) { if (on === enabled) return; enabled = on; release(); cursor.show(on); },
    get controls(): Controls { return state.controls; },
    set controls(c: Controls) { state.controls = c; clicks.clear(); },
    label: labels.label,
    /** Waits for a key to rebind. Skips unfit ones. null — cancelled via cancelCapture. The settings screen handles Escape: it suits pause. */
    capture(): Promise<string | null> { caught(null); release(); return new Promise((done) => { waiting = done; }); },
    cancelCapture: (): void => caught(null),
    dispose(): void { off.abort(); caught(null); cursor.remove(); },
  };
}
