// Things from other worlds that fell into the Abyss: same shape, but charred, faded and dusted with ash. Fires and windows stay alive.
import { define, hex, M, mix, type Color, type Part, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { lantern } from './glass.ts';

const COAL = hex('#262031'), WORN = hex('#7d6f8b'), ASH = hex('#a79bb2'), PALE = hex('#cbbfce'), LEAF = hex('#54475f');
const lerp = (a: readonly number[], b: readonly number[], k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const clamp = (v: number): number => Math.min(1, Math.max(0, v));

/** keep: how much of the old color remains, so the thing can still be recognized. */
function burnt(col: Color | undefined, leaf: boolean, keep: number): Color {
  const f = typeof col === 'function' ? col : null, c0 = typeof col === 'string' ? hex(col) : (f ? [1, 1, 1] : col ?? [1, 1, 1]) as V3;
  return (x, y, z, up, i) => {
    const c = f ? f(x, y, z, up, i) : c0, l = 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2];
    if (leaf) return lerp(LEAF, PALE, clamp(l * 3.2) * 0.75 + 0.2 * Math.max(0, up));
    const k = clamp(Math.sqrt(l) * 1.25), g = lerp(lerp(COAL, WORN, k), c, keep);
    return lerp(g, ASH, clamp((up - 0.5) * 2) * 0.62);
  };
}
const char = (p: Part, keep: number): Part => (p.glow ? p : { ...p, col: burnt(p.col, p.mat === 'leaf', keep), moss: 0 });

export const fallen = (of: Defined, keep = 0.16, more: (lod: number) => Part[] = () => []): Defined =>
  define({ ...of, tris: undefined, parts: (lod) => [...of.parts(lod).flat().map((p) => char(p, keep)), ...more(lod)] });

/** Soul lanterns hang under the crown: at is the point where the chain ends. */
export const lanterns = (at: readonly V3[], h: number) => (lod: number): Part[] => at.flatMap((p, i) => (lod > 1 && i % 2 ? [] : lantern(M.euler([p[0], p[1] - h, p[2]], [0.06 * Math.sin(i * 2), i, 0.08 * Math.cos(i * 3)]), h, { glow: true, lod: Math.max(1, lod), seed: i + 40 })));
