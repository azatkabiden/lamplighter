import { el } from './dom.ts';
import { FOCUSABLE, focusables, walk } from './focus.ts';

/** Names from src/audio/sfx: assembly plays them itself. */
export type UiSound = 'ui.focus' | 'ui.accept' | 'ui.back' | 'ui.error';
export type MenuKey = 'bag' | 'map' | 'pause';
/** Root event: screen opened or closed. Messages seek a place anew. */
export const SCREENS = 'ui-screens';

export interface Screen {
  id: string;
  root: HTMLElement;
  /** Key that opened the screen and also closes it. */
  key?: MenuKey;
  /** false: Esc doesn't close, only a button exits (results). */
  closable?: boolean;
  /** Where selection is on open, else the first available button. */
  first?(): HTMLElement | null | undefined;
  /** Screen popped up mid-fight by itself: this many ms neither keys nor clicks count. */
  guard?: number;
  /** Screen's own key, asked first. true: handled. The closing key (Esc or the one bound to pause) arrives here as Escape. */
  onKey?(e: KeyboardEvent): boolean;
  /** Screen closed by any means. */
  onClose?(): void;
}
export interface ScreensOptions {
  sound?(name: UiSound): void;
  /** Whether any screen is open: assembly sets input.enabled = !open and pauses. */
  onChange?(open: boolean): void;
}
/** A screen opens no slower: the 100 ms rule. */
const LEAVE = 90;

interface Entry { screen: Screen; back: HTMLElement | null; at: number; box: HTMLElement; /** Where selection was and its index. */ last: HTMLElement | null; nth: number }

/**
 * Screen stack: the top one hears keys, all below is inactive, selection returns after close.
 * Hover only highlights (:hover) and shows the tooltip; click and keys set selection.
 * Selected button disabled or gone: selection moves to the nearest itself. A click past buttons or on a disabled one doesn't clear selection.
 */
export function makeScreens(host: HTMLElement, o: ScreensOptions = {}) {
  const stack: Entry[] = [];
  const layer = el('div', 'screens');
  host.append(layer);
  const sound = (name: UiSound): void => o.sound?.(name);
  const top = (): Screen | null => stack.at(-1)?.screen ?? null;
  const live = (): void => { stack.forEach((s, i) => { s.box.inert = i < stack.length - 1; }); };
  /** Selection just set by the screen itself: without a click. */
  let quiet = false;
  const aim = (node: HTMLElement | null | undefined): void => { quiet = true; node?.focus({ preventScroll: true }); quiet = false; };
  /** Selection went nowhere: the previous button if alive, else the one now in its place. */
  const mend = (): void => {
    const s = stack.at(-1), now = document.activeElement as HTMLButtonElement | null;
    if (!s || (now && s.box.contains(now) && !now.disabled && !now.closest('[hidden]'))) return;
    const all = focusables(s.box);
    aim(all.includes(s.last!) ? s.last : all[Math.min(s.nth, all.length - 1)]);
  };
  const watch = new MutationObserver(mend);
  watch.observe(layer, { subtree: true, childList: true, attributes: true, attributeFilter: ['disabled', 'hidden'] });

  const leave = (key: MenuKey): boolean => {
    if (top()!.closable === false) return key === 'pause';
    sound('ui.back');
    screens.close();
    return true;
  };

  const screens = {
    get top() { return top(); },
    get open() { return stack.length > 0; },
    sound,
    show(screen: Screen): void {
      if (stack.some((s) => s.screen.id === screen.id)) return;
      const box = el('div', 'screen', screen.root);
      box.dataset.screen = screen.id;
      stack.push({ screen, back: document.activeElement as HTMLElement | null, at: performance.now(), box, last: null, nth: 0 });
      layer.append(box);
      live();
      aim(screen.first?.() ?? focusables(screen.root)[0]);
      if (stack.length === 1) o.onChange?.(true);
      host.dispatchEvent(new Event(SCREENS));
    },
    /** Without id closes the top one. */
    close(id?: string): void {
      const i = id === undefined ? stack.length - 1 : stack.findIndex((s) => s.screen.id === id);
      if (i < 0) return;
      const [gone] = stack.splice(i, 1);
      // The screen above was opened from a button that's gone: it returns selection where this one would.
      if (stack[i]?.back && gone.box.contains(stack[i].back)) stack[i].back = gone.back;
      gone.box.inert = true;
      gone.box.classList.add('leaving');
      setTimeout(() => gone.box.remove(), LEAVE);
      live();
      gone.screen.onClose?.();
      if (i === stack.length) { if (gone.back?.isConnected) aim(gone.back); mend(); }
      if (!stack.length) { (document.activeElement as HTMLElement | null)?.blur(); o.onChange?.(false); }
      host.dispatchEvent(new Event(SCREENS));
    },
    closeAll(): void { while (stack.length) screens.close(); },
    /**
     * For input onMenu. true: key spent here. false with an empty stack: assembly opens the screen itself,
     * false on a foreign screen: Tab walks buttons.
     */
    menu(key: MenuKey): boolean {
      const s = top();
      if (!s) return false;
      if (s.key !== key && key !== 'pause') return false;
      if (fresh()) return true;
      // Input takes Escape before the page, so ask the screen here too.
      if (key === 'pause' && s.onKey?.(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }))) return true;
      return leave(key);
    },
    dispose(): void { off.abort(); watch.disconnect(); layer.remove(); },
  };

  const off = new AbortController(), fresh = (): boolean => { const s = stack.at(-1); return !!s && performance.now() - s.at < (s.screen.guard ?? 0); };
  document.addEventListener('keydown', (e) => {
    const s = stack.at(-1);
    if (!s || e.defaultPrevented) return;
    // Selection just cleared and the timer hasn't returned it: move from the old place, not the first button.
    mend();
    const press = e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter';
    // Held a key in the fight, and it would press a button on a popped-up screen.
    if (fresh() || (press && e.repeat)) { e.preventDefault(); return; }
    if (s.screen.onKey?.(e)) { e.preventDefault(); return; }
    if (e.code === 'Escape' && !e.repeat) { leave('pause'); e.preventDefault(); return; }
    if (walk(s.box, e)) e.preventDefault();
  }, { signal: off.signal });
  let clicked = 0;
  layer.addEventListener('click', (e) => {
    // Second click of a double: the first opened this screen, another button is under the cursor already.
    const stray = e.detail > 1 && clicked <= (stack.at(-1)?.at ?? 0);
    clicked = performance.now();
    if (fresh() || stray) { e.preventDefault(); e.stopPropagation(); }
  }, { capture: true, signal: off.signal });
  layer.addEventListener('pointerdown', (e) => { if (fresh()) e.stopPropagation(); }, { capture: true, signal: off.signal });
  layer.addEventListener('focusin', (e) => {
    const s = stack.at(-1), node = e.target as HTMLElement;
    if (s?.box.contains(node)) { s.last = node; s.nth = focusables(s.box).indexOf(node); }
    if (!quiet) sound('ui.focus');
  }, { signal: off.signal });
  // A click on a disabled button gives no event but clears selection: restore it, however it was cleared.
  layer.addEventListener('focusout', (e) => { if (!e.relatedTarget) setTimeout(mend); }, { signal: off.signal });
  // WebKit doesn't select a button on click. A click past buttons mustn't leave the screen without selection.
  layer.addEventListener('mousedown', (e) => {
    const node = (e.target as Element).closest<HTMLElement>(FOCUSABLE);
    if (node) node.focus({ preventScroll: true }); else e.preventDefault();
  }, { signal: off.signal });
  return screens;
}
export type Screens = ReturnType<typeof makeScreens>;
