import { piece, type Draft } from '../format.ts';
import type { PieceDef } from '../../types.ts';

/**
 * Строки пропасти разной ширины встают отдельными прямоугольниками, и вид оставляет между ними ребро.
 * Каждый стык накрыт ещё одним прямоугольником: проходимости это не меняет.
 */
function seams(map: readonly string[]): string[] {
  return map.slice(1).flatMap((row, i) => [...[...row].map((c, x) => (c === 'o' && map[i][x] === 'o' ? 'o' : ' ')).join('').matchAll(/o+/g)].map((m) => `pit ${m.index},${i * 2 + 1} ${m[0].length},2`));
}

/** Кусок перевала: то же, что piece, только обрывы без рёбер. */
export const snow = (o: Draft): PieceDef => piece('pass', { ...o, grounds: [...seams(o.map), ...(o.grounds ?? [])] });
