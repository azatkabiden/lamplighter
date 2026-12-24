// Что появляется по ходу боя: тёмное пламя на плечах, трещины на маске, сгусток тьмы из фонаря. И что остаётся на полу в конце: колпак, половины маски, гасило.
import { at, ball, define, ell, hex, M, node, smax, ss, tube, U, V, type Part, type Sdf, type V3 } from '../../kit/index.ts';
import { moved, onHead } from '../../people/human.ts';
import { b, hat, plate, rod } from './body.ts';

const wrap = (tris: number, size: V3, parts: () => Part[]) => define({ kind: 'prop', size, slack: 3, tris, options: { ao: 1 }, parts });
/** Язык пламени из точки p: толстый у корня, острый на конце, клонится назад. */
const tongue = (p: V3, d: V3, l: number, r: number, bend: number): Sdf => tube([p, V.add(p, V.mul(d, l * 0.35)), V.add(V.add(p, V.mul(d, l * 0.7)), [0, 0, -bend * 0.5]), V.add(V.add(p, V.mul(d, l)), [0, 0.03, -bend])], [r, r * 0.92, r * 0.55, 0.02], 0.01);
/** Фаза 2: темнота горит на плечах и спине. */
export const gloom = wrap(3400, [1.4, 1.2, 1.2], () => {
  const list = ([[-1.9, 1.4, 0.42, 0.075], [-1.5, 1.33, 0.5, 0.085], [-2.4, 1.4, 0.55, 0.09], [-2.9, 1.38, 0.66, 0.1], [2.9, 1.38, 0.6, 0.1], [2.4, 1.4, 0.58, 0.09], [1.9, 1.4, 0.44, 0.075], [1.5, 1.33, 0.52, 0.085], [3.14, 1.2, 0.5, 0.1], [-2.6, 1.16, 0.44, 0.09], [2.6, 1.16, 0.46, 0.09]] as const).map(([a, y, l, r]) => {
    const k = y > 1.3 ? 0.24 : 0.33, s = Math.sin(a), c = Math.cos(a);
    return tongue([s * k * 1.15, y - 0.03, c * k * 0.8], V.norm([s * 0.5, 1, c * 0.35 - 0.1]), l, r, 0.16);
  });
  return [{ name: 'тёмное пламя', n: U(0.02, list), mat: 'plain', glow: 'magic', noAO: true, asym: true, loose: true, cull: false, h: 0.02, tris: 3300, col: (_x, y) => V.mix(hex('#1a1040'), hex('#9a5cff'), ss(1.45, 2.0, y) ** 1.4) }];
});
/** Точка на маске в осях лица. */
const onMask = (x: number, y: number): V3 => { let z = 0.36; for (let i = 0; i < 60; i++) { const d = plate.f(x, y, z); if (d < 0.0005) break; z -= d * 0.7; } return [x, y, z + 0.004]; };
/** Фаза 3 и финал: сквозь маску пробивается тёплый свет. */
export const cracks = wrap(1500, [0.6, 0.7, 0.6], () => {
  const lines = [[[0.02, 0.2], [0.035, 0.12], [0.005, 0.07], [0.022, 0.0], [-0.012, -0.07], [0.012, -0.14], [-0.006, -0.22]], [[0.005, 0.07], [-0.05, 0.1], [-0.1, 0.085], [-0.15, 0.12]], [[-0.012, -0.07], [-0.06, -0.075], [-0.1, -0.12]], [[0.022, 0.0], [0.045, -0.045], [0.1, -0.06], [0.13, -0.11]], [[0.035, 0.12], [0.08, 0.145], [0.12, 0.12]]];
  const list: Part[] = [{ name: 'трещины', n: U(0.002, lines.map((l) => tube(l.map(([x, y]) => onMask(x, y)), l.map((_, i) => (i === l.length - 1 ? 0.0075 : 0.0105)), 0.002))), mat: 'plain', glow: 'fire', noAO: true, asym: true, loose: true, cull: false, h: 0.0072, tris: 1400, col: '#ffc060' }];
  return list.map((p) => onHead(b, p));
});
/** Сгусток тьмы: чёрное ядро в лиловых завитках, хвост назад. */
export const orb = wrap(900, [0.7, 0.7, 0.9], () => [
  { name: 'ядро', n: U(0.05, ball(0.2), at(ell(0.12, 0.12, 0.3), [0, 0, -0.2])), mat: 'plain', asym: true, col: '#0d0720', h: 0.03, tris: 320, noAO: true },
  { name: 'завитки', n: U(0.01, [0, 2.1, 4.2].map((a) => tube(Array.from({ length: 7 }, (_, i): V3 => { const t = i / 6, w = a + t * 2.4, r = 0.215 * (1 - t * 0.55); return [Math.cos(w) * r, Math.sin(w) * r, 0.16 - t * 0.6]; }), 0.034, 0.004))), mat: 'plain', glow: 'magic', noAO: true, asym: true, loose: true, cull: false, h: 0.018, tris: 560, col: '#a06bff' },
]);

// ───────────── Обломки. Ноль в середине вещи, чтобы катилась вокруг себя.
const loose = (list: Part[], c: V3): Part[] => list.map((p) => moved(p, { ...M.id(), t: V.mul(c, -1) }, { bone: undefined, skin: undefined, loose: true, asym: true }));
export const hatOff = wrap(2700, [0.8, 0.8, 0.8], () => loose(hat(), [0, 2.02, 0]));
/** Половина маски. Разлом идёт по средней трещине. */
export const half = (side: 1 | -1) => wrap(920, [0.3, 0.6, 0.4], () => {
  const edge = (y: number): number => 0.022 * Math.sin(y * 34) + 0.012 * Math.sin(y * 71 + 1), n = node((x, y, z) => smax(plate.f(x, y, z), (edge(y) - x) * side, 0.004), plate.c, plate.r, 1.2);
  return loose([onHead(b, { name: 'половина маски', n, mat: 'horn', col: (_x, y, z) => V.mix(hex('#cfc6da'), hex('#8c80a8'), ss(0.06, -0.26, y) * 0.75 + ss(0.13, 0.06, z) * 0.4), h: 0.0085, tris: 880, wear: 0.03, asym: true })], [0.09 * side, 1.69, 0.18]);
});
export const staff = wrap(3000, [0.7, 2.4, 0.4], () => rod().map((p) => ({ ...p, loose: true, asym: true })));
