// What appears during the fight: ice crown and shell, star fire along the back, knife feather, ice mirror, golden star on the sleeper's crown. Attachments in the owl's axes.
import { at, box, cut, define, ell, hex, M, prism, rng, ss, strip, tm, U, V, type Part, type Sdf, type V3 } from '../../kit/index.ts';
import { finish, join, type Mesh } from '../../kit/sheet.ts';
import { onBody, onHead, plume } from './bird.ts';

const wrap = (tris: number, parts: () => Part[]) => define({ kind: 'prop', size: [3, 3, 3], slack: 3, tris, options: { ao: 1 }, parts });
const ice = (low = '#4f9ad8', high = '#ecfbff'): NonNullable<Part['col']> => (x, y, z) => V.mix(hex(low), hex(high), 0.5 + 0.5 * Math.sin(x * 5 + y * 7 + z * 6));
/** Faceted crystal from point p toward d. */
const spike = (p: V3, d: V3, l: number, r: number, turn: number): Sdf => { const X = M.frame(V.add(p, V.mul(d, l * 0.36)), d, [Math.sin(turn), 0.2, Math.cos(turn)]); return tm(U(0, at(prism(l * 0.8, r, r * 0.72, 5, 0.01), [0, 0, 0]), at(prism(l * 0.36, r * 0.72, 0.012, 5, 0.006), [0, l * 0.56, 0])), X); };
const crystals = (list: readonly (readonly [V3, V3, number, number])[], name: string): Part => ({ name, n: U(0, list.map(([p, d, l, r], i) => spike(p, V.norm(d), l, r, i * 1.7))), asym: true, loose: true, mat: 'gem', shine: 0.08, h: 0.034, facets: 60, bev: 0.014, cull: false, col: ice() });
const around = (f: (d: V3) => V3, a: number, e: number): V3 => f([Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]);

