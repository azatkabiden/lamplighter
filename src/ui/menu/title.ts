import { button, el, icons, keycap, svg } from '../kit/index.ts';
import { lantern } from './art.ts';
import type { MenuKit, SlotInfo } from './host.ts';
import { enter, openSaves, places } from './saves.ts';
import { openSettings } from './settings.ts';
import { cardPlace, spent } from './words.ts';

type Good = Extract<SlotInfo, { state: 'ok' }>;
/** Последняя игра: её предлагает «Продолжить». */
export const latest = (list: readonly SlotInfo[]): Good | null => list.filter((it): it is Good => it.state === 'ok').sort((a, b) => b.savedAt - a.savedAt)[0] ?? null;

/** Что не так с местами, одной строкой. '' : всё в порядке. */
export function trouble(list: readonly SlotInfo[]): string {
  const bad = list.filter((it) => it.state === 'broken' || it.state === 'error' || it.state === 'future');
  if (bad.length > 1) return `Не открываются места ${bad.slice(0, -1).map((it) => it.slot).join(', ')} и ${bad.at(-1)!.slot}. Подробности в\u00a0«Сохранениях».`;
  const it = bad[0];
  if (!it) return '';
  if (it.state === 'broken') return `Место ${it.slot} испорчено. Подробности в\u00a0«Сохранениях».`;
  if (it.state === 'future') return `Место ${it.slot} записано более новой игрой. Обнови игру, чтобы его открыть.`;
  return `Место ${it.slot} не читается${it.state === 'error' && it.copy ? ', но есть целая копия' : ''}. Подробности в\u00a0«Сохранениях».`;
}

/** Главное меню. Обещание исполняется, когда оно на экране. */
export async function openTitle(kit: MenuKit): Promise<void> {
  const { host, screens, notices } = kit, stack = el('nav', 'stack'), lamp = el('span', 'lantern'), warn = el('p', 'trouble');
  let list = await places(host), unhang: (() => void) | undefined, hung: number | null | undefined, busy = false;
  warn.setAttribute('role', 'status');

  lamp.setAttribute('aria-hidden', 'true');
  const root = el('main', 'menu-title', el('header', '', lamp, el('h2', '', 'Фонарщик'), el('p', '', 'Мир погас. Зажги его снова.')), stack, warn,
    el('p', 'hints', el('span', '', keycap('↑').root, keycap('↓').root, ' выбрать'), el('span', '', keycap('Ввод').root, ' открыть')));
  /** Живой вид: лагерь последней игры. Горит хоть один маяк: горит и фонарь вывески. */
  function hang(): void {
    const last = latest(list), light = last?.card.beacons.dusk ?? 0, stage = light ? Math.floor(light / 3) : null;
    if (hung === stage) return;
    hung = stage;
    unhang?.();
    unhang = host.backdrop?.(stage);
    lamp.innerHTML = lantern(stage !== null);
    root.classList.toggle('cold', stage === null);
  }
  const once = (job: () => Promise<unknown>) => (): void => { if (busy) return; busy = true; screens.sound('ui.accept'); void job().finally(() => { busy = false; }); };
  const update = (now: SlotInfo[]): void => { list = now; paint(); hang(); };
  async function fresh(): Promise<void> {
    const free = list.find((it) => it.state === 'empty');
    if (!free) { await openSaves(kit, { full: true, onChange: update }); return; }
    if (!(await enter(kit, free.slot, 'new', null))) update(await places(host));
  }
  async function quit(): Promise<void> {
    try { await kit.options.flush(); await host.quit(); } catch { screens.sound('ui.error'); notices.show({ id: 'quit', kind: 'error', title: 'Выйти не удалось', text: 'Последняя запись не прошла или игра не закрылась. Подожди немного и попробуй ещё раз: прежнее сохранение цело.', time: 10 }); return; }
    // Окно закрывает сама оболочка. В браузере страница остаётся: прощаемся.
    root.replaceChildren(el('div', 'farewell', svg(icons['lamp-off']), el('h2', '', 'До встречи'), el('p', '', 'Прогресс сохранён. Окно можно закрыть.')));
    root.classList.add('gone');
  }
  function paint(): void {
    const last = latest(list), held = (document.activeElement as HTMLElement | null)?.dataset.go, bad = trouble(list);
    const item = (go: string, node: HTMLButtonElement): HTMLButtonElement => { node.dataset.go = go; return node; };
    stack.replaceChildren(...[
      last && item('continue', button({ label: 'Продолжить', note: `${cardPlace(last.card)} · ${spent(last.card.seconds)}`, kind: 'main', icon: 'lamp', onPress: once(async () => { if (!(await enter(kit, last.slot, 'continue', last.card))) update(await places(host)); }) })),
      item('new', button({ label: 'Новая игра', kind: last ? 'plain' : 'main', icon: last ? undefined : 'lamp', onPress: once(fresh) })),
      list.some((it) => it.state !== 'empty') && item('saves', button({ label: 'Сохранения', onPress: once(() => openSaves(kit, { onChange: update })) })),
      item('settings', button({ label: 'Настройки', onPress: once(async () => openSettings(kit)) })),
      item('quit', button({ label: 'Выход', onPress: once(quit) })),
    ].filter((n) => !!n));
    warn.replaceChildren(...(bad ? [svg(icons.warn, 'glyph'), el('span', '', bad)] : []));
    warn.hidden = !bad;
    if (held && screens.top?.id === 'title') (stack.querySelector<HTMLElement>(`[data-go="${held}"]`) ?? stack.querySelector<HTMLElement>('button'))?.focus();
  }
  paint();
  hang();
  screens.show({ id: 'title', root, closable: false, first: () => stack.querySelector('button'), onClose: () => unhang?.() });
}
