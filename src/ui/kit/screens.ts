import { el } from './dom.ts';
import { focusables, walk } from './focus.ts';

/** Имена из src/audio/sfx: сборка играет их сама. */
export type UiSound = 'ui.focus' | 'ui.accept' | 'ui.back' | 'ui.error';
export type MenuKey = 'bag' | 'map' | 'pause';

export interface Screen {
  id: string;
  root: HTMLElement;
  /** Клавиша, которая открыла экран и его же закрывает. */
  key?: MenuKey;
  /** false: Esc не закрывает, выйти можно только кнопкой (итоги). */
  closable?: boolean;
  /** Где выбор при открытии, иначе первая доступная кнопка. */
  first?(): HTMLElement | null | undefined;
  /** Экран выскочил сам, посреди боя: столько мс нажатия не считаются. */
  guard?: number;
  /** Своя клавиша экрана. true: обработана. */
  onKey?(e: KeyboardEvent): boolean;
  /** Экран закрыт любым путём. */
  onClose?(): void;
}
export interface ScreensOptions {
  sound?(name: UiSound): void;
  /** Открыт ли хоть один экран: сборка ставит input.enabled = !open и паузу. */
  onChange?(open: boolean): void;
}
/** Дольше экран не открывается: правило 100 мс. */
const LEAVE = 90;

/** Стопка экранов: верхний слышит клавиши, под ним всё неживое, после закрытия выбор возвращается. */
export function makeScreens(host: HTMLElement, o: ScreensOptions = {}) {
  const stack: { screen: Screen; back: HTMLElement | null; at: number; box: HTMLElement }[] = [];
  const layer = el('div', 'screens');
  host.append(layer);
  const sound = (name: UiSound): void => o.sound?.(name);
  const top = (): Screen | null => stack.at(-1)?.screen ?? null;
  const live = (): void => { stack.forEach((s, i) => { s.box.inert = i < stack.length - 1; }); };
  /** Выбор только что поставил сам экран: без щелчка. */
  let quiet = false;
  const aim = (node: HTMLElement | null | undefined): void => { quiet = true; node?.focus({ preventScroll: true }); quiet = false; };

  const screens = {
    get top() { return top(); },
    get open() { return stack.length > 0; },
    sound,
    show(screen: Screen): void {
      if (stack.some((s) => s.screen.id === screen.id)) return;
      const box = el('div', 'screen', screen.root);
      box.dataset.screen = screen.id;
      stack.push({ screen, back: document.activeElement as HTMLElement | null, at: performance.now(), box });
      layer.append(box);
      live();
      aim(screen.first?.() ?? focusables(screen.root)[0]);
      if (stack.length === 1) o.onChange?.(true);
    },
    /** Без id закрывает верхний. */
    close(id?: string): void {
      const i = id === undefined ? stack.length - 1 : stack.findIndex((s) => s.screen.id === id);
      if (i < 0) return;
      const [gone] = stack.splice(i, 1);
      gone.box.inert = true;
      gone.box.classList.add('leaving');
      setTimeout(() => gone.box.remove(), LEAVE);
      live();
      gone.screen.onClose?.();
      if (i === stack.length) aim(gone.back?.isConnected ? gone.back : stack.at(-1) && focusables(stack.at(-1)!.box)[0]);
      if (!stack.length) { (document.activeElement as HTMLElement | null)?.blur(); o.onChange?.(false); }
    },
    closeAll(): void { while (stack.length) screens.close(); },
    /**
     * Для onMenu ввода. true: клавиша потрачена здесь. false при пустой стопке: сборка открывает нужный экран сама,
     * false на чужом экране: Tab пойдёт по кнопкам.
     */
    menu(key: MenuKey): boolean {
      const s = top();
      if (!s) return false;
      if (s.key !== key && key !== 'pause') return false;
      if (s.closable === false) return key === 'pause';
      sound('ui.back');
      screens.close();
      return true;
    },
    dispose(): void { off.abort(); layer.remove(); },
  };

  const off = new AbortController(), fresh = (): boolean => { const s = stack.at(-1); return !!s && performance.now() - s.at < (s.screen.guard ?? 0); };
  document.addEventListener('keydown', (e) => {
    const s = stack.at(-1);
    if (!s || e.defaultPrevented) return;
    const press = e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter';
    // Держали пробел в бою, и он же нажал бы кнопку на выскочившем экране.
    if (press && (e.repeat || fresh())) { e.preventDefault(); return; }
    if (s.screen.onKey?.(e)) { e.preventDefault(); return; }
    if (e.code === 'Escape' && !e.repeat) { if (screens.menu('pause')) e.preventDefault(); return; }
    if (walk(s.box, e)) e.preventDefault();
  }, { signal: off.signal });
  layer.addEventListener('click', (e) => { if (fresh()) { e.preventDefault(); e.stopPropagation(); } }, { capture: true, signal: off.signal });
  layer.addEventListener('focusin', () => { if (!quiet) sound('ui.focus'); }, { signal: off.signal });
  // Выбор один на мышь и клавиатуру: наведение его переносит.
  layer.addEventListener('pointermove', (e) => {
    const node = (e.target as Element).closest<HTMLElement>('button,input,[tabindex="0"]');
    if (node && node !== document.activeElement && !node.matches(':disabled') && !(document.activeElement?.matches('input:not([type=range],[type=checkbox])'))) node.focus({ preventScroll: true });
  }, { signal: off.signal });
  // Щелчок мимо кнопок не должен оставить экран без выбора.
  layer.addEventListener('mousedown', (e) => { if (!(e.target as Element).closest('button,input,[tabindex="0"]')) e.preventDefault(); }, { signal: off.signal });
  return screens;
}
export type Screens = ReturnType<typeof makeScreens>;
