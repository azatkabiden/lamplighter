// Shared melee weapon parts. Common item: wood, leather, gray iron. Rare: dark steel, gold, pattern and lantern fire inside.
import { GRIP_R } from '../../src/view/hero/rig.ts';
import { at, ball, box, define, fell, M, node, prism, smax, TAU, torus, U, type Part, type Sdf, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { K } from '../hero/palette.ts';

export { GRIP_R, K };
export const IRON = '#7d8798', DARK = '#555a72', EMBER = '#ff8a2a', TEAK = '#5b3a2a';
export const iron = { mat: 'steel', col: IRON, wear: 0.02 } as const, dark = { mat: 'steel', col: DARK, wear: 0.02 } as const, gold = { mat: 'metal', col: K.gold, wear: 0.014 } as const, brass = { mat: 'metal', col: '#8d7350', wear: 0.014 } as const;

export const ring = (y0: number, y1: number, r: number, k = 0.008, sides = 12): Sdf => at(prism(y1 - y0, r, r, sides, k), [0, y0, 0]);
/** Grip from a to b with leather wrapping from c to d. Wrapping exactly fist-sized: fingers are modeled to it. */
export function shaft(a: number, b: number, c: number, d: number, o: { wood?: string; leather?: string } = {}): Part[] {
  const wrap = d - c;
  return [
    { name: 'hilt', n: at(node((x, y, z) => smax(Math.hypot(x, z) - 0.0385 - 0.0015 * Math.cos(y * 7), Math.abs(y) - (b - a) / 2, 0.01), [0, 0, 0], (b - a) / 2 + 0.05), [0, (a + b) / 2, 0]), mat: 'wood', col: o.wood ?? K.wood, h: 0.0115, tris: 120 + Math.round((b - a) * 170), wear: 0.02 },
    { name: 'binding', n: at(node((x, y, z) => { const f = (((y / 0.034 + Math.atan2(x, z) / TAU) % 1) + 1) % 1; return smax(Math.hypot(x, z) - (GRIP_R - 0.0055) - 0.0055 * Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2)), Math.abs(y) - wrap / 2, 0.01) * 0.8; }, [0, 0, 0], wrap / 2 + 0.05), [0, (c + d) / 2, 0]), mat: 'leather', col: o.leather ?? K.leaD, h: 0.0085, tris: Math.round(wrap * 1950), wear: 0.012 },
  ];
}
/** Stop ring on the grip. */
export const collar = (y: number, o: Partial<Part> = brass, r = 0.043): Part => ({ name: 'ring', n: U(0.004, at(torus(r, 0.011, 0.02, 0.006), [0, y, 0]), at(torus(r + 0.002, 0.013, 0.007, 0.004), [0, y, 0])), h: 0.0075, tris: 170, ...o });
/** Pommel under the grip: bottom at y. */
export const pommel = (y: number, o: Partial<Part> = brass, r = 0.052): Part => ({ name: 'pommel', n: U(0.01, ring(y - 0.01, y + 0.045, 0.046), at(fell(r, r * 0.85, r, 18, 0.014, 3), [0, y - 0.03, 0]), at(torus(0.046, 0.01), [0, y + 0.045, 0])), h: 0.009, tris: 210, ...o });
/** Half thickness of the edge itself: thinner than the grid the edge would come out jagged. */
const BLUNT = 0.0055;
/** Flat item with a sharpened edge: d2 distance to the edge in the XY plane (below zero inside), t half thickness, b bevel width. */
export const plate = (d2: (x: number, y: number) => number, c: V3, r: number, t: number, b: number, k = 0.004): Sdf => { const l = Math.hypot(t, b); return node((x, y, z) => { const a = Math.abs(z); const d = d2(x, y); return smax(smax(a - t, (d * t + (a - BLUNT) * b) / l, k), d, k) * 0.9; }, c, r); };
/** Unsharpened back: the edge of a flat item is straight. */
export const slab = (d2: (x: number, y: number) => number, c: V3, r: number, t: number, k = 0.008): Sdf => node((x, y, z) => smax(Math.abs(z) - t, d2(x, y), k) * 0.9, c, r);
/** Profile by points [y, half width]: a smooth polyline. */
export const outline = (p: readonly (readonly [number, number])[]) => (y: number): number => { let i = 0; while (i < p.length - 2 && y > p[i + 1][0]) i++; const t = (y - p[i][0]) / (p[i + 1][0] - p[i][0]), q = t < 0 ? 0 : t > 1 ? 1 : t; return p[i][1] + (p[i + 1][1] - p[i][1]) * q; };
/** Blade along Y by profile w from y0 to y1. */
export const sword = (w: (y: number) => number, y0: number, y1: number, t: number, b: number, k = 0.004): Sdf => plate((x, y) => Math.max(Math.abs(x) - w(y), y0 - y, y - y1) * 0.96, [0, (y0 + y1) / 2, 0], (y1 - y0) / 2 + 0.12, t, b, k);
/** Scythe sickle: outer arc of radius r centered at [a, b], the inner one meets it in a sharp end at angle down from the middle. root: root height from below. */
export function sickle(a: number, b: number, r: number, down: number, root: number, r2: number): { d: (x: number, y: number) => number; back: (x: number, y: number) => number; at: (u: number, inner: number) => [number, number] } {
  const px = a + r * Math.cos(down), py = b - r * Math.sin(down), mx = px / 2, my = (py + root) / 2, l = Math.hypot(px, py - root) / 2, h = Math.sqrt(r2 * r2 - l * l), ux = px / 2 / l, uy = (py - root) / 2 / l, cx = mx + uy * h, cy = my - ux * h;
  const out = (x: number, y: number): number => Math.hypot(x - a, y - b) - r, inn = (x: number, y: number): number => Math.hypot(x - cx, y - cy) - r2;
  return { d: (x, y) => Math.max(out(x, y), -inn(x, y), -x - 0.01), back: (x, y) => Math.max(out(x, y) - 0.007, -out(x, y) - 0.03, -x - 0.01, 0.12 - Math.atan2(y - b, x - a)), at: (u, inner) => [a + (r - inner) * Math.cos(u), b + (r - inner) * Math.sin(u)] };
}
/** Cut stone in a setting on both sides of a flat item. */
export const jewel = (x: number, y: number, z: number, r: number, col = EMBER, frame: Partial<Part> = gold): Part[] => [
  { name: 'setting', n: U(0, [-1, 1].map((s) => at(torus(r * 1.12, r * 0.3, r * 0.42, 0.004), [x, y, s * z], [TAU / 4, 0, 0]))), h: 0.0075, tris: 260, ...frame },
  { name: 'gem', n: U(0, [-1, 1].map((s) => at(fell(r, r, r * 0.62, 14, 0.004, 4), [x, y, s * z]))), mat: 'gem', col, shine: 0.22, h: 0.0075, tris: 180, wear: 0.01 },
];
/** Fire inlay: glows, sunk into the steel. */
export const ember = (n: Sdf, tris = 120): Part => ({ name: 'fiery pattern', n, mat: 'gem', col: '#ff9a35', shine: 0.5, h: 0.0065, tris, wear: 0.004 });
export const rivet = (p: readonly V3[], r = 0.014, o: Partial<Part> = brass): Part => ({ name: 'rivets', n: U(0, p.map((q) => at(ball(r), q))), h: 0.0075, tris: 40 * p.length, ...o });
export const bar = (a: number, b: number, c: number, p: V3, k = 0.008, r: V3 = [0, 0, 0]): Sdf => at(box(a, b, c, k), p, r);
/** Weapon passport. size: width, height, depth. */
export const weapon = (size: V3, hit: number, parts: () => (Part | Part[])[], points: Record<string, V3> = {}): Defined => define({ kind: 'weapon', size, bones: [{ name: 'root', parent: -1, at: [0, 0, 0] }], points: { grip: [0, 0, 0], hit: [0, hit, 0], ...points }, parts });
export { M };
