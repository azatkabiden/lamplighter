import type { Sim } from '../../core/api.ts';
import type { Command } from '../../core/commands.ts';
import { STORAGE } from '../../data/rules.ts';
import { button, count, el, icons, svg, WORDS } from '../kit/index.ts';
import type { makeNotices, Screens } from '../kit/index.ts';

/** То же, что у экрана боя: сюда можно отдать его kit целиком. */
export interface MetaKit {
  host: { /** Подпись клавиши по её месту: input.label. */ key(code: string): string; send(c: Command): void };
  screens: Screens;
  notices: ReturnType<typeof makeNotices>;
}

export const closeButton = ({ host, screens }: MetaKit, id: string, label = 'Закрыть'): HTMLButtonElement =>
  button({ label, kind: 'quiet', key: () => host.key('Escape'), onPress: () => { screens.sound('ui.back'); screens.close(id); } });

/** Почему нельзя выйти в вылазку. '' — можно. */
export function blocked(s: Sim): string {
  const p = s.w.profile, scrap = p.parts.loot?.scrap?.uids ?? [], over = p.wagon.filter((it) => !scrap.includes(it.uid)).length - STORAGE.wagon;
  return over > 0 ? `В повозке Галки слишком много вещей. Разбери ещё ${count(over, WORDS.item)}, и дорога откроется.` : '';
}
export const warning = (text: string): HTMLElement => el('p', 'warning', svg(icons.warn, 'glyph'), el('span', '', text));

/** Уехать. Новое место закроет экран само; остались на месте, значит, отказ. */
export function launch(s: Sim, { host, screens, notices }: MetaKit, go: HTMLButtonElement, c: Command): void {
  screens.sound('ui.accept');
  go.disabled = true;
  host.send(c);
  setTimeout(() => {
    if (!go.isConnected || s.w.mod.campaign?.away) return;
    go.disabled = false;
    if (!document.activeElement || document.activeElement === document.body) go.focus();
    screens.sound('ui.error');
    notices.show({ id: 'launch', kind: 'error', title: 'Дорога не открылась', text: 'Ничего не потеряно. Попробуй ещё раз.' });
  }, 400);
}

/** На крупном масштабе кнопка под выбором бывает ниже края. */
export const reveal = (): void => document.activeElement?.scrollIntoView({ block: 'nearest' });

/** Длинный список: у края видно, что дальше есть ещё. */
export function roll(node: HTMLElement): HTMLElement {
  const look = (): void => { node.classList.toggle('below', node.scrollTop + node.clientHeight < node.scrollHeight - 4); node.classList.toggle('above', node.scrollTop > 4); };
  node.classList.add('roll');
  node.addEventListener('scroll', look, { passive: true });
  const watch = new ResizeObserver(look);
  watch.observe(node);
  new MutationObserver(look).observe(node, { childList: true });
  return node;
}
