import { FOREVER } from '../../core/types.ts';
import type { World5 } from '../../core/types.ts';
import type { PieceDef, PieceLayout } from '../types.ts';

/** How pieces are written by hand. Rules and example: docs/PIECES.md. */
export interface Draft {
  id: string; role: PieceDef['role'];
  /** Width and depth, m: 24, 32 or 40 by 24 or 32. */
  size: [number, number];
  /** 'w2 e1 s3:7' — side, 8 m cell number from one, passage width (usually 6). */
  exits: string;
  /** A character is 1 m along x, a line 2 m along z. A short line is padded with void. */
  map: string[];
  /** 'x,z x,z … thickness', optionally low in front. */
  walls?: string[];
  /** 'deep x,z width,depth [face=30] [level=-1]'. */
  grounds?: string[];
  /** Spots common to all layouts. */
  spots?: string[];
  /** 'kind x,z[@degrees] … marks'. */
  layouts: string[][];
}

/** Grid cell by which pieces join. */
export const CELL = 8;
const GROUND: Record<string, string> = { '~': 'deep', ',': 'shallow', o: 'pit', '^': 'lava', '*': 'ice', '+': 'rail' };
const RAD = 3.141592653589793 / 180;
const POINT = /^(-?[\d.]+),(-?[\d.]+)(?:@(-?[\d.]+))?$/;

/** Mark value 'name=5'. */
export function tag(tags: readonly string[] | undefined, name: string, none: number): number {
  const t = tags?.find((it) => it.startsWith(`${name}=`));
  return t ? Number(t.slice(name.length + 1)) : none;
}

export function spots(lines: readonly string[]): PieceLayout['spots'] {
  return lines.flatMap((line) => {
    const [kind, ...rest] = line.trim().split(/\s+/);
    const points = rest.map((t) => POINT.exec(t)).filter((m) => !!m), tags = rest.filter((t) => !POINT.test(t));
    if (!points.length) throw new Error(`“${line}”: at least one x,z point is required`);
    return points.map((m) => ({ kind, x: Number(m[1]), z: Number(m[2]), face: Number(m[3] ?? 0) * RAD, tags }));
  });
}

type Rect = [x: number, z: number, w: number, d: number];
/** Identical characters in a row, lines of equal width are glued. */
function blocks(rows: string[], sign: string): Rect[] {
  const out: Rect[] = [];
  rows.forEach((row, z) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== sign) continue;
      let to = x;
      while (row[to] === sign) to++;
      const up = out.find((r) => r[0] === x && r[2] === to - x && r[1] + r[3] === z * 2);
      if (up) up[3] += 2; else out.push([x, z * 2, to - x, 2]);
      x = to;
    }
  });
  return out;
}

/** A block of '#' characters becomes segments: a column into one, a wide one into a segment per line. */
function segments([x, z, w, d]: Rect): PieceDef['walls'][number]['at'][] {
  if (w === 1) return [[x + 0.5, z + 0.5, x + 0.5, z + d - 0.5, 1]];
  return Array.from({ length: d / 2 }, (_, i) => [x + 1, z + i * 2 + 1, x + w - 1, z + i * 2 + 1, 2]);
}

export function piece(world: World5, o: Draft): PieceDef {
  const fail = (text: string): never => { throw new Error(`Piece ${o.id}: ${text}`); };
  const [w, d] = o.size;
  if (o.map.length !== d / 2) fail(`the drawing has ${o.map.length} rows, but depth ${d} m needs ${d / 2}`);
  const rows = o.map.map((row, i) => {
    if (row.length > w) fail(`row ${i + 1} is ${row.length} long, but the width is ${w} m`);
    const odd = [...row].find((c) => !'.#%'.includes(c) && !GROUND[c]);
    if (odd) fail(`row ${i + 1}: unknown character “${odd}”`);
    return row.padEnd(w, '.');
  });
  const exits = o.exits.split(/\s+/).filter((t) => t).map((t) => {
    const m = /^([nesw])(\d)(?::([\d.]+))?$/.exec(t);
    if (!m) return fail(`exit “${t}”, but it should be like w2 or s3:7`);
    const side = m[1] as 'n' | 'e' | 's' | 'w', at = (Number(m[2]) - 0.5) * CELL;
    return { side, x: side === 'w' ? 0 : side === 'e' ? w : at, z: side === 'n' ? 0 : side === 's' ? d : at, width: Number(m[3] ?? 6) };
  });
  const lines = (list: string[] | undefined, each: (words: string[], line: string) => void): void => { for (const line of list ?? []) each(line.trim().split(/\s+/), line); };
  const walls: PieceDef['walls'] = [...blocks(rows, '#').flatMap(segments).map((at) => ({ at })), ...blocks(rows, '%').flatMap(segments).map((at) => ({ at, low: true }))];
  lines(o.walls, (words, line) => {
    const low = words[0] === 'low', thick = Number(words.at(-1)), points = words.slice(low ? 1 : 0, -1).map((t) => POINT.exec(t) ?? fail(`wall “${line}”: point “${t}”`));
    if (!points.length || !(thick > 0)) fail(`wall “${line}”: points and thickness are required`);
    for (let i = 0; i < Math.max(1, points.length - 1); i++) {
      const a = points[i], b = points[i + 1] ?? a;
      walls.push({ at: [Number(a[1]), Number(a[2]), Number(b[1]), Number(b[2]), thick], ...(low ? { low } : {}) });
    }
  });
  const grounds: PieceDef['grounds'] = Object.entries(GROUND).flatMap(([sign, kind]) => blocks(rows, sign).map((at) => ({ kind, at })));
  lines(o.grounds, ([kind, at, size, ...tags], line) => {
    const a = POINT.exec(at ?? ''), b = POINT.exec(size ?? '');
    if (!a || !b) return fail(`ground “${line}”: expected “kind x,z width,depth”`);
    grounds.push({ kind, at: [Number(a[1]), Number(a[2]), Number(b[1]), Number(b[2])], face: tag(tags, 'face', 0) * RAD, level: tag(tags, 'level', kind === 'shallow' ? 0 : FOREVER) });
  });
  const parse = (list: string[]): PieceLayout['spots'] => { try { return spots(list); } catch (e) { return fail((e as Error).message); } };
  return { id: o.id, world, role: o.role, w, d, exits, walls, grounds, layouts: o.layouts.map((l) => ({ spots: [...parse(o.spots ?? []), ...parse(l)] })) };
}
