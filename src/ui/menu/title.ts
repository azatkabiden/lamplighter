import { t } from '../../core/text.ts';
import { button, el, icons, keycap, svg } from '../kit/index.ts';
import { lantern } from './art.ts';
import type { MenuKit, SlotInfo } from './host.ts';
import { enter, openSaves, places } from './saves.ts';
import { openSettings } from './settings.ts';
import { cardPlace, spent } from './words.ts';

type Good = Extract<SlotInfo, { state: 'ok' }>;
/** Last game: "Continue" offers it. */
export const latest = (list: readonly SlotInfo[]): Good | null => list.filter((it): it is Good => it.state === 'ok').sort((a, b) => b.savedAt - a.savedAt)[0] ?? null;

/** What's wrong with slots, one line. '': all fine. */
export function trouble(list: readonly SlotInfo[]): string {
  const bad = list.filter((it) => it.state === 'broken' || it.state === 'error' || it.state === 'future');
  if (bad.length > 1) return t`Slots ${bad.slice(0, -1).map((it) => it.slot).join(', ')} and ${bad.at(-1)!.slot} won't open. Details in\u00a0“Saves”.`;
  const it = bad[0];
  if (!it) return '';
  if (it.state === 'broken') return t`Slot ${it.slot} is damaged. Details in\u00a0“Saves”.`;
  if (it.state === 'future') return t`Slot ${it.slot} was saved by a newer game. Update the game to open it.`;
  return t`Slot ${it.slot} can't be read${it.state === 'error' && it.copy ? t(", but there's a good copy") : ''}. Details in\u00a0“Saves”.`;
}

/** Main menu. The promise resolves when it's on screen. */
export async function openTitle(kit: MenuKit): Promise<void> {
  const { host, screens, notices } = kit, stack = el('nav', 'stack'), lamp = el('span', 'lantern'), warn = el('p', 'trouble');
  let list = await places(host), unhang: (() => void) | undefined, hung: number | null | undefined, busy = false;
  warn.setAttribute('role', 'status');

  lamp.setAttribute('aria-hidden', 'true');
  const root = el('main', 'menu-title', el('header', '', lamp, el('h2', '', t('Lamplighter')), el('p', '', t('The world went dark. Light it again.'))), stack, warn,
    el('p', 'hints', el('span', '', keycap('↑').root, keycap('↓').root, t(' select')), el('span', '', keycap(t('Enter')).root, t(' open'))));
  /** Live view: camp of the last game. If any beacon burns, the sign lantern burns too. */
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
    try { await kit.options.flush(); await host.quit(); } catch { screens.sound('ui.error'); notices.show({ id: 'quit', kind: 'error', title: t("Couldn't quit"), text: t("The last save failed or the game didn't close. Wait a moment and try again: your previous save is safe."), time: 10 }); return; }
    // The shell itself closes the window. In the browser the page stays: say goodbye.
    root.replaceChildren(el('div', 'farewell', svg(icons['lamp-off']), el('h2', '', t('See you soon')), el('p', '', t('Progress saved. You can close the window.'))));
    root.classList.add('gone');
  }
  function paint(): void {
    const last = latest(list), held = (document.activeElement as HTMLElement | null)?.dataset.go, bad = trouble(list);
    const item = (go: string, node: HTMLButtonElement): HTMLButtonElement => { node.dataset.go = go; return node; };
    stack.replaceChildren(...[
      last && item('continue', button({ label: t('Continue'), note: `${cardPlace(last.card)} · ${spent(last.card.seconds)}`, kind: 'main', icon: 'lamp', onPress: once(async () => { if (!(await enter(kit, last.slot, 'continue', last.card))) update(await places(host)); }) })),
      item('new', button({ label: t('New game'), kind: last ? 'plain' : 'main', icon: last ? undefined : 'lamp', onPress: once(fresh) })),
      list.some((it) => it.state !== 'empty') && item('saves', button({ label: t('Saves'), onPress: once(() => openSaves(kit, { onChange: update })) })),
      item('settings', button({ label: t('Settings'), onPress: once(async () => openSettings(kit)) })),
      item('quit', button({ label: t('Quit'), onPress: once(quit) })),
    ].filter((n) => !!n));
    warn.replaceChildren(...(bad ? [svg(icons.warn, 'glyph'), el('span', '', bad)] : []));
    warn.hidden = !bad;
    if (held && screens.top?.id === 'title') (stack.querySelector<HTMLElement>(`[data-go="${held}"]`) ?? stack.querySelector<HTMLElement>('button'))?.focus();
  }
  paint();
  hang();
  screens.show({ id: 'title', root, closable: false, first: () => stack.querySelector('button'), onClose: () => unhang?.() });
}
