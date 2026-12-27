import { classCell } from '../kit/index.ts';

/** Space taken by the boss bar and event line on top and the shelf below. Marks and hints go around it. */
export interface Zones { roof: number; roofHalf: number; floor: number }

/** Above this many rem the screen is roomy: four finds and three event lines. Below, two and one. */
const ROOMY = 58;

/**
 * Splits the combat screen: boss and events on top, finds left below them, messages below finds, shelf at the bottom.
 * Measures only when something changed size, not every frame.
 */
export function makeZones(ui: HTMLElement, hud: HTMLElement, o: { top: HTMLElement; dock: HTMLElement; loot: HTMLElement; notices: HTMLElement; onTight(on: boolean): void }) {
  const at: Zones = { roof: 0, roofHalf: 0, floor: 0 }, tight = classCell(hud, 'tight');
  let rem = 10, few = false;
  /** Finds don't compete with messages: extra old ones are hidden. */
  function fit(): void {
    const gap = few ? rem * 0.5 : rem, top = Math.max(innerHeight * 0.24, at.roof + gap), end = o.notices.childElementCount ? o.notices.getBoundingClientRect().top - gap : at.floor - gap;
    o.loot.style.top = `${Math.round(top)}px`;
    [...o.loot.children].forEach((n, i) => { const node = n as HTMLElement; node.classList.toggle('spare', i >= (few ? 2 : 4) || node.getBoundingClientRect().bottom > end + 1); });
  }
  function measure(): void {
    const top = o.top.getBoundingClientRect(), wide = Math.max(0, ...[...o.top.children].map((n) => n.getBoundingClientRect().width));
    Object.assign(at, { roof: top.height ? top.bottom : 0, roofHalf: wide / 2, floor: o.dock.getBoundingClientRect().top });
    ui.style.setProperty('--floor', `${Math.round(innerHeight - at.floor)}px`);
    fit();
  }
  const watch = new ResizeObserver(measure);
  for (const node of [o.top, o.dock, o.loot, o.notices]) watch.observe(node);
  return {
    at: at as Readonly<Zones>,
    resize(): void {
      const root = getComputedStyle(document.documentElement);
      rem = parseFloat(root.fontSize);
      few = innerHeight / rem / (Number(root.getPropertyValue('--big')) || 1) < ROOMY;
      tight(few);
      o.onTight(few);
      measure();
    },
    get rem() { return rem; },
    dispose(): void { watch.disconnect(); ui.style.removeProperty('--floor'); },
  };
}
