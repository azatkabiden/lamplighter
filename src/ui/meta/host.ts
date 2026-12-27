import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import type { Command } from '../../core/commands.ts';
import { STORAGE } from '../../data/rules.ts';
import { button, confirm, count, el, icons, roll, svg, WORDS } from '../kit/index.ts';
import type { makeNotices, Screens } from '../kit/index.ts';

/** Same as the combat screen: its kit can be given whole. */
export interface MetaKit {
  host: { /** Key label by its position: input.label. */ key(code: string): string; send(c: Command): void };
  screens: Screens;
  notices: ReturnType<typeof makeNotices>;
}

/** Same, and answers whether the world is still the same: a command from an old screen doesn't go into a new one. */
export interface Kit extends MetaKit { here(s: Sim): boolean }

export const closeButton = ({ host, screens }: MetaKit, id: string, label = t('Close')): HTMLButtonElement =>
  button({ label, kind: 'quiet', key: () => host.key('Escape'), onPress: () => { screens.sound('ui.back'); screens.close(id); } });

/** Why you can't set out on a run. '' means you can. */
export function blocked(s: Sim): string {
  const p = s.w.profile, scrap = p.parts.loot?.scrap?.uids ?? [], over = p.wagon.filter((it) => !scrap.includes(it.uid)).length - STORAGE.wagon;
  return over > 0 ? t`Too many items in Galka's wagon. Salvage ${count(over, WORDS.item)} and the road will open.` : '';
}
export const warning = (text: string): HTMLElement => el('p', 'warning', svg(icons.warn, 'glyph'), el('span', '', text));

/** The whole panel body scrolls: top and bottom show there's more. */
export function rolling(root: HTMLElement): HTMLElement { roll(root.querySelector<HTMLElement>('.body')!); return root; }

const waiting = new WeakSet<Screens>();
/**
 * Leave. The new place closes the screen itself; staying put means refusal.
 * While waiting the button isn't disabled, only silent: with a disabled one selection would go to a neighbor, and a second Enter would send the wrong way.
 */
export function launch(s: Sim, { host, screens, notices, here }: Kit, go: HTMLButtonElement, c: Command): void {
  if (waiting.has(screens)) return;
  waiting.add(screens);
  screens.sound('ui.accept');
  go.setAttribute('aria-busy', 'true');
  host.send(c);
  setTimeout(() => {
    waiting.delete(screens);
    go.removeAttribute('aria-busy');
    if (!here(s) || s.w.mod.campaign?.away) return;
    screens.sound('ui.error');
    notices.show({ id: 'launch', kind: 'error', title: t("The road didn't open"), text: t('Nothing was lost. Try again.') });
  }, 400);
}

const ASK = 'meta-ask';
/** Question of "for long" screens. Changing place closes it first, and that's a refusal. */
export const ask = ({ screens }: Kit, o: Omit<Parameters<typeof confirm>[1], 'id'>): Promise<boolean> => confirm(screens, { ...o, id: ASK });
/** All screens of the folder, top ones first. */
export const IDS = [ASK, 'trials-chest', 'trials', 'abyss', 'abyss-rest', 'decor', 'book'];

const TURN: Record<string, number> = { ArrowUp: -0.6, KeyW: -0.6, PageUp: -0.8, ArrowDown: 0.6, KeyS: 0.6, PageDown: 0.8 };
/** Card longer than window: the button under it is always visible, and arrows first read the card out and only then leave. */
export function readCard(e: KeyboardEvent): boolean {
  const by = TURN[e.code], text = document.activeElement?.closest('.trial,.offer')?.querySelector('[data-roll]');
  if (!by || !text || e.metaKey || e.ctrlKey || e.altKey) return false;
  if (by < 0 ? text.scrollTop < 1 : text.scrollTop + text.clientHeight > text.scrollHeight - 1) return false;
  text.scrollBy({ top: text.clientHeight * by });
  return true;
}