/** Phase 2: crown of icicles. */
export const crown = wrap(2600, () => [crystals([[-1.25, 0.8, 0.62, 0.13], [-0.75, 1.05, 0.8, 0.15], [0, 1.2, 1.0, 0.18], [0.75, 1.05, 0.8, 0.15], [1.25, 0.8, 0.62, 0.13], [2.4, 1.0, 0.7, 0.14], [-2.4, 1.0, 0.7, 0.14]].map(([a, e, l, r]) => { const p = around(onHead, a, e); return [p, [p[0] * 0.5, 1, p[2] * 0.4 - 0.25], l, r] as const; }), 'coronet')]);
/** Phase 2: ice grown on shoulders and back. */
export const shell = wrap(3600, () => {
  const R = rng(4);
  return [crystals([[2.2, 0.55, 0.85, 0.2], [2.75, 0.72, 1.05, 0.22], [3.5, 0.72, 1.05, 0.22], [4.08, 0.55, 0.85, 0.2], [2.5, 0.15, 0.75, 0.17], [3.14, 0.32, 1.1, 0.23], [3.78, 0.15, 0.75, 0.17], [1.5, 0.75, 0.6, 0.15], [4.78, 0.75, 0.6, 0.15]].map(([a, e, l, r]) => { const p = around(onBody, a, e); return [p, [p[0] * 0.55, 0.75 + R.r(-0.1, 0.1), p[2] * 0.8], l, r] as const; }), 'carapace')];
});
/** Flat n-pointed star in X axes. */
const star = (X: ReturnType<typeof M.euler>, r: number, n = 4, thick = 0.3): Mesh => {
  const m: Mesh = { pos: [], nor: [], paint: [], ao: [], edge: [], gap: [], idx: [] }, put = (v: V3): void => { m.pos.push(...M.pt(X, v)); m.paint.push(0, 0, 0); m.ao.push(1); };
  put([0, 0, r * thick]); put([0, 0, -r * thick]);
  for (let i = 0; i < n * 2; i++) { const t = (i / (n * 2)) * 6.28318, l = i % 2 ? r * 0.4 : r; put([Math.sin(t) * l, Math.cos(t) * l, 0]); }
  for (let i = 0; i < n * 2; i++) { const a = 2 + i, b = 2 + ((i + 1) % (n * 2)); m.idx.push(0, b, a, 1, a, b); }
  return finish(m);
};
/** Phase 3: the sky burns on the back, a constellation from shoulders to tail. */
export const sky = wrap(1800, () => {
  const P = ([[1.7, 0.5], [2.15, 0.2], [2.7, 0.45], [3.14, 0.05], [3.6, 0.45], [4.13, 0.2], [4.58, 0.5], [2.5, -0.3], [3.14, -0.5], [3.78, -0.3]] as const).map(([a, e]) => { const p = around(onBody, a, e), n = V.norm(V.sub(p, [0, 1.7, -0.05])); return { p: V.add(p, V.mul(n, 0.22)), n }; });
  const links = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [1, 7], [7, 8], [8, 9], [9, 5], [3, 8]] as const;
  return [
    { name: 'sky stars', mesh: join(...P.map((q, i) => star(M.frame(q.p, V.norm(V.cross(q.n, [1, 0, 0.01])), q.n), i % 3 ? 0.17 : 0.27))), asym: true, loose: true, mat: 'plain', glow: 'fire', noAO: true, col: '#ffe9a8' },
    { name: 'threads', mesh: join(...links.map(([a, b]) => { const A = P[a], B = P[b], m = V.add(V.mix(A.p, B.p, 0.5), V.mul(V.norm(V.add(A.n, B.n)), 0.07)); return strip([A.p, m, B.p], 0.035, V.norm(V.add(A.n, B.n)), { prof: () => 1, fold: 0.3 }); })), asym: true, loose: true, mat: 'plain', glow: 'eye', noAO: true, col: '#8fe6ff' },
  ];
});
/** Knife feather: flies sharp end toward +Z, sticks in ice with it down. */
export const feather = define({ kind: 'prop', size: [0.42, 0.2, 1.5], slack: 0.3, tris: 260, options: { ao: 1 }, parts: () => [
  { name: 'vane', mesh: join(plume([0, 0, -0.62], [0, 0, 0.72], 0.19, [0, 1, 0], 0.06, 0.3), plume([0, 0.03, -0.72], [0, 0.03, 0.1], 0.06, [0, 1, 0], 0.02, 0.8)), asym: true, loose: true, mat: 'plain', glow: 'eye', noAO: true, col: (_x, _y, z) => V.mix([0.25, 0.5, 1], [0.85, 1, 1], ss(-0.5, 0.6, z)) },
] });
/** Ice mirror: faceted slab in a snowdrift. An owl shows in its depth. */
export const mirror = define({ kind: 'prop', size: [2.6, 3.0, 1.4], slack: 0.9, tris: 1500, options: { ground: 0 }, parts: () => {
  const tall = (x: number, y: number, r: number, h: number, z = 0): Sdf => spike([x, y, z], V.norm([x * 0.22, 1, -0.12]), h, r, x * 3);
  const X = M.euler([0, 1.35, 0.27], [-0.12, 0, 0]);
  return [
    { name: 'slab', n: tm(cut(0.02, box(0.9, 1.3, 0.2, 0.02), [[0.62, 0.78, 0, 1.12], [-0.7, 0.71, 0, 1.0], [0.9, -0.3, 0.3, 0.98], [-0.9, -0.2, 0.35, 0.92], [0, 0.4, 0.92, 0.42]]), M.euler([0, 1.2, 0], [-0.12, 0, 0])), asym: true, mat: 'gem', shine: 0.12, h: 0.05, facets: 60, bev: 0.02, cull: false, col: (_x, y) => V.mix(hex('#2f6fb8'), hex('#a9e4ff'), ss(0, 2.4, y)) },
    crystals([[[-0.85, 0, 0.05], [-0.3, 1, 0], 1.5, 0.24], [[0.88, 0, 0], [0.32, 1, -0.1], 1.75, 0.26], [[-0.5, 0, 0.35], [-0.35, 1, 0.3], 0.7, 0.16], [[0.55, 0, 0.38], [0.3, 1, 0.4], 0.6, 0.15]], 'framing'),
    { name: 'reflection', mesh: join(...[-1, 1].map((k) => star(M.euler([k * 0.2, 1.72, 0.36], [-0.12, 0, 0.78]), 0.15, 4)), plume(M.pt(X, [0, 0.55, 0.12]), M.pt(X, [0, -0.55, 0.12]), 0.34, [0, 0, 1], 0.02, 0.1), ...[-1, 1].map((k) => plume(M.pt(X, [k * 0.12, 0.42, 0.12]), M.pt(X, [k * 0.42, 0.86, 0.1]), 0.09, [0, 0, 1], 0.02, 0.2))), asym: true, loose: true, mat: 'plain', glow: 'eye', noAO: true, col: (_x, y) => V.mix([0.1, 0.3, 0.8], [0.7, 1, 1], ss(1.0, 1.75, y)) },
    { name: 'snowdrift', n: U(0.12, at(ell(1.15, 0.26, 0.6), [0, 0.02, 0.05]), at(ell(0.5, 0.2, 0.4), [0.75, 0.02, 0.35])), asym: true, mat: 'plain', h: 0.06, tris: 260, col: (_x, y) => V.mix(hex('#6f8fc4'), hex('#e6f1ff'), ss(0, 0.28, y)) },
  ];
} });
/** Broken: shards by the stump. */
export const shards = define({ kind: 'prop', size: [2.6, 0.9, 1.6], slack: 0.9, tris: 1500, options: { ground: 0 }, parts: () => [
  crystals([[[-0.6, 0, 0], [-0.5, 1, 0.2], 0.62, 0.24], [[0, 0, -0.05], [0.1, 1, 0], 0.5, 0.3], [[0.62, 0, 0.05], [0.6, 1, 0.1], 0.7, 0.22], [[-0.3, 0.05, 0.6], [1, 0.25, 0.5], 0.5, 0.12], [[0.6, 0.05, 0.6], [0.5, 0.2, 1], 0.45, 0.11], [[1.0, 0.05, 0.1], [1, 0.3, 0], 0.4, 0.1]], 'shards'),
  { name: 'snowdrift', n: at(ell(1.05, 0.2, 0.62), [0, 0.02, 0.1]), asym: true, mat: 'plain', h: 0.06, tris: 200, col: (_x, y) => V.mix(hex('#6f8fc4'), hex('#e6f1ff'), ss(0, 0.2, y)) },
] });
/** After the fight: a golden star has settled on its crown, snowdrops around. */
export const bloom = wrap(1500, () => {
  const top = onHead([0, 1, -0.05]), buds = [[-0.42, 0.1, 0.9], [0.4, 0.14, 1], [0.1, -0.4, 0.85], [-0.2, 0.42, 0.8], [0.62, -0.25, 0.75]] as const;
  return [
    { name: 'star', mesh: star(M.euler(V.add(top, [0, 0.52, 0]), [-0.35, 0.2, 0.12]), 0.42, 5), asym: true, loose: true, mat: 'plain', glow: 'fire', noAO: true, col: '#ffd76a' },
    { name: 'snowdrops', mesh: join(...buds.flatMap(([x, z, k]) => { const p = V.add(onHead([x, 1, z]), [0, 0, 0]), q = V.add(p, [x * 0.2, 0.42 * k, z * 0.2]); return [0, 1, 2].map((i) => { const a = i * 2.1 + x * 5; return plume(q, V.add(q, [Math.sin(a) * 0.12, -0.2 * k, Math.cos(a) * 0.12]), 0.07, V.norm([Math.sin(a), 0.6, Math.cos(a)]), 0.2, 0.3); }); })), asym: true, loose: true, mat: 'plain', col: (_x, _y, _z, _u, i) => V.mix(hex('#ffffff'), hex('#a9c8f0'), (i % 25) / 25) },
    { name: 'stems', mesh: join(...buds.map(([x, z, k]) => { const p = onHead([x, 1, z]); return plume(V.add(p, [0, -0.05, 0]), V.add(p, [x * 0.2, 0.44 * k, z * 0.2]), 0.03, [0, 0, 1], 0.1, 0.9); })), asym: true, loose: true, mat: 'plain', col: '#4f9a5c' },
  ];
});
