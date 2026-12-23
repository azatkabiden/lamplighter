import type { Sim } from '../../core/api.ts';
import type { Command } from '../../core/commands.ts';
import { STORAGE } from '../../data/rules.ts';
import { button, confirm, count, el, icons, roll, svg, WORDS } from '../kit/index.ts';
import type { makeNotices, Screens } from '../kit/index.ts';

/** То же, что у экрана боя: сюда можно отдать его kit целиком. */
export interface MetaKit {
  host: { /** Подпись клавиши по её месту: input.label. */ key(code: string): string; send(c: Command): void };
  screens: Screens;
  notices: ReturnType<typeof makeNotices>;
}

/** То же и ответ, тот ли ещё мир: команда из старого экрана в новый не уходит. */
export interface Kit extends MetaKit { here(s: Sim): boolean }

export const closeButton = ({ host, screens }: MetaKit, id: string, label = 'Закрыть'): HTMLButtonElement =>
  button({ label, kind: 'quiet', key: () => host.key('Escape'), onPress: () => { screens.sound('ui.back'); screens.close(id); } });

/** Почему нельзя выйти в вылазку. '' — можно. */
export function blocked(s: Sim): string {
  const p = s.w.profile, scrap = p.parts.loot?.scrap?.uids ?? [], over = p.wagon.filter((it) => !scrap.includes(it.uid)).length - STORAGE.wagon;
  return over > 0 ? `В повозке Галки слишком много вещей. Разбери ещё ${count(over, WORDS.item)}, и дорога откроется.` : '';
}
export const warning = (text: string): HTMLElement => el('p', 'warning', svg(icons.warn, 'glyph'), el('span', '', text));

/** Прокручивается всё тело щита: сверху и снизу видно, что есть ещё. */
export function rolling(root: HTMLElement): HTMLElement { roll(root.querySelector<HTMLElement>('.body')!); return root; }

const waiting = new WeakSet<Screens>();
/**
 * Уехать. Новое место закроет экран само; остались на месте, значит, отказ.
 * Пока ждём, кнопка не гаснет, а только молчит: с погасшей выбор ушёл бы на соседнюю, и второй Enter отправил бы не туда.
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
    notices.show({ id: 'launch', kind: 'error', title: 'Дорога не открылась', text: 'Ничего не потеряно. Попробуй ещё раз.' });
  }, 400);
}

const ASK = 'meta-ask';
/** Вопрос экранов «надолго». Смена места закрывает его первым, и это отказ. */
export const ask = ({ screens }: Kit, o: Omit<Parameters<typeof confirm>[1], 'id'>): Promise<boolean> => confirm(screens, { ...o, id: ASK });
/** Все экраны папки, верхние первыми. */
export const IDS = [ASK, 'trials-chest', 'trials', 'abyss', 'abyss-rest', 'decor', 'book'];

const TURN: Record<string, number> = { ArrowUp: -0.6, KeyW: -0.6, PageUp: -0.8, ArrowDown: 0.6, KeyS: 0.6, PageDown: 0.8 };
/** Карточка длиннее окна: кнопка под ней всегда видна, а стрелки сначала дочитывают карточку и лишь потом уходят. */
export function readCard(e: KeyboardEvent): boolean {
  const by = TURN[e.code], text = document.activeElement?.closest('.trial,.offer')?.querySelector('[data-roll]');
  if (!by || !text || e.metaKey || e.ctrlKey || e.altKey) return false;
  if (by < 0 ? text.scrollTop < 1 : text.scrollTop + text.clientHeight > text.scrollHeight - 1) return false;
  text.scrollBy({ top: text.clientHeight * by });
  return true;
}
