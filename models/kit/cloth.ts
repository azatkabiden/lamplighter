// Ткань, которая лежит на теле: полотнище выносится наружу, сдвиг сглаживается, складки остаются мягкими.
import { V, type V3 } from './math.ts';
import type { Sdf } from './sdf.ts';

/** Уложить полотнище fn(u, v) → [x, y, z, затенение] на тело F с зазором gap. nu, nv те же, что потом у sheet. up: насколько ткань поднимается, когда её выталкивает. axis: вокруг какой точки (x, z) она обёрнута. */
export function drape(fn: (u: number, v: number) => V3, F: Sdf['f'], gap: number, nu: number, nv: number, o: { rows?: (t: number) => number; up?: number; axis?: readonly [number, number] } = {}): (u: number, v: number) => V3 {
  const W = nu + 1, rows = o.rows ?? ((t: number): number => t), [ax, az] = o.axis ?? [0, 0], G: V3[] = [], e = 0.012;
  const grad = (p: V3): number[] => V.norm([F(p[0] + e, p[1], p[2]) - F(p[0] - e, p[1], p[2]), F(p[0], p[1] + e, p[2]) - F(p[0], p[1] - e, p[2]), F(p[0], p[1], p[2] + e) - F(p[0], p[1], p[2] - e)]);
  const press = (q: V3): V3 => { for (let i = 0; i < 6; i++) { const d = F(q[0], q[1], q[2]); if (d >= gap) break; q = V.add(q, V.mul(grad(q), gap - d + 0.001)); } return q; };
  let O: V3[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const g = fn(i / nu, rows(j / nv)), d = V.norm([g[0] - ax, 0, g[2] - az]), dir = V.norm([d[0], o.up ?? 0, d[2]]);
    let q: V3 = g.slice(0, 3), moved = 0;
    for (let k = 0; k < 40 && moved < 0.4; k++) { const f = F(q[0], q[1], q[2]); if (f >= gap) break; const s = Math.max(0.006, (gap - f) * 0.7); q = V.add(q, V.mul(dir, s)); moved += s; }
    G.push(g); O.push(V.sub(q, g));
  }
  for (let it = 0; it < 7; it++) O = O.map((o0, a) => {
    const i = a % W, j = Math.floor(a / W);
    let s: V3 = [0, 0, 0], n = 0;
    for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + u, y = j + v; if (x < 0 || y < 0 || x > nu || y > nv) continue; s = V.add(s, O[x + y * W]); n++; }
    return V.sub(press(V.add(G[a], V.mix(o0, V.mul(s, 1 / n), 0.6))), G[a]);
  });
  return (u, v) => { const a = Math.round(u * nu) + Math.round(v * nv) * W, q = V.add(G[a], O[a]); return [q[0], q[1], q[2], G[a][3] ?? 1]; };
}
/** Глубина складки 0…1 в точке обхода a: мелкие складки поверх крупных. */
export const pleat = (a: number, n: number, ph = 0.4): number => Math.sin(a * n + 0.9 * Math.sin(a * 2.1 + ph)) * 0.72 + 0.38 * Math.sin(a * (n * 2 - 1) + 1.7);
