// Камень: клин арки, валун, плита дороги, щебень.
import { at, cut, fell, M, poly, rng, tm, U, V, type Part, type Rng, type Sdf, type V3 } from '../kit/index.ts';

/** Клинчатый камень арки: ось Y наружу от центра, rc радиус середины, hr половина высоты, hz половина толщины. */
export function wedge(w: number, rc: number, hr: number, hz: number, R: Rng): Sdf {
  const c = Math.cos(w), s = Math.sin(w), hx = rc * s, d = V.norm([R.pick([-1, 1]) * R.r(0.3, 1), R.pick([-1, 1]) * R.r(0.3, 1), R.r(0.6, 1.3)]), a = R.r(0, 6.283), q = R.r(0.03, 0.08);
  return cut(0.012, poly([[c, -s, 0, s * rc - 0.0045], [-c, -s, 0, s * rc - 0.0045], [0, 1, 0, hr], [0, -1, 0, hr], [0, 0, -1, hz], [0, 0, 1, hz], [Math.cos(a) * q, Math.sin(a) * q, 1, hz - 0.004]] as unknown as V3[], 0.02, Math.hypot((rc + hr) * Math.tan(w), hr, hz) * 1.08), [[...d, Math.abs(d[0]) * hx + Math.abs(d[1]) * hr + d[2] * hz - R.r(0.02, 0.06)]]);
}
export const ROCK = ['#8d90a2', '#777b8e', '#9a96a2', '#83808f', '#6f7688'];
/** Рубленый валун: сфера плоскостей, у подножия камень поменьше. Размер по осям. */
export function boulder(seed: number, X = M.id(), o: { size?: V3; flat?: number; buddy?: boolean; faces?: number; k?: number } = {}): Sdf {
  const R = rng(seed + 40), P: number[][] = [], n = o.faces ?? 13, S = o.size ?? [1, 1, 1];
  for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.4 + R.r(-0.3, 0.3), N = V.norm([(Math.cos(a) * r) / S[0], (y * 1.1 + 0.05) / S[1], (Math.sin(a) * r) / S[2]]); P.push([...N, R.r(0.66, 0.92) * (y > 0.4 ? (o.flat ?? 0.8) : 1) * Math.hypot(N[0] * S[0], N[1] * S[1], N[2] * S[2])]); }
  const big = Math.max(...S), body = poly(P as unknown as V3[], o.k ?? 0.075 * big, 1.25 * big), s = R.r(0, 6);
  return tm(o.buddy === false ? body : U(0.03, body, at(fell(0.5 * S[0], 0.42 * S[1], 0.46 * S[2], 13, 0.05, seed + 60, 0.5), [Math.cos(s) * 0.62 * S[0], -0.2 * S[1], Math.sin(s) * 0.62 * S[2]])), X);
}
export const rock = (n: Sdf, o: Part = {}): Part => ({ name: 'валун', n, mat: 'stone', col: ROCK[0], h: 0.045, tris: 210, wear: 0.055, ...o });
/** Щебень россыпью: места, где лежит, и сколько. */
export const rubble = (seed: number, n: number, x: readonly [number, number], z: readonly [number, number], size: readonly [number, number] = [0.035, 0.085], o: Part = {}): Part[] => {
  const R = rng(seed);
  return Array.from({ length: n }, (_, i) => { const r = R.r(...size); return { name: 'щебень', n: at(fell(r, r * 0.75, r * 0.9, 10, 0.012, seed + i, 0.6), [R.r(...x), r * 0.35, R.r(...z)], [0, R.r(0, 6), 0]), mat: 'stone', col: R.pick(['#97929c', '#8b8794', '#aca398']), h: Math.min(0.0165, size[0] * 0.33), tris: 44, loose: true, cull: false, ...o } satisfies Part; });
};
