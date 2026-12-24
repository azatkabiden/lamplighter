// Камни леса: валуны, скалы края карты, стоячие камни, плиты дороги, галька, ступени брода.
import { at, cut, define, fell, M, mossPads, poly, rng, type Part, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { lathe, SLATE } from '../common/lib.ts';
import { boulder, ROCK, rock, rubble } from '../common/stones.ts';

/** Валун радиусом около 1 м: пять видов. */
export const stoneOf = (k: number): Defined => define({ kind: 'prop', size: [1.9, [1.7, 1.2, 1.7, 1, 1.5][k], 1.9], slack: 0.5, tris: 420, lods: 3, options: { ground: -0.25, ao: 1.3 }, parts: (lod) => [rock(boulder(k, undefined, { size: [[1, 1, 1], [1.05, 0.72, 0.9], [0.85, 1.15, 0.85], [1.1, 0.6, 1], [0.9, 0.9, 1.05]][k] as V3 }), { col: ROCK[k], h: [0.045, 0.06, 0.08][lod], tris: [230, 90, 34][lod], wear: [0.055, 0.07, 0.09][lod], seed: k * 2.2 })] });
/** Скала стены: гряда из трёх валунов, вдоль X. */
export const cliff = (k: number): Defined => define({
  kind: 'prop', size: [[2.6, 1.95, 1.9], [2.4, 2.5, 1.9], [2.7, 1.6, 1.9]][k] as V3, slack: 0.6, tris: 1500, lods: 3, options: { ground: 0, ao: 1.5 },
  parts(lod) {
    const R = rng(k + 800), big: V3 = ([[0.95, 1.25, 0.8], [0.85, 1.75, 0.8], [1.1, 1, 0.85]] as V3[])[k], p: Part[] = [], q = (n: number): number => Math.round(n * [1, 0.4, 0.16][lod]), h = [0.045, 0.065, 0.09][lod];
    const add = (n: Part['n'], i: number, tris: number): number => p.push(rock(n!, { col: ROCK[(k * 2 + i) % 5], h, tris: q(tris), wear: 0.055 + lod * 0.015, seed: R.r(0, 40), loose: true }));
    add(boulder(k * 7 + 1, M.euler([-0.15, big[1] * 0.42, 0], [R.r(-0.1, 0.1), R.r(0, 6), R.r(-0.1, 0.1)]), { size: big, buddy: false, flat: 0.86, k: 0.05 }), 0, 330);
    add(boulder(k * 7 + 2, M.euler([0.85, 0.36, 0.18], [0, R.r(0, 6), 0.12]), { size: [0.72, 0.85, 0.66], buddy: false, k: 0.045 }), 1, 220);
    add(boulder(k * 7 + 3, M.euler([-0.95, 0.24, 0.3], [0, R.r(0, 6), -0.1]), { size: [0.55, 0.58, 0.55], buddy: false, k: 0.04 }), 2, 160);
    if (lod < 2) add(boulder(k * 7 + 4, M.euler([0.2, 0.14, -0.62], [0, R.r(0, 6), 0]), { size: [0.7, 0.45, 0.4], buddy: false, k: 0.04 }), 3, 120);
    if (!lod) p.push({ ...mossPads([[-0.2, big[1] * 0.95, 0.05, 0.36], [0.85, 0.8, 0.2, 0.24]]), h: 0.03, facets: undefined, tris: 130, loose: true }, ...rubble(k + 30, 4, [-1.2, 1.2], [0.7, 0.95], [0.05, 0.1]));
    return p;
  },
});
/** Стоячий камень круга: рост 2,3 м, на лице вырезан знак. */
export const menhir = (k: number): Defined => define({
  kind: 'prop', size: [2.1, 2.45, 1.9], slack: 0.5, tris: 1700, lods: 2, options: { ground: 0, ao: 1.3 },
  parts(lod) {
    const R = rng(k + 850), P: number[][] = [];
    for (let i = 0; i < 9; i++) { const a = i * 0.698 + R.r(-0.2, 0.2); P.push([Math.cos(a), R.r(0.02, 0.14), Math.sin(a), R.r(0.72, 0.86) * (Math.abs(Math.sin(a)) > 0.6 ? 0.8 : 1)]); }
    P.push([R.r(-0.4, 0.4), 1, R.r(-0.2, 0.2), 1.15], [0.5, 0.8, 0.1, 1.12], [-0.6, 0.75, -0.1, 1.15], [0, -1, 0, 1.3]);
    const X = M.euler([0, 1.08, 0], [R.r(-0.05, 0.05), 0, R.r(-0.07, 0.07)]);
    const body = at(poly(P as unknown as V3[], 0.05, 1.6), [0, 1.08, 0], [0, 0, R.r(-0.07, 0.07)]);
    const p: Part[] = [rock(body, { col: ROCK[k + 1], h: lod ? 0.055 : 0.038, tris: lod ? 110 : 420, X })];
    if (!lod) p.push({ ...mossPads([[0.05, 2.1, 0, 0.28], [0.34, 0.12, 0.34, 0.2]]), h: 0.026, facets: undefined, tris: 150, loose: true });
    for (let i = 0; i < (lod ? 2 : 6); i++) { const a = i * 1.05 + R.r(-0.2, 0.2), r = R.r(0.2, 0.32); p.push({ name: 'камень', n: at(fell(r, r * 0.8, r * 0.9, 11, 0.02, i + k * 9, 0.5), [Math.cos(a) * 0.92, r * 0.3, Math.sin(a) * 0.78]), mat: 'stone', col: SLATE[i % 6], h: 0.02, tris: 120, cull: false }); }
    return p;
  },
});
/** Плита дороги: лежит вровень с землёй. */
export const paver = (k: number): Defined => define({ kind: 'prop', size: [1.8, 0.22, 1.8], slack: 0.35, tris: 180, lods: 2, options: { ground: -0.03 }, parts(lod) {
  const R = rng(k + 70), P: number[][] = [[0, 1, 0, 0.09], [0.05, 1, 0.04, 0.09], [-0.06, 1, 0.03, 0.092], [0, -1, 0, 0.12]], n = 6 + (k % 2);
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + R.r(-0.22, 0.22); P.push([Math.cos(a), 0.12, Math.sin(a), R.r(0.72, 0.98)]); }
  return [rock(poly(P as unknown as V3[], 0.05, 1.45), { name: 'плита', col: ['#9c98a0', '#85889a', '#a59c98', '#8f8b98'][k], h: lod ? 0.05 : 0.035, tris: lod ? 40 : 130, wear: 0.06, seed: k * 3.1 })];
} });
/** Горсть гальки: дешёвая сетка. */
export const pebbles = (k: number): Defined => define({ kind: 'prop', size: [0.6, 0.12, 0.6], slack: 0.25, tris: 180, options: { ground: 0 }, parts() {
  const R = rng(k + 900);
  return Array.from({ length: 7 }, (_, i): Part => { const a = i * 2.4, r = 0.05 + 0.033 * i, s = R.r(0.03, 0.075); return { name: 'галька', mesh: lathe([[s, -0.01, 0.5, 0.2], [s * 1.02, s * 0.35, 0.9, 0.5], [s * 0.55, s * 0.85, 1, 0.4], [0.001, s * 0.9, 1, 0]], 5, M.euler([Math.cos(a) * r, 0, Math.sin(a) * r], [R.r(-0.2, 0.2), R.r(0, 6), R.r(-0.2, 0.2)])), mat: 'stone', col: SLATE[(i + k) % 6], loose: true, moss: 0.2 }; });
} });
/** Ступень брода: плоский камень, верх на 0,1 м над водой. */
export const step = define({ kind: 'prop', size: [1.1, 0.5, 1], slack: 0.3, tris: 260, options: { ground: -0.3 }, parts: () => [rock(cut(0.03, fell(0.55, 0.42, 0.48, 18, 0.05, 17, 0.4), [[0, 1, 0, 0.12]]), { col: ROCK[2], h: 0.032, tris: 220 })] });
