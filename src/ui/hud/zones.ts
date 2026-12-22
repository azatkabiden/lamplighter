import { classCell } from '../kit/index.ts';

/** Место, занятое полосой босса и строкой событий сверху и полкой снизу. Метки и подсказки его обходят. */
export interface Zones { roof: number; roofHalf: number; floor: number }

/** Выше столько rem экран просторный: четыре находки и три строки событий. Ниже две и одна. */
const ROOMY = 58;

/**
 * Делит экран боя: сверху босс и события, слева под ними находки, под находками сообщения, внизу полка.
 * Меряет, только когда что-то сменило размер, а не каждый кадр.
 */
export function makeZones(ui: HTMLElement, hud: HTMLElement, o: { top: HTMLElement; dock: HTMLElement; loot: HTMLElement; notices: HTMLElement; onTight(on: boolean): void }) {
  const at: Zones = { roof: 0, roofHalf: 0, floor: 0 }, tight = classCell(hud, 'tight');
  let rem = 10, few = false;
  /** Находки не спорят с сообщениями: лишние старые прячутся. */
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
