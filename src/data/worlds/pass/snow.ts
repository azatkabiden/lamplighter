import { piece, type Draft } from '../format.ts';
import type { PieceDef } from '../../types.ts';

/**
 * Chasm lines of different width become separate rectangles, and the view leaves an edge between them.
 * Each seam is covered by another rectangle: passability does not change.
 */
function seams(map: readonly string[]): string[] {
  return map.slice(1).flatMap((row, i) => [...[...row].map((c, x) => (c === 'o' && map[i][x] === 'o' ? 'o' : ' ')).join('').matchAll(/o+/g)].map((m) => `pit ${m.index},${i * 2 + 1} ${m[0].length},2`));
}

/** Pass piece: same as piece, only cliffs without edges. */
export const snow = (o: Draft): PieceDef => piece('pass', { ...o, grounds: [...seams(o.map), ...(o.grounds ?? [])] });
