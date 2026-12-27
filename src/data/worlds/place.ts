import type { Ground, GroundKind, Placed, Vec, Wall } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';
import type { PieceDef } from '../types.ts';

const TURN = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
const QUARTER = 3.141592653589793 / 2;
type At = Pick<Placed, 'x' | 'z' | 'quarter' | 'mirror' | 'w' | 'd'>;

/** Piece point (from the top left corner) on the map: left-right mirror, quarter turn from x to z, shift. A piece's x, z is its middle, w, d is size before rotation. */
export function toMap(p: At, x: number, z: number): Vec {
  const u = p.mirror ? p.w / 2 - x : x - p.w / 2, v = z - p.d / 2, [c, n] = TURN[p.quarter];
  return { x: p.x + u * c - v * n, z: p.z + u * n + v * c };
}
export function toPiece(p: At, x: number, z: number): Vec {
  const dx = x - p.x, dz = z - p.z, [c, n] = TURN[p.quarter], u = dx * c + dz * n;
  return { x: (p.mirror ? -u : u) + p.w / 2, z: dz * c - dx * n + p.d / 2 };
}
export const faceOnMap = (p: At, face: number): number => (p.mirror ? QUARTER * 2 - face : face) + p.quarter * QUARTER;

export const wallOnMap = (p: At, w: PieceDef['walls'][number]): Wall => {
  const a = toMap(p, w.at[0], w.at[1]), b = toMap(p, w.at[2], w.at[3]);
  return { x: a.x, z: a.z, x2: b.x, z2: b.z, r: w.at[4] / 2, low: !!w.low };
};
export const groundOnMap = (p: At, g: PieceDef['grounds'][number]): Ground => {
  const [x, z, w, d] = g.at;
  return { kind: g.kind as GroundKind, ...toMap(p, x + w / 2, z + d / 2), hw: w / 2, hd: d / 2, face: faceOnMap(p, g.face ?? 0), level: g.level ?? (g.kind === 'shallow' ? 0 : FOREVER) };
};
/** Whether a point is inside a piece on the map; inset is how far to step in from the edges. */
export function within(p: At, x: number, z: number, inset = 0): boolean {
  const hx = (p.quarter % 2 ? p.d : p.w) / 2 - inset, hz = (p.quarter % 2 ? p.w : p.d) / 2 - inset;
  return Math.abs(x - p.x) <= hx && Math.abs(z - p.z) <= hz;
}

export const EDGE = 0.5;
type Exit = PieceDef['exits'][number];
/** Walls along the piece edge with openings at open exits. */
export function edges(p: Pick<PieceDef, 'w' | 'd'>, open: Exit[]): PieceDef['walls'] {
  const out: PieceDef['walls'] = [];
  for (const side of ['n', 'e', 's', 'w'] as const) {
    const flat = side === 'n' || side === 's', len = flat ? p.w : p.d, line = side === 'e' ? p.w : side === 's' ? p.d : 0;
    const add = (a: number, b: number): void => { if (b > a) out.push({ at: flat ? [a, line, b, line, EDGE * 2] : [line, a, line, b, EDGE * 2] }); };
    let from = 0;
    for (const e of open.filter((it) => it.side === side).sort((a, b) => (flat ? a.x - b.x : a.z - b.z))) {
      const at = flat ? e.x : e.z;
      add(from, at - e.width / 2 - EDGE);
      from = at + e.width / 2 + EDGE;
    }
    add(from, len);
  }
  return out;
}
