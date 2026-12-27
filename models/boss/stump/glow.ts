// What shows through during the fight: cracks with heat, fire in the hollow, and after the fight greenery. They sit on bone "top" in the old man's axes.
import { at, define, ell, hex, rng, ss, tube, U, V, type Part, type V3 } from '../../kit/index.ts';
import { foliage } from '../../mobs/forest/leaves.ts';
import { join, strip } from '../../kit/sheet.ts';
import { limb, tm, M } from '../../kit/index.ts';
import { onBark, TOP } from './old.ts';

const ember = (_x: number, y: number): V3 => V.mix(hex('#ff5a12'), hex('#ffd36a'), 0.5 + 0.5 * Math.sin(y * 13));
/** Lightning on the bark: angle, from where to where, with a branch. */
const vein = (a: number, y0: number, y1: number, seed: number): V3[][] => {
  const R = rng(seed), n = 7, main = Array.from({ length: n }, (_, i) => onBark(a + (i % 2 ? 0.045 : -0.035) + R.r(-0.02, 0.02), y0 + ((y1 - y0) * i) / (n - 1), 0.015)), fork = main[3];
  const side = onBark(a + 0.3 * (seed % 2 ? 1 : -1), y0 + (y1 - y0) * 0.72, 0.015);
  return [main, [fork, V.add(V.mix(fork, side, 0.5), [0, 0.06, 0]), side]];
};
const web = (list: readonly (readonly [number, number, number])[], r: number): Part => ({ name: 'cracks', n: U(0, list.flatMap(([a, y0, y1], i) => vein(a, y0, y1, i + 3).map((p, k) => tube(p, p.map((_, j) => (r * (k ? 0.7 : 1)) * (0.55 + 0.6 * Math.sin((3.14 * (j + 0.4)) / p.length))))))), asym: true, loose: true, mat: 'plain', glow: 'fire', noAO: true, cull: false, h: 0.013, tris: 330 * list.length, col: ember });
const wrap = (tris: number, parts: () => Part[]) => define({ kind: 'prop', size: [2.6, 3, 2.6], slack: 2, tris, options: { ao: 1 }, parts });

export const cracks = wrap(2200, () => [web([[0.95, 0.9, 2.5], [-1.05, 1.0, 2.6], [1.9, 0.9, 2.4], [-2.2, 0.9, 2.5], [3.1, 0.9, 2.6]], 0.068)]);
export const fire = wrap(3800, () => {
  const line = (a: number, l: number, k: number): V3[] => [0.1, 0.4, 0.7, 1].map((t, i) => { const w = a + [0, 0.18, -0.06, 0.07][i] * k, x = Math.sin(w) * l * t - 0.05, z = Math.cos(w) * l * t - 0.12; return [x, TOP(x, z) + 0.045, z]; });
  return [
    web([[0.7, 0.9, 1.5], [-0.72, 0.9, 1.5], [1.4, 0.9, 2.7], [-1.5, 0.9, 2.7], [2.5, 0.9, 2.6], [-2.7, 0.9, 2.6]], 0.068),
    { name: 'saw cut burns', n: U(0, ([[0.5, 1, 1], [2.6, 0.95, 1], [4.4, 1, 1], [1.5, 0.8, -1], [3.5, 0.85, -1], [5.6, 0.75, 1]] as const).map(([a, l, k]) => tube(line(a, l, k), [0.03, 0.042, 0.042, 0.05]))), asym: true, loose: true, mat: 'plain', glow: 'fire', noAO: true, cull: false, h: 0.016, tris: 800, col: ember },
    { name: 'heat in the hollow', n: at(ell(0.54, 0.27, 0.3), [0, 1.45, 0.84]), asym: true, loose: true, mat: 'plain', glow: 'fire', noAO: true, cull: false, h: 0.04, tris: 160, col: (x, y) => V.mix(hex('#ffe08a'), hex('#e8420c'), ss(0, 0.5, Math.hypot(x, (y - 1.42) * 1.8))) },
  ];
});
/** The real old man among doubles: the light is only in the hollow. */
export const spark = define({ kind: 'prop', size: [0.84, 0.4, 0.48], slack: 0.2, tris: 400, options: { ao: 1 }, parts: () => [{ name: 'flame', n: at(ell(0.42, 0.2, 0.24), [0, 1.42, 0.92]), asym: true, loose: true, mat: 'plain', glow: 'fire', noAO: true, cull: false, h: 0.035, tris: 160, col: (x, y) => V.mix(hex('#fff0b0'), hex('#ff8a2a'), ss(0, 0.4, Math.hypot(x, (y - 1.42) * 1.8))) }] });

const petals = (p: V3, s: number, color: string, tilt: V3): Part[] => {
  const X = M.euler(p, tilt, s);
  return [
    { name: 'petals', mesh: join(...[0, 1, 2, 3, 4].map((i) => { const a = i * 1.257, d: V3 = [Math.sin(a), 0.25, Math.cos(a)]; return strip([M.pt(X, [0, 0, 0]), M.pt(X, V.mul(d, 0.55)), M.pt(X, V.mul(d, 1.05))], s * 0.42, M.dir(X, [0, 1, 0]), { prof: (t) => [0.3, 1, 0.35][Math.round(t * 2)], fold: 0.2, ao: 0.8 }); })), asym: true, loose: true, mat: 'leaf', col: color },
    { name: 'flower centers', n: tm(ell(0.24, 0.16, 0.24), X), asym: true, loose: true, mat: 'plain', h: s * 0.09, tris: 40, col: '#ffcf4a' },
  ];
};
/** The old man fell asleep kind: a young birch on the crown, flowers in the moss. */
export const bloom = wrap(4200, () => [
  { name: 'trunklet', n: U(0.02, limb([-0.2, 2.8, -0.2], [-0.26, 3.5, -0.24], 0.065, 0.045, 7, 0.01), limb([-0.26, 3.5, -0.24], [-0.16, 4.1, -0.2], 0.045, 0.022, 6, 0.01), limb([-0.25, 3.45, -0.24], [-0.6, 3.85, -0.1], 0.03, 0.014, 5, 0.006), limb([-0.24, 3.6, -0.24], [0.16, 3.95, -0.34], 0.028, 0.013, 5, 0.006)), asym: true, loose: true, mat: 'wood', h: 0.011, tris: 480, col: '#e8e2d2' },
  foliage([-0.2, 4.15, -0.2], [0.46, 0.4, 0.44], 110, 0.24, 3, '#a4d24a', { loose: true }), foliage([-0.62, 3.9, -0.08], [0.28, 0.22, 0.26], 50, 0.2, 5, '#b4dc55', { loose: true }), foliage([0.2, 3.98, -0.36], [0.28, 0.22, 0.26], 50, 0.2, 8, '#94c840', { loose: true }),
  ...([[[0.5, 2.98, 0.42], 0.15, '#fff3e0', [0.3, 0, -0.1]], [[0.72, 2.95, 0.12], 0.12, '#ffb0c4', [0.1, 1, -0.4]], [[-0.82, 3.0, 0.34], 0.15, '#ffd76a', [0.4, 2, 0.3]], [[0.2, 2.86, 0.86], 0.13, '#ffb0c4', [0.7, 0, 0]], [[-0.1, 2.88, 0.9], 0.11, '#fff3e0', [0.7, 1, 0.1]]] as const).flatMap(([p, s, c, r]) => petals([...p], s, c, [...r])),
]);
