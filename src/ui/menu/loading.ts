import { bar, el, svg } from '../kit/index.ts';
import type { Screens } from '../kit/index.ts';
import { data } from '../../data/index.ts';
import { scene } from './art.ts';
import type { MenuHost, Place, Progress } from './host.ts';

/** Быстрее этого загрузку не видно. Показалась: держится столько, чтобы не мигнуть. */
export const LOADING = { after: 500, least: 600 };

/** Рисунок или снимок места в рамке. */
export function view(host: Pick<MenuHost, 'picture'> | null, place: Place, warm: boolean): HTMLElement {
  const url = host?.picture?.(place, warm), drawn = (): HTMLElement => svg(scene(place, warm), 'view');
  if (!url) return drawn();
  const img = new Image(), box = el('span', 'view', img);
  img.alt = '';
  img.onerror = () => box.replaceWith(drawn());
  img.src = url;
  return box;
}

/**
 * Долгое дело под рисунком мира. Нажатия закрыты сразу, рисунок появляется через полсекунды:
 *   await cover(kit, { place: 'forest', title: 'Старая тропа' }, async (progress) => { … });
 * Страница занята одним куском дольше половины секунды: рисунок не успеет появиться. Такое дело уступает кадр между шагами.
 */
export async function cover<T>({ screens, host }: { screens: Screens; host: Pick<MenuHost, 'picture' | 'line'> | null }, o: { place: Place; title: string; warm?: boolean }, job: (progress: Progress) => Promise<T>): Promise<T> {
  const root = el('div', 'menu-load'), pipe = bar('lamp', 'Загрузка');
  let shown = 0, share = 0;
  pipe.set(0);
  const show = (): void => {
    const said = host?.line?.(o.place), tip = data.worlds[o.place as keyof typeof data.worlds]?.about ?? 'Свет держится, когда у огня собираются.';
    shown = performance.now();
    root.classList.add('on');
    root.append(view(host, o.place, !!o.warm), el('div', 'under', el('h2', '', o.title), said ? el('p', 'said', el('b', '', `${said.who}: `), `«${said.text}»`) : el('p', 'said', tip), pipe.root));
    pipe.set(share);
  };
  root.setAttribute('role', 'status');
  root.setAttribute('aria-label', `Загрузка: ${o.title}`);
  screens.show({ id: 'loading', root, closable: false, onKey: () => true });
  const timer = setTimeout(show, LOADING.after);
  try {
    return await job((v) => { share = Math.max(share, Math.min(1, v)); if (shown) pipe.set(share); });
  } finally {
    clearTimeout(timer);
    if (shown) { pipe.set(1); const left = LOADING.least - (performance.now() - shown); if (left > 0) await new Promise((r) => setTimeout(r, left)); }
    screens.close('loading');
  }
}
