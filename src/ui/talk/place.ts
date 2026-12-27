/** Screen rectangle, CSS pixels. */
export interface Box { left: number; top: number; right: number; bottom: number }

/** How many area pixels of a are covered by b expanded by pad. */
const over = (a: Box, b: Box, pad: number): number => Math.max(0, Math.min(a.right, b.right + pad) - Math.max(a.left, b.left - pad)) * Math.max(0, Math.min(a.bottom, b.bottom + pad) - Math.max(a.top, b.top - pad));
const total = (a: Box, list: readonly Box[], pad: number): number => { let sum = 0; for (const b of list) sum += over(a, b, pad); return sum; };
const push = (v: number, low: number, high: number): number => Math.max(low, Math.min(v, high));

/** Where a w × h plate can stand by the target: best spot first. under: below first. */
export function spots(aim: Box, w: number, h: number, gap: number, under: boolean): Box[] {
  const x = (aim.left + aim.right) / 2, y = (aim.top + aim.bottom) / 2, at = (left: number, top: number): Box => ({ left, top, right: left + w, bottom: top + h });
  const up = at(x - w / 2, aim.top - gap - h), down = at(x - w / 2, aim.bottom + gap), right = at(aim.right + gap, y - h / 2), left = at(aim.left - gap - w, y - h / 2);
  return under ? [down, up, right, left] : [up, right, left, down];
}

/**
 * Spot number: the previous while free, else the first free, else the least covered.
 * Spots shift into room. A new spot is taken with margin pad: right at the boundary the plate doesn't jump.
 */
export function choose(list: readonly Box[], busy: readonly Box[], room: Box, pad: number, was: number): { at: number; box: Box } {
  const boxes = list.map((b) => { const w = b.right - b.left, h = b.bottom - b.top, left = push(b.left, room.left, room.right - w), top = push(b.top, room.top, room.bottom - h); return { left, top, right: left + w, bottom: top + h }; });
  if (boxes[was] && total(boxes[was], busy, 0) === 0) return { at: was, box: boxes[was] };
  let at = 0, least = Infinity;
  boxes.forEach((b, i) => { const sum = total(b, busy, pad); if (sum < least) { least = sum; at = i; } });
  return { at, box: boxes[at] };
}
