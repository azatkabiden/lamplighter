import { t } from '../../core/text.ts';
import { bar, el, svg } from '../kit/index.ts';
import type { Screens } from '../kit/index.ts';
import { data } from '../../data/index.ts';
import { scene } from './art.ts';
import type { MenuHost, Place, Progress } from './host.ts';

/** Loading faster than this isn't seen. Once shown: holds long enough not to flash. */
export const LOADING = { after: 500, least: 600 };

/** Place drawing or shot in a frame. */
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
 * Long task under a world drawing. Presses blocked at once, the drawing appears after half a second:
 *   await cover(kit, { place: 'forest', title: 'Old Trail' }, async (progress) => { … });
 * Page busy in one chunk longer than half a second: the drawing won't appear in time. Such a task yields a frame between steps.
 */
export async function cover<T>({ screens, host }: { screens: Screens; host: Pick<MenuHost, 'picture' | 'line'> | null }, o: { place: Place; title: string; warm?: boolean }, job: (progress: Progress) => Promise<T>): Promise<T> {
  const root = el('div', 'menu-load'), pipe = bar('lamp', t('Loading'));
  let shown = 0, share = 0;
  pipe.set(0);
  const show = (): void => {
    const said = host?.line?.(o.place), tip = data.worlds[o.place as keyof typeof data.worlds]?.about ?? t('Light holds when people gather by the fire.');
    shown = performance.now();
    root.classList.add('on');
    root.append(view(host, o.place, !!o.warm), el('div', 'under', el('h2', '', o.title), said ? el('p', 'said', el('b', '', `${said.who}: `), t`“${said.text}”`) : el('p', 'said', tip), pipe.root));
    pipe.set(share);
  };
  root.setAttribute('role', 'status');
  root.setAttribute('aria-label', t`Loading: ${o.title}`);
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
