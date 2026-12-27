// What city dwellers are made of: cloth, brass, lanterns, buttons, smoke for legs.
import { at, box, cone, ell, fell, hex, join, limb, M, ss, strip, tm, torus, U, V, type Mesh, type Part, type V3 } from '../../kit/index.ts';

export const COAT = { deep: '#231d47', low: '#2f2860', high: '#544a96' } as const, BRASS = '#d9a441', RED = '#b8433a', PORCELAIN = '#c9bfd6', WOOD = '#9a6a42';
export const brass = { mat: 'metal', col: BRASS } as const satisfies Partial<Part>;
/** Small street lantern with its bottom at P: s size, X tilt. lit: which flame is inside. */
export function lantern(P: V3, s: number, bone: string, o: { lit?: string; tilt?: V3; mirror?: boolean } = {}): Part[] {
  const X = M.euler(P, o.tilt ?? [0, 0, 0], s), side = { mirror: !!o.mirror, asym: !o.mirror, loose: true, bone } as const;
  return [
    { name: 'cage', n: tm(U(0.018, at(box(0.14, 0.04, 0.14, 0.02), [0, 0.02, 0]), at(box(0.14, 0.035, 0.14, 0.02), [0, 0.3, 0]), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => limb([x * 0.095, 0.02, z * 0.095], [x * 0.095, 0.3, z * 0.095], 0.03, 0.03, 7, 0.015)), cone([0, 0.3, 0], [0, 0.46, 0], 0.15, 0.055)), X), ...side, mat: 'metal', col: '#4a4258', h: 0.0115 * Math.max(1, s * 0.8), tris: 480, wear: 0.012 },
    { name: 'fire', n: tm(ell(0.075, 0.1, 0.075), M.euler(M.pt(X, [0, 0.15, 0]), o.tilt ?? [0, 0, 0], s)), ...side, mat: 'plain', glow: 'eye', noAO: true, cull: false, col: o.lit ?? '#7fe6ff', h: 0.022 * s, tris: 70 },
  ];
}
/** Ragged ribbon through points: smoke, coattail, fringe. taper: how the end is left. */
export const rag = (pts: readonly V3[], w: number, side: V3, taper = 0.06, fold = 0.25): Mesh => strip(pts.map((p): V3 => [...p]), w, side, { prof: (t) => (1 - (1 - taper) * ss(0.35, 1, t)) * (0.75 + 0.25 * ss(0, 0.3, t)), fold, ao: 0.8 });
/** Tatters around the hem circle: count, radius, top, length. */
export const tatters = (n: number, r: number, y: number, len: number, k = 1): Mesh => join(...Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.2832 + 0.3, l = len * (0.75 + 0.25 * Math.sin(i * 2.7)), s = Math.sin(a), c = Math.cos(a) * k; return rag([[s * r, y, c * r], [s * r * 1.08, y - l * 0.5, c * r * 1.08], [s * r * 1.05, y - l, c * r * 1.12]], (r * 6.2832 / n) * 0.72, [c, 0, -s]); }));
/** Gaiters and shoe: leg from HIP to FOOT, toe forward. */
export const boot = (f: V3, k = 1): Part => ({ name: 'shoes', n: U(0.03 * k, limb([f[0], f[1] - 0.02, f[2] - 0.01], [f[0], f[1] + 0.24 * k, f[2] - 0.02], 0.085 * k, 0.095 * k, 8, 0.02), at(fell(0.095 * k, 0.075 * k, 0.19 * k, 14, 0.03 * k, 6, 0.2, true), [f[0], 0.075 * k, f[2] + 0.09 * k])), mirror: true, mat: 'boot', col: '#2c2033', h: 0.0175 * k, tris: 210, wear: 0.03, cull: 0.04, bone: 'foot.L' });
/** Button facing along d. */
export const button = (p: V3, d: V3, r: number): ReturnType<typeof tm> => tm(U(0.004, ell(r, r * 0.35, r), torus(r * 0.85, r * 0.24, r * 0.3)), M.frame(p, V.norm(d)));
export const coatTone = (y0: number, y1: number, low: string = COAT.low, high: string = COAT.high) => (_x: number, y: number): V3 => V.mix(hex(low), hex(high), ss(y0, y1, y));
