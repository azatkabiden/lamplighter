import { el } from './dom.ts';
import { FOCUSABLE, focusables, walk } from './focus.ts';

/** Имена из src/audio/sfx: сборка играет их сама. */
export type UiSound = 'ui.focus' | 'ui.accept' | 'ui.back' | 'ui.error';
export type MenuKey = 'bag' | 'map' | 'pause';
/** Событие корня: экран открылся или закрылся. Сообщения ищут себе место заново. */
export const SCREENS = 'ui-screens';

export interface Screen {
  id: string;
  root: HTMLElement;
  /** Клавиша, которая открыла экран и его же закрывает. */
  key?: MenuKey;
  /** false: Esc не закрывает, выйти можно только кнопкой (итоги). */
  closable?: boolean;
  /** Где выбор при открытии, иначе первая доступная кнопка. */
  first?(): HTMLElement | null | undefined;
  /** Экран выскочил сам, посреди боя: столько мс ни клавиши, ни щелчки не считаются. */
  guard?: number;
  /** Своя клавиша экрана, её спрашивают первой. true: обработана. Закрывающая клавиша (Esc или та, что назначена паузе) приходит сюда как Escape. */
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

interface Entry { screen: Screen; back: HTMLElement | null; at: number; box: HTMLElement; /** Где стоял выбор и который он по счёту. */ last: HTMLElement | null; nth: number }

/**
 * Стопка экранов: верхний слышит клавиши, под ним всё неживое, после закрытия выбор возвращается.
 * Наведение только подсвечивает (:hover) и показывает подсказку, выбор ставят щелчок и клавиши.
 * Кнопка под выбором погасла или пропала: выбор сам встаёт на ближайшую. Щелчок мимо кнопок и по погашенной выбор не снимает.
 */
export function makeScreens(host: HTMLElement, o: ScreensOptions = {}) {
  const stack: Entry[] = [];
  const layer = el('div', 'screens');
  host.append(layer);
  const sound = (name: UiSound): void => o.sound?.(name);
  const top = (): Screen | null => stack.at(-1)?.screen ?? null;
  const live = (): void => { stack.forEach((s, i) => { s.box.inert = i < stack.length - 1; }); };
  /** Выбор только что поставил сам экран: без щелчка. */
  let quiet = false;
  const aim = (node: HTMLElement | null | undefined): void => { quiet = true; node?.focus({ preventScroll: true }); quiet = false; };
  /** Выбор ушёл в никуда: прежняя кнопка, если жива, иначе та, что теперь на её месте. */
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
    /** Без id закрывает верхний. */
    close(id?: string): void {
      const i = id === undefined ? stack.length - 1 : stack.findIndex((s) => s.screen.id === id);
      if (i < 0) return;
      const [gone] = stack.splice(i, 1);
      // Экран выше открыли с кнопки, которой не стало: он вернёт выбор туда же, куда вернул бы этот.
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
     * Для onMenu ввода. true: клавиша потрачена здесь. false при пустой стопке: сборка открывает нужный экран сама,
     * false на чужом экране: Tab пойдёт по кнопкам.
     */
    menu(key: MenuKey): boolean {
      const s = top();
      if (!s) return false;
      if (s.key !== key && key !== 'pause') return false;
      if (fresh()) return true;
      // Ввод забирает Escape себе раньше страницы, поэтому экран спрашиваем и здесь.
      if (key === 'pause' && s.onKey?.(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }))) return true;
      return leave(key);
    },
    dispose(): void { off.abort(); watch.disconnect(); layer.remove(); },
  };

  const off = new AbortController(), fresh = (): boolean => { const s = stack.at(-1); return !!s && performance.now() - s.at < (s.screen.guard ?? 0); };
  document.addEventListener('keydown', (e) => {
    const s = stack.at(-1);
    if (!s || e.defaultPrevented) return;
    // Выбор только что сняли, а таймер ещё не вернул его: ход от прежнего места, не с первой кнопки.
    mend();
    const press = e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter';
    // Держали клавишу в бою, и она же нажала бы кнопку на выскочившем экране.
    if (fresh() || (press && e.repeat)) { e.preventDefault(); return; }
    if (s.screen.onKey?.(e)) { e.preventDefault(); return; }
    if (e.code === 'Escape' && !e.repeat) { leave('pause'); e.preventDefault(); return; }
    if (walk(s.box, e)) e.preventDefault();
  }, { signal: off.signal });
  let clicked = 0;
  layer.addEventListener('click', (e) => {
    // Второй щелчок двойного: первый открыл этот экран, под курсором уже чужая кнопка.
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
  // Щелчок по погашенной кнопке события не даёт, а выбор снимает: возвращаем его, чем бы он ни был снят.
  layer.addEventListener('focusout', (e) => { if (!e.relatedTarget) setTimeout(mend); }, { signal: off.signal });
  // WebKit кнопку щелчком не выбирает. Щелчок мимо кнопок не должен оставить экран без выбора.
  layer.addEventListener('mousedown', (e) => {
    const node = (e.target as Element).closest<HTMLElement>(FOCUSABLE);
    if (node) node.focus({ preventScroll: true }); else e.preventDefault();
  }, { signal: off.signal });
  return screens;
}
export type Screens = ReturnType<typeof makeScreens>;
