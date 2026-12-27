import { el } from './dom.ts';
import { materials, schemeMaterials } from './paint.ts';
import { kitCss } from './style.ts';
import { schemes, tokenCss, unit } from './tokens.ts';
import type { Scheme } from './tokens.ts';

/** Look settings. The "Picture" and "Comfort" sections change them via look(). */
export interface Look { /** 0,8…1,4 */ scale: number; bigText: boolean; scheme: Scheme; /** Less motion: the system setting turns it on itself. */ calm: boolean; /** Less interface: at rest combat panels go out completely. */ less: boolean; /** "Panel visibility in combat", 0.3…1: how solid they stay at rest. 1: always solid. */ panels: number }
export interface Ui { root: HTMLElement; look(o: Partial<Look>): void; /** Font loaded. */ ready: Promise<unknown>; dispose(): void }

/** Panel visibility until the player changes it. */
export const PANELS = 0.55;

/** Root event: window, scale, label size changed or font loaded. Whoever needs pixel sizes remeasures. */
export const LOOK = 'ui-look';

/** Interface root over the canvas. css: styles of own screens. */
export function mount(css: string[] = [], host: HTMLElement = document.body): Ui {
  const root = el('div', 'ui'), base = import.meta.env.BASE_URL, off = new AbortController();
  const face = (part: string, range: string): string => `@font-face{font-family:Podkova;font-weight:400 800;font-display:block;src:url('${base}fonts/podkova-${part}.woff2') format('woff2');unicode-range:${range}}`;
  const vars = (m: Record<string, string>): string => Object.entries(m).map(([k, v]) => `--m-${k}:${v};`).join('');
  const paint = `:root{${vars(materials())}}` + Object.entries(schemes).map(([id, own]) => `.ui[data-scheme='${id}']{${vars(schemeMaterials(own))}}`).join('');
  const style = document.createElement('style');
  // Not through el(): it glues numbers to the next word.
  style.textContent = [face('cyrillic', 'U+0301,U+0400-045F,U+0490-0491,U+2116') + face('latin', 'U+0000-00FF,U+2000-206F,U+20AC,U+2212'), tokenCss(), paint, kitCss, ...css].join('\n');
  document.head.append(style);
  host.append(root);
  const look: Look = { scale: 1, bigText: false, scheme: 'plain', calm: false, less: false, panels: PANELS }, still = matchMedia('(prefers-reduced-motion: reduce)');
  const apply = (): void => {
    document.documentElement.style.fontSize = `${unit(innerWidth, innerHeight, look.scale).toFixed(3)}px`;
    document.documentElement.style.setProperty('--big', look.bigText ? '1.25' : '1');
    root.dataset.scheme = look.scheme;
    root.classList.toggle('calm', look.calm || still.matches);
    root.classList.toggle('less', look.less);
    root.style.setProperty('--panels', String(Math.min(1, Math.max(0.3, look.panels))));
    root.dispatchEvent(new Event(LOOK));
  };
  apply();
  addEventListener('resize', apply, { signal: off.signal });
  still.addEventListener('change', apply, { signal: off.signal });
  const ready = Promise.all([400, 700].map((w) => document.fonts.load(`${w} 16px Podkova`, 'Яy')));
  void ready.then(() => root.dispatchEvent(new Event(LOOK)), () => {});
  return { root, look(o) { Object.assign(look, o); apply(); }, ready, dispose() { off.abort(); root.remove(); style.remove(); } };
}
