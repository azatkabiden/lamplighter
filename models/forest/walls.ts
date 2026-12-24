// Каменные стены леса: прямая, угол, конец, низкая, треснувшая. Кладка F2 с перевязкой, мох и плющ добавляет россыпь.
import { at, box, define, fell, M, masonry, rng, smax, stone, tm, U, type Part, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { ribbon, SLATE } from '../common/lib.ts';
import { rubble, wedge } from '../common/stones.ts';

const ROWS = [0.4, 0.36, 0.34, 0.33, 0.31, 0.27];
const lodded = (p: Part[], lod: number): Part[] => p.map((q) => ({ ...q, h: (q.h ?? 0.02) * (lod ? 1.6 : 1), tris: Math.round((q.tris ?? 100) * (lod ? 0.36 : 0.8)), loose: lod > 0 }));
/** Прямая секция длиной 2,4 м: верх неровный, вид k меняет обвал. */
export const straight = (k: number): Defined => define({
  kind: 'prop', size: [2.5, 2.05, 0.95], slack: 0.4, tris: 5200, lods: 2, options: { ground: 0, ao: 1.2 },
  parts(lod) {
    const top = [6, 5, 6][k], p = masonry({ x0: -1.2, x1: 1.2, y0: -0.12, rows: ROWS.slice(0, top), depth: 0.56, seed: 11 + k * 5, from: (r) => (k === 2 && r > 3 ? -1.2 + (r - 3) * 0.5 : -1.2), to: (r) => (k === 1 && r > 2 ? 1.2 - (r - 2) * 0.42 : 1.2) });
    const R = rng(k + 41);
    if (k) p.push(stone(0.2, 0.13, 0.17, M.euler([k === 1 ? 0.85 : -0.8, 0.1, 0.5], [0.08, R.r(0, 3), 0.05]), R), ...rubble(k * 9, 5, [-0.9, 1], [0.34, 0.55]));
    return lodded(p, lod);
  },
});
/** Угол: столб 0,8 м. Конец: столб с шапкой, он же граница прохода. */
export const pillar = (cap: boolean): Defined => define({
  kind: 'prop', size: [1.05, cap ? 2.35 : 2.1, 1.05], slack: 0.3, tris: 2600, lods: 2, options: { ground: 0, ao: 1.2 },
  parts(lod) {
    const R = rng(cap ? 66 : 62), p: Part[] = [{ name: 'раствор', n: at(box(0.36, 1.05, 0.36, 0.03), [0, 0.95, 0]), mat: 'stone', col: '#5b5562', h: 0.05, tris: 90, moss: 0.4 }, stone(0.5, 0.16, 0.5, M.euler([0, 0.05, 0]), R, { k: 0.04 })];
    let y = 0.2;
    for (let i = 0; i < 5; i++) { const h = R.r(0.31, 0.37), q = i % 2 ? Math.PI / 2 : 0; for (const s of [-1, 1]) p.push(stone(0.405, h / 2 - 0.006, 0.2, M.mul(M.euler([0, y + h / 2, 0], [0, q, 0]), M.euler([0, 0, s * 0.205], [0, s < 0 ? Math.PI : 0, 0])), R)); y += h; }
    if (cap) p.push(stone(0.5, 0.075, 0.5, M.euler([0, y + 0.06, 0], [0, 0.03, 0]), R, { k: 0.03 }), stone(0.34, 0.1, 0.34, M.euler([0, y + 0.22, 0], [0, 0.05, 0]), R, { k: 0.05 }));
    return lodded(p, lod);
  },
});
/** Низкая стенка 2 м: через неё видно и летят стрелы. */
export const low = (k: number): Defined => define({
  kind: 'prop', size: [2.15, 0.72, 1], slack: 0.35, tris: 2600, lods: 2, options: { ground: 0 },
  parts(lod) {
    const R = rng(k + 71), p = masonry({ x0: -1, x1: 1, y0: -0.12, rows: [0.38, 0.32], depth: 0.62, seed: 21 + k * 3, to: (r) => (r && k ? 0.55 : 1) });
    for (let i = 0; i < (k ? 2 : 4); i++) p.push(stone(R.r(0.2, 0.25), 0.075, 0.34, M.euler([-0.76 + i * 0.5, 0.64, 0], [0, R.r(-0.06, 0.06), R.r(-0.03, 0.03)]), R, { colors: SLATE }));
    p.push(...rubble(k + 50, 4, [-0.9, 0.9], [0.38, 0.55]));
    return lodded(p, lod);
  },
});
/** Треснувшая стена 4 м: тёмная ломаная щель с двух сторон и выпавшие камни. Бей тяжёлым. */
export const cracked = define({
  kind: 'prop', size: [4.05, 2.05, 1.5], slack: 0.3, tris: 8000, options: { ground: 0, ao: 1.2 },
  parts() {
    const R = rng(77), p = masonry({ x0: -2, x1: 2, y0: -0.12, rows: ROWS, depth: 0.5, seed: 33 }), cracks: Part[] = [];
    const path: V3[] = [[-0.15, -0.05, 0], [0.12, 0.35, 0], [-0.18, 0.72, 0], [0.1, 1.05, 0], [-0.06, 1.4, 0], [0.22, 1.75, 0], [0.12, 1.95, 0]];
    for (const s of [-1, 1]) for (const [q, w] of [[path, 0.115], [[path[2], [-0.62, 0.95, 0], [-0.8, 1.35, 0]], 0.05], [[path[3], [0.55, 1.12, 0], [0.75, 1.5, 0], [1.05, 1.6, 0]], 0.055], [[path[1], [0.6, 0.45, 0], [0.8, 0.2, 0]], 0.05]] as [V3[], number][]) cracks.push({ name: 'трещина', mesh: ribbon(q.map((v) => [v[0] * s, v[1], s * 0.272] as V3), w, [0, 0, s], { prof: (t) => (q === path ? 0.45 + 0.55 * Math.sin(Math.PI * (0.15 + 0.7 * t)) : 1 - t), nor: [0, 0, s], nk: 1 }), mat: 'plain', col: '#0d0a14', noAO: true, loose: true });
    for (const [x, z, w] of [[0.3, 0.55, 0.2], [-0.35, 0.62, 0.16], [0.05, -0.55, 0.18]]) p.push(stone(w, w * 0.65, w * 0.8, M.euler([x, w * 0.5, z], [0.1, R.r(0, 3), 0.1]), R));
    return [...p.map((q) => ({ ...q, tris: Math.round(q.tris! * 0.75) })), ...cracks, ...rubble(81, 8, [-0.8, 0.8], [0.4, 0.75])];
  },
});
/** Арка-руина F2: два столба с полками, 13 клинчатых камней, слева остаток стены. Проход 2 м. */
export const arch = define({
  kind: 'house', size: [5.1, 3.75, 2.1], slack: 0.6, tris: 15000, options: { ground: 0, ao: 1.4 },
  parts() {
    const R = rng(33), p: Part[] = [], D = 0.4, SP = 2.12, RI = 1, RO = 1.44;
    for (const s of [-1, 1]) {
      const x = s * 1.36;
      p.push(stone(0.5, 0.14, D + 0.13, M.euler([x, 0.1, 0]), R, { k: 0.04, tris: 190, loose: true }), stone(0.43, 0.07, D + 0.06, M.euler([x, 0.315, 0]), R, { k: 0.04, loose: true }));
      const ys = [0.39, 0.75, 1.08, 1.44, 1.8];
      for (let i = 0; i < 4; i++) { const h = (ys[i + 1] - ys[i]) / 2 - 0.004, y = (ys[i] + ys[i + 1]) / 2; if (i % 2) p.push(stone(0.355, h, D, M.euler([x, y, 0]), R, { loose: true })); else { const q = R.r(0.32, 0.4); p.push(stone(q / 2 - 0.004, h, D, M.euler([x - 0.36 + q / 2, y, 0]), R, { loose: true }), stone((0.72 - q) / 2 - 0.004, h, D, M.euler([x + 0.36 - (0.72 - q) / 2, y, 0]), R, { loose: true })); } }
      p.push(stone(0.4, 0.05, D + 0.04, M.euler([x, 1.85, 0]), R, { k: 0.02, loose: true }), stone(0.47, 0.09, D + 0.1, M.euler([x, 1.985, 0]), R, { k: 0.03, loose: true }));
    }
    for (let i = 0; i < 13; i++) { const a = ((i + 0.5) / 13 - 0.5) * Math.PI, key = i === 6, ro = RO + (key ? 0.1 : 0), rc = (RI + ro) / 2, X = M.euler([Math.sin(a) * rc, SP + Math.cos(a) * rc - (key ? 0.02 : 0), 0], [0, 0, -a]); p.push({ name: 'клин', n: tm(wedge(Math.PI / 26, rc, (ro - RI) / 2 - 0.004, D - 0.01 + (key ? 0.05 : R.r(-0.012, 0.012)), R), X), X, mat: 'stone', col: key ? '#bcae9c' : R.pick(['#a49a96', '#97929c', '#8b8794', '#aca398', '#7f7d8c']), h: 0.0195, tris: 170, wear: 0.032, seed: R.r(0, 50), loose: true }); }
    const row = (y0: number, y1: number, x0: number, x1: number): void => { let x = x0; while (x < x1 - 0.12) { let w = R.r(0.42, 0.62); if (x1 - x - w < 0.26) w = x1 - x; p.push(stone(w / 2 - 0.005, (y1 - y0) / 2 - 0.004, D - 0.05, M.euler([x + w / 2, (y0 + y1) / 2, R.r(-0.012, 0.012)], [0, R.r(-0.01, 0.01), 0]), R, { loose: true })); x += w; } };
    row(2.08, 2.42, -1.84, -1.4); row(2.42, 2.78, -1.84, -1.36); row(2.78, 3.12, -1.84, -1.1); row(3.12, 3.46, -1.82, -0.86); row(2.08, 2.42, 1.42, 1.82);
    [[-0.12, 0.3, 3.1], [0.3, 0.66, 2.8], [0.66, 0.98, 2.45]].forEach(([a, b, x1]) => row(a, b, 1.74, x1)); row(-0.12, 0.3, -2.4, -1.74);
    p.push({ name: 'раствор', n: at(box(0.2, 0.62, D - 0.12, 0.03), [-1.6, 2.75, 0]), mat: 'stone', col: '#5b5562', h: 0.04, tris: 70, loose: true });
    for (const [x, y, z, t, w] of [[0.35, 0.13, 0.95, 0.5, 0.24], [1.15, 0.12, 1.1, 1.1, 0.22], [2.3, 0.12, 0.85, -0.3, 0.17], [-1.45, 0.1, 0.9, 0.9, 0.16]]) p.push(stone(w, w * 0.62, w * 0.85, M.euler([x, y, z], [0.07, t, 0.05]), R));
    return [...p, ...rubble(5, 14, [-0.8, 2.6], [0.5, 1.2])];
  },
});
/** Обломки кладки и надгробие, жернов: малое убранство руин. */
export const heap = define({ kind: 'prop', size: [2.2, 0.75, 1.7], slack: 0.5, tris: 2600, options: { ground: 0 }, parts() { const R = rng(91), p: Part[] = []; for (const [x, y, z, w, a] of [[0, 0.18, 0, 0.32, 0.3], [0.55, 0.15, 0.25, 0.25, 1.2], [-0.5, 0.16, 0.2, 0.27, 2.2], [0.15, 0.15, -0.5, 0.26, 0.8], [0.1, 0.46, 0.02, 0.24, 1.7], [-0.75, 0.11, -0.35, 0.2, 0.2]]) p.push(stone(w, w * 0.6, w * 0.8, M.euler([x, y, z], [R.r(-0.12, 0.12), a, R.r(-0.12, 0.12)]), R, { loose: true })); return [...p, ...rubble(12, 12, [-1, 1], [-0.75, 0.8])]; } });
export const grave = define({ kind: 'prop', size: [0.95, 1.12, 0.65], slack: 0.3, tris: 1300, options: { ground: 0 }, parts() {
  const R = rng(95), X = M.euler([0, 0.05, 0], [-0.06, 0, 0.06]), n = tm(U(0.02, at(box(0.32, 0.36, 0.09, 0.03), [0, 0.35, 0]), at(fell(0.32, 0.32, 0.09, 22, 0.02, 4, 0.1), [0, 0.7, 0])), X);
  return [stone(0.45, 0.12, 0.26, M.euler([0, 0.04, 0]), R, { colors: SLATE }), { name: 'надгробие', n, X, mat: 'stone', col: '#8a8c9c', h: 0.02, tris: 330, wear: 0.03 }, { name: 'резьба', mesh: ribbon([[0, 0.5, 0.1], [0, 0.88, 0.1]].map((v) => M.pt(X, v as V3) as unknown as V3), 0.022, [0, 0, 1], { prof: () => 1, nor: [0, 0, 1], nk: 1 }), mat: 'plain', col: '#4a4757', noAO: true, loose: true }, { name: 'резьба', mesh: ribbon([[-0.12, 0.74, 0.1], [0.12, 0.74, 0.1]].map((v) => M.pt(X, v as V3) as unknown as V3), 0.022, [0, 0, 1], { prof: () => 1, nor: [0, 0, 1], nk: 1 }), mat: 'plain', col: '#4a4757', noAO: true, loose: true }, ...rubble(8, 4, [-0.5, 0.5], [0.28, 0.4])];
} });
export const millstone = define({ kind: 'prop', size: [1.65, 1.15, 0.9], slack: 0.5, tris: 1300, options: { ground: 0 }, parts() {
  const R = rng(97), X = M.euler([0, 0.5, 0], [0.32, 0.2, 0]), wheel = { ...stone(0.1, 0.1, 0.1, M.id(), R), name: 'жернов', X, n: tm({ f: (x: number, y: number, z: number) => smax(Math.abs(z) - 0.14, Math.max(Math.hypot(x, y) - 0.72, 0.13 - Math.hypot(x, y)), 0.03), c: [0, 0, 0] as V3, r: 0.78 }, X), h: 0.024, tris: 560, wear: 0.04, col: '#97929c' };
  return [wheel, stone(0.3, 0.12, 0.22, M.euler([0.1, 0.06, -0.32], [0, 0.3, 0]), R), ...rubble(7, 5, [-0.7, 0.7], [0.3, 0.5])];
} });
