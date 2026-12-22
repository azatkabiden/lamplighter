export interface Box { x: number; y: number; w: number; h: number }
export type Way = 'up' | 'down' | 'left' | 'right';

/** Куда уйдёт выбор: ближайший в эту сторону, стоящий напротив важнее стоящего наискось. Дальше некуда: с другого края той же строки или столбца. −1: остаться. */
export function step(from: Box, list: readonly Box[], way: Way, wrap = true): number {
  const flat = way === 'left' || way === 'right', sign = way === 'down' || way === 'right' ? 1 : -1;
  const mid = (b: Box): number => (flat ? b.x + b.w / 2 : b.y + b.h / 2), lo = (b: Box): number => (flat ? b.y : b.x), size = (b: Box): number => (flat ? b.h : b.w);
  let best = -1, score = Infinity, back = -1, far = 0;
  list.forEach((b, i) => {
    const ahead = (mid(b) - mid(from)) * sign, gap = Math.max(0, lo(b) - (lo(from) + size(from)), lo(from) - (lo(b) + size(b)));
    const slip = Math.abs(lo(b) + size(b) / 2 - lo(from) - size(from) / 2);
    if (ahead > 1) { const v = ahead + gap * 3 + slip * 0.15; if (v < score) { score = v; best = i; } }
    // Без зазора: в ту же строку или столбец.
    if (gap === 0 && -ahead > far + 1) { far = -ahead; back = i; }
  });
  return best >= 0 || !wrap ? best : back;
}

export const FOCUSABLE = 'button:not(:disabled,[tabindex="-1"]),input:not(:disabled),[tabindex="0"]';
export const focusables = (root: ParentNode): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((e) => !e.closest('[inert],[hidden]') && e.getClientRects().length > 0);

const boxOf = (e: Element): Box => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
const WAYS: Record<string, Way> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
/** Спрятано прокруткой соседнего списка: туда стрелка не прыгает. Свой список листается сам. */
function rolledAway(e: Element, now: Element): boolean {
  const r = e.getBoundingClientRect();
  for (let box = e.parentElement; box && !box.contains(now); box = box.parentElement) {
    if (box.scrollHeight <= box.clientHeight + 1 || getComputedStyle(box).overflowY === 'visible') continue;
    const b = box.getBoundingClientRect();
    if (r.top + r.height / 2 < b.top || r.top + r.height / 2 > b.bottom) return true;
  }
  return false;
}
const isText = (e: Element | null): boolean => !!e?.matches('textarea,[contenteditable],input:not([type=range],[type=checkbox])');

function scroll(root: HTMLElement, way: 'up' | 'down'): boolean {
  const body = [...root.querySelectorAll('.panel>.body,.panel [data-roll]')].find((b) => b.scrollHeight > b.clientHeight + 1);
  if (!body || (way === 'up' ? body.scrollTop < 1 : body.scrollTop + body.clientHeight > body.scrollHeight - 1)) return false;
  body.scrollBy({ top: body.clientHeight * (way === 'up' ? -0.6 : 0.6) });
  return true;
}
/** Ход стрелками, WASD и Tab внутри root. Нет кнопок или дальше кнопок нет: стрелки листают тело панели и блоки с data-roll. true: клавиша наша. */
export function walk(root: HTMLElement, e: KeyboardEvent): boolean {
  if (e.metaKey || e.ctrlKey || e.altKey) return false;
  const now = document.activeElement as HTMLElement | null, way = WAYS[e.code];
  if (e.code !== 'Tab' && !way) return false;
  if (way && isText(now)) return false;
  // Ползунок и вкладки сами водят влево и вправо.
  if ((way === 'left' || way === 'right') && now?.matches('input[type=range],[data-own-x]') && root.contains(now)) return false;
  const list = focusables(root), at = now ? list.indexOf(now) : -1;
  // Читать нечего выбирать: стрелки листают.
  if (!list.length) { if (way === 'up' || way === 'down') scroll(root, way); return true; }
  let to: HTMLElement | undefined;
  if (e.code === 'Tab') to = list[(at + (e.shiftKey ? -1 : 1) + list.length + (at < 0 && e.shiftKey ? 1 : 0)) % list.length];
  else if (at < 0) to = list[0];
  else {
    const rest = list.filter((x) => x !== now && !rolledAway(x, now!)), boxes = rest.map(boxOf), here = boxOf(now!), i = step(here, boxes, way, false);
    // Дальше кнопок нет, но текст ещё не дочитан: листаем его.
    if (i < 0 && (way === 'up' || way === 'down') && scroll(root, way)) return true;
    to = rest[i < 0 ? step(here, boxes, way) : i];
  }
  if (to) { to.focus(); to.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  return true;
}
